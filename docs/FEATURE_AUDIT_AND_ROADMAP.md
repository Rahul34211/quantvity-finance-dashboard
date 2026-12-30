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
