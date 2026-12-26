const { getJson } = require('./sec-client');
const { loadFiling, findDimensionalFacts } = require('./xbrl-parser');
const {
  makeTable,
  makeSeries,
  quarterlyFacts,
} = require('./fact-table-builder');
const base = 'https://data.sec.gov';
function pad(cik) {
  if (!/^\d{1,10}$/.test(cik) || Number(cik) === 0)
    throw new Error('Invalid CIK');
  return String(cik).padStart(10, '0');
}
async function tickers() {
  const rows = Object.values(
    await getJson('https://www.sec.gov/files/company_tickers.json'),
  );
  if (!rows.length || !rows.every((r) => r?.ticker && r.title && r.cik_str))
    throw new Error('Invalid SEC company list');
  return rows;
}
async function getCompanyCik(ticker) {
  const match = (await tickers()).find(
    (r) => r.ticker.toUpperCase() === ticker.trim().toUpperCase(),
  );
  return match ? pad(match.cik_str) : null;
}
async function resolve(company) {
  const id = String(company).trim();
  if (/^\d+$/.test(id)) return pad(id);
  const cik = await getCompanyCik(id);
  if (!cik) throw new Error(`No CIK found for ${id}`);
  return cik;
}
async function searchCompanies(query) {
  const q = query.trim().toLowerCase();
  const matches = (await tickers()).filter((row) =>
    [row.title, row.ticker].some((field) => field.toLowerCase().includes(q)),
  );
  const rank = (row) =>
    row.ticker.toLowerCase() === q
      ? 0
      : row.title.toLowerCase() === q
        ? 1
        : row.title.toLowerCase().startsWith(q)
          ? 2
          : 3;
  matches.sort((a, b) => rank(a) - rank(b));
  return {
    query,
    companies: matches.slice(0, 50).map((row) => ({
      cik: pad(row.cik_str),
      ticker: row.ticker,
      title: row.title,
      exchange: 'N/A',
    })),
    total_found: matches.length,
    source: 'SEC EDGAR Official Company Tickers API',
  };
}
function rows(recent) {
  if (!Array.isArray(recent?.accessionNumber))
    throw new Error('Invalid SEC submissions response');
  const columns = Object.entries(recent).filter(([, v]) => Array.isArray(v));
  return recent.accessionNumber.map((_, i) =>
    Object.fromEntries(columns.map(([key, values]) => [key, values[i]])),
  );
}
async function getCompanySubmissions(id) {
  const cik = await resolve(id);
  const api_url = `${base}/submissions/CIK${cik}.json`;
  const { filings, ...company } = await getJson(api_url);
  const recentFilings = rows(filings?.recent);
  return {
    ...company,
    cik,
    recentFilings,
    totalFilings: recentFilings.length,
    files: filings.files || [],
    source: 'SEC EDGAR Submissions API',
    api_url,
  };
}
async function xbrl(path, field, label) {
  const api_url = `${base}/api/xbrl/${path}.json`;
  const data = await getJson(api_url);
  if (!data[field] || typeof data[field] !== 'object')
    throw new Error(`Invalid SEC ${label} response`);
  return { ...data, source: `SEC EDGAR ${label} API`, api_url };
}
async function getCompanyFacts(id) {
  return xbrl(`companyfacts/CIK${await resolve(id)}`, 'facts', 'Company Facts');
}
async function getCompanyConcept(id, taxonomy, tag) {
  return xbrl(
    `companyconcept/CIK${await resolve(id)}/${taxonomy}/${tag}`,
    'units',
    'Company Concept',
  );
}
async function getFramesData(taxonomy, tag, unit, frame) {
  const { data: companies, ...metadata } = await xbrl(
    `frames/${taxonomy}/${tag}/${unit}/${frame}`,
    'data',
    'Frames',
  );
  if (!Array.isArray(companies)) throw new Error('Invalid SEC frame');
  return { ...metadata, companies, totalCompanies: companies.length };
}
function filterFilings(filings, { formType, startDate, endDate, limit } = {}) {
  return filings
    .filter(
      (row) =>
        (!formType || row.form?.toUpperCase() === formType.toUpperCase()) &&
        (!startDate || row.filingDate >= startDate) &&
        (!endDate || row.filingDate <= endDate),
    )
    .slice(0, limit);
}

async function getDimensionalFacts(id, accessionNumber, criteria = {}) {
  const { cik, recentFilings, files } = await getCompanySubmissions(id);
  const form = criteria.formType?.toUpperCase();
  let filing = recentFilings.find((f) =>
    accessionNumber
      ? f.accessionNumber === accessionNumber
      : f.form === (form || '10-Q'),
  );
  if (!filing && accessionNumber && files.length) {
    // Older accessions can be outside the most recent submissions file.
    const yy = Number(accessionNumber.slice(11, 13));
    const year = yy >= 94 ? 1900 + yy : 2000 + yy;
    for (const file of files) {
      if (
        year < Number(file.filingFrom?.slice(0, 4)) ||
        year > Number(file.filingTo?.slice(0, 4))
      )
        continue;
      if (!/^CIK\d{10}-submissions-\d+\.json$/.test(file.name)) continue;
      filing = rows(await getJson(`${base}/submissions/${file.name}`)).find(
        (f) => f.accessionNumber === accessionNumber,
      );
      if (filing) break;
    }
  }
  if (!filing || (form && filing.form !== form))
    throw new Error(
      `No matching ${form || accessionNumber || '10-Q'} filing for CIK ${cik}`,
    );
  const parsed = await loadFiling(cik, filing);
  return {
    cik,
    accessionNumber: filing.accessionNumber,
    xbrlUrl: parsed.xbrlUrl,
    criteria,
    matchingFacts: findDimensionalFacts(parsed, criteria),
    totalFacts: parsed.facts.length,
    totalContexts: Object.keys(parsed.contexts).length,
    skippedFacts: parsed.skippedFacts,
    warnings: parsed.warnings,
    source: 'SEC EDGAR XBRL Instance Document',
  };
}
function searchFactsByValue(
  id,
  target,
  tolerance = 50000000,
  accession,
  filters = {},
) {
  return getDimensionalFacts(id, accession, {
    unit: 'USD',
    ...filters,
    valueRange: { min: target - tolerance, max: target + tolerance },
  });
}
async function buildFactTable(
  id,
  target,
  tolerance = 50000000,
  accession,
  options = {},
) {
  const result = await searchFactsByValue(
    id,
    target,
    tolerance,
    accession,
    options.filters,
  );
  return makeTable(result, target, tolerance, options);
}
async function timeSeriesDimensionalAnalysis(id, options = {}) {
  const { cik, recentFilings } = await getCompanySubmissions(id);
  const settings = {
    concept: 'RevenueFromContractWithCustomerExcludingAssessedTax',
    periods: 4,
    minValue: 100000000,
    includeGeography: true,
    showGrowthRates: true,
    unit: 'USD',
    ...options,
  };
  const table = [],
    warnings = [],
    seen = new Set();
  const filings = recentFilings
    .filter((f) => ['10-Q', '10-K'].includes(f.form) && f.reportDate)
    .sort((a, b) => b.reportDate.localeCompare(a.reportDate));
  for (const filing of filings) {
    if (seen.has(filing.reportDate)) continue;
    if (seen.size >= settings.periods) break;
    seen.add(filing.reportDate);
    const parsed = await loadFiling(cik, filing);
    warnings.push(...parsed.warnings);
    const facts = quarterlyFacts(parsed, filing, settings);
    if (!facts.length)
      warnings.push(
        `No matching quarter or instant facts for ${filing.reportDate}`,
      );
    if (parsed.skippedFacts)
      warnings.push(
        `Skipped ${parsed.skippedFacts} unsupported or unresolved facts in ${filing.accessionNumber}`,
      );
    table.push(...facts);
  }
  return { ...makeSeries(cik, table, settings), warnings };
}
module.exports = {
  getCompanyCik,
  searchCompanies,
  getCompanySubmissions,
  getCompanyFacts,
  getCompanyConcept,
  getFramesData,
  filterFilings,
  getDimensionalFacts,
  searchFactsByValue,
  buildFactTable,
  timeSeriesDimensionalAnalysis,
};
