# Work log (resume from here)

Goal: a Bloomberg-terminal-style dashboard whose stock verdicts can be trusted.
Branch: claude/verdict-fixes. Verdicts are NOT reliable for investing until P0-P2 are done and backtested.

## Priority
- [ ] P0 No verdict without data: "INSUFFICIENT DATA", no random/fallback fundamentals
- [ ] P0 Screener parsing: negative numbers, D/E from balance sheet, 3/5/10y profit growth
- [ ] P0 Real RSI/EMA from price history; market cap in crores; no score-based price targets
- [ ] P1 Label or remove fake prices, candles, smart money, analyst ratings, advisor returns
- [ ] P1 /api/analyze crash, /api/analyst-ratings
- [ ] P2 Backtest the verdicts on real history
- [ ] P3 Terminal UI: command bar (ticker + function), dense quote/verdict screen with data coverage

## Log
