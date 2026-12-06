Most "stock prediction" tutorials stop at a price chart. I wanted something more useful for myself: a scanner that looks at dozens of stocks and coins every few minutes and tells me which ones are worth a closer look today. That became **Market Analyser**. Its core is about 100 lines of pandas that turn a month of daily prices into one number per asset, a **boom score** from 0 to 100.

This post walks through that scoring step by step, with the real code, so you can build your own or argue with my weights.

:::glossary Words you'll see in this article
- **OHLCV**: one row per day with open, high, low and close price plus volume.
- **RSI (Relative Strength Index)**: a 0–100 momentum gauge. Under 30 is usually called oversold, over 70 overbought.
- **MACD**: the gap between a fast (12-day) and slow (26-day) exponential moving average of price.
- **Signal line**: a 9-day average of the MACD. The MACD crossing above it is a common bullish trigger.
- **Bollinger Band width**: how far apart the bands two standard deviations around the 20-day average are, as a % of price. Narrow bands mean a quiet market.
- **Volume ratio**: today's volume divided by the 20-day average volume.
:::

## Why a single score?

Watching six indicators across 40 assets means reading 240 numbers. A score compresses them into one ranking. The trade-off is that every weight is an opinion, so the score must be easy to read and easy to change. That is why I used plain additive rules instead of a trained model: each point in the score can be traced to one condition.

## Step 1: Get clean daily data

Stocks come from `yfinance` (US and NSE tickers). Crypto comes from `ccxt`, which talks to Binance, Gate.io, KuCoin, Bybit, OKX and Kraken through one API. If every exchange fails, the scanner falls back to Yahoo Finance. Whatever the source, the result is normalised to one DataFrame with lowercase `close` and `volume` columns, 30 daily rows per asset.

The scanner refuses to score an asset with fewer than 15 rows. A 14-day RSI on 10 rows is not an indicator; it is noise with a decimal point.

## Step 2: Compute RSI the simple way

```python
delta = close.diff()
gain = delta.where(delta > 0, 0).rolling(window=14).mean()
loss = (-delta.where(delta < 0, 0)).rolling(window=14).mean()
rs = gain / loss
rsi = 100 - (100 / (1 + rs))
```

This uses a simple rolling mean. Charting platforms usually use Wilder's smoothing, an exponential average, so my RSI will not match TradingView to the decimal. For ranking assets against each other the difference rarely changes the order, but it is worth knowing before you compare numbers.

## Step 3: MACD and its histogram

```python
exp1 = close.ewm(span=12, adjust=False).mean()
exp2 = close.ewm(span=26, adjust=False).mean()
macd = exp1 - exp2
signal_line = macd.ewm(span=9, adjust=False).mean()
macd_histogram = macd - signal_line
```

The histogram is what the score actually reads. A histogram that flips from negative to positive between yesterday and today is a fresh crossover. One that is positive and growing is building momentum.

## Step 4: Volatility squeeze, volume and momentum

```python
sma_20 = close.rolling(window=20).mean()
std_20 = close.rolling(window=20).std()
bb_width = ((4 * std_20) / sma_20 * 100).iloc[-1]   # upper minus lower band, as % of price

vol_ratio = volume.iloc[-1] / volume.rolling(window=20).mean().iloc[-1]
pct_5d = (close.iloc[-1] - close.iloc[-5]) / close.iloc[-5] * 100
```

Upper minus lower band is `4 × std`, so the width is just four standard deviations over the average, expressed as a percentage.

## Step 5: Turn conditions into points

Every asset starts at 50. Rules add or remove points:

| Condition | Points | Reasoning |
|---|---|---|
| RSI < 25 | +20 | Deeply oversold, bounce potential |
| RSI 25–35 | +12 | Oversold |
| RSI 35–45 | +5 | Cooling off |
| RSI 60–70 | −5 | Getting stretched |
| RSI > 70 | −15 | Overbought, pullback risk |
| Fresh MACD crossover | +15 | Momentum just turned |
| Histogram rising | +8 | Momentum building |
| Histogram negative | −5 | Momentum against |
| Band width < 5% | +12 | Tight squeeze before a move |
| Band width 5–10% | +6 | Quiet market |
| Volume > 2× average | +10 | Unusual interest |
| Volume > 1.5× average | +5 | Rising interest |
| 5-day change 0–5% | +5 | Steady uptrend |
| 5-day change > 10% | +3 | Strong rally, may be overextended |
| 5-day change < −10% | +8 | Deep dip, possible reversal |

The total is clamped to 0–100. Then it is bucketed: **75+ is hot**, **55–74 is warm**, below 55 is cold. Hot and warm assets are labelled BUY in the API, everything else HOLD.

## Step 6: Scan in parallel and rank

Fetching 40 assets one by one is slow, so `run_boom_scan` scores them in a thread pool and sorts by score. The FastAPI layer re-runs the scan in the background every 10 minutes and serves the cached result, so the Flutter app and web dashboard get an instant response.

## What I would change

- **Backtest the weights.** The table above is hand-tuned. The honest next step is to replay two years of data and check whether "hot" assets actually outperformed "cold" ones over the following week.
- **Use Wilder's RSI** so numbers match the charts people already look at.
- **Score relative to the asset's own history.** A 2× volume day means more for a sleepy large-cap than for a meme coin.

:::faq
### Is the boom score a prediction?
No. It is a ranking of technical conditions that traders often watch. It says nothing reliable about future prices and is not financial advice.

### Why not train a model instead of writing rules?
With 30 days of data per asset and no labelled outcomes, a model would mostly memorise noise. Rules are transparent, and they give you a baseline to beat once you do collect outcome data.

### Can I add my own indicator?
Yes. Compute it in `calculate_boom_score`, add a rule that adjusts `score`, and keep the clamp at the end.
:::

## Conclusion

A useful scanner is less about clever maths and more about clean data, transparent rules and fast feedback. Start with a score you can explain line by line, then let backtests tell you which lines deserve their points.

*The full project, including the FastAPI backend and Flutter app, is in the [Market Analyser case study](../projects/project-detail.html?id=market-analyser).*
