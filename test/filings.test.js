const { test } = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const {
  parseXbrlInstance,
  loadFiling,
  parseNumericValue,
} = require('../build/xbrl-parser');
const { quarterlyFacts, makeSeries } = require('../build/fact-table-builder');

function instance(end, amount, extra = '') {
  const start = new Date(Date.parse(end) - 90 * 86400000)
    .toISOString()
    .slice(0, 10);
  return `<xbrli:xbrl>
 <xbrli:context id="c"><xbrli:entity><xbrli:identifier>0000000123</xbrli:identifier></xbrli:entity><xbrli:period><xbrli:startDate>${start}</xbrli:startDate><xbrli:endDate>${end}</xbrli:endDate></xbrli:period></xbrli:context>
 <us-gaap:Revenues contextRef="c" decimals="-6" unitRef="USD">${amount}</us-gaap:Revenues>${extra}</xbrli:xbrl>`;
}
const rounded = `<us-gaap:Revenues contextRef="c" decimals="-8" unitRef="USD">1200000000</us-gaap:Revenues>`;
test('prefers the extracted instance over cover-page HTML for filings with exhibits', async (t) => {
  const paths = [];
  t.mock.method(axios, 'get', async (url) => {
    paths.push(url.split('/').pop());
    if (url.endsWith('index.json'))
      return {
        data: {
          directory: {
            item: [
              { name: 'cover.htm' },
              { name: 'exhibit.htm' },
              { name: 'cover_htm.xml' },
            ],
          },
        },
      };
    if (url.endsWith('cover_htm.xml'))
      return { data: instance('2023-12-31', 1234000000, rounded) };
    throw new Error('The cover page alone lacks the financial statements');
  });
  const result = await loadFiling('123', {
    primaryDocument: 'cover.htm',
    isInlineXBRL: 1,
    accessionNumber: '0000000123-24-000002',
  });
  assert.deepEqual(paths, ['index.json', 'cover_htm.xml']);
  assert.equal(result.facts.length, 1);
  assert.equal(result.facts[0].value, 1234000000);
  assert.deepEqual(result.warnings, []);
});
test('reports missing contexts and omits inconsistent duplicates', () => {
  const parsed = parseXbrlInstance(
    instance(
      '2023-12-31',
      900000000,
      rounded +
        '<us-gaap:Assets contextRef="other" unitRef="USD">7</us-gaap:Assets>',
    ),
    '123',
  );
  assert.equal(parsed.skippedFacts, 1);
  assert.equal(parsed.facts.length, 0);
  assert.match(parsed.warnings[0], /Conflicting/);
});
test('quarterly comparisons use distinct report dates across a 52-week year', () => {
  const dates = ['2023-12-31', '2023-10-01', '2023-07-02'];
  const options = { concept: 'Revenues', unit: 'USD', showGrowthRates: true };
  const rows = dates.flatMap((reportDate, i) =>
    quarterlyFacts(
      parseXbrlInstance(
        instance(reportDate, i ? 1000000000 : 1234000000, i ? '' : rounded),
        '123',
      ),
      { reportDate },
      options,
    ),
  );
  const result = makeSeries('123', rows, options);
  assert.deepEqual(result.periodEnds, dates);
  assert.deepEqual(result.periods, ['Q4 2023', 'Q3 2023', 'Q2 2023']);
  assert.equal(result.summary.totalFacts, 3);
  assert.equal(
    result.analysis.growthRates['Q4 2023_vs_Q3 2023'].Worldwide.growthRate,
    23.4,
  );
});
test('inline transformations handle decimal commas and reject unrecognised formats', () => {
  assert.equal(
    parseNumericValue('1.203,45', {
      format: 'ixt:num-comma-decimal',
      scale: 2,
    }),
    120345,
  );
  assert.equal(parseNumericValue('123', { format: 'ixt:unknown' }), null);
  assert.equal(parseNumericValue('—', { format: 'ixt:fixed-zero' }), 0);
});

test('excluded inline annotations never change a reported amount', () => {
  const xml = `<xbrl><context id="C"><entity><identifier>1</identifier></entity>
    <period><instant>2024-01-01</instant></period></context>
    <ix:nonFraction name="ex:Amount" contextRef="C" unitRef="USD">100<ix:exclude>2</ix:exclude></ix:nonFraction>
    <ix:nonFraction name="ex:Other" contextRef="C" unitRef="USD"><span>45</span></ix:nonFraction></xbrl>`;
  for (const tag of ['ix:exclude', 'sup', 'sub', 'ix:footnote']) {
    const parsed = parseXbrlInstance(xml.replaceAll('ix:exclude', tag), 1);
    assert.equal(parsed.skippedFacts, 1);
    assert.deepEqual(parsed.facts.map(fact => fact.value), [45]);
  }
});
