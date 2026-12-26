const { load } = require('cheerio');
const { getText, getJson } = require('./sec-client');

function local(name) {
  return name.split(':').pop();
}
function parseNumericValue(text, attrs = {}) {
  if (/^(true|1)$/i.test(attrs['xsi:nil'])) return null;
  let value = text
    .trim()
    .replace(/[\s\u00a0]/gu, '')
    .replace('−', '-');
  const format = local(attrs.format || '')
    .toLowerCase()
    .replaceAll('-', '');
  if (['zerodash', 'fixedzero', 'numdash'].includes(format)) return 0;
  if (
    format &&
    ![
      'numdotdecimal',
      'numcommadecimal',
      'numdotdecimalin',
      'numcomma',
      'numdot',
      'numcommadot',
      'numdotcomma',
    ].includes(format)
  )
    return null;
  if (['numcommadecimal', 'numcomma', 'numdotcomma'].includes(format))
    value = value.replaceAll('.', '').replace(',', '.');
  else if (format || attrs.name) value = value.replaceAll(',', '');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) return null;
  const [mantissa, exponent = 0] = value.toLowerCase().split('e');
  const scaled = Number(
    `${mantissa}e${Number(exponent) + Number(attrs.scale ?? 0)}`,
  );
  if (!Number.isFinite(scaled)) return null;
  return attrs.sign === '-' ? -Math.abs(scaled) : scaled;
}

// Equivalent contexts can have different ids. Resolve repeated presentations
// before applying value filters so a rounded note cannot become a second fact.
function reconcile(facts) {
  const unique = [],
    warnings = [];
  const groups = Object.groupBy(facts, (fact) =>
    JSON.stringify([
      fact.fullTag,
      fact.unit,
      fact.context.identifier,
      fact.period,
      Object.entries(fact.dimensions).sort(),
    ]),
  );
  const uncertainty = (fact) =>
    /^-?\d+$/.test(fact.decimals) ? 0.5 * 10 ** -Number(fact.decimals) : 0;
  for (const group of Object.values(groups)) {
    const best = group.reduce((a, b) =>
      uncertainty(a) <= uncertainty(b) ? a : b,
    );
    if (
      group.some(
        (f) =>
          Math.abs(f.value - best.value) > uncertainty(f) + uncertainty(best),
      )
    ) {
      warnings.push(
        `Conflicting values for ${best.fullTag} in context ${best.contextRef}. Omitted this fact.`,
      );
      continue;
    }
    unique.push(best);
  }
  return { facts: unique, warnings };
}
function parseXbrlInstance(xml, cik) {
  const $ = load(xml, {
    xml: { lowerCaseTags: false, lowerCaseAttributeNames: true },
  });
  const foreignContexts = new Set();
  const contexts = Object.create(null),
    units = new Map(),
    facts = [];
  const elements = $('*').toArray();
  const names = (node, tag) =>
    $(node)
      .find('*')
      .toArray()
      .filter((n) => local(n.name).toLowerCase() === tag);
  const text = (node, tag) => $(names(node, tag)[0]).text().trim();
  for (const node of elements) {
    const id = node.attribs.id;
    if (!id) continue;
    if (local(node.name).toLowerCase() === 'unit') {
      const measures = names(node, 'measure').map((m) =>
        local($(m).text().trim()),
      );
      if (measures.length) units.set(id, measures.join('/'));
    }
    if (local(node.name).toLowerCase() !== 'context') continue;
    const identifier = text(node, 'identifier');
    if (cik && identifier && Number(identifier) !== Number(cik)) {
      foreignContexts.add(id);
      continue;
    }
    if (cik && !identifier) continue;
    const instant = text(node, 'instant'),
      startDate = text(node, 'startdate'),
      endDate = text(node, 'enddate');
    if (!instant && !(startDate && endDate)) continue;
    const dimensions = Object.fromEntries(
      [...names(node, 'explicitmember'), ...names(node, 'typedmember')].map(
        (m) => [m.attribs.dimension, $(m).text().trim()],
      ),
    );
    contexts[id] = {
      id,
      identifier,
      dimensions,
      period: instant
        ? { type: 'instant', instant }
        : { type: 'duration', startDate, endDate },
    };
  }
  let skippedFacts = 0;
  for (const node of elements) {
    const a = node.attribs;
    const context = contexts[a.contextref];
    if (
      !a.unitref ||
      foreignContexts.has(a.contextref) ||
      /^(true|1)$/i.test(a['xsi:nil'])
    )
      continue;
    if (!context) {
      skippedFacts++;
      continue;
    }
    const inline = local(node.name).toLowerCase() === 'nonfraction';
    if (local(node.name).toLowerCase() === 'fraction') {
      skippedFacts++;
      continue;
    }
    const fullTag = inline ? a.name : node.name;
    // Never concatenate annotations into the reported numeric value.
    const annotated = $(node).find('*').toArray().some((child) =>
      ['exclude', 'sup', 'sub', 'footnote'].includes(local(child.name).toLowerCase()) ||
      (/^ix:/i.test(child.name) && !/^ix:nonfraction$/i.test(child.name)),
    );
    if (annotated) {
      skippedFacts++;
      continue;
    }
    const valueRaw = $(node).text().trim();
    const value = parseNumericValue(valueRaw, a);
    if (!fullTag || value === null) {
      skippedFacts++;
      continue;
    }
    const { period, dimensions } = context;
    facts.push({
      fullTag,
      concept: local(fullTag),
      namespace: fullTag.includes(':') ? fullTag.split(':')[0] : '',
      value,
      valueRaw,
      contextRef: a.contextref,
      unitRef: a.unitref,
      unit: units.get(a.unitref) || a.unitref,
      decimals: a.decimals,
      scale: Number(a.scale ?? 0),
      context,
      period,
      periodType: period.type,
      periodStart: period.startDate || period.instant,
      periodEnd: period.endDate || period.instant,
      dimensions,
    });
  }
  if (!facts.length)
    throw new Error(
      'No usable numeric XBRL facts for the requested company in this filing',
    );
  return { contexts, ...reconcile(facts), skippedFacts };
}

async function loadFiling(cik, filing) {
  const { accessionNumber, primaryDocument } = filing;
  if (!/^\d{10}-\d{2}-\d{6}$/.test(accessionNumber))
    throw new Error('Invalid accession number');
  const base = `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accessionNumber.replaceAll('-', '')}/`;
  const inline =
    Number(filing.isInlineXBRL) === 1 &&
    /^[\w-][\w.-]*\.html?$/i.test(primaryDocument);
  let file = primaryDocument;
  // The extracted instance includes contexts and facts from exhibits.
  if (!file || !/\.xml$/i.test(file)) {
    let index;
    try {
      index = await getJson(base + 'index.json');
    } catch (error) {
      if (!inline || error.status !== 404) throw error;
    }
    const entries = (index?.directory?.item ?? [])
      .map((item) => item.name)
      .filter(
        (name) =>
          /^[\w-][\w.-]*\.xml$/i.test(name) &&
          !/(?:_(?:cal|def|lab|pre|ref)|^(?:filingsummary|metalinks|defnref|r\d+))\.xml$/i.test(
            name,
          ),
      );
    const expected = primaryDocument?.replace(/\.(html?)$/i, '_$1.xml');
    file =
      entries.find((name) => name === expected) ??
      entries.find((name) => /_html?\.xml$/i.test(name)) ??
      (entries.length === 1 ? entries[0] : undefined);
  }
  const read = async (name) => {
    if (!/^[\w-][\w.-]*\.(html?|xml)$/i.test(name))
      throw new Error('Cannot identify the XBRL instance for this filing');
    const xbrlUrl = base + name;
    return { xbrlUrl, ...parseXbrlInstance(await getText(xbrlUrl), cik) };
  };
  if (!inline) return read(file);
  if (file) {
    try {
      return await read(file);
    } catch (error) {
      if (
        error.status !== 404 &&
        !error.message.startsWith('No usable numeric XBRL')
      )
        throw error;
    }
  }
  const parsed = await read(primaryDocument);
  parsed.warnings.push(
    'Only the primary inline document was available. Exhibits may contain additional facts.',
  );
  return parsed;
}

const aliases = {
  geography: /geograph|country|regionaxis/i,
  segment: /businesssegments?axis|^segments?axis$/i,
  subsegment: /subsegment|productorservice|productline/i,
};
function dimension(fact, key) {
  return Object.entries(fact.dimensions).find(([axis]) =>
    Object.hasOwn(aliases, key)
      ? aliases[key].test(local(axis))
      : axis === key || local(axis) === key,
  )?.[1];
}
function findDimensionalFacts({ facts }, criteria = {}) {
  const { concept, value, valueRange, dimensions = {}, unit } = criteria;
  return facts.filter((fact) => {
    if (concept && !fact.fullTag.toLowerCase().includes(concept.toLowerCase()))
      return false;
    if (unit && fact.unit !== unit) return false;
    if (value != null && fact.value !== Number(value)) return false;
    if (fact.value < valueRange?.min || fact.value > valueRange?.max)
      return false;
    return Object.entries(dimensions).every(([axis, member]) => {
      const actual = dimension(fact, axis);
      if (!actual) return false;
      const clean = (s) =>
        local(s)
          .toLowerCase()
          .replace(/member$/, '');
      return member.includes(':')
        ? actual === member
        : clean(actual) === clean(member);
    });
  });
}
module.exports = {
  loadFiling,
  parseXbrlInstance,
  parseNumericValue,
  findDimensionalFacts,
  dimension,
  local,
};
