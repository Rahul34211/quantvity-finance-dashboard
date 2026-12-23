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
