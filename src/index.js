#!/usr/bin/env node
const { calls } = require('./call-scope.js');
const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
const {
  StdioServerTransport,
} = require('@modelcontextprotocol/sdk/server/stdio.js');
const {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} = require('@modelcontextprotocol/sdk/types.js');
const {
  AjvJsonSchemaValidator,
} = require('@modelcontextprotocol/sdk/validation/ajv');
const api = require('./edgar-api');
const server = new Server(
  { name: 'sec-mcp-server', version: '0.1.0' },
  { capabilities: { tools: {} } },
);
const string = { type: 'string', pattern: '\\S', maxLength: 256 };
const code = { type: 'string', pattern: '^[a-zA-Z][a-zA-Z0-9_.-]{0,159}$' };
const number = { type: 'number' },
  boolean = { type: 'boolean' };
const positive = { type: 'integer', minimum: 1 };
const date = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' };
const object = (properties, required = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});
const dimensions = {
  type: 'object',
  additionalProperties: string,
  description:
    'Axis name or geography, segment, subsegment mapped to a member.',
};
const filters = object({
  concept: string,
  formType: string,
  dimensions,
  unit: string,
});
const properties = {
  query: string,
  ticker: string,
  cik_or_ticker: {
    ...string,
    description: 'SEC CIK (up to ten digits) or exchange ticker',
  },
  taxonomy: code,
  tag: code,
  unit: { ...code, description: 'Frame unit, e.g. USD or USD-per-shares' },
  frame: { type: 'string', pattern: '^CY\\d{4}(?:Q[1-4]I?)?$' },
  filings: {
    type: 'array',
    items: {
      type: 'object',
      properties: { form: string, filingDate: date },
      required: ['form', 'filingDate'],
    },
  },
  form_type: string,
  start_date: date,
  end_date: date,
  limit: positive,
  accession_number: { type: 'string', pattern: '^\\d{10}-\\d{2}-\\d{6}$' },
  search_criteria: object({
    concept: string,
    unit: string,
    dimensions,
    value: {
      anyOf: [
        number,
        { type: 'string', pattern: '^[+-]?(?:\\d+\\.?\\d*|\\.\\d+)$' },
      ],
    },
    valueRange: object({ min: number, max: number }),
  }),
  target_value: number,
  tolerance: {
    type: 'number',
    minimum: 0,
    description:
      'Absolute tolerance. Default 50000000. Set 0 for exact matches.',
  },
  filters,
  options: object({
    maxRows: positive,
    showDimensions: boolean,
    sortBy: { enum: ['value', 'deviation', 'concept'] },
    filters,
  }),
  time_series_options: object({
    concept: string,
    unit: string,
    subsegment: string,
    periods: { ...positive, maximum: 20 },
    minValue: number,
    includeGeography: boolean,
    showGrowthRates: boolean,
    sortBy: { enum: ['period', 'value', 'geography'] },
  }),
};
const company = 'cik_or_ticker';
const methods = {
  search_companies: [['query'], [], (a) => api.searchCompanies(a.query)],
  get_company_cik: [
    ['ticker'],
    [],
    async (a) => {
      const ticker = a.ticker.trim().toUpperCase(),
        cik = await api.getCompanyCik(ticker);
      return {
        ticker,
        cik,
        found: cik !== null,
        source: 'SEC EDGAR Company Tickers',
      };
    },
  ],
  get_company_submissions: [
    [company],
    [],
    (a) => api.getCompanySubmissions(a[company]),
  ],
  get_company_facts: [[company], [], (a) => api.getCompanyFacts(a[company])],
  get_company_concept: [
    [company, 'taxonomy', 'tag'],
    [],
    (a) => api.getCompanyConcept(a[company], a.taxonomy, a.tag),
  ],
  get_frames_data: [
    ['taxonomy', 'tag', 'unit', 'frame'],
    [],
    (a) => api.getFramesData(a.taxonomy, a.tag, a.unit, a.frame),
  ],
  filter_filings: [
    ['filings'],
    ['form_type', 'start_date', 'end_date', 'limit'],
    (a) => {
      const filters = {
        formType: a.form_type,
        startDate: a.start_date,
        endDate: a.end_date,
        limit: a.limit,
      };
      const filings = api.filterFilings(a.filings, filters);
      return {
        originalCount: a.filings.length,
        filteredCount: filings.length,
        filters,
        filings,
        source: 'SEC EDGAR Filings Filter',
      };
    },
  ],
  get_dimensional_facts: [
    [company, 'accession_number', 'search_criteria'],
    [],
    (a) =>
      api.getDimensionalFacts(
        a[company],
        a.accession_number,
        a.search_criteria,
      ),
  ],
  search_facts_by_value: [
    [company, 'target_value'],
    ['tolerance', 'accession_number', 'filters'],
    (a) =>
      api.searchFactsByValue(
        a[company],
        a.target_value,
        a.tolerance,
        a.accession_number,
        a.filters,
      ),
  ],
  build_fact_table: [
    [company, 'target_value'],
    ['tolerance', 'accession_number', 'options'],
    (a) =>
      api.buildFactTable(
        a[company],
        a.target_value,
        a.tolerance,
        a.accession_number,
        a.options,
      ),
  ],
  time_series_dimensional_analysis: [
    [company],
    ['time_series_options'],
    (a) => api.timeSeriesDimensionalAnalysis(a[company], a.time_series_options),
  ],
};
const tool = {
  name: 'sec-edgar',
  description:
    'SEC company search, filings and XBRL. Value searches default to USD in the latest 10-Q. Required arguments by method: ' +
    Object.entries(methods)
      .map(([name, [keys]]) => `${name}(${keys.join(', ')})`)
      .join(', '),
  inputSchema: object(
    { method: { type: 'string', enum: Object.keys(methods) }, ...properties },
    ['method'],
  ),
};
const validate = new AjvJsonSchemaValidator().getValidator(tool.inputSchema);
function checkInputs(args) {
  const check = validate(args);
  if (!check.valid) throw new Error(check.errorMessage);
  const [required, optional, invoke] = methods[args.method];
  for (const name of required)
    if (args[name] === undefined)
      throw new Error(`${name} required for ${args.method}`);
  for (const name of Object.keys(args))
    if (!['method', ...required, ...optional].includes(name))
      throw new Error(`Unexpected ${name} for ${args.method}`);
  for (const value of [
    args.start_date,
    args.end_date,
    ...(args.filings || []).map((f) => f.filingDate),
  ]) {
    if (
      value &&
      (!Number.isFinite(Date.parse(value)) ||
        new Date(value).toISOString().slice(0, 10) !== value)
    )
      throw new Error('Invalid calendar date');
  }
  if (args.start_date > args.end_date)
    throw new Error('start_date must not follow end_date');
  const range = args.search_criteria?.valueRange;
  if (range?.min > range?.max) throw new Error('Invalid value range');
  return invoke;
}
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [tool],
}));
server.setRequestHandler(CallToolRequestSchema, async ({ params }, extra) => calls.run(extra.signal, async () => {
  try {
    if (params.name !== tool.name) throw new Error('Unknown SEC tool');
    const args = params.arguments ?? {};
    const invoke = checkInputs(args);
    return {
      content: [{ type: 'text', text: JSON.stringify(await invoke(args)) }],
    };
  } catch (error) {
    return {
      isError: true,
      content: [
        { type: 'text', text: JSON.stringify({ error: error.message }) },
      ],
    };
  }
}));
server.connect(new StdioServerTransport()).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
