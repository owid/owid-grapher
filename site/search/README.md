# Search Architecture Documentation

## Overview

This is the home of the site-wide search. It provides a unified search experience across charts, articles, data insights, and topic pages.

It has two main components:

1. **Search Bar**: A global search bar that provides autocomplete suggestions and allows users to filter results by country and topic.
2. **Search Results**: A collection of templates that render search results based on the user's query and selected filters.

## Key Architectural Patterns

### 1. Context API + Custom Hooks

- **Primary Context**: `SearchContext` manages global search state across components:
    - Search query
    - Selected filters (countries, topics)
    - Country filter mode
    - Result type ("data", "writing", "all")
- **Specialized Context**: `SearchAutocompleteContext` handles autocomplete-specific interactions for the search bar
- **Custom Hooks**: Business logic abstracted into reusable hooks (`searchHooks.ts`)

### 2. Template-Based Rendering

Uses exhaustive pattern matching with `ts-pattern` to determine the appropriate template based on:

```typescript
TemplateConfig = {
    resultType: SearchResultType   // "all" | "charts" | "writing"
    topicType: SearchTopicType     // "area" | "topic" | null
    hasCountry: boolean            // Country filters applied
    hasQuery: boolean              // User has entered search terms
}
```

Many template combinations currently result in the same component outputs, which can make this abstraction seem more complex than necessary. This is by design:

- to provide a good structure to reason about the variety of search templates
- to give us a sandboxed environment to surgically experiment with new templates with confidence

As the system matures, we might be able to express templating rules more succintly and remove this abstraction. The current system has been designed with this in mind. The template configurations are solely responsible for determining the presence and order of components in the search results. They are not used for any other logic, and are not passed down to the results components. This means that the concept of "template" can easily be replaced or removed in the future without affecting the underlying rendering layer.

### 3. Immutable State Management

- Reducer pattern with `searchReducer` for predictable state updates
- Bidirectional URL synchronization with browser history is handled by the `useUrlSync` hook (see `searchHooks.ts`)
- Only high-level search state (query, filters, result type, etc.) is stored globally in `SearchContext`. Autocomplete-specific state (such as active suggestion, suggestion list, and visibility) is managed separately in `SearchAutocompleteContext`, handled by `SearchAutocompleteContextProvider`. Search results state is managed locally within each search results component.

### 4. Component Data Fetching Responsibility

Each search result component is responsible for its own data fetching and local state management. The global `SearchContext` only stores the high-level search state (query, filters, result type, etc.), and does not hold any component-specific state or fetched data. This movement towards more stateful components originates from React Query architectural patterns, and ensures that components remain decoupled and can independently manage their own data requirements, making the system more modular and easier to maintain.

For example, in `SearchDataInsightsResults.tsx`, the component uses its own data-fetching hook (`useInfiniteSearch`) to retrieve and paginate results. The fetched data and pagination state are kept local to the component, rather than being stored in the global context. This pattern is followed throughout the search system, so each result component is self-contained and can be technically moved across all template combinations.

By convention, these stateful components follow the naming pattern `Search[...]Results.tsx`, where `[...]` corresponds to what is being queried (e.g. the component responsible for querying and rendering data insights is named `SearchDataInsightsResults.tsx`). Within each of these "Results" components, a React Query hook handles data fetching (and pagination logic, when appropriate) via a component-specific query function defined in `queries.ts`.

### 5. Server Side Generation (SSG)

Why is this page generated with SSG, even though all of the content is dynamic? The main advantage is that the topic tag graph is always available without requiring an additional request.

## Component Architecture

```mermaid
---
config:
  theme: redux
  look: neo
  layout: elk
---
flowchart TD
    A["SearchPage"] --> B["SearchInstantSearchWrapper"]
    B --> n3["QueryClientProvider"]
    C["Search"] --> D["SearchContext.Provider"] & F["Searchbar"]
    F --> J["SearchAutocompleteContextProvider"] & N["SearchCountrySelector"]
    I["Search Templates"] --> O["SearchTemplatesAll"] & P["SearchTemplatesData"] & Q["SearchTemplatesWriting"]
    O --> R["SearchDataResults"] & S["SearchWritingResults"] & T["SearchDataInsightsResults"] & n1["SearchDataTopicsResults"]
    J --> L["SearchActiveFilters"] & K["SearchInput"] & M["SearchAutocomplete"]
    D --> G["SearchTopicsRefinementList"] & H["SearchResultTypeToggle"] & I
    Q --> n2["SearchWritingTopicsResults"] & S & T
    P --> n1 & R
    n3 --> C
     n3:::Sky
     D:::Sky
     J:::Sky
    classDef Sky stroke-width:1px, stroke-dasharray:none, stroke:#374D7C, fill:#E2EBFF, color:#374D7C
    style I color:#757575
```

## Search State Lifecycle

```mermaid
sequenceDiagram
    participant User
    participant Search bar
    participant Search state
    participant URL
    participant API as /api/search
    participant Components

    User->>Search bar: Types query
    Search bar->>Search bar: Updates local state
    User->>Search bar: Submits (Enter/Click)
    Search bar->>Search state: Dispatches action
    Search state->>URL: Updates browser URL
    Search state->>Components: Triggers re-render
    Components->>API: Fires search queries
    API->>Components: Returns results
    Components->>User: Displays results
```

## Integration Points

### Search API

Each section fetches its results with a GET to `/api/search` (`SEARCH_API_URL`), the Cloudflare function in `functions/api/search`, which answers from turbopuffer (see `baker/turbopuffer/readme.md`) and caches each answer at the edge. In development that's the local functions server `make up.worktree` and `make up.full` start; with only `make up`, set `SEARCH_API_URL` to a staging site's.

- **Filters**: countries, topics and dataset filters are sent as the same URL parameters the search page uses. Pages (articles, data insights, profiles) take countries too: profiles by the countries they cover, other pages only when their title or topics name the country.
- **Highlights**: chart hits carry the query's words in their subtitle (`highlights.subtitle`), article hits a 20-word snippet around the first match with "…" where it's cut, as Algolia's (`snippet`), both rendered by `SearchHighlightedText`.
- **Search Analytics**: searches and result clicks (with the result's position) are logged through `SiteAnalytics`

The search bar's suggestions (`Autocomplete.tsx`) come from `/api/search?type=autocomplete`: one request per query, after a 200 ms debounce, split into its profile, page, featured-viz and chart suggestions; the topic and country suggestions are computed in the browser. The featured viz above the Data results comes from `type=featured-viz`.

The Research & Writing column requests its profiles, articles and topic pages at once (`firstPageFetchSize` in `useInfiniteSearchOffset`): its first page's six slots go to profiles, then articles, then topic pages, so each section is requested at its largest first-page size and cut down once all three have answered.

The search bar's suggestions (`Autocomplete.tsx`) come from `/api/search?type=autocomplete` instead (`SEARCH_API_URL`): one request per query, after a 200 ms debounce, split into its profile, page, featured-viz and chart suggestions; the topic and country suggestions are computed in the browser. In development that's the local functions server `make up.worktree` and `make up.full` start; with only `make up`, set `SEARCH_API_URL` to a staging site's.

#### Topic page recommendations

The "Topic page" cards in the Research & Writing section are not a text search over topic pages. Topic pages consist mostly of charts and key indicators, whose text isn't indexed, so their records rarely contain the words a user searches for ("gdp" appears nowhere in the Economic Growth page's records) while long-form pages match on passing mentions. Instead, `/api/search?type=topics` looks at the best-ranked charts matching the query and shows the topic pages of their tags, weighted by chart rank (`rankTopicsOfChartHits` in `@ourworldindata/utils`), so a topic with hundreds of poorly-ranked matching explorer views can't outvote the charts at the top. Text search over topic pages is the fallback for empty queries and queries no chart matches.

#### Empty-query caching proxy

The surfaces that still query Algolia from the browser (`/latest` and the all-charts block) route requests with empty queries through a caching Cloudflare function (`functions/api/search/cached-queries.ts`) which caches them for 24h.

Queries on the chronological index (which backs /latest and sorts by date) are only cached for 15 minutes, so newly published articles show up quickly.

### React Query Integration

- **Regular Queries**: Standard search queries using an unpaginated `useQuery` for getting all writing or data topics.
- **Infinite Queries**: Paginated search results with `useInfiniteQuery` (wrapped in the custom `useInfiniteSearch` and `useInfiniteSearchOffset` hooks). Used in conjuction with the "Show more" button to load additional results on demand.
- **Hierarchical Cache Keys**: a structured approach to organize query invalidation, but no manual cache invalidation is currently necessary
- **Stale Time Management**: 1-minute cache for search results. We could technically go much higher since search results are only indexed once a week, but keeping this closer to the search session duration strikes a good balance between performance and freshness.

## Complex Implementation Details

### 1. Entity Extraction from Search Query

**Location**: `searchUtils.tsx:getAutocompleteSuggestionsWithUnmatchedQuery()`

Extracts entities (countries, topics) from the search query to apply filters.

### 2. URL <-> State Synchronization

**Location**: `searchHooks.ts:useUrlSync()`

Bidirectional synchronization between search state and browser URL.

## Development Patterns

- see .github/instructions/site.instructions.md for site-wide instructions.
- see .github/prompts/new_draft_search_component.prompt.md for a search component generation prompt.

## Analytics

- `useSearchAnalytics` hook to track search state changes
- ⚠️ logging of search results clicks (partially implemented, inherited from the legacy data catalog system)
- ⚠️ Algolia Insights (not ported over from the legacy search system)
