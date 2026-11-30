# Latest Page Architecture Documentation

## Overview

The `/latest` page is a single-page app that renders a chronological feed of all editorial content — articles, data insights, announcements, data updates, and website upgrades — with topic and content-type filters and a Load more button.

The baker emits a shell page ([`site/LatestPage.tsx`](../LatestPage.tsx)) carrying only the topic tag graph; everything else mounts client-side.

> **Sibling to `/search`.** `/latest` is built as a deliberate architectural parallel to the site search ([`site/search/README.md`](../search/README.md)): both are SPAs mounted into a baked shell that fetch from a Cloudflare function under `/api`, both treat the URL as the source of truth for filter state, both keep their fetchers in [`queries.ts`](../search/queries.ts), and a number of smaller pieces — the topic-graph hook, URL helpers, a couple of UI primitives — come directly from search.

## Key Architectural Patterns

### 1. Records carry their own attachment context

Gdoc components (images, article blocks, linked-author pills, …) normally render inside an `AttachmentsContext` populated server-side from DB joins (image metadata, linked charts, linked documents, linked authors). With cards rendered purely client-side, a feed record has to carry enough of that context for the card to render with no further fetches.

The contract has two ends:

- **Indexing side** (in [`baker/algolia/utils/pagesChronological.ts`](../../baker/algolia/utils/pagesChronological.ts)) decides, per content type, which linked content to load from the DB and which fields to write onto the record.
- **Rendering side** (in [`makeAttachments`](./latestUtils.ts) here) reads those fields back out into the shape gdoc components expect, then wraps each card in an `AttachmentsContext.Provider`.

### 2. The feed is baked

Every deploy bakes the whole feed into `/latest.json`: every published chronological gdoc, newest first, with its linked content loaded from the DB ([`getLatestFeedRecords`](../../baker/algolia/utils/pagesChronological.ts)). [`/api/latest`](../../functions/api/latest.ts) answers from that file, so a card appears with the same deploy that bakes the page it links to, and never links to a page that doesn't exist yet. In development the admin server builds the file from the local database (see `/api/latest` in [`functions/README.md`](../../functions/README.md)).

### 3. URL is the source of truth for filter state

Active type and topic set are decoded from the URL on every render — there is no separate React state mirror. The `/search` page already established this pattern; `/latest` reuses the same shape:

- Unknown, invalid, or legacy params are stripped on first paint via `replaceState` (so e.g. `?topic=…` URLs from the retired `/data-insights` page sanitize themselves).
- Filter mutations rebuild URLs from validated state rather than copying existing query params, so cruft can't sneak back in.

See [`latestState.ts`](./latestState.ts) and its tests.

### 4. One request drives the whole UI

A single request to `/api/latest` ([`queryLatestPages`](../search/queries.ts)) returns the page of cards plus per-axis counts. Each count drops its own axis so it answers "what would happen if I picked a different value here?" rather than self-narrowing to the current selection. That's what disables zero-match options in the type dropdown and the topic pills without a second request.

### 5. `latestType` is a derived field for the content-type filter

The type filter distinguishes articles, data insights, and announcement kinds such as data updates and website upgrades. The indexer derives `latestType` from the gdoc type or announcement kicker. The original gdoc type remains on the record for card dispatch and the atom feed.

### 6. Card variants: index-time vs. render-time

Every content type renders more than one way in the feed. What matters for the indexer is _when_ that choice is made:

- **Index time** — articles only. The choice is authored in the gdoc, so the indexer can see it and load (and store) just what that variant needs.
- **Render time** — everything else. The variant depends on the active filter, a toggle, or a click, none of which exist when the record is built. The indexer therefore loads linked content unconditionally: every variant has to render from the record alone, with no further fetch.

**Articles** expose two card-only override fields (`latest-feed-featured-image` and `latest-feed-excerpt`), each following the same shape: an authoring choice in the gdoc → conditional behavior in the indexer → variant rendering in the card. The rich-excerpt path is why the indexer conditionally loads linked charts/documents for articles.

**Data insights** vary by _where_ they render. In the unfiltered feed they're a condensed teaser linking to their page. With the data-insight type filter on, the feed offers a **View: Expanded / Compact** toggle ([`LatestViewToggle`](./LatestViewToggle.tsx)): Expanded shows each insight whole, read in place ([`LatestDataInsightExpanded`](./LatestDataInsightExpanded.tsx)); Compact is the very same teaser as the unfiltered feed — one card design, one behaviour, wherever it appears.

**Announcements and data updates** collapse to a teaser in the unfiltered feed and show their full body once the type filter is on — or, for announcements, once the reader clicks _Read more_ ([`ExpandableText`](./ExpandableText.tsx)). Both transitions happen in the browser from data the record already carries. Similar to data insights, compact data update cards link to their standalone page.

## Component layout

```
LatestSearchWrapper            (QueryClientProvider)
  └── LatestSearch             (URL state, queries, result list)
        ├── LatestTopicFacets  (topic pills + content-type dropdown)
        ├── LatestViewToggle   (Expanded / Compact; shown for supported type filters on desktop)
        └── LatestHit          (per-type/subtype dispatcher)
              ├── LatestArticleHit
              ├── LatestDataInsightHit
              ├── LatestDataUpdateHit
              └── LatestAnnouncementHit
```
