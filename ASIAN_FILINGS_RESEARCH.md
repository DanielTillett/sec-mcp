# Asian Financial Filings MCP Server - Research & Feasibility Analysis

## Executive Summary

Based on comprehensive research, **Japan (EDINET) and South Korea (DART)** are excellent candidates for MCP server implementation with **free, public APIs** and **XBRL data** comparable to SEC/EU systems. China, Hong Kong, and Singapore face significant API access limitations.

**Recommendation**: Build separate MCP servers for Japan and Korea, similar to our SEC/EU architecture.

---

## 1. Japan - EDINET System ✅ **HIGHLY RECOMMENDED**

### Overview
- **System**: EDINET (Electronic Disclosure for Investors' NETwork)
- **Authority**: Financial Services Agency (FSA) of Japan
- **Launch**: 2008
- **Coverage**: ~5,000 companies + 3,000 investment funds
- **Listed Companies**: 3,971 (2024), primarily on Tokyo Stock Exchange

### API Access: FREE & PUBLIC ✅

#### Registration Process
- **Cost**: FREE
- **Process**:
  1. Access sign-in screen at disclosure.edinet-fsa.go.jp
  2. Sign up with email address
  3. Multi-factor authentication
  4. Receive API key (Subscription-Key parameter)
- **Effective**: August 21, 2023 (previously no key required)

#### API Specifications
- **Version**: API v2 (v1 discontinued April 1, 2024)
- **Base URL**: `https://disclosure.edinet-fsa.go.jp/api/v2/`
- **Key Endpoints**:
  - `/documents.json` - Document listing
  - Document download API (separate endpoint)
- **Authentication**: Subscription-Key header
- **Rate Limits**: Not officially specified
- **Documentation**: Available in Japanese (EDINET API Specification Version 2, July 2024)

### Data Format & Taxonomy

#### XBRL Implementation
- **Taxonomy**: EDINET Taxonomy (J-GAAP based)
- **Standards**: Global Filing Manual (GFM) compliant
- **Format**: Inline XBRL (iXBRL)
- **Coverage**: 65 types of disclosure documents
- **Mandated Since**: Fiscal years starting April 2008+

#### Financial Statements Covered
- Consolidated balance sheets
- Consolidated profit and loss statements
- Consolidated statements of changes in net assets
- Consolidated cash flow statements
- Non-consolidated financial statements

#### Future Development (2027)
- FSA plans "indirect hybrid" approach
- Adoption of ISSB taxonomy with Japan-specific extensions
- 2027 EDINET taxonomy to be published in 2026

### Existing Tools & Libraries

#### Python Libraries
1. **edinet-tools** (GitHub: matthelmer/edinet-tools)
   - Company search (11,000+ companies)
   - Ticker to EDINET code conversion
   - Document download
   - XBRL data extraction
   - Optional LLM integration

2. **xbrr** (GitHub: chakki-works/xbrr)
   - EDINET API integration
   - XBRL document parsing
   - Content extraction

3. **edinet-xbrl** (PyPI)
   - Specialized XBRL parser for EDINET format

### Technical Feasibility: **HIGH** ✅

**Pros**:
- ✅ Free API with simple registration
- ✅ XBRL data in standardized format
- ✅ Large coverage (5,000+ companies)
- ✅ Existing Python libraries to reference
- ✅ Similar architecture to SEC/EU systems
- ✅ Official FSA support and documentation

**Cons**:
- ⚠️ Documentation primarily in Japanese
- ⚠️ Different taxonomy (J-GAAP vs US-GAAP/IFRS)
- ⚠️ Company identifiers use EDINET codes (vs CIK/LEI)
- ⚠️ API v2 relatively new (2024)

### Implementation Complexity: **MEDIUM**

**Similar to EU Server**:
- Company search and lookup
- Filing retrieval
- XBRL parsing (different taxonomy structure)
- Multi-format access (XHTML, JSON, package)

**Additional Challenges**:
- Japanese text handling (UTF-8)
- EDINET code mapping
- J-GAAP taxonomy learning curve
- Potential language barriers in documentation

---

## 2. South Korea - DART System ✅ **HIGHLY RECOMMENDED**

### Overview
- **System**: DART (Data Analysis, Retrieval and Transfer System)
- **Authority**: Financial Supervisory Service (FSS)
- **Coverage**:
  - KOSPI: ~880 companies
  - KOSDAQ: ~1,700 companies
  - KONEX: ~129 companies
  - Total: ~2,700+ listed companies + unlisted entities subject to audit

### API Access: FREE & PUBLIC ✅

#### Registration Process
- **Cost**: FREE
- **Process**: Register at https://engopendart.fss.or.kr/intro/main.do
- **API Key**: Required
- **Rate Limits**: 1,000 requests/minute

#### API Specifications
- **Base URL**: Open DART API
- **Formats**: JSON, XML
- **English Portal**: https://englishdart.fss.or.kr/
- **Data Types**:
  - Original disclosure reports (XML)
  - Main annual report items
  - Major financial accounts
  - Equity reports
  - Quarterly/annual financial statements (XBRL)

### Available Disclosure Types

#### Periodic Disclosures
- Annual reports
- Semi-annual reports
- Quarterly reports

#### Major Issues Reports
- Material management matters
- Transactions with largest shareholders

#### Issuance Disclosures
- Registration statements (equity, debt, derivatives)

#### Equity Disclosures
- Significant stockholdings
- Tender offers
- Proxy solicitations
- Executive trading plans

#### Other Categories
- External audit reports
- Fund disclosures
- Treasury stock transactions
- Merger completion reports
- Shareholder meeting notices

### Data Format & Taxonomy

#### XBRL Implementation
- **Format**: XBRL financial statements available
- **Coverage**: KOSPI, KOSDAQ, KONEX listed companies
- **Standards**: Korean GAAP + IFRS adoption
- **Frequency**: Quarterly and annual

### Existing Tools & Libraries

#### Python Libraries
1. **OpenDartReader** (GitHub: FinanceData/OpenDartReader)
   - Company filing lists by date/ticker
   - Financial statements (balance sheets, income statements)
   - XBRL data retrieval
   - Multi-company comparative queries
   - Major shareholder reporting
   - Event notifications
   - Pandas DataFrame output
   - MIT License

2. **dart-fss** (PyPI)
   - Convenience wrapper for Open DART API
   - Comprehensive documentation
   - Rate limit handling (1000 req/min)

### Technical Feasibility: **HIGH** ✅

**Pros**:
- ✅ Free API with clear registration
- ✅ English documentation and portal
- ✅ XBRL financial statements
- ✅ Good coverage (2,700+ companies)
- ✅ Existing Python libraries to reference
- ✅ 1,000 req/min rate limit (generous)
- ✅ JSON/XML formats
- ✅ Similar to SEC/EU architecture

**Cons**:
- ⚠️ Smaller market than Japan/US/EU
- ⚠️ Korean GAAP taxonomy differences
- ⚠️ Mixed Korean/English content

### Implementation Complexity: **MEDIUM-LOW**

**Similar to EU Server**:
- Company search
- Filing retrieval
- Financial statement access
- XBRL parsing

**Advantages over EDINET**:
- ✅ Better English documentation
- ✅ Clearer API endpoints
- ✅ More mature Python ecosystem
- ✅ Explicit rate limits

---

## 3. China - Mixed Systems ⚠️ **NOT RECOMMENDED**

### Overview
- **Exchanges**: Shanghai Stock Exchange (SSE), Shenzhen Stock Exchange (SZSE)
- **Regulator**: China Securities Regulatory Commission (CSRC)
- **Coverage**: 5,000+ listed companies
- **XBRL Mandate**: Since 2004 (CSRC), 2010 (MOF)

### Major Limitations ❌

#### API Access Issues
- **No Public API**: No readily available public API for XBRL data
- **Anti-Crawler Mechanisms**: Platforms actively block automated access
- **2020 Platform Changes**: Chinese XBRL Information Disclosure Platform underwent major changes
  - Only XBRL briefings disclosed (limited detail)
  - Extension information no longer viewable
  - Significant data gaps and element definition issues

#### Taxonomy Fragmentation
- **Different Taxonomies**: SSE and SZSE use different XBRL taxonomies
- **Dual Regulation**: Both CSRC and MOF enforce separate XBRL regulations
- **Standardization Issues**: Lack of unified approach

#### Data Quality
- High rates of missing data
- Incorrect XBRL element definitions
- Variable extension information across firms

### Technical Feasibility: **LOW** ❌

**Blockers**:
- ❌ No public API available
- ❌ Anti-crawler mechanisms
- ❌ Limited data disclosure post-2020
- ❌ Fragmented taxonomy standards
- ❌ Data quality issues

**Recommendation**: **NOT VIABLE** without commercial data provider

---

## 4. Hong Kong - HKEx ⚠️ **LIMITED VIABILITY**

### Overview
- **Exchange**: Hong Kong Stock Exchange (HKEx)
- **Coverage**: 2,500+ listed companies
- **Regulator**: Securities and Futures Commission (SFC)

### API Availability: PARTIAL ⚠️

#### Available APIs
- **Market Data API**: Historical data, real-time feeds
- **FINI API**: Fast Interface for New Issuance
- **Programmatic Download API**: Interface specification available

#### XBRL Status
- **Limited Information**: Search results don't confirm XBRL API availability
- **FactSet Integration**: FactSet's Global Filings API includes HKEx filings (commercial)

### Data Access
- **HKExnews**: Web portal for listed company information
- **Listed Company Search**: Title search available
- **Filings Portal**: https://www1.hkexnews.hk/

### Technical Feasibility: **MEDIUM** ⚠️

**Pros**:
- ✅ English language market
- ✅ International financial center
- ✅ Some programmatic access available

**Cons**:
- ⚠️ XBRL API not clearly documented
- ⚠️ May require commercial data provider
- ⚠️ Focus on market data over filings

**Recommendation**: **REQUIRES FURTHER INVESTIGATION** - Need to review official HKEx API docs

---

## 5. Singapore - BizFinx/ACRA ⚠️ **NOT SUITABLE FOR PUBLIC MCP**

### Overview
- **Authority**: Accounting and Corporate Regulatory Authority (ACRA)
- **System**: BizFinx
- **XBRL Mandate**: Since 2007 for certain categories
- **Taxonomy**: ACRA Taxonomy (Singapore GAAP)

### API Access: LIMITED TO FILING ENTITIES ❌

#### BizFinx API
- **Purpose**: Filing submission, not public access
- **Users**: Companies and accounting software providers
- **Features**:
  - Upload XBRL instances
  - Validation
  - Acknowledgement
- **Authentication**: OAuth to ACRA API Mall
- **Technology**: RESTful API, Microsoft WebAPI

#### System Architecture (2020 Refresh)
- Portal decommissioned October 1, 2020
- Replaced entirely by API for **filing submission**
- Multi-upload tool for accounting software
- Focus on seamless filing, not public data access

### Technical Feasibility: **LOW FOR PUBLIC ACCESS** ❌

**Blockers**:
- ❌ API designed for filing **submission**, not retrieval
- ❌ No public data access API
- ❌ OAuth authentication for registered filers only
- ❌ Focus on integration with accounting software

**Recommendation**: **NOT VIABLE** - System designed for companies to file, not for public to retrieve

---

## 6. Other Asian Markets - Limited Information

### Taiwan
- **Exchange**: Taiwan Stock Exchange (TWSE)
- **Status**: XBRL implementation unclear
- **Research**: Requires further investigation

### India
- **Exchanges**: BSE (Bombay Stock Exchange), NSE (National Stock Exchange)
- **Status**: Some XBRL adoption
- **API**: NSE has APIs but focus on market data
- **Research**: Requires further investigation

### Thailand, Malaysia, Philippines, Vietnam
- **Status**: Limited XBRL adoption information
- **Research**: Would require market-by-market investigation

---

## Comparison Matrix

| Feature | SEC (US) | EU (ESEF) | Japan (EDINET) | Korea (DART) | China | Hong Kong | Singapore |
|---------|----------|-----------|----------------|--------------|-------|-----------|-----------|
| **Free API** | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | ❌ |
| **XBRL Data** | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ (filing only) |
| **English Docs** | ✅ | ✅ | ⚠️ | ✅ | ❌ | ✅ | ✅ |
| **Company Count** | 10,000+ | 23,000+ | 5,000+ | 2,700+ | 5,000+ | 2,500+ | All SG companies |
| **API Key** | No | No | Yes (free) | Yes (free) | N/A | TBD | Yes (filers only) |
| **Rate Limits** | 10/sec | None | Unspecified | 1000/min | N/A | TBD | N/A |
| **Taxonomy** | US-GAAP | IFRS | J-GAAP | K-GAAP/IFRS | CN-GAAP | HKFRS | SG-GAAP |
| **Identifier** | CIK | LEI | EDINET Code | Corp Code | Stock Code | Stock Code | UEN |
| **Feasibility** | ✅ Done | ✅ Done | ✅ **HIGH** | ✅ **HIGH** | ❌ LOW | ⚠️ MEDIUM | ❌ LOW |

---

## Recommended Implementation Plan

### Phase 1: Japan EDINET MCP Server 🇯🇵

**Priority**: HIGH
**Complexity**: MEDIUM
**Timeline**: 2-3 weeks

#### Core Features
1. **Company Discovery**
   - `search_companies` - Search by name (Japanese/English)
   - `get_company_by_edinet_code` - Lookup by EDINET code
   - `ticker_to_edinet` - Convert stock ticker to EDINET code
   - `get_recent_filings` - Recent disclosure documents

2. **Filing Access**
   - `get_company_filings` - Filing history
   - `get_filing_document` - Download specific filing
   - `get_filing_metadata` - Document details

3. **XBRL Data Extraction**
   - `get_filing_facts` - Extract XBRL financial data
   - `get_financial_statements` - Structured financial statements
   - Parse J-GAAP taxonomy

4. **Advanced Features** (Phase 2)
   - Dimensional fact extraction
   - Time-series analysis
   - Multi-company comparison

#### Technical Stack
- **Language**: Node.js (to match SEC/EU servers)
- **APIs**: EDINET API v2
- **Authentication**: Subscription-Key header
- **XBRL Parser**: Custom parser for EDINET taxonomy
- **Encoding**: UTF-8 support for Japanese text

#### Data Sources
- Primary: EDINET API (disclosure.edinet-fsa.go.jp)
- Taxonomy: EDINET Taxonomy (J-GAAP)
- Reference: Existing Python libraries (edinet-tools, xbrr)

#### Estimated Coverage
- ~5,000 companies
- ~3,000 investment funds
- 65 document types
- Historical data from 2008+

---

### Phase 2: Korea DART MCP Server 🇰🇷

**Priority**: HIGH
**Complexity**: MEDIUM-LOW
**Timeline**: 1-2 weeks

#### Core Features
1. **Company Discovery**
   - `search_companies` - Search by name/ticker
   - `get_company_by_code` - Lookup by corporate code
   - `get_company_info` - Company overview

2. **Filing Access**
   - `get_company_filings` - Filing lists by date range
   - `get_filing_document` - Original document (XML/text)
   - `list_filings_by_report_type` - Filter by disclosure type

3. **Financial Data**
   - `get_financial_statements` - XBRL financial data
   - `get_company_financials` - Multi-period financials
   - `compare_companies` - Multi-company analysis

4. **Equity & Events**
   - `get_major_shareholders` - Shareholder reporting
   - `get_material_events` - Event notifications
   - `get_securities_registration` - Registration statements

5. **Advanced Features** (Phase 2)
   - Dimensional fact extraction
   - Time-series analysis
   - Cross-market comparison (KOSPI/KOSDAQ/KONEX)

#### Technical Stack
- **Language**: Node.js (to match SEC/EU servers)
- **APIs**: Open DART API
- **Authentication**: API Key parameter
- **Rate Limiting**: 1,000 req/min
- **Data Formats**: JSON, XML
- **XBRL Parser**: K-GAAP/IFRS taxonomy support

#### Data Sources
- Primary: Open DART API (opendart.fss.or.kr)
- English Portal: englishdart.fss.or.kr
- Reference: OpenDartReader, dart-fss Python libraries

#### Estimated Coverage
- ~2,700+ listed companies (KOSPI, KOSDAQ, KONEX)
- Additional unlisted entities subject to audit
- Multiple disclosure types
- Quarterly and annual reporting

---

### Phase 3 (Optional): Hong Kong HKEx Investigation 🇭🇰

**Priority**: MEDIUM
**Complexity**: UNKNOWN
**Timeline**: TBD (pending API documentation review)

#### Investigation Steps
1. Request HKEx API documentation
2. Verify XBRL data availability
3. Test programmatic access endpoints
4. Assess commercial vs free access
5. Determine technical feasibility

#### Go/No-Go Criteria
- ✅ Free API access to XBRL filings
- ✅ Reasonable rate limits
- ✅ English documentation
- ✅ Structured financial data

---

## Implementation Architecture

### Unified Structure (Following SEC/EU Pattern)

```
asian-filings-mcp-servers/
├── japan-edinet-mcp-server/
│   ├── src/
│   │   ├── index.js              # MCP server
│   │   ├── edinet-api.js         # EDINET API client
│   │   ├── xbrl-parser.js        # J-GAAP XBRL parser
│   │   ├── ticker-mapper.js      # Ticker to EDINET code
│   │   └── fact-table-builder.js # Advanced analytics
│   ├── test/
│   ├── package.json
│   └── README.md
│
└── korea-dart-mcp-server/
    ├── src/
    │   ├── index.js              # MCP server
    │   ├── dart-api.js           # Open DART API client
    │   ├── xbrl-parser.js        # K-GAAP XBRL parser
    │   └── fact-table-builder.js # Advanced analytics
    ├── test/
    ├── package.json
    └── README.md
```

### Single Tool Pattern (Consistent with SEC/EU)

```javascript
// Japan EDINET Server
{
  "tool": "japan-edinet",
  "method": "search_companies" | "get_company_filings" | "get_filing_facts" | ...
}

// Korea DART Server
{
  "tool": "korea-dart",
  "method": "search_companies" | "get_financial_statements" | "get_major_shareholders" | ...
}
```

---

## API Cost & Access Summary

| System | Registration | API Key | Cost | Rate Limits | Documentation |
|--------|--------------|---------|------|-------------|---------------|
| **EDINET** | Required (email) | Yes (free) | FREE | Unspecified | Japanese (official) |
| **DART** | Required | Yes (free) | FREE | 1000/min | English + Korean |
| **China** | N/A | N/A | N/A | N/A | Anti-crawler |
| **HKEx** | TBD | TBD | TBD | TBD | English |
| **Singapore** | Filers only | Yes | FREE (filing) | N/A | English |

---

## Key Technical Decisions

### 1. Language Choice: Node.js
**Rationale**: Consistency with SEC and EU servers
- Easier maintenance across projects
- Shared XBRL parsing patterns
- Common MCP SDK usage

### 2. Separate Servers vs Unified Asian Server
**Decision**: **SEPARATE SERVERS**
**Rationale**:
- Different APIs and authentication
- Different taxonomies (J-GAAP vs K-GAAP)
- Different company identifiers
- Easier to develop and maintain independently
- Allows for market-specific features

### 3. Company Identifier Strategy
- **Japan**: EDINET codes (primary) + ticker symbol support
- **Korea**: Corporate codes (primary) + company name search

### 4. XBRL Taxonomy Handling
- Build separate parsers for J-GAAP and K-GAAP
- Reference IFRS parser from EU server where applicable
- Document taxonomy differences clearly

### 5. Text Encoding
- **Japan**: Full UTF-8 support for Japanese characters
- **Korea**: UTF-8 for Korean + English mixed content
- Handle romanization variations

---

## Development Effort Estimation

### Japan EDINET Server
- **Company Search & Lookup**: 2-3 days
- **Filing Access & Download**: 2-3 days
- **XBRL Parser (J-GAAP)**: 4-5 days
- **Testing & Documentation**: 3-4 days
- **Advanced Features** (Phase 2): 5-7 days
- **Total**: 16-22 days (~3-4 weeks)

### Korea DART Server
- **Company Search & Lookup**: 1-2 days
- **Filing Access**: 2-3 days
- **Financial Data API Integration**: 2-3 days
- **XBRL Parser (K-GAAP)**: 3-4 days
- **Equity/Events Features**: 2-3 days
- **Testing & Documentation**: 2-3 days
- **Total**: 12-18 days (~2-3 weeks)

### Combined Timeline
- **Sequential Development**: 5-7 weeks
- **Parallel Development** (if possible): 3-4 weeks

---

## Risk Assessment

### Japan EDINET

#### Low Risk ✅
- Free API access confirmed
- Clear API endpoints
- XBRL data availability verified
- Existing tools to reference

#### Medium Risk ⚠️
- Japanese language documentation
- J-GAAP taxonomy learning curve
- API v2 relatively new (2024)
- Potential encoding issues

### Korea DART

#### Low Risk ✅
- Free API with English docs
- Clear rate limits (1000/min)
- Existing Python libraries to reference
- Good XBRL coverage
- Active developer community

#### Low Risk ⚠️
- Smaller market than Japan
- K-GAAP taxonomy differences (minor)

---

## Success Criteria

### Minimum Viable Product (MVP)

#### Japan EDINET
- ✅ Search 5,000+ companies by name
- ✅ Retrieve filing history
- ✅ Download XBRL documents
- ✅ Parse basic financial statements
- ✅ Handle Japanese text properly

#### Korea DART
- ✅ Search 2,700+ companies by name/code
- ✅ Retrieve multiple disclosure types
- ✅ Access XBRL financial statements
- ✅ Multi-company comparison
- ✅ Major shareholder tracking

### Full Feature Parity (with SEC/EU)
- ✅ Dimensional fact extraction
- ✅ Fact table builder
- ✅ Time-series analysis
- ✅ Value-based search
- ✅ Filing validation metrics

---

## Next Steps

### Immediate Actions (Week 1)

1. **Set Up Development Environment**
   - Register for EDINET API key
   - Register for DART Open API key
   - Clone SEC/EU server codebases as templates

2. **Technical Spike - EDINET**
   - Test API authentication
   - Download sample XBRL document
   - Parse basic financial data
   - Verify Japanese text handling

3. **Technical Spike - DART**
   - Test API endpoints
   - Retrieve sample financial statements
   - Test rate limits
   - Verify XBRL format

4. **Architecture Design**
   - Finalize MCP tool structure
   - Design method signatures
   - Plan XBRL parser architecture

### Development (Weeks 2-7)

1. **Japan EDINET Server** (Weeks 2-4)
   - Core API integration
   - XBRL parser development
   - Testing with major companies (Toyota, Sony, SoftBank)

2. **Korea DART Server** (Weeks 5-7)
   - Core API integration
   - XBRL parser development
   - Testing with major companies (Samsung, Hyundai, LG)

3. **Documentation & Testing**
   - Comprehensive README
   - API reference
   - Usage examples
   - Integration tests

### Deployment (Week 8)

1. **GitHub Repository Setup**
   - Create openpharma-org/japan-edinet-mcp-server
   - Create openpharma-org/korea-dart-mcp-server
   - Add to organization catalog

2. **NPM Publishing**
   - Package as @openpharma/japan-edinet-mcp
   - Package as @openpharma/korea-dart-mcp

3. **Organization Updates**
   - Update profile README
   - Update SERVER_CATALOG.md
   - Cross-reference with SEC/EU servers

---

## Conclusion

**Japan (EDINET) and South Korea (DART) are excellent candidates** for MCP server implementation:

✅ **Free, public APIs** with simple registration
✅ **XBRL financial data** comparable to SEC/EU
✅ **Large coverage**: 5,000+ (Japan) + 2,700+ (Korea) = 7,700+ companies
✅ **Good documentation** (especially Korea's English support)
✅ **Existing tools** to reference for implementation
✅ **Similar architecture** to proven SEC/EU servers

**Total effort**: 5-7 weeks for both servers
**Total coverage**: ~7,700 Asian companies
**Total cost**: $0 (free APIs)

This would complement our existing SEC (US) and EU servers to provide **comprehensive global financial data access** across three major economic regions.

---

**Prepared**: December 2024
**Status**: Research Complete - Ready for Implementation
