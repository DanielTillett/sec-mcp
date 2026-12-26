// Offline SEC-shaped responses. Reject every unexpected URL.
const axios = require('axios');
const assert = require('node:assert/strict');
const cik = '0000000123';
const accessions = [
  '0000000123-25-000002',
  '0000000123-25-000001',
  '0000000123-24-000099',
];
const recent = {
  accessionNumber: accessions,
  form: ['10-Q', '10-K', '10-Q'],
  reportDate: ['2025-03-31', '2024-12-31', '2024-09-30'],
  filingDate: ['2025-05-01', '2025-02-01', '2024-11-01'],
  primaryDocument: ['sample.htm', 'annual.htm', 'previous.htm'],
  isInlineXBRL: [1, 1, 0],
};
const concept = {
  units: {
    USD: [
      {
        val: 135,
        form: '10-K',
        start: '2024-01-01',
        end: '2024-12-31',
        frame: 'CY2024',
        filed: '2025-02-01',
      },
      {
        val: 31,
        form: '10-K',
        start: '2024-10-01',
        end: '2024-12-31',
        filed: '2025-03-01',
      },
    ],
  },
};
function inline(i) {
  const end = recent.reportDate[i],
    start = ['2025-01-01', '2024-10-01'][i];
  function context(id, member, from = start) {
    return `<xbrli:context id="${id}"><xbrli:entity><xbrli:identifier>${cik}</xbrli:identifier>
 ${member ? `<xbrli:segment><xbrldi:explicitMember dimension="srt:StatementGeographicalAxis">co:${member}Member</xbrldi:explicitMember></xbrli:segment>` : ''}</xbrli:entity>
 <xbrli:period><xbrli:startDate>${from}</xbrli:startDate><xbrli:endDate>${end}</xbrli:endDate></xbrli:period></xbrli:context>`;
  }
  function fact(id, value, attrs = '', name = 'Revenues', unit = 'money') {
    return `<ix:nonFraction contextRef="${id}" name="us-gaap:${name}" unitRef="${unit}" decimals="-6" scale="6" ${attrs}><span>${value}</span></ix:nonFraction>`;
  }
  return `<html xmlns:ix="http://www.xbrl.org/2013/inlineXBRL"><body>
 <xbrli:unit id="money"><xbrli:measure>iso4217:USD</xbrli:measure></xbrli:unit>
 ${context('world')}${context('us', 'US')}${context('other', 'NonUS')}${context('annual', null, '2024-01-01')}
 ${fact('world', i ? '1,000' : '1,200', 'format="ixt:num-dot-decimal"')}${fact('us', i ? 600 : 700)}${fact('other', i ? 400 : 500)}
 ${fact('annual', 4000)}${fact('us', 0, '', 'Cost')}${fact('us', 0, '', 'Shares', 'shares')}${fact('us', 23, 'sign="-"', 'Loss')}${fact('us', 1, 'xsi:nil="true"')}
 </body></html>`;
}
const instance = `<xbrli:xbrl><xbrli:context id="c1"><xbrli:entity><xbrli:identifier>123</xbrli:identifier></xbrli:entity>
 <xbrli:period><xbrli:instant>2024-09-30</xbrli:instant></xbrli:period>
 <xbrli:scenario><xbrldi:typedMember dimension="co:ProductAxis"><co:Product>Series A</co:Product></xbrldi:typedMember></xbrli:scenario></xbrli:context>
 <us-gaap:Assets contextRef="c1" decimals="-6" unitRef="USD">825000000</us-gaap:Assets></xbrli:xbrl>`;
const submissions = {
  cik,
  name: 'Example Inc',
  sic: '2834',
  fiscalYearEnd: '1231',
  filings: { recent, files: [] },
};
const data = 'https://data.sec.gov',
  archive = 'https://www.sec.gov/Archives/edgar/data/123/';
const routes = {
  'https://www.sec.gov/files/company_tickers.json': {
    0: { cik_str: 98, ticker: 'XX', title: 'ABC Partners' },
    1: { cik_str: 123, ticker: 'ABC', title: 'Example Inc' },
  },
  [`${data}/submissions/CIK${cik}.json`]: submissions,
  [`${data}/api/xbrl/companyfacts/CIK${cik}.json`]: {
    cik: 123,
    entityName: 'Example Inc',
    facts: { 'us-gaap': { Revenues: concept } },
  },
  [`${data}/api/xbrl/companyconcept/CIK${cik}/us-gaap/Revenues.json`]: {
    ...concept,
    tag: 'Revenues',
  },
  [`${data}/api/xbrl/frames/us-gaap/Assets/USD/CY2024Q4I.json`]: {
    data: [{ cik: 123, val: 7, end: '2024-12-31' }],
  },
  [archive + '000000012325000002/index.json']: {
    directory: { item: [{ name: 'sample.htm' }] },
  },
  [archive + '000000012325000001/index.json']: {
    directory: { item: [{ name: 'annual.htm' }] },
  },
  [archive + '000000012325000002/sample.htm']: inline(0),
  [archive + '000000012325000001/annual.htm']: inline(1),
  [archive + '000000012324000099/index.json']: {
    directory: {
      item: [
        { name: 'defnref.xml' },
        { name: 'old_cal.xml' },
        { name: 'old.xml' },
      ],
    },
  },
  [archive + '000000012324000099/old.xml']: instance,
};
axios.defaults.adapter = async (config) => {
  const url = config.url;
  assert.equal(config.headers.get('User-Agent'), 'fixture-only');
  if (url.endsWith('/CIK0000000403.json'))
    throw Object.assign(new Error('forbidden'), { response: { status: 403 } });
  if (url.endsWith('/CIK0000000429.json'))
    throw Object.assign(new Error('limited'), { response: { status: 429 } });
  if (url.endsWith('/CIK0000000500.json'))
    return { data: '<html>Not EDGAR</html>', config };
  assert.ok(Object.hasOwn(routes, url), url);
  return { data: routes[url], config, status: 200, headers: {} };
};
