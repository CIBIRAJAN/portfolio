When I checked Market Analyser's RSI against a charting site, the numbers didn't match. On some days they were 5 points apart, and on others more than 20. Nothing was broken. My scanner and the charting site were simply calculating two different things that share a name. This post shows both versions side by side, measures how far apart they drift, and explains why the gap changes which assets get flagged.

:::glossary Words you'll see in this article
- **RSI (Relative Strength Index)**: a 0–100 score that compares recent gains with recent losses. Below 30 is usually read as "oversold", above 70 as "overbought".
- **Period**: how many bars the average looks at. 14 is the standard.
- **Simple moving average (SMA)**: the plain average of the last *n* values, each weighted equally.
- **Wilder's smoothing**: an exponential average with `alpha = 1/n`. Each new value nudges the average instead of replacing a whole window.
- **Warm-up**: the first bars, before an indicator has enough history to be trusted.
:::

## The version in my scanner

This is the RSI that Market Analyser's agent computes for every asset it scans:

```python
delta = close.diff()
gain = (delta.where(delta > 0, 0)).rolling(window=14).mean()
loss = (-delta.where(delta < 0, 0)).rolling(window=14).mean()
rs = gain / loss
rsi = 100 - (100 / (1 + rs))
```

It is the version most tutorials teach: split the daily changes into gains and losses, average each over the last 14 days and turn the ratio into a 0–100 score. It is correct and easy to read. However, it is not the RSI that J. Welles Wilder defined in 1978, which is the one most charting platforms show.

## The version charting platforms use

Wilder didn't use a 14-day window. He used a running average where each new day counts for 1/14 and the old average keeps the other 13/14. In pandas, that is an exponential moving average with `alpha = 1/14`:

```python
avg_gain = gain.ewm(alpha=1/14, adjust=False, min_periods=14).mean()
avg_loss = loss.ewm(alpha=1/14, adjust=False, min_periods=14).mean()
rsi_wilder = 100 - (100 / (1 + avg_gain / avg_loss))
```

Here `gain` and `loss` are the raw daily values, before any averaging. Two details matter:

1. **`adjust=False`** gives the recursive formula Wilder wrote down: `avg = prev × 13/14 + today × 1/14`.
2. **`min_periods=14`** hides the first 13 values, which are based on too little data.

A rolling window is like checking only the last two weeks of your bank statement. Wilder's average is closer to a long memory that slowly forgets.

## How far apart do they get?

To measure the gap without cherry-picking a stock, I simulated 500 days of prices: a random walk with about 1.8% daily volatility and a fixed seed, so the run is repeatable. I dropped the first 64 days as warm-up and compared the two RSIs on the remaining 436.

| Measure (436 days) | Simple RSI | Wilder's RSI |
|---|---|---|
| Standard deviation | 15.9 | 10.8 |
| Average day-to-day change | 4.9 points | 3.6 points |
| Days below 30 ("oversold") | 43 | 15 |
| Days below 40 | 120 | 86 |
| Days above 70 ("overbought") | 66 | 11 |

The average gap between the two lines was **6.8 points**. One day in ten it was more than **13.5 points**, and the worst day was **22 points** apart.

The pattern is the important part. The simple version swings much more widely: it went below 30 almost three times as often, and above 70 six times as often. A rolling window drops a big day abruptly after 14 days. Wilder's average lets that big day fade out slowly, so it reacts less to single spikes.

:::note These are simulated prices
The table uses a synthetic random walk, not a real stock, so treat the exact counts as an illustration. The direction of the effect, simple RSI swinging wider, holds for real prices too, because it comes from the maths of the two averages.
:::

## Why it matters for a scanner

Market Analyser's quick signal flags a possible buy when RSI is below 40, and its boom score gives extra points below 45, 35 and 25. In the simulation, the two definitions disagreed about "below 40" on **70 of 436 days**, about one day in six.

So the choice of formula is not cosmetic. With the simple version:

- More assets look oversold, so more of them get flagged as possible buys.
- A user who checks a flagged asset on a charting site sees a calmer RSI and wonders why it was flagged.
- Thresholds that people tuned on Wilder's RSI, like 30 and 70, are too tight for the simple version.

## What I'm changing

1. **Switch to Wilder's smoothing**, so the numbers match what users see elsewhere.
2. **Keep the thresholds** at 30, 40 and 70, because they were designed for Wilder's version.
3. **Load enough history.** An exponential average needs a few times the period before it settles, so I fetch at least 100 days, even when only the last value is shown.
4. **Label it.** The detail panel will show "RSI (14, Wilder)" so there's no doubt about which one it is.

Here is the helper I'm moving to:

```python
def rsi_wilder(close: pd.Series, period: int = 14) -> pd.Series:
    delta = close.diff()
    gain = delta.clip(lower=0)
    loss = -delta.clip(upper=0)
    avg_gain = gain.ewm(alpha=1/period, adjust=False, min_periods=period).mean()
    avg_loss = loss.ewm(alpha=1/period, adjust=False, min_periods=period).mean()
    rs = avg_gain / avg_loss
    return 100 - (100 / (1 + rs))
```

:::faq
### Is the simple RSI wrong?
It isn't wrong. It is a different indicator with the same name. It is fine if you choose your thresholds for it, but it won't match most charts.

### Why is `ewm(span=27)` sometimes suggested?
An EMA with `span = 2n − 1` has `alpha = 1/n`, so `span=27` is the same as `alpha=1/14`. Writing `alpha` directly makes the intent clearer.

### Will my numbers now match my charting site exactly?
They will be close, but small differences remain if you start from a different first date, because the average remembers its starting point. Load more history and the difference shrinks.
:::

## Conclusion

If your indicator doesn't match the chart, check the definition before you hunt for bugs. For RSI, one line separates the textbook version from the one traders actually use. Here, that line changed how often my scanner called something oversold by a factor of about three.

*The full scanner is explained in [Building a Stock and Crypto Signal Scanner with pandas](post.html?slug=signal-scanner-rsi-macd-boom-score), and the project is in the [Market Analyser case study](../projects/project-detail.html?id=market-analyser).*
