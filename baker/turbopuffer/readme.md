# turbopuffer (spike)

Experimental charts and pages indexes in [turbopuffer](https://turbopuffer.com), next to the Algolia ones in `baker/algolia/`. They test whether turbopuffer's BM25, vector search and managed rerank in one service can replace Algolia. `/api/search` answers from them, and the search page and the search bar's suggestions fetch from `/api/search`.

## What's here

- `indexToTurbopuffer.ts --index charts` builds the same records as the Algolia charts index (charts, explorer views, multi-dim views) through `getScoredChartIndexRecords` in `baker/algolia/utils/chartIndexRecords.ts`, which the Algolia indexer also calls, and writes them to the `owid-charts-spike-v6` namespace, so far in Frankfurt only (v1, the first load without stemming and with a shorter `search_text`, is kept in Frankfurt as a baseline).
- `indexToTurbopuffer.ts --index pages` does the same for the Algolia pages index's records (`getPagesRecords` in `baker/algolia/utils/pages.ts`: articles, data insights, topic, about and profile pages, one record per 1,000-character content chunk) and the `owid-pages-spike-v3` namespace, so far in Frankfurt only.
- `queryTurbopuffer.ts` runs a few queries as a text match and as a reranked search (see query shapes below) and runs post-load checks.
- `namespaces.ts` holds the schemas and the record-to-row mappings.
- The query shapes live in `packages/@ourworldindata/utils/src/search/turbopuffer.ts`, shared with `/api/search`, which answers from these namespaces with the `TURBOPUFFER_API_KEY` it requires (in the functions' `.dev.vars` locally; without it every search fails) and adds an `engine` object with the region and turbopuffer's server time.

```bash
# needs TURBOPUFFER_API_KEY in .env; STAGING=<branch> reads that staging server's database
STAGING=master yarn indexToTurbopuffer --index pages --dry-run   # rows + stats to tmp/, no upload
yarn indexToTurbopuffer --index pages --from-file tmp/owid-pages-spike-v1.json --batches 1 --regions aws-eu-central-1
yarn indexToTurbopuffer --index pages --from-file tmp/owid-pages-spike-v1.json   # every region
yarn queryTurbopuffer --index pages --check
yarn queryTurbopuffer --index charts --region aws-us-east-1 "co2" "poulation"
```

A full run upserts every row (re-embedding it) and then deletes rows an earlier run wrote, like Algolia's `replaceAllObjects`, in each region in turn.

## Regions

Each namespace exists in Frankfurt (`aws-eu-central-1`) and N. Virginia (`aws-us-east-1`); turbopuffer has no cross-region replication, so the indexer writes both. `/api/search` queries N. Virginia for readers Cloudflare places in North or South America (`request.cf.continent`) and Frankfurt for everyone else. Both regions serve `baai/bge-m3`, zerank-2 and the Voyage rerank models. A second region doubles the storage and write cost (cents per full run) but not the query cost, since each search goes to one region.

## Rows

One row per record, featured-metric (FM) copies included: typed searches exclude them (`isFM:false`), so they matter only for browsing without a query.

`popularity` is the 7-day views (`views_7d`) log-scaled to 0–1, `ln(1 + views) / ln(1 + max views)`: the median row (3 views) scores 0.14, p90 (317) 0.60, p99 (2,980) 0.83, and the most viewed (15,131) 1 (staging database, 2026-11-30). See [Popularity and featured metrics](#popularity-and-featured-metrics).

| Attribute                                            | Index                          | From                                                                                                                         |
| ---------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                 |                                | `objectID` (hashed if over 64 bytes)                                                                                         |
| `chart_key`                                          | filterable                     | `id`, the grouping key Algolia uses for `distinct`                                                                           |
| `type`, `slug`, `queryParams`                        | `type` filterable              | same                                                                                                                         |
| `title`, `subtitle`, `variantName`, `containerTitle` | full-text, stemmed             | same                                                                                                                         |
| `tags`                                               | full-text, stemmed, filterable | same                                                                                                                         |
| `availableEntities`                                  | filterable                     | same, for the country filter; not searched                                                                                   |
| `source`                                             |                                | same, the sources line shown under a hit's title                                                                             |
| `search_text`                                        | `baai/bge-m3` embedding, fuzzy | title (variant), container title, the first 300 characters of the subtitle, and tags; also the text T4's rerank model scores |
| `popularity`                                         |                                | log-scaled `views_7d`, 0–1; an FM copy carries its chart's                                                                   |
| `isFM`, `fmRank`                                     | `isFM` filterable              | whether the row is an FM copy, and the copy's `ranking` in its topic (1 first; 0 on other rows)                              |

### Pages

One row per record of the Algolia pages index (a page's content chunk), 18,302 rows for 2,014 pages on 2026-11-25, 10,169 of them profile pages instantiated per country. `path` groups a page's chunks, like Algolia's `distinct` on `path` (a data insight and an article can share a slug). `title`, `excerpt`, `content` and `tags` are full-text and stemmed, `authors` full-text. `search_text` is the title, excerpt and chunk, embedded with `baai/bge-m3` and scored by T4's rerank model. `popularity` is the record score (1,000 × importance + 7-day views), log-scaled to 0–1 like the charts' views. Importance is set per page type (topic pages 3, profiles and the about page 1, articles and data insights 0), so pages mostly sort by type: profiles score about 0.74, topic pages 0.86–0.90 and articles 0.4–0.6.

The two halves of T3 and T4 can return different chunks of one page, so hybrid queries fetch every candidate and keep each page's first row after the fusion or rerank, before cutting the page.

## Popularity and featured metrics

The charts index ranks by two signals besides the text: how many people view a chart, and the featured metrics (FMs) editors pick per topic in the admin.

- **`popularity` is the 7-day views, log-scaled to 0–1** at index time: `ln(1 + views) / ln(1 + max views)`, the formula of the analytics service's `analytics_popularity`. Views are heavy-tailed, and the log spreads them over the whole range without a tuned midpoint, so every query weighs popularity on one scale: the text half adds a multiple of it (2 on the search page, 1 in autocomplete), the all-charts block adds 0.2 of it to the rerank score. The 7-day window is volatile; it stays until the click-fitted experiment below replaces it.
- **Browsing without a query** sorts by `isFM` desc, `fmRank`, `popularity`, `id`: a topic's FM copies come first in the editors' order, then its other charts by views. Without a topic, the first FM of every topic comes first, the most viewed one leading (Algolia puts the shortest titles first there).

### What Algolia's `score` did

Algolia orders the results that tie on its text criteria by `score`, and for ordinary queries nearly all of them tie, so the score is most of its ranking. The score combined four hand-set pieces:

| Piece                          | Value                                                                                     | Why                                                                                                                                                             |
| ------------------------------ | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base score                     | `views_7d + 500 × related articles`, scaled linearly to 1,000–10,000 by the largest score | One formula for charts, explorer views and multi-dim views, scaled together: scaling each type separately put weak multi-dim views above popular charts (#6493) |
| FM copies                      | `11000 − ranking`, above every other record                                               | A topic's FMs come first in the editors' order when browsing it (#4711); `isFM:false` drops them from typed queries                                             |
| FM source bonus                | +500 on the original chart of every FM                                                    | A small lift for FM charts in typed searches (#6493)                                                                                                            |
| `boostInSearch` (admin button) | raises the original chart to at least 9,500                                               | A strong lift for chosen FMs in typed searches, "mostly to fix the GDP chart problem" (#6493); one FM (GDP, `gdp-worldbank`) has it                             |

turbopuffer keeps the FM copies' order (as `fmRank`) and, as a hack, `boostInSearch`: a boosted chart gets popularity 1, the most viewed chart's, whatever its own views (GDP's would be 0.75), so "gdp" suggests GDP first. It drops the rest: the related-articles term, the scaling and the +500 bonus. The reasoning: each was an eyeballed constant, and starting from one measured signal lets every later addition be compared against it. Re-adding one is a follow-up that has to earn its place in a comparison.

Next experiments, in order:

1. A longer views window (`views_365d`), steadier than a week and less driven by news.
2. Popularity fitted from what readers click: GA4 logs searches (`owid.site_search`) and result clicks with their position (`owid.site_search_result_click`), so a position-bias-corrected click rate per chart could replace raw views.

### Comparison with the old scoring

Both scorings were loaded from one read of the staging database (2026-11-30) and queried through the endpoint's own functions for the 40 most frequent searches of the last 30 days, 11 browse lists and the 172 typed all-charts block searches. Running the old scoring twice gave identical results except for one list each, so the differences below come from the scoring.

- **Search page, typed:** 97% of the top 10 the same, the same first result for 40 of 40 queries. The rerank orders these, so popularity only picks candidates.
- **Browsing a topic:** the FM copies come first in the same order as Algolia's for every topic tried; the charts after them follow views instead of views plus related articles.
- **Autocomplete:** the same first suggestion for 24 of 40 queries, all three the same for 14. The changes follow views: "hdi" now suggests the Human Development Index second (4,783 weekly views; 1,530 on the old score's scale), in place of a democracy explorer view and the Living Planet Index, "ai" suggests AI charts instead of foreign aid, and "gdp" still suggests GDP first, through `boostInSearch`, then GDP per capita (5,687 views against GDP's 1,331). Some queries now fill the slots with views of one popular explorer or multi-dim ("electricity" all three, "population growth" two). Against production Algolia's top search results as a rough reference, its first result is among the three suggestions for 21 of 40 queries, against 25 with the old scoring.
- **All-charts block:** Algolia's first chart is in the top 5 for 155 of 172 searches, against 158 with the old scoring; the lists that moved swapped near-equal charts ("meat", "measles", "life expectancy at birth"). 152 at weight 0.1, 155 from 0.2 to 0.5.

## Query shapes

Every search is one call to turbopuffer. With a query it's one of two shapes:

- **Text match** (autocomplete, and the text half below): the sum of BM25 over the index's text fields (charts: title ×3, subtitle, tags, variantName, containerTitle) with the last word as a prefix, plus a weighted `popularity` (0–1), over rows that contain a query word. The query's synonyms from `synonyms.ts` (in `@ourworldindata/utils`, the list Algolia's index also gets) are matched and scored like its own words, without the prefix match; autocomplete only matches them. Charts add a whole-query `Fuzzy` match on `search_text` (one edit from 6 characters). Pages run without it: matching the whole query against 1,000-character chunks added 150–350 ms of server time, and typo queries ("poverity", "vacines", "life expectency", "renewable enrgy") returned the same top results without it, since the vector half finds them.
- **Reranked** (the search page's charts and pages, the all-charts block): the text match and an ANN query on `search_text` each give a pool of candidates (50 for charts, 20 for pages), and zerank-2 scores them all on `search_text`. Popularity is then added to the model score (`rerankPopularityWeight`: 0.005 on the search page's charts, 0.2 in the all-charts block, none for pages). The pool must be deeper than a page; the endpoint ranks at most 100 results and cuts every page from them.

Without a query, rows come in the index's browse order. Every shape returns one row per `chart_key` (`limit.per`), which an FM copy shares with its chart; the reranked shape fetches every candidate and keeps each result's first row after the rerank, since the two halves can return different chunks of one page.

The text half's popularity term only decides which candidates reach the rerank, but it matters: without it (2026-12-01, the 40 most frequent searches), 9 of 40 search-page lists changed against none between two runs with it, and the pool filled with whatever matches the words best: "energy" listed nine IPCC scenario views in its top 10, and the page search lost the Energy topic page from its top 5. Agreement with Algolia's first result didn't change (23 of 40 in the top 10 either way).

On the search page, the rerank scores most candidates of a broad query within 0.00001 of 1 ("co2 emissions": 72 of 72), so without popularity their order comes down to the sixth decimal. Replaying the 40 most frequent searches offline from the reranked rows (2026-12-01), any weight from 0.001 to 0.2 moved the first page toward Algolia's by about the same amount: Algolia's first result in the top 3 for 23–26 of 40 instead of 17, in the top 10 for 30–32 instead of 23, and the first topic card the same as Algolia's charts vote for in 37–39 of 40 instead of 36. The differences between weights are within a run's noise. From 0.01 up, "population" lists popular COVID vaccination views (model score 0.996–0.999), so the search page uses 0.005, which only breaks near-ties. "co2 emissions" then has Algolia's top 7 as its top 7, in a different order (7-day views put annual CO₂ emissions first, Algolia's score put per capita first); Algolia's 8th to 10th (CO₂ against GDP and consumption-based emissions) aren't among the candidates.

The evaluation below compared five variants, through request parameters removed once the tuning settled (last in `4f1d4f490f`): T0 the BM25 sum alone, T1 the text match, T2 T1 with the fuzzy match, T3 T1 and the ANN query fused with RRF, and T4 the reranked shape. It also tried other rerank models (`voyage/rerank-3`, `-lite`), the query's synonyms in the rerank query (`rsyn`) and a popularity blend (`popw`). The site runs T4 with zerank-2.

## Algolia settings not ported

None of the charts index's settings in `configureAlgolia.ts` were measured, so the spike starts without them and adds one back only if a benchmark query shows it is needed.

| Algolia setting                                                                                                            | Why it exists                                                                    | In turbopuffer                                                            |
| -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `ranking` order (typo, words, exact, attribute, custom, proximity)                                                         | Text match decides; popularity only breaks ties                                  | BM25 sum plus a weighted popularity term (T1)                             |
| `customRanking: desc(score)`                                                                                               | Popular charts first among equal text matches                                    | `popularity` in T1                                                        |
| `customRanking: asc(viewTitleIndexWithinExplorer)`                                                                         | Avoid several explorer views with the same title                                 | Not ported; no explorer view is downranked as a near-duplicate today      |
| `customRanking: asc(titleLength)`                                                                                          | Prefer shorter, more general titles                                              | Not ported (BM25 length normalisation does part of it)                    |
| `searchableAttributes` order                                                                                               | Title matches over subtitle and tag matches                                      | Title weight 3                                                            |
| `slug`, `availableEntities`, `datasetProducers` searchable                                                                 | Match slugs, country names and producers in the query                            | Not searched; countries come in as a filter                               |
| `disableExactOnAttributes`, `disableTypoToleranceOnAttributes`, `disablePrefixOnAttributes` on subtitle, tags and entities | Demote matches only in long or secondary fields; "corn" shouldn't match "corner" | Not ported                                                                |
| `optionalWords: ["vs"]`                                                                                                    | "x vs y" finds charts without "vs"                                               | Not ported (BM25 doesn't require every word)                              |
| `removeStopWords`, `ignorePlurals`, `alternativesAsExact`                                                                  | Stop words don't block matches; plurals count as exact                           | Stemming on every full-text field (v2); stop words are removed by default |
| Typo tolerance (Algolia default)                                                                                           | Misspelled queries                                                               | `fuzzy=1`, T2's `Fuzzy` (whole query, 6+ characters)                      |
| Synonyms (`synonyms.ts` and country variant names)                                                                         | "USA", "gnp" and similar                                                         | `synonyms=1`, as query expansion                                          |
| `distinct` on `id`                                                                                                         | One hit per chart                                                                | `limit.per` on `chart_key`                                                |
| `unretrievableAttributes: score, views_7d`                                                                                 | Popularity isn't public                                                          | turbopuffer is server-side only; a backend must not return `popularity`   |
| Record shrinking to 20 KB, `processAvailableEntities` ordering                                                             | Algolia's record size limit and synonym quirk                                    | Not needed: turbopuffer limits each array element, not the array          |

## Found on the first load

- **"co2" doesn't match "CO₂".** The tokenizer splits `CO₂` into `co` and `₂`, so the query token `co2` matches no title that writes the subscript. T0's "co2" hits come from other fields, with tied scores, and T1 then ranks them by popularity alone. Algolia covers this with synonyms. Fix candidates: normalise subscripts to digits in the indexed text, or add a synonym-expanded query.
- **Prefix matches score a constant 1.0**, and `last_as_prefix` also lowers the score of exact matches of the last token (`co₂` on titles: 10.99 without it, 6.49 with it).
- **T2's `Fuzzy` term adds a constant 1.0 to every row it matches**, so on a misspelled query ("poulation") the ranking among fuzzy matches is popularity alone, and any row whose `search_text` has a near-token comes in ("GDP per capita" subtitles mention population).
- **Server time on the built index is 8–30 ms for every arm** (warm cache, the four smoke-test queries); embedding the query for T3 adds about 10–15 ms. Fuzzy and BM25 queries take several times longer while the index is still building after a write.
- **Typos** (five queries tried: "poulation", "lfie expectancy", "eletricity", "democrcy", "child mortallity"): T0 and T1 find nothing for a fully misspelled single word; T2 and T3 both return relevant charts, but T2 sometimes puts a popular unrelated chart first ("eletricity" → "CO₂ emissions per capita"), because its fuzzy term scores every match the same.

## Tuning and rerank results

The search evaluator (`experiments/search_demand` in the analytics repo, 300 real queries sampled by volume, Haiku judge) compared each variant with production in the same run. A query counts as served when its best result, discounted by rank, scores at least 1.5 of 3. The judge sees both engines' results in one prompt, so production's own score moves by about ±2 points between runs; the difference within a run is the number to read. The 95% intervals come from resampling queries.

| Variant (2026-11-25)                           | Served | vs production        | Breaks | Round trip p50 |
| ---------------------------------------------- | ------ | -------------------- | ------ | -------------- |
| T3                                             | 69.1%  | +2.3 (−5.0, +8.8)    | 11.1%  | 62 ms          |
| T3, `synonyms=1&fuzzy=1&pool=100`              | 73.3%  | +4.3 (−0.6, +9.1)    | 7.6%   | 60 ms          |
| same on v2 (stemming, richer `search_text`)    | 74.2%  | +5.9 (+0.9, +11.2)   | 8.3%   | 77 ms          |
| T4, zerank-2, `pool=50`                        | 81.3%  | +13.5 (+8.4, +18.7)  | 5.1%   | 198 ms         |
| T4, voyage/rerank-3, `pool=50`                 | 82.9%  | +15.6 (+9.7, +21.4)  | 4.3%   | 289 ms         |
| Algolia + `clef-flash` rerank + topics (#7869) | 82.7%  | +13.9 (+10.2, +18.1) | 0.3%   | 298 ms         |

"Breaks" is the share of volume production serves and the variant doesn't. Synonyms did most of the first-stage gain ("defense" → military, "college" → tertiary, "rni"). Pool depth alone changed nothing. The round trips run from a laptop through a local `wrangler pages dev` (turbopuffer) or the rerank PR's staging server (`clef-flash`), so they rank the variants rather than predict production.

The variants were tuned on those 300 queries, so the two reranked ones were also run on a 600-query sample: on its ~250 queries outside the tuning set, T4 (Voyage) served 81.5% against production's 59.8% (+21.7, interval +16.2 to +27.3, breaks 2.0%), and `clef-flash` 78.6% against 63.1% (+15.5, breaks 0.8%).

Judged head to head in one run on the 600 queries, T4 (Voyage) served 84.1% and `clef-flash` 80.2% (+3.8, interval 0.0 to +7.5; on the held-out queries +5.1, interval +0.8 to +9.8). Round trips were similar: p50 288 ms for T4, 256 ms for `clef-flash`.

- **Where T4 loses**, the rerank model's score replaces everything else: broad one-word queries ("energy", "agriculture", "economy") get narrower charts instead of the popular broad ones, since popularity no longer counts, and abbreviations ("rni", "pib", "sdg 7") lose because the model scores the bare query against `search_text` without the synonyms that brought the right charts into the pool. `clef-flash` reorders Algolia's own hits, so it almost never loses what production finds.
- **A T4 call** takes about 200 ms of server time, nearly all of it the rerank, and bills about 4,700 rerank tokens (≈ $0.0002 with voyage/rerank-3, half with zerank-2) plus 2.56 GB queried (two sub-queries at the 1.28 GB minimum each). The rerank dominates: about $240 per million searches with voyage/rerank-3 and $120 with zerank-2, against about $3 for the queried bytes at turbopuffer's listed ≤ $1 per PB.
- **turbopuffer rate-limits model reranking** to 2,500 candidate documents per second per organization and model (burst 10,000); T4 sends up to 100 per search, so about 25 searches per second.

### Follow-ups on T4's losses

Three ideas against the two loss patterns above, each judged head to head against T4 (Voyage, `pool=50`) on the 600-query sample. The patterns were read off these same queries, so none of it is held out.

| Variant against T4                                                 | T4    | Variant | Difference (95% CI) | Fixes | Breaks | Round trip p50 |
| ------------------------------------------------------------------ | ----- | ------- | ------------------- | ----- | ------ | -------------- |
| `rsyn=1`                                                           | 83.0% | 83.5%   | +0.5 (−0.9, +1.9)   | 2.0%  | 1.5%   | 297 ms         |
| `rsyn=1&popw=0.05`                                                 | 83.2% | 85.0%   | +1.8 (−0.8, +4.8)   | 3.9%  | 2.2%   | 314 ms         |
| `clef-flash` over T3's top 30 (#7869's rerank; not on this branch) | 85.0% | 84.7%   | −0.4 (−4.1, +2.7)   | 4.9%  | 5.3%   | 264 ms         |

- **None beats T4 by more than the noise.** Synonyms in the rerank query fix the abbreviations they were aimed at ("pib", "bip", "gdp in ch") and lose about as many others. The popularity blend adds the broad queries ("energy", "economy") and loses others ("income", "deforestation"); its +1.8 rests on a tuned constant.
- **`clef-flash` over turbopuffer's candidates trades rather than adds:** it wins broad and odd queries ("economy", "population by country", "sdg 7") and loses short and foreign-language ones that T4's model gets ("sugar", "rni", "sur corea", "produit interieur brut"). It matches T4 with one model call fewer, at Workers AI's price instead of the rerank tokens.

## Final comparison with production

T4 with zerank-2 on every section, against production Algolia on fresh volume-weighted samples (2026-11-25). Charts use `synonyms=1&fuzzy=1&pool=50`, pages `synonyms=1&pool=20` with the site's page types (`article`, `about-page`) or `data-insight`.

| Section       | Queries | Production | T4    | Difference (95% CI)  | Breaks | Fixes | NDCG@5        |
| ------------- | ------- | ---------- | ----- | -------------------- | ------ | ----- | ------------- |
| Charts        | 539     | 67.2%      | 82.0% | +14.8 (+10.9, +19.0) | 4.6%   | 19.4% | 0.801 → 0.933 |
| Articles      | 318     | 44.9%      | 63.1% | +18.2 (+11.6, +25.1) | 6.1%   | 24.3% | 0.779 → 0.901 |
| Data insights | 318     | 45.6%      | 60.7% | +15.2 (+10.2, +20.5) | 4.1%   | 19.3% | 0.715 → 0.926 |

- **Losses:** abbreviations and other languages ("pib", "rni", "bip"), broad one-word queries ("population pyramid", "weather"), articles found at rank 2 instead of 1 ("literacy rate", "life expectancy"), and author queries, since the rerank text has no authors.
- **Latency** from a laptop in Europe to Frankfurt, median: production (Algolia, called directly) 63–65 ms; T4 through the function 224 ms for charts, 277 ms for articles, 238 ms for data insights, of which 186–265 ms is turbopuffer's server time. A results page queries its sections in parallel, so it waits for the slowest. From America, Frankfurt adds roughly 60–80 ms.
- **Cost** at ~7,700 searches/day: the three reranks bill ~16,500 tokens per search, ≈ $96/month with zerank-2 (GA4 counted 7,470 non-empty searches a day on the search page for Nov 19–25; Algolia's request counts are higher because each search page, topic browse and autocomplete keystroke sends several requests); queries ≈ $2; a full reindex of both namespaces is $0.40 per region (≤ $12/month if daily). About $100–115/month in one region, which covers the $16 plan minimum.

## Search bar autocomplete

`/api/search?type=autocomplete` answers the search bar's suggestions (`autocompleteTurbopuffer` in `functions/api/search/turbopufferSearch.ts`). It fires on every keystroke after a 200 ms debounce, so it needs no rerank and leaves out vectors: T1 over titles only (no subtitle, tags or page body, whose matches read as noise next to the typed text), the last word as a prefix, and synonyms that widen the match without scoring, so "co2" finds "CO₂" titles while "gdp" keeps "GDP per capita" above "Gross domestic product (GDP)". Popularity (0–1, weight 1) stays at most the 1.0 a prefix match scores, so the title match decides and popularity orders equal matches. Each answer runs four queries in parallel: charts (ten fetched, shown three with each title once, since a chart and its explorer and multi-dim views often share one), pages other than profiles and featured viz (two), the featured viz pinned for the query, and one profile, with a 0.5 boost for the reader's country (`userCountry`). Whole answers are cached at the edge for an hour by URL (query and country); the three queries that don't depend on the country are also cached by query alone, so a new country for a cached query runs only the profile query.

Measured 2026-11-30 from a laptop in Europe against Frankfurt, 37 partial queries (typos and a nonsense string included):

| Path                                              | p50               |
| ------------------------------------------------- | ----------------- |
| turbopuffer server time per query                 | ~11 ms            |
| one query, laptop → Frankfurt                     | ~43 ms            |
| Algolia autocomplete (production, direct)         | ~40 ms            |
| local `wrangler pages dev`, uncached (30 queries) | 51 ms (p90 70 ms) |
| local `wrangler pages dev`, edge-cached           | 3 ms              |

Cost: four queries at the 1.28 GB minimum, about $5 per million uncached answers (unmeasured volume: at an assumed 40,000 uncached answers a day, about $6 a month).

Against Algolia's current suggestions, prefixes ("pop", "life exp", "co2", "gdp per", "child mort", "energy", "covid", "literacy") give comparable charts and pages. Known differences: a fully misspelled word ("poulation", "eletricity") suggests nothing (Algolia's typo tolerance finds them; `Fuzzy` on titles brought in unrelated popular charts), stemming can match a different word ("fertility r" → "Fertilizers"), the highlight covers the whole matched word rather than the typed prefix, and "co2" finds "CO₂" titles without highlighting them.

## All-charts block

`/api/search?type=all-charts` answers the all-charts block on topic pages (`searchAllChartsBlockTurbopuffer`), and the bake fetches each block's first page from it. It searches like the search page's charts (T4, zerank-2, synonyms, fuzzy, pool 50), filtered to charts and multi-dim views tagged with any of the gdoc's topics and available for every country typed into the block, with `rerankPopularityWeight` 0.2. Without a query it lists the topics' charts in the browse order (FM copies first), and counts one result per `chart_key` (a topic's FM copy can be listed without its chart, which needn't carry the tag).

The weight comes from replaying 172 typed block searches (the suggestion chips and a chip plus a country on the blocks' gdocs) against Algolia's results for the same searches (2026-11-30). Algolia's first chart was in turbopuffer's top 5 for 128 of them (127 on log-scaled views) with T4 alone, since the rerank scores a topic's charts alike and ranks narrow ones above the topic's flagship charts ("cigarettes" on Smoking put sales above the share of adults who smoke), and for 162–163 with any weight from 0.05 to 0.3, on the old score-based popularity. On log-scaled 7-day views it is 147 at the search page's 0.005, 152 at 0.1 and 155 from 0.2 to 0.5 (old scoring: 158), so agreement with Algolia still can't pick the weight; 0.2 stays. Where it disagrees: "cropland" on Land Use lists the popular agricultural-land charts before the literal matches ("grazing" now has Algolia's first chart 4th), "measles" on Vaccination puts case and death charts before vaccination coverage, and "conflict" on War and Peace (653 charts) starts with "Deaths in wars" and "Rate of wars", without Algolia's first chart (deaths in state-based conflicts by region) in its top 40.

## Open items

- **A `@ourworldindata/search` package** (follow-up, a pure move after the migration lands): the search engine (query builders, the search logic now in `functions/api/search/turbopufferSearch.ts`, synonyms, topic votes, filters, search types) in one workspace package, so search has one owner and README and the package build rejects Node-only imports into edge code. The route file stays in `functions/` as a thin handler, the UI in `site/search/` (with the result display helpers now in `utils/src/search`), and the indexer moves to `baker/search/` once the Algolia indexers are gone.
- **Autocomplete crowding:** the search bar dedupes suggestions by title, but views of one explorer or multi-dim have different titles, so a popular one can fill all three chart slots. 9 of the 40 most frequent searches get two or three suggestions from one explorer or multi-dim ("electricity": three `electricity-mix` views; "population growth": two `population-and-demography` views). Production Algolia crowds as often (8 of 40, "population density" shows the same multi-dim view three times), so this spike keeps it. Candidate fix: at most one suggestion per explorer or multi-dim (its most viewed view), at the cost of fewer ways into that one explorer.
- `--namespace` on the indexer deletes rows the run didn't write, so pointing it at another index's namespace would empty that namespace.
- **Cold starts:** Pages Functions compile every route into one Worker, so `/api/search` loads the grapher and thumbnail code too, and a cold isolate could add noticeable time to a search. If it does, a search-only Worker on a route under `/api/search*` keeps the origin but loses the per-branch staging copy.
- Peak search rate against the rerank rate limit (2,500 candidates per second per model; a search page sends up to ~180 across its three sections, so about 14 searches per second).
- `/api/search` no longer has the Algolia backend's closest matches, topic validation, and `availableTabs` and dates on hits; `nbHits` counts only the rows returned (at most 100).
