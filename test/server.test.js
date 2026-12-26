const assert = require('node:assert/strict');
const { test, before, after } = require('node:test');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const {
  StdioClientTransport,
} = require('@modelcontextprotocol/sdk/client/stdio.js');
const tool = 'sec-edgar';
async function connect(env) {
  const session = new Client({ name: 'test', version: '1' });
  await session.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ['--require', './fixtures/api.js', 'build/index.js'],
      env,
    }),
  );
  return session;
}
let client;
before(async () => {
  client = await connect({ SEC_USER_AGENT: 'fixture-only' });
});
after(() => client?.close());
async function call(method, args = {}, failure = false) {
  const result = await client.callTool({
    name: tool,
    arguments: { method, ...args },
  });
  const data = JSON.parse(result.content[0].text);
  assert.equal(!!result.isError, failure, data.error);
  return data;
}
const company = { cik_or_ticker: '123' },
  accession_number = '0000000123-25-000002';
test('compiled server exposes one tool and eleven methods', async () => {
  const { tools } = await client.listTools();
  assert.deepEqual(
    tools.map((t) => t.name),
    [tool],
  );
  assert.equal(tools[0].inputSchema.properties.method.enum.length, 11);
});
test('ranks exact tickers first and distinguishes misses from failures', async () => {
  assert.equal(
    (await call('search_companies', { query: 'abc' })).companies[0].ticker,
    'ABC',
  );
  assert.equal(
    (await call('get_company_cik', { ticker: ' abc ' })).cik,
    '0000000123',
  );
  assert.equal(
    (await call('get_company_cik', { ticker: 'other' })).found,
    false,
  );
});
test('submissions from ticker and exact, inclusive form filters', async () => {
  const { recentFilings } = await call('get_company_submissions', {
    cik_or_ticker: 'ABC',
  });
  assert.equal(recentFilings[0].accessionNumber, accession_number);
  const { filings } = await call('filter_filings', {
    filings: [{ form: '10-Q/A', filingDate: '2025-05-01' }, ...recentFilings],
    form_type: '10-q',
    start_date: '2025-05-01',
    end_date: '2025-05-01',
    limit: 1,
  });
  assert.deepEqual(filings, [recentFilings[0]]);
});
test('preserves duration and frame metadata across SEC APIs', async () => {
  const facts = await call('get_company_facts', company);
  const concept = await call('get_company_concept', {
    ...company,
    taxonomy: 'us-gaap',
    tag: 'Revenues',
  });
  assert.deepEqual(facts.facts['us-gaap'].Revenues.units, concept.units);
  assert.equal(concept.units.USD[0].start, '2024-01-01');
  assert.equal(concept.units.USD[0].frame, 'CY2024');
  assert.equal(
    (
      await call('get_frames_data', {
        taxonomy: 'us-gaap',
        tag: 'Assets',
        unit: 'USD',
        frame: 'CY2024Q4I',
      })
    ).companies[0].val,
    7,
  );
});
test('zero is a valid target and zero tolerance excludes near misses and shares', async () => {
  const result = await call('search_facts_by_value', {
    ...company,
    target_value: 0,
    tolerance: 0,
  });
  assert.deepEqual(
    result.matchingFacts.map((f) => f.concept),
    ['Cost'],
  );
  assert.equal(result.totalContexts, 4);
});
test('inline sign, scale, exact member and target selection', async () => {
  const { matchingFacts } = await call('get_dimensional_facts', {
    ...company,
    accession_number,
    search_criteria: {
      dimensions: { geography: 'US' },
      concept: 'Loss',
      value: '-23000000',
    },
  });
  assert.equal(matchingFacts.length, 1);
  assert.equal(matchingFacts[0].periodEnd, '2025-03-31');
  assert.equal(matchingFacts[0].unit, 'USD');
});
test('separate XML instance retains decimals, typed members and instant', async () => {
  const { matchingFacts } = await call('get_dimensional_facts', {
    ...company,
    accession_number: '0000000123-24-000099',
    search_criteria: { dimensions: { 'co:ProductAxis': 'Series A' } },
  });
  assert.equal(matchingFacts[0].value, 825000000);
  assert.equal(matchingFacts[0].fullTag, 'us-gaap:Assets');
  assert.equal(matchingFacts[0].periodType, 'instant');
});
test('table selects requested form, then sorts, limits and honours hidden dimensions', async () => {
  const { table, summary } = await call('build_fact_table', {
    ...company,
    target_value: 400000000,
    tolerance: 700000000,
    options: {
      maxRows: 1,
      sortBy: 'value',
      showDimensions: false,
      filters: { formType: '10-K', concept: 'Revenues' },
    },
  });
  assert.equal(summary.totalFacts, 3);
  assert.equal(summary.exactMatches, 1);
  assert.equal(table[0].value, 1e9);
  assert.equal(table[0].rowNumber, 1);
  assert.equal(table[0].dimensions, undefined);
});
test('report periods cross year boundary without including annual totals or mixing geography', async () => {
  const result = await call('time_series_dimensional_analysis', {
    ...company,
    time_series_options: { periods: 2, concept: 'Revenues' },
  });
  assert.deepEqual(result.periods, ['Q1 2025', 'Q4 2024']);
  assert.equal(result.table.length, 6);
  assert.equal(
    result.analysis.growthRates['Q1 2025_vs_Q4 2024'].International.growthRate,
    25,
  );
  assert.equal(
    result.analysis.growthRates['Q1 2025_vs_Q4 2024'].Worldwide.growthRate,
    20,
  );
});
test('no fabricated fallback for unmatched facts', async () => {
  const result = await call('time_series_dimensional_analysis', {
    ...company,
    time_series_options: { periods: 1, concept: 'Missing' },
  });
  assert.deepEqual(result.table, []);
  assert.ok(result.warnings.some((w) => w.includes('No matching quarter')));
  await call(
    'build_fact_table',
    { ...company, target_value: 0, accession_number: '0000000123-24-000003' },
    true,
  );
});
test('rejects invalid parameters, ranges, calendar dates and typos', async () => {
  for (const [method, args] of [
    ['get_company_cik', { ticker: ' ' }],
    ['get_company_facts', { ticker: 'ABC' }],
    ['get_company_facts', { ...company, limit: 1 }],
    [
      'get_company_concept',
      { ...company, taxonomy: 'us-gaap', tag: '../Assets' },
    ],
    ['filter_filings', { filings: [], start_date: '2025-02-29' }],
    ['filter_filings', { filings: [], limit: 0 }],
    [
      'get_dimensional_facts',
      {
        ...company,
        accession_number,
        search_criteria: { valueRange: { min: 2, max: 1 } },
      },
    ],
    [
      'time_series_dimensional_analysis',
      { ...company, time_series_options: { periods: 1.5 } },
    ],
    ['search_facts_by_value', { ...company, target_value: 0, tolerance: -1 }],
  ])
    assert.ok((await call(method, args, true)).error);
});
test('SEC access limits and non-JSON responses surface as tool errors', async () => {
  for (const code of ['403', '429', '500']) {
    const { error } = await call(
      'get_company_submissions',
      { cik_or_ticker: code },
      true,
    );
    assert.ok(error.includes(code === '500' ? 'invalid response' : code));
    assert.ok(!error.includes('fixture-only'));
  }
});
