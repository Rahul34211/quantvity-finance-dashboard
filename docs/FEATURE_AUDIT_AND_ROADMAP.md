# Quantvity Finance Dashboard — Feature Audit and Rebuild Roadmap

Audit scope: repository source on `web-terminal-foundation`, reviewed on 31 December 2026. This is a source-code and wiring audit; it is not a production build, runtime integration test, broker test, or strategy performance certification.

## Product inventory

| Area | Existing implementation | Audit status |
|---|---|---|
| Dashboard / navigation | React workspace, tab navigation, command palette, resizable dashboard panels | UI exists; data coverage varies by widget |
| Quotes and charts | Express routes backed primarily by Yahoo Finance quote/chart calls; cached quote paths | External provider dependent; not a licensed exchange feed |
| Stock universe | NSE/BSE listing fetchers plus a seed list; search and pagination | Listing metadata only; listing directory must not be confused with verified fundamentals |
| Stock screener | Filters, sector search, PE/ROE and other displayed fields | UI exists; previously missing values were fabricated. Missing fields now stay unavailable in the universe service |
| Deep company research | Screener.in HTML parser; ratios and quarterly table extraction | Scraping is brittle and needs parser/data-quality validation; scorecard now excludes unavailable metrics |
| Investment advisor | Allocation suggestions from rule-based universe scores | Not a validated return optimiser; forward return values removed |
| Legendary strategies | Buffett-like value rules, Jhunjhunwala/GARP, technical quant, institutional-factor proxy, Peter Lynch/GARP | Heuristic screens only; not replicas of named investors' proprietary methods |
| Quant signals | RSI, Stochastic, MACD, ADX, EMA, Bollinger, CCI and OBV indicators | Static indicator rules; score is not a probability of profit. Requires calibration and out-of-sample testing |
| Master analysis | Composite display of strategy results | Model coverage is now explicit; fewer than three available models results in INSUFFICIENT DATA |
| Master predictions table | Market list with quant indicator outputs | Requires 210 valid daily OHLCV bars; forward target/return intentionally unavailable |
| Backtesting | Historical-price strategy simulator; return, drawdown, Sharpe, win rate and trade statistics | Synthetic-price fallback removed; transaction cost accounting and evaluation/benchmark window corrected. Needs broader test suite and walk-forward evaluation |
| Portfolio tracker | Per-userId portfolio routes in an in-memory Map | Not safe for multi-user deployment: userId is client supplied, no identity/authorization, and state is volatile |
| Alerts | In-memory alert routes and UI | Not durable; no authentication or notification delivery service |
| Options chain | Black-Scholes calculations and Greeks | Theoretical only: 15% volatility and 5% rate assumptions; open interest is illustrative; no live option contracts/quotes |
| Macro calendar | Generated economic calendar and indicators | Simulated; now labelled demo/unverified |
| Smart money / FII-DII | FII/DII, bulk deals, insider activity and hedge-fund panels | Existing sources are mostly generated/static examples; now marked simulated and excluded from generated signals |
| News and sentiment | RSS feeds and title keyword sentiment; static fallback headlines | RSS is not a complete news terminal; static fallback excluded from sentiment calculation |
| Crypto / commodities / FX | Backend routes with public-provider and fallback paths | Provider coverage/freshness and any fallbacks require independent validation |
| IPO / earnings / deals | Dedicated screens and API routes | Some data paths may be generated or static; validate before treating as live |
| Macro analytics | Economic calendar, yield curve and correlation panels | Several displayed values are demo data; require real macro/market providers |
| ML price predictor | Browser-side TensorFlow.js/LSTM module | Experimental; not a validated forecasting model |
| Risk tools | Risk metrics, scanner, portfolio optimizer and risk dashboards | UI/modules exist; model assumptions and data inputs need systematic validation |
| Electron | Existing desktop wrapper and build path | Retained; web deployment path added separately |

## Important source-level corrections made on this branch

1. **Web runtime:** API requests default to same-origin `/api`; Express accepts the hosting platform's `PORT`, serves the compiled React SPA, and supports production CORS allow-listing.
2. **Build path:** `build:web` runs a strict frontend TypeScript check and Vite production build; `start` starts the Express web server.
3. **Master analysis:** the duplicate `/api/master-analysis/:symbol` route was removed. RSI and EMA200 are calculated from historical closes when sufficient history is available.
4. **Strategy inputs:** synthetic fundamental fallbacks and invented recommendation fallback lists were removed. Strategy calculations require the metrics they actually use.
5. **Quant screen:** the all-stock technical scan requires sufficient historical OHLCV bars; scores are labelled model scores and missing data fails to INSUFFICIENT DATA.
6. **Predictions:** score-derived weekly target prices and expected returns were removed. No forward-price forecast is shown until a tested model exists.
7. **Backtests:** random-walk synthetic histories are no longer accepted as real backtests. Both entry and exit costs are included in trade P&L, the final open position is liquidated into final equity, and the benchmark uses the same evaluation window.
8. **Research scorecard:** fabricated DCF/margin-of-safety score, assumptions for missing metrics, generic company catalysts and random target/upside values were removed. Available metrics and unavailable parameters are reported separately.
9. **Non-market feeds:** simulated smart-money, calendar and theoretical option-chain data are explicitly tagged and/or excluded from directional signals.
10. **Universe data:** generated PE, ROE, prices, market caps, sentiment ratings and forecasts were removed from missing listing metadata.

## Additional integrity and screen corrections

The later review also removed or disabled further simulated screens/endpoints:

- Sector stock analysis no longer fills API failures with hard-coded stock BUY/SELL examples or one-week targets. It now reports unavailable until sector-index and benchmark histories are available.
- Fund-manager holdings no longer show hard-coded investor/fund portfolios. The hedge-fund API endpoint reports unavailable until dated filings/factsheets are connected.
- IPO and GMP examples have been removed from the API/UI; the IPO panel reports unavailable until a current official provider is connected.
- The stale earnings calendar and analyst-consensus sample datasets are disabled.
- The pre-market card is now a quote snapshot plus verified RSS headlines. It does not issue a fabricated market-wide outlook or display simulated FII/DII values.
- The crypto panel no longer recreates placeholder Bitcoin/altcoin prices, whale trades or a sentiment index when provider requests fail.
- The generic API client now surfaces backend data-availability warnings instead of replacing them with generic HTTP errors.
- The screener explicitly rejects P/E, ROE, market-cap, price, broker-rating and sentiment filters until those metrics are enriched and validated across the relevant universe.
- Static fallback universe symbols are still available for search/navigation, but valuation and trading metrics are null.

- The prototype portfolio and alerts APIs are now blocked when `NODE_ENV=production`; they remain available for local development only until authenticated ownership checks and persistent storage exist.
- The market snapshot panel is quote-only and explicitly reports that institutional flows and a market-wide outlook are unavailable.


## BSE / NSE / Screener.in integration plan

### What is now in the repository

- `.mcp.json` registers NSE's two official remote MCP servers for a local developer MCP client: `nse-bhavcopy` (EOD/history) and `cm-market` (intraday snapshots, approximately 1–3 minutes delayed).
- `server/integrations/nseMcpClient.js` implements a read-only Streamable HTTP MCP client using Node's built-in `fetch`; it performs initialize, tool discovery, tool calls and best-effort session cleanup.
- `NSE_MCP_ENABLED` and `NSE_MCP_PERSONAL_RESEARCH_ONLY` are both required. The connector is hard-disabled whenever `NODE_ENV=production`.
- The local-only web API exposes tool discovery, one NSE quote and up to three months of daily EOD history. Responses have no-store headers and are never wired into analysis scores, ML, backtests or buy/sell calls.
- `server/integrations/bseProvider.js` is a disabled contract adapter. It reports whether BSE subscription configuration exists, but does not guess undocumented BSE endpoints or authentication.
- The new **Data Sources** screen lets the operator inspect connector status and upload a Screener CSV for an in-memory browser preview. The file is not uploaded to the backend or persisted.

### NSE MCP — research only

Official endpoints:

- Historical/EOD: `https://mcp.nseindia.in/bhavcopy/cm/mcp`
- Delayed cash-market snapshots: `https://mcp.nseindia.in/cmmkt/mcp`

The official NSE page states that EOD history covers roughly five years and near-real-time snapshots are delayed by 1–3 minutes; it does not provide tick-by-tick/order-book data through these MCP endpoints. More importantly, the NSE terms state informational/learning use only and prohibit redistribution/commercial use and commercial exploitation or model/algorithm training. The page says it is not meant for real-time trading, investment advice or commercial products.

Therefore this project deliberately:
- keeps the website MCP route local/non-production only;
- does not persist or cache MCP data;
- does not pass NSE MCP responses into Quantvity's strategy engine, ML, training or backtests;
- does not generate BUY/SELL recommendations from NSE MCP data; and
- requires a separately licensed/authorised data source for any hosted customer-facing product.

### BSE — subscription onboarding first; adapter stays disabled

No BSE Self Data Feed subscription or API credentials have been supplied. The BSE adapter therefore remains a disabled contract placeholder: it does not make requests, scrape BSE pages or guess a private endpoint.

BSE's current Self Data Feed portal describes this onboarding sequence: register and complete KYC, select data plans, agree pricing/terms, then pay and receive access. The portal also advertises limited free-trial access for selected feeds so the structure can be assessed before subscribing. Start with the trial and technical pack rather than purchasing a broad real-time feed immediately.

For Quantvity's current BUY/AVOID research workflow, the first BSE enquiry should be:
1. Equity daily EOD and historical trade data, including available lookback, coverage, file/API delivery and corporate-action adjustments.
2. Corporate data such as financial results, shareholding patterns, corporate announcements and corporate actions.
3. Delayed market data only if intraday monitoring is a real requirement. Order-book depth and high-frequency snapshots are not a first requirement for an EOD research workflow.

Before accepting a quote, tell BSE exactly how Quantvity will be used and obtain written confirmation of:
- private/internal research and non-display use;
- whether derived indicators, screening scores, backtests and algorithmic use are permitted;
- permitted local/server storage, retention and historical downloads;
- whether any data or derived outputs will be displayed to other users or on a public website/mobile app, and what redistribution licence that requires; and
- user/device limits, refresh frequency, rate limits, service levels and permitted exchanges/segments.

Do not assume that a feed subscription automatically permits public display, redistribution, model training or every form of algorithmic use. BSE's published information-products tariff distinguishes customer/product categories and lists a separate redistribution framework for open websites/mobile apps; verify the current commercial quote and contractual scope directly with BSE before payment.

After access is granted:
1. Obtain the plan-specific API manual, base URL, authentication flow, sample payloads and error/rate-limit guidance.
2. Store the endpoint and secret in the hosting provider's secret manager, never in frontend code or Git.
3. Map BSE security codes/ISINs to the canonical symbol master.
4. Add schema validation, request quotas, source timestamps, freshness checks, corporate-action handling and provider-health alerts.
5. Enable only the subscribed and permitted BSE endpoints.

Official starting points:
- Self Data Feed portal: https://marketdata.bseindia.com/
- Information Products tariff sheet: https://www.bseindia.com/downloads1/Information_Products_Pricing_Sheet.pdf

Do not scrape the BSE website or invent a private endpoint as a substitute for the contracted feed.

### Screener.in — manual premium CSV workflow

Screener's own support article says it does not provide APIs and documents the Premium CSV export. Its published terms describe personal, non-commercial transitory viewing and restrict copying, commercial use, public display and mirroring.

The new browser import is deliberately user-triggered and in-memory:
1. Export a CSV manually from your Screener account using Edit Columns → Export.
2. Open **Data Sources → Import Screener CSV**.
3. Review the mapped company, exchange code, CMP, P/E, ROE, ROCE, debt/equity and market-cap columns.
4. Clear the preview when finished. No CSV is posted to the server, stored in the database or made available to other users.

This path is for the user's own permitted personal research only. Obtain written permission and a suitable licence before using Screener data in a public/commercial service or redistributing it. No browser-cookie reuse, hidden endpoint calls or unattended scraping have been added.

### Production market-data architecture

For a commercial/multi-user terminal, use BSE/NSE exchange contracts or an authorised data vendor that explicitly allows the intended display and algorithmic uses. Keep source adapters behind a canonical `MarketDataProvider` interface, with:
- symbol master / exchange / ISIN mapping;
- quote, OHLCV, corporate-action, fundamentals and F&O schemas;
- source timestamp, exchange timestamp, delay and entitlement flags;
- provenance, freshness thresholds and stale-data rejection;
- separate permissions for display, non-display, internal algorithm use and redistribution; and
- no automatic fallback from a licensed source to scraped/demo values.

The current integration work does not activate BSE data because no BSE technical pack or credentials have been supplied, and it does not make Screener.in an API. Those are explicit prerequisites rather than assumed connections.


## How to interpret model outputs

- A **model score** is a rule-based ranking generated from the selected input metrics. It is not a calibrated 0–100% chance of a profitable trade.
- A **BUY / SELL / HOLD** label is a heuristic screen result, not an instruction to place an order.
- A missing metric is not neutral. It should reduce model availability or result in INSUFFICIENT DATA.
- A backtest is meaningful only when the data is real, the evaluation window is stated, corporate actions are handled, fees/slippage are modelled, and the strategy has no look-ahead or survivorship bias.
- A winning algorithm cannot be established from a code review. It requires walk-forward and out-of-sample evidence across multiple market regimes and a broad, survivorship-bias-aware universe.

## Blocking work before public multi-user release

### P0 — Security and data integrity
- Add managed sign-in (OIDC/OAuth) and backend token/session validation.
- Derive portfolio ownership from the authenticated identity; never trust a URL `userId`.
- Move portfolios, alerts, watchlists and user preferences to durable storage.
- Add rate limits, input validation, secure headers, audit logs, secrets management, backups and security testing.
- Select market-data providers with documented rights, timestamps, adjustment/corporate-action coverage, exchange coverage and service-level commitments.
- Replace scraped/illustrative smart-money, options and macro feeds with official or contracted data sources; retain demo flags when no real feed is connected.

### P1 — Research model validation
- Create a reproducible data snapshot and reference dataset for model tests.
- Add unit tests for every indicator and strategy rule, including edge cases and missing data.
- Fix the model universe and record exactly which symbols were actually scanned.
- Run walk-forward, out-of-sample and cross-market tests. Track CAGR, max drawdown, Sharpe/Sortino, profit factor, hit rate, turnover and benchmark-relative results after costs.
- Test robustness to parameter changes and regime shifts; account for survivorship bias, corporate actions, delisted stocks and point-in-time fundamentals.
- Calibrate probabilities only if the model is designed and validated as a probability model. Until then, use score/rank, not confidence.
- Build explicit entry, exit, invalidation, stop/risk sizing and maximum-loss logic. A screening score alone is not a trade plan.

### P2 — Terminal-grade workflows
- Streaming quotes, depth/order-book, trades, alerts and watchlists.
- Reliable charting with adjusted and intraday historical data, event overlays and saved studies.
- Full financial statements, estimates, transcripts, filings, corporate actions and consensus data.
- Real option-chain quotes, Greeks based on observed IV surface, expiry calendars and payoff/risk analysis.
- News search, source attribution, timestamp/freshness, entity linking and reproducible sentiment.
- Portfolio analytics, benchmark attribution, scenario/stress tests, risk decomposition, export and audit history.
- Multi-user roles, saved workspaces, keyboard workflows, notifications, monitoring and disaster recovery.

## Validation status

The GitHub Actions web-build workflow has been added, but no workflow run/status was returned by the connected repository integration at the time of this audit. Do not treat the branch as compiled or runtime-tested until GitHub Actions reports a successful build and the web app/API are smoke-tested on the intended hosting platform.
