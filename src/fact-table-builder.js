const { dimension, local, findDimensionalFacts } = require('./xbrl-parser');
const member = (fact, key) =>
  local(dimension(fact, key) || '').replace(/Member$/, '');
function geography(fact) {
  const geo = member(fact, 'geography');
  if (/^(nonus|international|nonunitedstates)$/i.test(geo))
    return 'International';
  if (/^(us|unitedstates)$/i.test(geo)) return 'U.S.';
  return geo || 'Worldwide';
}
const format = (n, unit) =>
  unit === 'USD' ? `$${(n / 1e6).toFixed(1)}M` : `${n} ${unit}`;
function makeTable(
  result,
  targetValue,
  tolerance,
  { sortBy = 'deviation', maxRows = 25, showDimensions = true },
) {
  const rows = result.matchingFacts.map((f) => {
    const deviationFromTarget = f.value - targetValue;
    const hasGeographicDimension = !!dimension(f, 'geography'),
      hasSegmentDimension = !!dimension(f, 'segment'),
      hasSubsegmentDimension = !!dimension(f, 'subsegment');
    return {
      ...f,
      valueFormatted: format(f.value, f.unit),
      deviationFromTarget,
      deviationFormatted: format(deviationFromTarget, f.unit),
      exactMatch: f.value === targetValue,
      dimensionCount: Object.keys(f.dimensions).length,
      hasGeographicDimension,
      hasSegmentDimension,
      hasSubsegmentDimension,
      businessClassification:
        member(f, 'subsegment') || member(f, 'segment') || geography(f),
    };
  });
  rows.sort((a, b) =>
    sortBy === 'value'
      ? b.value - a.value
      : sortBy === 'concept'
        ? a.concept.localeCompare(b.concept)
        : Math.abs(a.deviationFromTarget) - Math.abs(b.deviationFromTarget),
  );
  const table = rows
    .slice(0, maxRows)
    .map(({ context, dimensions, ...row }, index) => ({
      ...row,
      rowNumber: index + 1,
      ...(showDimensions ? { dimensions } : {}),
    }));
  const count = (key) => rows.filter((row) => row[key]).length;
  const summary = {
    totalFacts: rows.length,
    exactMatches: count('exactMatch'),
    conceptTypes: [...new Set(rows.map((r) => r.concept))],
    factsWithGeography: count('hasGeographicDimension'),
    factsWithSegments: count('hasSegmentDimension'),
    factsWithSubsegments: count('hasSubsegmentDimension'),
    periodTypes: [...new Set(rows.map((r) => r.periodType))],
    uniquePeriods: [
      ...new Set(rows.map((r) => `${r.periodStart} to ${r.periodEnd}`)),
    ],
    businessTypes: Object.fromEntries(
      Object.entries(Object.groupBy(rows, (r) => r.businessClassification)).map(
        ([key, group]) => [key, group.length],
      ),
    ),
  };
  if (rows.length) {
    const values = rows.map((r) => r.value);
    const min = Math.min(...values),
      max = Math.max(...values);
    summary.valueRange = {
      min,
      max,
      minFormatted: format(min, rows[0].unit),
      maxFormatted: format(max, rows[0].unit),
    };
  }
  const formattedTable = showDimensions
    ? table
        .map(
          (r) =>
            `${r.rowNumber}. ${r.fullTag} ${r.valueFormatted} ${r.periodEnd} ${Object.values(r.dimensions).join(', ')}`,
        )
        .join('\n')
    : undefined;
  return {
    company: result.cik,
    filing: result.accessionNumber,
    xbrlUrl: result.xbrlUrl,
    skippedFacts: result.skippedFacts,
    warnings: result.warnings,
    targetValue,
    tolerance,
    searchRange: result.criteria.valueRange,
    table,
    summary,
    formattedTable,
    source: result.source,
  };
}
function quarterlyFacts(parsed, filing, options) {
  const { reportDate, accessionNumber, filingDate } = filing;
  // Use the closest calendar quarter end for 52/53-week reporting years.
  const end = new Date(reportDate);
  const year = end.getUTCFullYear();
  const nearest = [0, 3, 6, 9, 12]
    .map((m) => new Date(Date.UTC(year, m, 0)))
    .sort((a, b) => Math.abs(a - end) - Math.abs(b - end))[0];
  const period = `Q${Math.ceil((nearest.getUTCMonth() + 1) / 3)} ${nearest.getUTCFullYear()}`;
  const dimensions = options.subsegment
    ? { subsegment: options.subsegment }
    : {};
  const matches = findDimensionalFacts(parsed, {
    dimensions,
    unit: options.unit,
    valueRange: { min: options.minValue },
  });
  const rows = [];
  for (const fact of matches) {
    if (
      ![fact.fullTag, fact.concept].includes(options.concept) ||
      fact.periodEnd !== reportDate
    )
      continue;
    if (!options.includeGeography && dimension(fact, 'geography')) continue;
    const days =
      (Date.parse(reportDate) - Date.parse(fact.periodStart)) / 86400000 + 1;
    if (fact.periodType === 'duration' && !(days >= 80 && days <= 100))
      continue;
    const row = {
      ...fact,
      period,
      filingDate,
      reportDate,
      accessionNumber,
      geography: geography(fact),
      segment: member(fact, 'segment') || 'Total',
      subsegment: member(fact, 'subsegment') || 'Total',
      valueFormatted: format(fact.value, fact.unit),
      source: parsed.xbrlUrl,
    };
    rows.push(row);
  }
  return rows;
}
function seriesKey(row) {
  return JSON.stringify([
    row.fullTag,
    row.unit,
    row.periodType,
    Object.entries(row.dimensions).sort(),
  ]);
}
function makeSeries(company, table, options) {
  const groups = Object.groupBy(table, (row) => row.periodEnd);
  const dates = Object.keys(groups).sort().reverse(),
    periods = dates.map((d) => groups[d][0].period);
  const labels = periods.map((label, i) =>
    periods.indexOf(label) === periods.lastIndexOf(label) ? label : dates[i],
  );
  const growthRates = {},
    geographicMix = {};
  for (const [i, date] of dates.entries()) {
    const rows = groups[date],
      prior = groups[dates[i + 1]];
    // A geographic split is meaningful only for a single series with an explicit total.
    const totals = rows.filter((r) => !Object.keys(r.dimensions).length);
    const parts = rows.filter(
      (r) =>
        dimension(r, 'geography') && Object.keys(r.dimensions).length === 1,
    );
    if (
      totals.length === 1 &&
      totals[0].value > 0 &&
      parts.length &&
      new Set(parts.map((r) => r.geography)).size === parts.length &&
      parts.every(
        (r) =>
          r.fullTag === totals[0].fullTag &&
          r.periodStart === totals[0].periodStart,
      ) &&
      parts.reduce((sum, r) => sum + r.value, 0) === totals[0].value
    ) {
      geographicMix[labels[i]] = Object.fromEntries(
        parts.map((r) => [
          r.geography,
          { value: r.value, percentage: (100 * r.value) / totals[0].value },
        ]),
      );
    }
    const gap = (Date.parse(date) - Date.parse(dates[i + 1])) / 86400000;
    if (!prior || !options.showGrowthRates || gap < 80 || gap > 100) continue;
    const changes = Object.create(null);
    const currentGroups = Object.groupBy(rows, seriesKey),
      priorGroups = Object.groupBy(prior, seriesKey);
    for (const [key, group] of Object.entries(currentGroups)) {
      if (group.length !== 1 || priorGroups[key]?.length !== 1) continue;
      const row = group[0],
        old = priorGroups[key][0];
      if (!old.value) continue;
      const label =
        rows.filter((r) => r.geography === row.geography).length === 1
          ? row.geography
          : key;
      changes[label] = {
        current: row.value,
        prior: old.value,
        growthRate: Number(
          ((100 * (row.value - old.value)) / old.value).toFixed(1),
        ),
      };
    }
    if (Object.keys(changes).length)
      growthRates[`${labels[i]}_vs_${labels[i + 1]}`] = changes;
  }
  if (options.sortBy === 'value') table.sort((a, b) => b.value - a.value);
  if (options.sortBy === 'geography')
    table.sort((a, b) => a.geography.localeCompare(b.geography));
  return {
    company,
    concept: options.concept,
    subsegment: options.subsegment ?? null,
    periods: labels,
    periodEnds: dates,
    table,
    analysis: { geographicMix, growthRates },
    summary: {
      totalPeriods: periods.length,
      totalFacts: table.length,
      geographicBreakdown: geographicMix,
      growthTrends: growthRates,
    },
  };
}
module.exports = { makeTable, quarterlyFacts, makeSeries };
