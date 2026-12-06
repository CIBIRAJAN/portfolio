In AI-heavy markets, developer attention often shows up before headlines do. When a GPU-rendering repo trends on GitHub, people start talking about compute tokens. **Market Analyser** tries to capture that by scraping developer trends and using them to decide which tickers to scan. The first version was 20 lines of Python. Finding out what was wrong with those 20 lines taught me more than writing them.

:::glossary Words you'll see in this article
- **Scraping**: downloading a web page and extracting structured data from its HTML.
- **Corpus**: the combined body of text you analyse.
- **Keyword frequency**: how many times a term appears in the corpus.
- **Base weight**: a fixed prior score for each ticker, before trends are counted.
- **Word boundary**: the edge of a whole word, written `\b` in regular expressions.
:::

## How the watchlist is built

1. **Collect.** The scraper reads GitHub Trending (weekly), AI-related GitHub topics, and tech news with Hacker News as a fallback, in parallel threads.
2. **Combine.** Repo names, descriptions, languages, topic names and headlines are joined into one lowercase corpus.
3. **Score.** Each candidate ticker has a list of keywords and a base weight. Its score is the base weight plus 4 points for every keyword hit.
4. **Select.** The top 12 tickers per market go into the watchlist that the technical scanner then analyses.

For example, NVDA's keywords include "nvidia", "gpu", "cuda" and "h100". RENDER's include "gpu", "rendering" and "decentralized compute". A week where GPU repos trend raises both.

```python
def score_and_select_candidates(combined_text, candidates, limit=12):
    scored = []
    for cand in candidates:
        hits = sum(combined_text.count(kw) for kw in cand["keywords"])
        scored.append((cand["symbol"], cand["base_weight"] + hits * 4.0))
    scored.sort(key=lambda x: x[1], reverse=True)
    return [symbol for symbol, _ in scored[:limit]]
```

It works, and it is easy to explain. It also has three traps.

## Trap 1: Substrings are not words

`str.count("arm")` also counts "f**arm**", "w**arm**" and "ch**arm**". The keyword "ai" matches "ch**ai**n", "det**ai**l" and "m**ai**ntain". Short keywords get inflated scores purely from spelling.

The fix is to match whole words with regular expressions:

```python
import re

def count_keyword(text, kw):
    return len(re.findall(rf"\b{re.escape(kw)}\b", text))
```

## Trap 2: One story counted many times

If a trending repo is called "gpu-rendering-gpu-toolkit" and its description mentions GPUs twice more, one repo gives "gpu" four hits. Popular stories also appear in GitHub Trending *and* in topic pages *and* in news, so a single event is counted three times.

Two fixes help:

- **Count documents, not occurrences.** Score how many repos or headlines mention a keyword at least once.
- **De-duplicate by source URL** before combining.

```python
def document_hits(docs, kw):
    pattern = re.compile(rf"\b{re.escape(kw)}\b")
    return sum(1 for d in docs if pattern.search(d))
```

## Trap 3: Ambiguous keywords

"Graph", "data", "index", "cloud" and "meta" appear in countless repos that have nothing to do with the tickers they are attached to. Ambiguous words should either be removed or given a smaller weight than specific ones like "h100" or "bittensor".

| Keyword type | Example | Suggested weight |
|---|---|---|
| Unique name | "nvidia", "bittensor" | High |
| Product or technology | "cuda", "h100", "subgraph" | Medium |
| Generic word | "data", "cloud", "graph" | Low or removed |

## Making the signal fairer

After the three fixes, one more problem remains: the base weights dominate in quiet weeks. A simple improvement is to normalise trend hits against each ticker's own recent average, so the score reflects *change in attention* rather than permanent popularity:

```python
attention_change = (hits_this_week - avg_hits_last_4_weeks) / (avg_hits_last_4_weeks + 1)
```

That requires storing a few weeks of history, which is the next feature on my list.

:::faq
### Does trending attention predict prices?
Not reliably. It is a way to choose *what to look at*, and the technical scanner still decides how each asset is scored. Nothing here is financial advice.

### Is scraping GitHub Trending allowed?
Check the site's terms and robots rules, keep request rates low and cache results. The project refreshes in the background every 10 minutes and serves cached data.

### Why not use embeddings instead of keywords?
Embeddings handle synonyms better, but keyword lists are transparent and cheap. Start simple, and switch when the keyword list becomes hard to maintain.
:::

## Conclusion

Keyword scoring is a good first signal because anyone can read it. Make it honest with whole-word matching, document-level counting and weights that reflect how specific a keyword is.

*The scanner that consumes this watchlist is explained in [Building a Stock and Crypto Signal Scanner with pandas](post.html?slug=signal-scanner-rsi-macd-boom-score).*
