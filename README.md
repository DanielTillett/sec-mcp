# SEC EDGAR MCP server

Find issuers, filings and company facts in EDGAR.

Set `SEC_USER_AGENT` to your organisation and a monitored email address. A denied request does not establish that the issuer has no filings.

## Connect a client

Use Node.js 26 or later. Run these commands in the repository directory.

```sh
npm ci
npm test
```

Replace `/absolute/path/to` with the directory that contains your checkout. Add this entry to your client’s Model Context Protocol (MCP) configuration. The client starts the server over standard input and output.

```json
{
  "mcpServers": {
    "sec": {
      "command": "node",
      "args": [
        "/absolute/path/to/sec-mcp/build/index.js"
      ]
    }
  }
}
```

## Try a request

Select `sec-edgar` in your MCP client. Pass this JSON as the tool arguments.

```json
{
  "method": "get_company_cik",
  "ticker": "AAPL"
}
```

## Use with BioClaw

Set `SEC_MCP_SERVER_PATH` in BioClaw’s `.env` to the absolute path of this checkout. Run `npm run test:sec` from BioClaw to check the [whole suite](https://github.com/DanielTillett/bioclaw/blob/main/docs/servers.md). Prepare the other servers in the suite first.

## Operation reference

The server exposes 1 tool and 11 operations.

### `sec-edgar`

Pass one of these values in `method`. Use `tools/list` to check the input schema. Each row shows the other fields in one example request. A dash means the example used only `method`.

| Method | Example fields |
| --- | --- |
| `search_companies` | `query` |
| `get_company_cik` | `ticker` |
| `get_company_submissions` | `cik_or_ticker` |
| `get_company_facts` | `cik_or_ticker` |
| `get_company_concept` | `cik_or_ticker`, `taxonomy`, `tag` |
| `get_frames_data` | `taxonomy`, `tag`, `unit`, `frame` |
| `filter_filings` | `filings`, `form_type` |
| `get_dimensional_facts` | `accession_number`, `cik_or_ticker`, `search_criteria` |
| `search_facts_by_value` | `cik_or_ticker`, `target_value`, `tolerance` |
| `build_fact_table` | `cik_or_ticker`, `target_value`, `tolerance`, `options` |
| `time_series_dimensional_analysis` | `cik_or_ticker` |

## EDGAR access

Set `SEC_USER_AGENT` to your organisation and a monitored contact email before making live requests. Without this setting the server identifies the public project by URL. The SEC can deny requests. See the [SEC developer guidance](https://www.sec.gov/about/developer-resources) and [EDGAR APIs](https://www.sec.gov/search-filings/edgar-application-programming-interfaces). The server spaces requests across both hosts by at least 120 ms per process. Coordinate other processes and clients to stay within the SEC’s combined fair access limit.

For BioClaw, set `SEC_MCP_SERVER_PATH` to the absolute path of this repository and configure `SEC_USER_AGENT` in BioClaw’s `.env`. Rebuild after changing source files. Run `npm run test:sec` from BioClaw to check the integration.

## Requests

Pass `method` and the corresponding arguments. Responses contain JSON text. A failed request sets `isError` and returns an error message. A ticker absent from the current company list returns `found: false`. Use a known CIK for historical issuers.

| Method | Required arguments | Optional arguments |
| --- | --- | --- |
| `search_companies` | `query` | Returns up to 50 names and tickers in `companies` |
| `get_company_cik` | `ticker` | |
| `get_company_submissions` | `cik_or_ticker` | Returns `recentFilings` and references to older submission files |
| `get_company_facts` | `cik_or_ticker` | Full response can be large |
| `get_company_concept` | `cik_or_ticker`, `taxonomy`, `tag` | |
| `get_frames_data` | `taxonomy`, `tag`, `unit`, `frame` | For example `us-gaap`, `Assets`, `USD`, `CY2024Q4I` |
| `filter_filings` | `filings` from `recentFilings` | Exact `form_type`, inclusive `start_date` and `end_date` in YYYY-MM-DD format, positive `limit` |
| `get_dimensional_facts` | `cik_or_ticker`, `accession_number`, `search_criteria` | |
| `search_facts_by_value` | `cik_or_ticker`, `target_value` | `accession_number`, `tolerance`, `filters` |
| `build_fact_table` | `cik_or_ticker`, `target_value` | `accession_number`, `tolerance`, `options` |
| `time_series_dimensional_analysis` | `cik_or_ticker` | `time_series_options` |

For example, use `{"method":"search_facts_by_value","cik_or_ticker":"JNJ","target_value":0,"tolerance":0,"filters":{"concept":"Revenue"}}` for exact zero revenue matches. The default search uses the latest 10-Q, USD and an absolute tolerance of 50 million.

- `search_criteria` supports a partial `concept` name, `unit`, `value`, `valueRange` with `min` or `max` and `dimensions`. Use an exact axis and member or an alias such as `{"geography":"NonUS"}`.
- `filters` supports `concept`, `formType`, `unit` and `dimensions`. Table `options` supports `filters`, `maxRows`, `showDimensions` and `sortBy` with `deviation`, `value` or `concept`.
- `time_series_options` accepts an exact `concept` (default `RevenueFromContractWithCustomerExcludingAssessedTax`), `subsegment`, `unit` (USD), `minValue` (100 million), `periods` (1–20, default 4), `includeGeography`, `showGrowthRates` and `sortBy` with `period`, `value` or `geography`.

Quarter labels use the nearest calendar quarter end. The exact dates are in `periodEnds`. Repeated labels use those dates for clarity. Each recent 10-Q or 10-K contributes only matching 80–100 day durations or instants ending on that date. An annual report may have no standalone fourth quarter. Inspect `warnings` for gaps. Growth compares adjacent quarters with the same concept, unit and dimensions. The server does not estimate missing segment figures or allocate consolidated amounts.

The parser handles common numeric inline and standalone XML facts. It prefers extracted XML and warns when it must use just the primary inline document. It skips nil facts and counts unsupported transformations or unresolved contexts in `skippedFacts`. Repeated facts use the most precise consistent value. Conflicting values are omitted with a warning. It is not a full XBRL validator. Values use JavaScript numbers. Check original filings for exact precision. Examples in `scripts/` use live data and require network access.
