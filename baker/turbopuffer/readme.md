# turbopuffer search indexes

Charts and pages indexes in [turbopuffer](https://turbopuffer.com), built from the same records as the Algolia indexes in `baker/algolia/`. turbopuffer serves BM25 full-text search, vector search and a managed rerank model from one service; the plan is for site search to move to it from Algolia one surface at a time. The query side lives in `packages/@ourworldindata/utils/src/search/turbopuffer.ts` (namespaces, regions) and the readers that use it.

## What's here

- `indexToTurbopuffer.ts --index charts` builds the Algolia charts index's records (charts, explorer views, multi-dim views and the featured-metric copies) through `getChartIndexRecords` in `baker/algolia/utils/chartIndexRecords.ts`, which the Algolia indexer also calls, and writes them to the `owid-charts-v1` namespace.
- `indexToTurbopuffer.ts --index pages` does the same for the Algolia pages index's records (`getPagesRecords` in `baker/algolia/utils/pages.ts`: articles, data insights, topic, about and profile pages, one record per 1,000-character content chunk) and the `owid-pages-v1` namespace.
- `namespaces.ts` holds the schemas and the record-to-row mappings.

```bash
# needs TURBOPUFFER_API_KEY in .env; STAGING=<branch> reads that staging server's database
STAGING=master yarn indexToTurbopuffer --index pages --dry-run   # rows + stats to tmp/ and each region's plan, no writes
yarn indexToTurbopuffer --index pages --from-file tmp/owid-pages-v1.json --namespace owid-pages-test --batches 1 --regions aws-eu-central-1
TURBOPUFFER_INDEXING=true yarn indexToTurbopuffer --index pages   # the production namespace, every region in TURBOPUFFER_REGIONS
```

Every reader shares one set of namespaces, so writing the index's own namespace takes `TURBOPUFFER_INDEXING=true`, which only the scheduled indexer sets (like `ALGOLIA_INDEXING`); anything else writes another namespace with `--namespace`. Keys are scoped per turbopuffer organisation, so the catch only matters where a key can write production's: there, a run by hand against a local or staging database would replace what readers get with stale rows, and then delete the newer ones as left over from an earlier run.

### Staging servers

`TURBOPUFFER_NAMESPACE_PREFIX` works like `ALGOLIA_INDEX_PREFIX`: with it set, the indexer, `queryTurbopuffer` and `/api/search` all use `<prefix>-owid-charts-v1` and `<prefix>-owid-pages-v1` (`prefixedIndex` in `turbopuffer.ts`) instead of production's names, and writing them needs no `TURBOPUFFER_INDEXING`. A staging server gets it from the `staging-turbopuffer` PR label: the ops scripts set the prefix to the server's name, give it a key to the `Staging` turbopuffer organisation, index both namespaces on every push and delete them when the server goes (`yarn indexToTurbopuffer --index <name> --delete`). Without the label, a staging server searches production's namespaces with a read-only key and can't index.

### Incremental runs

A run writes only what changed since the last one (`incremental.ts`), instead of re-embedding every row. Every row carries `content_hash`, a hash of all its attributes but the volatile ones (`popularity`, and `fmRank` for charts) and of the schema. For each region, the run reads every row's id, hash and volatile attributes back from the namespace, then:

- upserts the rows that are new or whose hash changed: turbopuffer embeds these, which is most of a write's cost;
- patches the volatile attributes of the other rows where they moved: a patch isn't re-embedded and is billed by its bytes;
- deletes the ids it no longer builds.

The comparison happens in the indexer because turbopuffer's conditional upserts still bill the embedding of every row they're sent.

- **First run, schema change**: a namespace written before hashes existed, or after a change to the schema (which is part of the hash), gets every row upserted once. `--full` upserts every row anyway, for a change the hash can't see, such as turbopuffer's embedding model.
- **Failures**: upserts go first and deletes last, and every run plans from what the namespace holds, so a run that fails partway is finished by the next one. Each region is planned on its own, so a region that missed a run catches up.
- **Mass deletes**: a run that would delete over 10% of a namespace (and over 500 rows) stops before writing to any region, since that's more likely a build that came back short than content going away. Check the build, then rerun with `--allow-mass-delete`.
- **Unstable attributes**: an attribute whose value differs between two builds of the same content (an array in another order, say) would re-embed its rows on every run. `--dry-run` with `TURBOPUFFER_API_KEY` set prints each region's plan and which attributes changed on a sample of the rows it would upsert.

A full write of both indexes costs about $0.40 per region.

A schema change gets a new namespace (bump the `-v1` suffix in `turbopuffer.ts`) instead of a change in place: load the new one, switch the readers, then delete the old one.

## Regions

turbopuffer has no cross-region replication or geo-routing: each region is its own endpoint (`https://<region>.turbopuffer.com`) with its own copy of every namespace. `TURBOPUFFER_REGIONS` lists the regions in use, comma-separated, out of Frankfurt (`aws-eu-central-1`) and Oregon (`aws-us-west-2`); unset, it's Frankfurt alone (`parseTurbopufferRegions` in `turbopuffer.ts`).

Why these two: the embedding (`baai/bge-m3`) and rerank (`zeroentropy/zerank-2`) models aren't offered in any Asian, Australian or South American region, so a write or query there fails with a 400 (checked December 2026). N. Virginia offers them but took ~60 ms longer to embed a query than Frankfurt or Oregon, which cancels most of its shorter round trip for the US East Coast; Oregon is about as fast for the East Coast and much nearer the West Coast and East Asia.

- The indexer writes the same rows to every listed region, one after the other (`--regions` overrides the list for one run).
- `/api/search` tries the listed region nearer the Cloudflare data center running the request first, since that's where the query leaves from: Oregon from data centers in the Americas, Oceania and East Asia, Frankfurt from everywhere else (`request.cf.colo` and the lists beside `turbopufferRegionsForReader`). A client behind a VPN or a cloud host can be placed on another continent than the data center it reaches. A data center missing from the lists falls back to where the reader is, by great-circle distance from the coordinates Cloudflare places them at (`request.cf.latitude`/`longitude`). Oregon gets a 2,000 km head start, because the Pacific cables run straight while traffic from East Asia to Europe goes the long way round: that keeps Hong Kong, Shanghai, Taipei, Seoul and Manila on Oregon and Singapore, India and the rest of Southeast Asia on Frankfurt. Without coordinates it goes by continent and country (`request.cf.continent`, `country`). A 400 isn't retried elsewhere, so a region whose models are missing breaks search. If that region fails (no response within 10 s, a missing namespace, a 408, a 429 or a 5xx), the query goes to the next listed region (`postQuery`).

To add a region, load it first (`TURBOPUFFER_INDEXING=true yarn indexToTurbopuffer --index <name> --regions aws-us-west-2` for both indexes), then add it to `TURBOPUFFER_REGIONS` for the scheduled indexer and for the Cloudflare Pages project. A second region doubles the storage and write cost but not the query cost, since each search goes to one region unless it fails over.

## Rows

One row per record, featured-metric (FM) copies included: typed searches exclude them (`isFM:false`), so they matter only for browsing without a query.

| Attribute                                            | Index                                        | From                                                                                                                                       |
| ---------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`                                                 |                                              | `objectID` (hashed if over 64 bytes)                                                                                                       |
| `chart_key`                                          | filterable                                   | `id`, the grouping key Algolia uses for `distinct`                                                                                         |
| `type`, `slug`, `queryParams`                        | `type` filterable                            | same                                                                                                                                       |
| `title`, `subtitle`, `variantName`, `containerTitle` | full-text, stemmed                           | same                                                                                                                                       |
| `title_raw`                                          | full-text, unstemmed                         | the title as typed, so the search bar's prefix match finds "population" for "populat"                                                      |
| `tags`                                               | full-text, stemmed, filterable               | same                                                                                                                                       |
| `availableEntities`                                  | filterable                                   | same, for the country filter; not searched                                                                                                 |
| `source`                                             |                                              | same, the sources line shown under a hit's title                                                                                           |
| `availableTabs`, `publishedAt`, `updatedAt`, …       |                                              | same, returned by `/api/search` but not searched                                                                                           |
| `search_text`                                        | `baai/bge-m3` embedding, fuzzy               | title (variant), container title, the first 300 characters of the subtitle, and tags                                                       |
| `popularity`                                         |                                              | log-scaled `views_7d`, 0–1; an FM copy carries its chart's, without the boost                                                              |
| `isFM`, `isIncomeGroupSpecificFM`, `fmRank`          | `isFM`, `isIncomeGroupSpecificFM` filterable | whether the row is an FM copy, whether that copy is for one income group, and the copy's `ranking` in its topic (1 first; 0 on other rows) |
| `indexed_at`                                         |                                              | the start time of the run that last upserted or patched the row                                                                            |
| `content_hash`                                       |                                              | a hash of the row but its volatile attributes, so an unchanged row isn't upserted again                                                    |

`search_text` gathers everything that says what a chart is about: a bare title like "Population" embeds close to every query.

### Pages

One row per record of the Algolia pages index (a page's content chunk): about 18,000 rows for 2,000 pages, most of them profile pages instantiated per country. `path` groups a page's chunks, like Algolia's `distinct` on `path` (a data insight and an article can share a slug). `title`, `excerpt`, `content` and `tags` are full-text and stemmed, `authors` full-text, and `title_raw` holds the title again, unstemmed, for the search bar. `search_text` is the title, excerpt and chunk. `popularity` is the record score (1,000 × importance + 7-day views), log-scaled to 0–1 like the charts' views. Importance is set per page type (topic pages 3, profiles and the about page 1, articles and data insights 0), so it keeps the editorial ordering by page type that Algolia's score had.

## Popularity and featured metrics

The charts index ranks by two signals besides the text: how many people view a chart, and the featured metrics (FMs) editors pick per topic in the admin.

- **`popularity` is the 7-day views, log-scaled to 0–1**: `ln(1 + views) / ln(1 + max views)`, the formula of the analytics service's `analytics_popularity`. Views are heavy-tailed, and the log spreads them over the whole range without a tuned midpoint, so every query weighs popularity on one scale. Over the 14,737 chart rows, the median scores 0.27, p90 0.72 and p99 0.93.
- **A multi-dim view counts only its own views.** The Algolia records give every view of a multi-dim that replaced an explorer the explorer's busiest view count, which put all 920 views of population-and-demography above the Population chart for "population". For its first week, a just-migrated multi-dim's views rank as if they were new.
- **FM copies keep their editors' order** as `fmRank`, so browsing a topic lists its FMs first, as Algolia's `11000 − ranking` score did.
- **`boostInSearch`** (the admin's "boost in search" button) is kept as a hack: a boosted chart gets popularity 1, the most viewed chart's, whatever its own views, so "gdp" suggests the GDP chart first (#6493).

Algolia's `score` also had a related-articles term (`+500 × related articles`), a linear scaling to 1,000–10,000 and a +500 bonus on every FM's original chart, all set by hand. turbopuffer starts from views alone, so any of them added back has to show its effect in a comparison.

## Query shapes

The query shapes live in `packages/@ourworldindata/utils/src/search/turbopuffer.ts` (`queryTurbopuffer`, `countTurbopuffer`). Every search is one call to turbopuffer. With a query it's one of two shapes:

- **Text match**: the sum of BM25 over the index's text fields (charts: title ×3, subtitle, tags, variantName, containerTitle) with the last word as a prefix, plus a weighted `popularity`, over rows that contain a query word. The query's synonyms from `synonyms.ts` (the list Algolia's index also gets) are scored like its own words, without the prefix match, and each matches only as a whole phrase, as in Algolia ("one year old", an "infant" synonym, doesn't match every row with "year"). Charts add a `Fuzzy` match on `search_text` (one edit from 6 characters) for one-word queries, where a typo leaves nothing else to match on. A longer query is left without it: turbopuffer matches the whole query as one string, which added 0.6–1.6 s of server time to a query of several words or a slug, and without it the query's other words and the vector half found the same top 10 charts for 16 of 18 such queries. Pages run without it: against 1,000-character chunks it costs 150–350 ms of server time, and the vector half finds typo queries anyway.
- **Reranked**: the text match and a vector (ANN) query on `search_text` each give a pool of candidates, and the rerank model (zerank-2) scores them all on `search_text`. The model reads the query with its abbreviations spelled out (`tfr (total fertility rate)`), since on its own it takes "tfr" for total factor productivity and "cbr" for black carbon; spelling out every synonym instead made broad queries worse ("income" ranked employment charts first). A small weight of `popularity` can then be added to the model's score, which breaks the near-ties the model leaves on broad queries ("co2 emissions": 72 of 72 candidates within 0.00001 of 1), and can also outweigh a smaller real gap ("gni" puts the more popular Gini coefficient above the GNI charts). The pool must be deeper than a page.

Without a query, rows come in the index's browse order. Every shape returns one row per `chart_key` (`limit.per`), which an FM copy shares with its chart; the reranked shape fetches every candidate and keeps each result's first row after the rerank, since the two halves can return different chunks of one page.

```bash
yarn queryTurbopuffer --index pages --check   # post-load checks
yarn queryTurbopuffer --index charts --region aws-us-west-2 "co2" "poulation"
```

### Search bar autocomplete

`/api/search?type=autocomplete` answers the search bar's suggestions (`autocompleteTurbopuffer` in `functions/api/search/turbopufferSearch.ts`). It fires on every keystroke after a 200 ms debounce, so it runs the text match alone, without vectors or a rerank, and narrower than a search: titles only (a match in a subtitle, tags or a page's body reads as noise next to the typed text), with every typed word (the last as a prefix) or a synonym of it in the title. Every such title scores 1, through a synonym of any length too, as in Algolia's "exact" criterion: "co2" finds the "CO₂ ..." topic page rather than less popular articles that write "CO2", "ai" the "Artificial Intelligence" topic page and "climate change" the "Global warming" chart. A whole last word scores 1 more than a prefix ("usa" → "United States" before "usage"). Popularity, at most 1, orders equal matches. The last word also matches `title_raw`, the unstemmed title, as a prefix, since a stemmed word only matches a prefix of its stem: "populat", typed on the way to "population", starts no word of "popul" but starts "population", and "child mortalit" finds "Child mortality" rather than "Child Labor". When no title has every word, titles with all but one are ranked by BM25 ("literacy rate" → "Literacy").

Each answer runs four queries in parallel (a second round when no title has every word): charts (twenty fetched, three shown with each title once, since a chart and its explorer and multi-dim views often share one), pages other than profiles and featured viz (two), the featured viz pinned for the query, and one profile. Profile titles are all alike ("Energy in <country>"), and turbopuffer keeps BM25 statistics per namespace segment, so identical titles can score differently; a profile therefore scores 1 when its title holds every typed word (the last as a prefix) or a synonym of it ("uk" → "united kingdom") rather than its BM25 score, plus 0.5 for the reader's country (`userCountry`), so "energy" suggests the reader's energy profile and "energy fr" France's; "energy use" suggests no profile, since no profile title has "use". When no title matches at all (charts, pages or a pinned featured viz), as for a typo ("popultion") that starts no word, the chart search, whose fuzzy match and vector half find what was meant, corrects each typed word that starts no word of its top three titles to the closest one within Algolia's default typo tolerance (one edit from 4 letters, two from 8, a swap of adjacent letters counting as one, and the last word compared with the start of each title word), and all four queries run again with the corrected query ("population"), so pages, the profile and the bold follow it. Where no word is close enough, the chart search's results are the chart suggestions. A typo in one word of a longer query ("enrgy consumption") still leaves titles with all but one word ("Alcohol consumption"), so it skips that fallback: instead, a word of 4 letters or more that none of those titles has is corrected the same way against the 200 most popular chart titles with a word starting with its first two letters (one more text query, no rerank), and the four queries run again when the corrected query finds chart titles with every word ("energy consumption"). A typo in the first two letters stays uncorrected. Only such queries pay for the rerank (~400 ms), and its relevance cut keeps a nonsense string without suggestions. The three that don't depend on the reader are cached at the edge by query alone, and whole answers by query and country, each for an hour.

Measured from a laptop in Europe against Frankfurt (37 partial queries, typos and a nonsense string included): ~11 ms of turbopuffer server time per query and ~51 ms p50 for an uncached answer from a local functions server, against ~40 ms for Algolia's autocomplete. Four queries at the 1.28 GB billing minimum cost about $5 per million uncached answers.

With `last_as_prefix`, turbopuffer scores the last word as a flat 1 rather than its BM25 weight (a whole word in a title scores about 4), so "energy consumption" ranks chart titles by "energy" and lets popularity decide among them.

Known differences from Algolia's suggestions: a typo is corrected only when no chart title matches what was typed, or one word of a longer query matches none (the fallbacks above), since `Fuzzy` on titles brought in unrelated popular charts; a short prefix that starts no title word ("zx") falls back too and can suggest charts that only loosely match; stemming can match a different word ("fertility r" → "Fertilizers"); the highlight covers the whole matched word rather than the typed prefix; and "co2" finds "CO₂" titles without highlighting them. Views of one explorer or multi-dim have different titles, so a popular one can fill all three chart slots ("electricity": three `electricity-mix` views), as Algolia's suggestions also do for some queries.

### Algolia settings not ported

None of the charts index's settings in `configureAlgolia.ts` were measured, so turbopuffer starts without them, and one comes back only when a query shows it's needed.

| Algolia setting                                                                                                            | Why it exists                                                                    | In turbopuffer                                                         |
| -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `ranking` order (typo, words, exact, attribute, custom, proximity)                                                         | Text match decides; popularity only breaks ties                                  | BM25 sum plus a weighted popularity term                               |
| `customRanking: desc(score)`                                                                                               | Popular charts first among equal text matches                                    | `popularity`                                                           |
| `customRanking: asc(viewTitleIndexWithinExplorer)`                                                                         | Avoid several explorer views with the same title                                 | Not ported                                                             |
| `customRanking: asc(titleLength)`                                                                                          | Prefer shorter, more general titles                                              | Not ported (BM25 length normalisation does part of it)                 |
| `searchableAttributes` order                                                                                               | Title matches over subtitle and tag matches                                      | Title weight 3                                                         |
| `slug`, `availableEntities`, `datasetProducers` searchable                                                                 | Match slugs, country names and producers in the query                            | Not searched; countries come in as a filter                            |
| `disableExactOnAttributes`, `disableTypoToleranceOnAttributes`, `disablePrefixOnAttributes` on subtitle, tags and entities | Demote matches only in long or secondary fields; "corn" shouldn't match "corner" | Not ported                                                             |
| `optionalWords: ["vs"]`                                                                                                    | "x vs y" finds charts without "vs"                                               | Not needed (BM25 doesn't require every word)                           |
| `removeStopWords`, `ignorePlurals`, `alternativesAsExact`                                                                  | Stop words don't block matches; plurals count as exact                           | Stemming on every full-text field; stop words are removed by default   |
| Typo tolerance (Algolia default)                                                                                           | Misspelled queries                                                               | The `Fuzzy` match on charts (one-word queries, 6+ characters)          |
| Synonyms (`synonyms.ts` and country variant names)                                                                         | "USA", "gnp" and similar                                                         | Query expansion                                                        |
| `distinct` on `id`                                                                                                         | One hit per chart                                                                | `limit.per` on `chart_key`                                             |
| `unretrievableAttributes: score, views_7d`                                                                                 | Popularity isn't public                                                          | turbopuffer is server-side only; a reader must not return `popularity` |
| Record shrinking to 20 KB, `processAvailableEntities` ordering                                                             | Algolia's record size limit and synonym quirk                                    | Not needed: turbopuffer limits each array element, not the array       |
