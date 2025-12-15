# European Clinical Trials MCP Server - Research & Feasibility Analysis

**Research Date**: December 12, 2025
**Objective**: Design an MCP server for European clinical trials similar to the existing ClinicalTrials.gov MCP server

---

## Executive Summary

After comprehensive research, **an EU Clinical Trials MCP server is feasible but faces significant technical challenges** due to the absence of official public APIs. The project would require web scraping approaches similar to how we access EU financial filings, rather than clean REST API integration like ClinicalTrials.gov.

**Recommended Approach**: Build a hybrid MCP server that combines:
1. Web scraping for CTIS (Clinical Trials Information System)
2. Web scraping for EU-CTR (EU Clinical Trials Register - legacy data)
3. Optional integration with WHO ICTRP data exports
4. Optional integration with national registries (ISRCTN, DRKS)

---

## 1. European Clinical Trials Data Sources

### 1.1 Primary EU Registries

#### **CTIS - Clinical Trials Information System** ⭐ PRIMARY
- **URL**: https://euclinicaltrials.eu/
- **Authority**: European Medicines Agency (EMA)
- **Status**: **Active** - Primary registry as of January 31, 2022
- **Coverage**: All new EU/EEA clinical trials from Jan 31, 2022 onwards
- **Data Scope**:
  - Protocol information (design, phase, population)
  - Trial status and timeline
  - Geographic coverage (member states)
  - Sponsor information
  - Results data (when available)
  - Documents (protocols, informed consent, etc.)

**Key Milestone**: CTIS launched clinical trial map in March 2025 as part of ACT EU initiative

**API Status**: ❌ **NO PUBLIC API**
- Web interface only for public access
- Secured API exists for EU member state authorities only
- Requires EMA account for authority workspace access
- No documented REST API for programmatic public access

**Data Access Methods**:
1. **Web Scraping**: Primary method for automated access
2. **Manual Export**: Individual trial downloads (varies by page structure)
3. **Third-Party Tools**:
   - `euclinicaltrials.py` (Python) - ARCHIVED August 2024 ⚠️
   - `ctrdata` (R package) - ACTIVE, supports CTIS since March 2023 ✅

#### **EU-CTR - EU Clinical Trials Register** (Legacy)
- **URL**: https://www.clinicaltrialsregister.eu/
- **Authority**: European Medicines Agency (EMA)
- **Status**: **Legacy** - Covers trials from May 1, 2004 to January 30, 2025
- **Coverage**: ~44,365 clinical trials with EudraCT numbers
  - 7,389 pediatric trials
  - 18,700 historical pediatric entries

**Important**: As of January 31, 2025, no new trials can be conducted under the old Directive. All ongoing trials should have transitioned to CTR/CTIS.

**API Status**: ❌ **NO PUBLIC API**

**Data Access Methods**:
1. **CSV Batch Export**: Records can be downloaded in batch as CSV
2. **Individual Downloads**: ZIP files with complete trial data
3. **Third-Party Tools**: `ctrdata` R package supports EU-CTR ✅

**Search Capabilities**:
- Free-text search (condition, drug name, sponsor)
- Filters: Country, Age Range, Phase, Status, Gender, Date Range
- Rare Disease and Orphan Designation tracking
- Results availability filter

#### **EudraCT Database**
- **URL**: https://eudract.ema.europa.eu/
- **Authority**: European Medicines Agency (EMA)
- **Status**: **Historical** - Backend database for EU-CTR
- **Coverage**: Interventional clinical trials May 2004 - January 2025

**API Status**: ❌ **NO PUBLIC API**
- Primarily submission system for sponsors
- Public data accessible via EU-CTR interface

---

### 1.2 International & WHO Registries

#### **WHO ICTRP - International Clinical Trials Registry Platform**
- **URL**: https://trialsearch.who.int/
- **Authority**: World Health Organization
- **Coverage**: Global aggregation including EU trials
- **EU Connection**: CTIS designated as WHO primary registry (includes CTIS data)

**API Status**: ⚠️ **LIMITED/SUSPENDED**
- Crawling service currently unavailable (as of 2025)
- Data access via SharePoint folder download (request required)
- CSV and XML export available for approved requesters

**Data Format**: CSV, XML

---

### 1.3 National Clinical Trial Registries

#### **ISRCTN - UK Registry** 🇬🇧
- **URL**: https://www.isrctn.com/
- **Authority**: BioMed Central / Springer Nature
- **Coverage**: UK clinical research studies (interventional & observational)
- **WHO Status**: Primary registry in ICTRP network

**API Status**: ❌ **NO PUBLIC API DOCUMENTED**
- All records freely accessible via web search
- No developer documentation found

#### **DRKS - German Clinical Trials Register** 🇩🇪
- **URL**: https://drks.de/
- **Authority**: BfArM (Federal Institute for Drugs and Medical Devices)
- **Coverage**: 19,000+ studies, ~2,000 added annually
- **Languages**: German and English
- **WHO Status**: Primary registry in ICTRP network

**API Status**: ❌ **NO PUBLIC API DOCUMENTED**
- Free, open access online register
- Web-based search interface

#### **France - ANSM** 🇫🇷
- **Authority**: Agence Nationale de Sécurité du Médicament
- French trials typically registered in EU-CTR/CTIS
- No specific API documented

---

### 1.4 Third-Party APIs

#### **API Store - Apitalks**
- **URL**: https://api.store/eu-institutions-api/european-medicines-agency-api/
- **Provider**: Apitalks (third-party commercial service)
- **Status**: Free currently (company-funded)
- **Coverage**: European Union Clinical Trials Register data
- **Last Update**: December 2018 (⚠️ may be outdated)

**Issue**: No technical documentation available publicly
- No endpoints listed
- No response schema
- Requires "early access" request to Apitalks

---

## 2. Comparison with ClinicalTrials.gov

### ClinicalTrials.gov (US) ✅

| Feature | ClinicalTrials.gov | EU CTIS/EU-CTR |
|---------|-------------------|----------------|
| **Official REST API** | ✅ Yes (v2.0) | ❌ No (public) |
| **Data Format** | JSON, CSV | Web only, CSV export |
| **Base URL** | `https://clinicaltrials.gov/api/v2/` | N/A |
| **Authentication** | None required | N/A |
| **Rate Limits** | ~50 req/min/IP | N/A |
| **Documentation** | OpenAPI 3.0 spec | None |
| **Update Frequency** | Daily | Real-time (web) |
| **Coverage** | 500,000+ trials worldwide | 44K+ EU-CTR + CTIS trials |
| **Historical Data** | 2000+ | EU: 2004+ |
| **Programmatic Access** | Native REST API | Web scraping only |

### ClinicalTrials.gov API v2 Capabilities

**Endpoints**:
- `GET /api/v2/studies` - Search trials
- `GET /api/v2/studies/{nctId}` - Get specific study

**Search Parameters**:
- `query.cond` - Condition/disease
- `query.term` - General search
- `query.intr` - Intervention
- `query.locn` - Location
- `filter.overallStatus` - Status (Recruiting, Completed, etc.)
- `filter.phase` - Study phase
- `pageSize`, `pageToken` - Pagination

**Response Fields**:
- Protocol section (identification, status, description, design, arms, outcomes)
- Results section (participant flow, baseline, outcome measures)
- Document section (study documents)
- Derived section (computed fields)

**Key Advantages**:
- Clean, well-documented REST API
- No scraping required
- Stable data structure
- Fast, reliable access
- No authentication barriers

---

## 3. Data Structure Analysis

### CTIS Data Fields (from web interface analysis)

Based on `ctrdata` package documentation and web scraping tools:

**Trial Identification**:
- EU CT Number (unique identifier)
- Trial title
- Sponsor name and details
- Member states concerned

**Protocol Information**:
- Study design
- Phase
- Population characteristics (age, gender)
- Condition/disease
- Interventions
- Primary/secondary outcomes

**Status Information**:
- Overall status
- Recruitment status by country
- Start/end dates
- Trial timeline

**Results** (when available):
- Outcome measures
- Statistical analyses
- Safety data

**Documents**:
- Protocol
- Statistical analysis plan
- Informed consent forms
- Other supporting documents

### EU-CTR Data Fields

**Search Filters Available**:
- Country (EU/EEA member states)
- Age Range (Newborn, Infant, Child, Adolescent, Adult, Elderly, In-Utero)
- Phase (I, II, III, IV)
- Status (Completed, Ongoing, Suspended, Prematurely Ended, etc.)
- Gender (Both, Female Only, Male Only)
- Date Range
- Rare Disease designation
- Results availability

**Export Format**: CSV, ZIP (individual trials)

---

## 4. Technical Implementation Options

### Option 1: Web Scraping Approach (Recommended) ⭐

**Similar to**: EU Filings MCP, Asia Filings MCP

**Architecture**:
```
EU Trials MCP Server
├── CTIS Scraper
│   ├── Search function (by condition, sponsor, country, etc.)
│   ├── Trial detail retrieval
│   ├── Document download
│   └── Results extraction
├── EU-CTR Scraper (legacy data)
│   ├── Advanced search with filters
│   ├── CSV batch export
│   └── Individual trial data
├── Data Parser
│   ├── HTML/XML parsing (Cheerio/jsdom)
│   ├── CSV parsing
│   └── Data normalization
└── MCP Interface
    ├── search_trials
    ├── get_trial_details
    ├── filter_trials
    ├── get_documents
    └── get_results
```

**Technology Stack**:
- **Language**: Node.js (TypeScript)
- **HTTP Client**: axios
- **Parsing**: cheerio (HTML), csv-parse (CSV)
- **MCP SDK**: @modelcontextprotocol/sdk

**Advantages**:
- Full control over data access
- No API dependencies
- Free to use
- Can access both CTIS and EU-CTR

**Challenges**:
- Fragile (breaks if website structure changes)
- Rate limiting concerns
- Potential legal/ToS issues
- Maintenance overhead

**Mitigation**:
- Implement robust error handling
- Add retry logic with exponential backoff
- Cache responses where appropriate
- Monitor for website changes
- Respect rate limits (conservative pacing)

### Option 2: Hybrid Approach (R Package Integration)

**Use `ctrdata` R package** via child process

**Architecture**:
```
EU Trials MCP Server (Node.js)
└── R Runtime Bridge
    └── ctrdata Package
        ├── CTIS data retrieval
        ├── EU-CTR data retrieval
        ├── ClinicalTrials.gov (bonus)
        └── ISRCTN (bonus)
```

**Advantages**:
- Maintained by active community
- Supports multiple registries
- Built-in database storage (SQLite, PostgreSQL, MongoDB)
- Handles website changes (package updates)

**Challenges**:
- Requires R runtime dependency
- Node.js ↔ R communication overhead
- Complex deployment
- Not pure JavaScript/TypeScript

### Option 3: Third-Party API (Not Recommended)

**Use API Store / Apitalks**

**Issues**:
- No public documentation
- Last updated 2018 (likely outdated)
- Requires "early access" request
- Unknown reliability
- Potential costs in future
- Only covers EU-CTR (not CTIS)

### Option 4: WHO ICTRP Data Exports

**Use WHO SharePoint folder downloads**

**Process**:
1. Request access to WHO ICTRP SharePoint
2. Download CSV/XML exports
3. Parse and load into local database
4. Provide search via MCP

**Advantages**:
- Official WHO data
- Includes EU trials (CTIS is primary registry)
- Structured data format
- No scraping required

**Challenges**:
- Manual download process
- Not real-time (periodic updates)
- Access request required
- Crawling service currently unavailable

---

## 5. Recommended MCP Server Design

### 5.1 Server Name
**`eu-trials-mcp-server`** or **`eu-clinical-trials-mcp`**

### 5.2 Package Information
- **Repository**: `eu-trials-mcp-server`
- **Package**: `@openpharma/eu-trials-mcp`
- **Language**: Node.js (TypeScript)
- **License**: MIT

### 5.3 Core Methods

#### Search & Discovery
1. **`search_trials`**
   - Search CTIS and EU-CTR by keyword, condition, sponsor
   - Parameters: query, country, phase, status, age_group, date_range
   - Returns: Array of trial summaries with EU CT numbers

2. **`search_trials_by_condition`**
   - Specialized search by medical condition
   - Parameters: condition, country_filter, status_filter
   - Returns: Matching trials with relevance ranking

3. **`search_trials_by_sponsor`**
   - Find trials by sponsor organization
   - Parameters: sponsor_name, country, date_range
   - Returns: Sponsor's trial portfolio

4. **`filter_trials`**
   - Advanced filtering with multiple criteria
   - Parameters: filters (phase, country, age, gender, rare_disease, has_results)
   - Returns: Filtered trial list

#### Trial Details
5. **`get_trial_details`**
   - Retrieve complete trial information
   - Parameters: eu_ct_number or trial_id
   - Returns: Full trial protocol, status, outcomes

6. **`get_trial_status`**
   - Quick status check for multiple trials
   - Parameters: trial_ids[]
   - Returns: Current status by country

#### Results & Outcomes
7. **`get_trial_results`**
   - Retrieve published results
   - Parameters: eu_ct_number
   - Returns: Outcome measures, statistics, safety data

8. **`search_trials_with_results`**
   - Find trials with published results
   - Parameters: condition, date_range
   - Returns: Trials with results availability

#### Documents
9. **`get_trial_documents`**
   - List available documents
   - Parameters: eu_ct_number
   - Returns: Document metadata (protocol, SAP, ICF, etc.)

10. **`download_trial_document`**
    - Download specific document
    - Parameters: eu_ct_number, document_type
    - Returns: Document content or URL

#### Geographic & Demographics
11. **`get_trials_by_country`**
    - Trials by EU/EEA member state
    - Parameters: country_code, status
    - Returns: Country-specific trial list

12. **`get_pediatric_trials`**
    - Search pediatric studies
    - Parameters: age_group, condition
    - Returns: Pediatric trial information

#### Utilities
13. **`get_trial_timeline`**
    - Extract key dates and milestones
    - Parameters: eu_ct_number
    - Returns: Timeline with start, end, interim dates

14. **`compare_trials`**
    - Compare multiple trials side-by-side
    - Parameters: trial_ids[]
    - Returns: Comparison table (phase, status, design, etc.)

### 5.4 Data Coverage

**Primary Sources**:
- CTIS: Trials from Jan 31, 2022 onwards (~6,700+ as of Oct 2024)
- EU-CTR: Historical trials May 2004 - Jan 30, 2025 (~44,365 trials)
- **Total**: ~51,000+ European clinical trials

**Geographic Coverage**:
- All 27 EU member states
- 3 EEA countries (Iceland, Liechtenstein, Norway)

**Trial Types**:
- Interventional clinical trials
- Medicinal products
- Pediatric investigations
- Rare disease studies

### 5.5 Technical Features

**Web Scraping Engine**:
- Axios for HTTP requests
- Cheerio for HTML parsing
- Rate limiting (conservative: 1 request/2 seconds)
- User-Agent rotation
- Error handling and retries

**Data Processing**:
- CSV parsing for EU-CTR batch exports
- HTML extraction for CTIS trial pages
- Data normalization (standardize fields across sources)
- UTF-8 encoding for European characters

**Caching Strategy**:
- Cache trial details (TTL: 24 hours)
- Cache search results (TTL: 1 hour)
- Cache documents (permanent, invalidate on version change)

**Error Handling**:
- Graceful degradation (try CTIS, fallback to EU-CTR)
- Detailed error messages
- Website structure change detection

---

## 6. Implementation Roadmap

### Phase 1: Core Search (EU-CTR)
**Why EU-CTR first?**: More stable, CSV export available, good for proof-of-concept

1. Implement EU-CTR web scraper
2. Parse CSV batch exports
3. Build search_trials method
4. Build get_trial_details method
5. Add basic filtering
6. Testing with real data

**Deliverable**: Working MCP server with EU-CTR search (44K+ trials)

### Phase 2: CTIS Integration
1. Analyze CTIS website structure
2. Implement CTIS scraper (study from euclinicaltrials.py)
3. Parse CTIS trial pages
4. Merge CTIS + EU-CTR data
5. Handle trial transitions (EU-CTR → CTIS)
6. Add CTIS-specific features (trial map data)

**Deliverable**: Unified search across legacy + current EU trials

### Phase 3: Advanced Features
1. Document download support
2. Results data extraction
3. Trial comparison tools
4. Geographic analysis methods
5. Pediatric trial specialization
6. Timeline extraction

**Deliverable**: Feature parity with ClinicalTrials.gov MCP

### Phase 4: Optimization & Reliability
1. Implement robust caching
2. Add monitoring for website changes
3. Performance optimization
4. Comprehensive test suite
5. Documentation and examples
6. CI/CD pipeline

**Deliverable**: Production-ready MCP server

---

## 7. Challenges & Risk Assessment

### High Priority Risks

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Website structure changes break scraper | High | Medium | Monitor changes, automated tests, modular scraper design |
| Rate limiting / IP blocking | High | Medium | Conservative rate limits, respect robots.txt, user-agent headers |
| Legal/ToS concerns | High | Low | Review EMA terms of service, use only public data, no authentication bypass |
| Data quality inconsistencies | Medium | High | Data validation, normalization layer, error handling |
| CTIS Python tool archived | Medium | High | Study implementation, don't depend on it, implement own scraper |

### Medium Priority Risks

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Performance issues (slow scraping) | Medium | High | Implement caching, optimize parsers, parallel requests where safe |
| Unicode/encoding issues | Low | Medium | UTF-8 throughout, test with multilingual trials |
| Document download limitations | Medium | Medium | Graceful degradation, link to web interface as fallback |

---

## 8. Comparison with Existing OpenPharma Servers

### Similar Architecture: EU/Asia Filings Servers

The EU Trials MCP would follow the same pattern as:

**EU Filings MCP** (https://github.com/openpharma-org/eu-filings-mcp-server):
- Web scraping approach (no official API)
- SFTP file downloads for documents
- Advanced XBRL parsing
- Country-specific handling (6 national systems)

**Asia Filings MCP** (https://github.com/openpharma-org/asia-filings-mcp-server):
- Mixed approach (EDINET API exists, DART has some API)
- Web scraping where needed
- Multi-language support (Japanese, Korean)
- XBRL analysis with fact tables

**Key Lesson**: Web scraping is viable for production MCP servers when:
1. No official API exists
2. Data is publicly accessible
3. Rate limiting is respected
4. Robust error handling implemented
5. Maintenance plan in place

### Different from: ClinicalTrials.gov, FDA MCPs

These use clean REST APIs - much simpler implementation but not possible for EU trials.

---

## 9. Legal & Ethical Considerations

### Terms of Service Review

**CTIS/EU-CTR**:
- Public data intended for public access
- No authentication required for public portal
- Check robots.txt and ToS before scraping

**Recommendations**:
1. Review EMA website terms of service
2. Respect robots.txt directives
3. Use public data only (no authentication bypass)
4. Implement conservative rate limiting
5. Provide proper attribution (cite EMA/CTIS as source)
6. Include disclaimer about unofficial/third-party access

### Data Privacy
- All data scraped is already public
- No personal health information (PHI) accessed
- Trial participant data is anonymized in registries

---

## 10. Alternative: Request Official API from EMA

### Advocacy Approach

Before building scraper, could consider:

1. **Contact EMA** - Request public API for CTIS
2. **Justification**:
   - Research community needs programmatic access
   - ClinicalTrials.gov provides excellent API model
   - Enhances transparency and data reuse
   - Reduces server load (API more efficient than scraping)
   - WHO ICTRP precedent (though currently limited)

3. **Timeline**: Likely 6-12+ months if successful

4. **Probability**: Low-Medium (EMA focus has been on web portal)

**Recommendation**: Proceed with scraping approach while monitoring for official API developments.

---

## 11. Estimated Development Effort

### Phase 1: Core EU-CTR Search
- **Effort**: 2-3 weeks
- **Complexity**: Medium
- **Key Tasks**: Web scraping, CSV parsing, search implementation

### Phase 2: CTIS Integration
- **Effort**: 3-4 weeks
- **Complexity**: High
- **Key Tasks**: CTIS scraper, data merging, website structure analysis

### Phase 3: Advanced Features
- **Effort**: 2-3 weeks
- **Complexity**: Medium
- **Key Tasks**: Documents, results, analytics methods

### Phase 4: Polish & Production
- **Effort**: 1-2 weeks
- **Complexity**: Medium
- **Key Tasks**: Testing, documentation, optimization

**Total Estimated Effort**: 8-12 weeks (2-3 months)

---

## 12. Recommendations

### ✅ Proceed with EU Trials MCP Server

**Rationale**:
1. Fills important gap in OpenPharma portfolio
2. Complements existing ClinicalTrials.gov server
3. Provides comprehensive EU clinical trial data access
4. Technically feasible using proven web scraping approach
5. Builds on experience from EU/Asia Filings servers

### 🎯 Recommended Approach

**Primary**: Web scraping with Node.js/TypeScript
- Start with EU-CTR (easier, CSV export)
- Add CTIS support (study euclinicaltrials.py implementation)
- Build robust error handling and monitoring
- Plan for ongoing maintenance

**Fallback**: R package integration if scraping proves too fragile

### 📋 Next Steps

1. **Proof of Concept** (1 week):
   - Build basic EU-CTR scraper
   - Test CSV export parsing
   - Verify data quality
   - Confirm legal/ToS compliance

2. **Architecture Design** (1 week):
   - Finalize method list
   - Design data models
   - Plan scraping strategy
   - Set up project repository

3. **Phase 1 Implementation** (2-3 weeks):
   - Core EU-CTR search
   - Basic MCP methods
   - Testing and validation

4. **Iterate**: Add CTIS, advanced features, optimization

---

## 13. Conclusion

An **EU Clinical Trials MCP Server is feasible and valuable** despite the lack of official APIs. By leveraging web scraping techniques proven in the EU and Asia Filings servers, we can provide researchers and AI agents with programmatic access to ~51,000+ European clinical trials.

**Key Success Factors**:
- Robust web scraping implementation
- Conservative rate limiting
- Comprehensive error handling
- Ongoing monitoring and maintenance
- Clear documentation and attribution

**Expected Value**:
- Complements US-focused ClinicalTrials.gov server
- Enables cross-continental trial analysis
- Supports European pharmaceutical research
- Enhances OpenPharma's global clinical trial coverage

---

## 14. References

### Primary Sources
- CTIS Public Portal: https://euclinicaltrials.eu/
- EU Clinical Trials Register: https://www.clinicaltrialsregister.eu/
- EudraCT: https://eudract.ema.europa.eu/
- WHO ICTRP: https://trialsearch.who.int/

### Technical Resources
- ctrdata R Package: https://github.com/rfhb/ctrdata
- euclinicaltrials.py: https://github.com/JulHeg/euclinicaltrials.py (archived)
- ClinicalTrials.gov API v2: https://clinicaltrials.gov/data-api/api

### National Registries
- ISRCTN (UK): https://www.isrctn.com/
- DRKS (Germany): https://drks.de/
- EMA Services: https://www.ema.europa.eu/

---

**Document Version**: 1.0
**Author**: Claude Code
**Date**: December 12, 2025
