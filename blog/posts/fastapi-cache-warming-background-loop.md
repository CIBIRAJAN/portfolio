A full Market Analyser scan scrapes developer trends, picks three watchlists and pulls price history for every symbol on them. That takes far too long to run while someone waits for a page to load. So the API never does the slow work inside a request: a background loop does it every ten minutes, and requests just read the latest result. This post walks through that pattern in FastAPI, shows the real code, and points out four weak spots I found when I reviewed it.

:::glossary Words you'll see in this article
- **Cache warming (pre-warming)**: computing results *before* anyone asks, so requests can be answered from memory.
- **Event loop**: the single thread that runs all of an async server's request handlers in turn.
- **`asyncio.to_thread`**: runs a blocking function in a worker thread so the event loop stays free.
- **Stale data**: a cached result that is older than you'd like but still usable.
- **Worker**: one server process. Production servers often run several.
:::

## The problem

Each scan does three slow things in a row:

1. **Scrape trends** from GitHub Trending, AI topics and tech news.
2. **Score candidates** to pick 12 crypto, 12 Indian and 12 foreign tickers.
3. **Pull prices and compute indicators** for every symbol.

Most of that time is spent waiting on other websites. If a request triggered the scan, every visitor would wait, and ten visitors at once would mean ten identical scans.

## Step 1: Do the slow work in one function

All of the work lives in one plain, synchronous function that fills three module-level variables:

```python
CACHE_CRYPTO = None
CACHE_STOCKS = None
CACHE_TRENDS = None

def prewarm_caches():
    global CACHE_CRYPTO, CACHE_STOCKS, CACHE_TRENDS
    try:
        trends_data = trends_scraper.get_all_trends()
        CACHE_TRENDS = trends_data
        combined_text = extract_trends_keywords(trends_data)
        watchlist_crypto = score_and_select_candidates(combined_text, CANDIDATES_CRYPTO, limit=12)
        crypto_results = agent.run_boom_scan(watchlist_crypto, market_type="crypto")
        CACHE_CRYPTO = build_crypto_response(crypto_results)
        # ...same for Indian and foreign stocks -> CACHE_STOCKS
    except Exception as e:
        print(f"Error pre-warming caches: {e}")
```

Each result is built completely before it is assigned. A request never sees a half-built object, only the previous one or the new one.

## Step 2: Run it on a loop without blocking the server

```python
async def prewarm_loop():
    while True:
        await asyncio.to_thread(prewarm_caches)
        await asyncio.sleep(600)   # 10 minutes

@app.on_event("startup")
async def startup_event():
    asyncio.create_task(prewarm_loop())
```

`prewarm_caches` is blocking code (HTTP calls, pandas), so calling it directly inside an async function would freeze every other request until it finished. `asyncio.to_thread` moves it to a worker thread. `asyncio.sleep` then waits without blocking anything.

## Step 3: Serve from memory

```python
@app.get("/crypto/signals")
async def get_crypto_signals():
    if CACHE_CRYPTO is not None:
        return CACHE_CRYPTO
    # cache not warm yet: compute on demand (fallback)
    ...
```

Once the first scan has finished, this endpoint is a dictionary lookup. The stocks endpoint does the same and filters the cached result by region instead of scanning again.

## Step 4: A manual refresh

```python
@app.post("/refresh")
async def trigger_refresh(background_tasks: BackgroundTasks):
    background_tasks.add_task(prewarm_caches)
    return {"status": "success", "message": "Cache pre-warm triggered in background"}
```

FastAPI's `BackgroundTasks` runs the function after the response has been sent, so the button in the dashboard returns at once.

## Four weak spots, and how I'm fixing them

| Weak spot | What can happen | Fix |
|---|---|---|
| Fallback runs blocking code on the event loop | In the first minutes after a restart, one slow request freezes the whole API | Wrap the fallback in `asyncio.to_thread` too, or return "warming up" with a 503 |
| Refresh and loop can overlap | Two scans run at once and hit the same websites twice | Guard `prewarm_caches` with a lock and skip if one is already running |
| Each worker runs its own loop | With 4 workers, 4 identical scans every 10 minutes | Run one worker for the API, or move the cache to Redis with a single scheduler |
| No timestamp in the response | Users can't tell if data is 1 minute or 3 hours old (if scans keep failing) | Store `updated_at` next to each cache and show it in the UI |

The lock is only a few lines:

```python
import threading
_scan_lock = threading.Lock()

def prewarm_caches():
    if not _scan_lock.acquire(blocking=False):
        return  # a scan is already running
    try:
        ...  # the existing work
    finally:
        _scan_lock.release()
```

The failure case deserves a closer look. If a scan throws an error, the old cache stays in place. That is the right behaviour, because stale data beats an error page, but only if the user can see how old it is. That is why the timestamp is on the list.

## When to use this pattern

Cache warming fits when:

- Everyone sees the **same** result (here, the same market scan).
- The data can be a few minutes old.
- Computing it is slow or costs money per call.

It is the wrong tool for per-user data or anything that must be exact right now. Those need a per-key cache with a TTL, or no cache at all.

:::faq
### Why not `functools.lru_cache`?
It caches by arguments and never expires on its own. There are no arguments here, and the data must refresh on a timer.

### `@app.on_event("startup")` is deprecated. What replaces it?
A `lifespan` context manager passed to `FastAPI(lifespan=...)`. Start the task before `yield` and cancel it after, which also gives you a clean shutdown.

### Does the 10-minute loop drift?
Yes, slightly. It sleeps 10 minutes *after* each scan finishes, so a 2-minute scan means a new result roughly every 12 minutes. For this use case that's fine.
:::

## Conclusion

Do the slow work on a schedule, swap in complete results and let requests read from memory. Then guard against what goes wrong when it runs for real: a blocking fallback, overlapping scans, several workers and silent staleness.

*The scoring that fills these caches is covered in [From GitHub Trending to a Watchlist](post.html?slug=trend-keywords-to-watchlist), and the project is in the [Market Analyser case study](../projects/project-detail.html?id=market-analyser).*
