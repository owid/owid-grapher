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
TURBOPUFFER_INDEXING=true yarn indexToTurbopuffer --index pages   # the production namespace, every region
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

Each namespace exists in Frankfurt (`aws-eu-central-1`) and N. Virginia (`aws-us-east-1`). turbopuffer has no cross-region replication, so the indexer writes both. Readers query N. Virginia for readers Cloudflare places in North or South America (`request.cf.continent`) and Frankfurt for everyone else, as long as that region is listed in `LOADED_REGIONS`. A second region doubles the storage and write cost but not the query cost, since each search goes to one region.

## Rows

One row per record, featured-metric (FM) copies included: typed searches exclude them (`isFM:false`), so they matter only for browsing without a query.

| Attribute                                            | Index                                        | From                                                                                                                                       |
| ---------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`                                                 |                                              | `objectID` (hashed if over 64 bytes)                                                                                                       |
| `chart_key`                                          | filterable                                   | `id`, the grouping key Algolia uses for `distinct`                                                                                         |
| `type`, `slug`, `queryParams`                        | `type` filterable                            | same                                                                                                                                       |
| `title`, `subtitle`, `variantName`, `containerTitle` | full-text, stemmed                           | same                                                                                                                                       |
| `tags`                                               | full-text, stemmed, filterable               | same                                                                                                                                       |
| `availableEntities`                                  | filterable                                   | same, for the country filter; not searched                                                                                                 |
| `source`                                             |                                              | same, the sources line shown under a hit's title                                                                                           |
| `availableTabs`, `publishedAt`, `updatedAt`, …       |                                              | same, returned by `/api/search` but not searched                                                                                           |
| `search_text`                                        | `baai/bge-m3` embedding, fuzzy               | title (variant), container title, the first 300 characters of the subtitle, and tags                                                       |
| `popularity`                                         |                                              | log-scaled `views_7d` plus editorial credit, 0–1; an FM copy carries its chart's                                                           |
| `isFM`, `isIncomeGroupSpecificFM`, `fmRank`          | `isFM`, `isIncomeGroupSpecificFM` filterable | whether the row is an FM copy, whether that copy is for one income group, and the copy's `ranking` in its topic (1 first; 0 on other rows) |
| `pickedFor`, `pickOrder`                             | `pickedFor` filterable                       | the topic pick lists (featured metrics) the chart is on, as `<topic>\|<income group>`, and its rank on each; [] on FM copies               |
| `indexed_at`                                         |                                              | the start time of the run that last upserted or patched the row                                                                            |
| `content_hash`                                       |                                              | a hash of the row but its volatile attributes, so an unchanged row isn't upserted again                                                    |

`search_text` gathers everything that says what a chart is about: a bare title like "Population" embeds close to every query.

### Pages

One row per record of the Algolia pages index (a page's content chunk): about 18,000 rows for 2,000 pages, most of them profile pages instantiated per country. `path` groups a page's chunks, like Algolia's `distinct` on `path` (a data insight and an article can share a slug). `title`, `excerpt`, `content` and `tags` are full-text and stemmed, `authors` full-text. `search_text` is the title, excerpt and chunk. `popularity` is the record score (1,000 × importance + 7-day views), log-scaled to 0–1 like the charts' views. Importance is set per page type (topic pages 3, profiles and the about page 1, articles and data insights 0), so it keeps the editorial ordering by page type that Algolia's score had.

## Popularity and featured metrics

The charts index ranks by two signals besides the text: how many people view a chart, and the featured metrics (FMs) editors pick per topic in the admin.

- **`popularity` is the 7-day views, log-scaled to 0–1**: `ln(1 + views) / ln(1 + max views)`, the formula of the analytics service's `analytics_popularity`. Views are heavy-tailed, and the log spreads them over the whole range without a tuned midpoint, so every query weighs popularity on one scale. Over the 14,737 chart rows, the median scores 0.27, p90 0.72 and p99 0.93.
- **A multi-dim view counts only its own views.** The Algolia records give every view of a multi-dim that replaced an explorer the explorer's busiest view count, which put all 920 views of population-and-demography above the Population chart for "population". For its first week, a just-migrated multi-dim's views rank as if they were new.
- **FM copies keep their editors' order** as `fmRank`, so browsing a topic lists its FMs first, as Algolia's `11000 − ranking` score did.
- **Topic picks** are the same featured metrics as a lookup: each chart row lists the pick lists it's on (`pickedFor`, `<topic>|<income group>`, only the lists editors made) and its rank on each (`pickOrder`). Browsing a topic can then fetch its picks by `pickedFor` and put them first, without copies (see `topicPicks.ts` in utils). Both are written while the FM copies still are, so readers can move over first.
- **`boostInSearch`** (the admin's "boost in search" checkbox) is ignored. It was set on one chart, so "gdp" would suggest total GDP first (#6493), and turbopuffer expressed it as popularity 1. The Algolia indexer still applies it.

Algolia's `score` also had a related-articles term (`+500 × related articles`), a linear scaling to 1,000–10,000 and a +500 bonus on every FM's original chart, all set by hand. turbopuffer turns the two bonuses into views (`popularityViews`): `VIEWS_PER_RELATED_ARTICLE` per article linking to the chart and `VIEWS_FOR_A_PICK` for a chart on any pick list, added before the log scaling. On the log scale a constant lifts quiet charts far more than busy ones, so Algolia's 500 doesn't carry over: both start at 0 (views alone) until a comparison with Algolia's order shows a value that helps.
