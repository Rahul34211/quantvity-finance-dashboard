# Antigravity Finance Dashboard 🚀

## 📍 Project Location
**Important**: Your code is located at:
`C:\Users\DELL\.gemini\antigravity\scratch\antigravity-finance-dashboard`

**Do not delete or move this folder** to ensure you don't lose your work.

---

## ▶️ How to Run the Application

1.  **Open Terminal / Command Prompt**:
    *   Press `Win + R`, type `cmd`, and press Enter.
2.  **Navigate to the folder**:
    ```cmd
    cd C:\Users\DELL\.gemini\antigravity\scratch\antigravity-finance-dashboard
    ```
3.  **Start the App**:
    ```cmd
    npm run dev
    ```
    *(This starts both the Backend API and the Frontend Dashboard)*

4.  **Open in Browser**:
    *   Go to: [http://localhost:5173](http://localhost:5173)

---

## 🛡️ Preventing Data Loss ("Rollback")

To ensure you never lose your progress or have to restart development:

### 1. Data Persistence
The application now automatically saves your data:
*   **Watchlist**: Saved automatically.
*   **Price Alerts**: Saved automatically.
*   **Portfolio**: Saved to memory (persists until server restart) or database (if configured).

### 2. Backup Code (Recommended)
We strongly recommend initializing a Git repository to save versions of your code:

```cmd
git init
git add .
git commit -m "Initial feature complete backup"
```

This acts as a "Save Point". If you break something later, you can always go back to this state.

---

## 🛠️ Features Overview

*   **Live Mode**: 5-second updates (Toggle via Zap icon).
*   **Research**: Real 5-year fundamental analysis (Screener.in scraping).
*   **Advisory**: AI-driven "Buy/Sell" signals with targets.
*   **Tools**: Price Alerts, Portfolio Tracker, and Data Export.
*   **Markets**: Crypto, Gold/Silver, and Currency support.

---

## ⚠️ Troubleshooting

*   **"Offline Data"**: Make sure the backend server (port 3001) is running. Check your internet connection for Yahoo Finance API access.
*   **Port In Use**: If `npm run dev` fails saying "Port 5173 used", run:
    ```cmd
    taskkill /F /IM node.exe
    ```
    Then try `npm run dev` again.

---

## 🌐 Web Deployment

The application can now be built as a browser-based React site and served by the Express API from the same origin.

### Local web development

```bash
npm install
npm run dev:web
```

Open the Vite URL printed by the terminal (normally `http://localhost:5173`). The Vite proxy forwards `/api` requests to the Express service on port 3001.

### Production build and start

```bash
npm ci
npm run build:web
NODE_ENV=production npm start
```

The web build runs a strict TypeScript check and produces `dist/`. Express serves the built site and API from the same process. The server listens on the hosting platform's `PORT` environment variable, falling back to 3001.

For a separate frontend/API origin, configure `VITE_API_BASE_URL` at build time (for example, `https://api.example.com/api`) and set `CORS_ORIGINS` on the API service to the exact trusted frontend origin(s).

### Important production limitations

This branch improves web hosting compatibility, but it is **not yet ready for a public multi-user financial service**:

- There is no user authentication, authorization, or secure account isolation yet.
- Portfolio and alert state is in process memory; it is not a durable multi-user database.
- Yahoo Finance access and Screener.in HTML extraction are not a licensed institutional real-time data contract. Verify provider terms, freshness, coverage, and permitted use before production.
- Options, macro calendar, FII/DII, bulk-deal, insider and some news fallback panels may contain simulated or theoretical data. The UI/API now label many such feeds, and they must not be treated as market facts.
- Strategy scores are screening heuristics, not validated probabilities or guaranteed returns. Forward price targets are intentionally unavailable until an out-of-sample model is validated.

Do not expose the current API publicly with real user portfolios until authentication, authorization, persistent storage, rate limiting, audit logging, and a security review are completed.

---

## Market Data Connections

Open **Tools → Data Sources** in the web application.

### NSE official MCP (local research only)

The repository includes `.mcp.json` with the two official NSE MCP endpoints for a local MCP-capable developer client:

- `https://mcp.nseindia.in/bhavcopy/cm/mcp` — historical/EOD Bhavcopy.
- `https://mcp.nseindia.in/cmmkt/mcp` — delayed CM market snapshots.

For the website's local research panel, set both environment flags in the process that starts the dev server:

**PowerShell**
```powershell
$env:NSE_MCP_ENABLED="true"
$env:NSE_MCP_PERSONAL_RESEARCH_ONLY="true"
npm run dev:web
```

The web route is disabled in production. NSE says this public MCP data is for informational/learning use, not commercial redistribution, trading/investment advice or algorithm/model training. Quantvity deliberately keeps it outside all recommendation, ML and backtest logic. Review the official terms before using it.

### BSE official data

No BSE subscription is configured yet, so the BSE adapter stays disabled. Start at the [BSE Self Data Feed portal](https://marketdata.bseindia.com/), complete registration/KYC, and request the limited free trial available for selected feeds before paying. For Quantvity's BUY/AVOID research, first ask about equity EOD + historical data and corporate data; add delayed quotes only if intraday monitoring is required.

Before subscribing, get written confirmation covering private research, derived metrics/backtests/algorithm use, storage/retention and any public display or redistribution rights. BSE's [published information-products tariff](https://www.bseindia.com/downloads1/Information_Products_Pricing_Sheet.pdf) separates customer/product categories, including open website/mobile redistribution. Check the current quote and contract directly with BSE. The adapter will remain disabled until the plan-specific API manual, schema, credentials and usage rights are available. Store credentials in the deployment secret manager; never commit them.

### Screener.in

Screener documents Premium CSV export and does not provide a public developer API. Export a CSV manually, then use **Data Sources → Import Screener CSV**. The preview is parsed in the browser only and is cleared when the page is refreshed. No scraping, session-cookie use or server-side CSV storage is implemented.

See [the provider integration plan](docs/FEATURE_AUDIT_AND_ROADMAP.md#bse--nse--screenerin-integration-plan) for licensing boundaries and the production integration sequence.
