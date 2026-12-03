# Loading data

`GrapherLoader` supports three data sources, one per factory:

| Factory     | Data source                            | Use when …                                          |
| ----------- | -------------------------------------- | --------------------------------------------------- |
| `fromTable` | an in-memory `OwidTable`               | you want to build or transform the table yourself   |
| `fromCsv`   | a CSV string, inline or fetched by URL | you have the data as CSV                            |
| `fromApi`   | the OWID data API (indicator IDs)      | you want to show Our World in Data's own indicators |

See the [API reference](api/index.md) for their full options.

## The CSV column contract

CSV data — whether passed inline (`csv`), fetched from a URL (`csvUrl`), or used to construct an `OwidTable` — must contain an `entityName` column and a `year` (or `day`) column, followed by one or more value columns. An `entityId` column is optional. Entity codes are not read from the data: the Code column in data downloads is filled in from Grapher's built-in list of countries and regions, matched by entity name.

## `fromCsv`: CSV data

Pass the CSV inline as `csv`, or have it fetched from a URL with `csvUrl` (exactly one of the two — the types enforce this):

```js
import { GrapherLoader } from "@ourworldindata/grapher"

GrapherLoader.fromCsv({
    config: { title: "GDP per capita" },
    csv: `entityName,entityId,year,gdpPerCapita
United States,1,2000,36330
United States,1,2020,63544`,
    columnDefs: [
        { slug: "gdpPerCapita", type: "Numeric", name: "GDP per capita" },
    ],
}).mount(container)
```

## `fromTable`: an in-memory table

`fromTable` accepts the same data as a pre-built [`OwidTable`](api/reference/classes/OwidTable.md), useful when you want to construct or transform the data programmatically before handing it to the chart:

```js
import { GrapherLoader, OwidTable } from "@ourworldindata/grapher"

const table = new OwidTable(csvString, [
    { slug: "gdpPerCapita", type: "Numeric", name: "GDP per capita" },
])

GrapherLoader.fromTable({
    config: { title: "GDP per capita" },
    data: table,
}).mount(container)
```

## Per-chart column settings with `dimensions`

By default, `fromTable` and `fromCsv` plot every numeric column. To pick the columns yourself, and to change how they are shown in this chart, list them in the config's `dimensions`. Each dimension names a column of your table by `slug`, and its `display` block overrides that column's settings:

```js
GrapherLoader.fromCsv({
    config: {
        title: "Life expectancy",
        dimensions: [
            {
                property: "y",
                slug: "lifeExpectancy",
                display: {
                    name: "Life expectancy at birth",
                    unit: "years",
                    numDecimalPlaces: 1,
                },
            },
        ],
    },
    csvUrl: "./data.csv",
    columnDefs: [
        { slug: "lifeExpectancy", type: "Numeric", name: "Life expectancy" },
    ],
}).mount(container)
```

Here the chart labels the column "Life expectancy at birth", in years, with one decimal place. Anything `display` leaves out comes from the column def, so the same CSV and `columnDefs` can serve several charts that each show the column differently.

`display.conversionFactor` multiplies the column's values, e.g. `100` to turn a share into a percentage.

`slug` dimensions only work with your own data. With `fromApi`, a dimension names an OWID indicator by `variableId` instead (see below). A dimension can't have both, and `targetYear` is only supported on `variableId` dimensions.

## Entity colors

To give entities fixed colors, set `selectedEntityColors` in the config. It works with all three factories:

```js
GrapherLoader.fromCsv({
    config: {
        title: "GDP per capita",
        selectedEntityNames: ["France", "Japan"],
        selectedEntityColors: { France: "#3360a9", Japan: "#ed6c2d" },
    },
    csvUrl: "./data.csv",
    columnDefs: [
        { slug: "gdpPerCapita", type: "Numeric", name: "GDP per capita" },
    ],
}).mount(container)
```

With `fromCsv` and `fromTable` you can instead supply the colors as data: an `entityColor` column holding a CSS color per row. If your data has an `entityColor` column, it takes precedence and `selectedEntityColors` is ignored.

## `fromApi`: OWID's data API

For `fromApi`, the config's `dimensions` array says which indicators to fetch; indicator IDs can be found via the [OWID data catalog](https://docs.owid.io/projects/etl/api/). Data loading starts at construction time, so the chart shows a loading state until the data arrives:

```js
GrapherLoader.fromApi({
    config: {
        title: "Life expectancy",
        selectedEntityNames: ["World", "Africa", "Europe"],
        dimensions: [{ property: "y", variableId: 1118466 }],
    },
}).mount(container)
```

### Customizing the API URL

`dataApiUrl` overrides the base URL the indicators are fetched from; it defaults to `https://api.ourworldindata.org/v1/indicators/`. For each indicator, the loader requests `<variableId>.data.json` and `<variableId>.metadata.json` relative to that base. This is useful for pointing a chart at self-hosted copies of indicator files — note that the URL must currently contain `v1/indicators`, other formats are rejected:

```js
GrapherLoader.fromApi({
    config: {
        title: "Life expectancy",
        dimensions: [{ property: "y", variableId: 1118466 }],
    },
    dataApiUrl: "https://api.example.org/v1/indicators/",
}).mount(container)
```

## Providing metadata

`columnDefs` carries more than display config: source and description metadata passed there feeds the chart's "Data source" footer line and the sources modal behind "Learn more about this data". Without it, the footer stays empty and the modal shows a "no source information" notice.

```js
GrapherLoader.fromCsv({
    config: { title: "Cows per capita" },
    csvUrl: "./cows.csv",
    columnDefs: [
        {
            slug: "cows",
            type: "Numeric",
            name: "Cows per capita",
            unit: "cows",
            // description shown below the indicator title in the modal
            descriptionShort: "The average number of cows per person.",
            // "What you should know about this data" — a markdown string
            // (not the legacy array of bullet points)
            descriptionKey: "Includes dairy and beef cattle.",
            // source information
            sourceName: "Global Cow Census (2024)",
            sourceLink: "https://example.org/cow-census",
            dataPublishedBy: "Cow Census Institute",
            timespan: "2000-2020", // shown as "Date range"
            // citation & attribution metadata, one entry per upstream source
            origins: [
                {
                    producer: "Cow Census Institute",
                    title: "Global Cow Census",
                    urlMain: "https://example.org/cow-census",
                    dateAccessed: "2024-05-01", // shown as "Last updated"
                    citationFull:
                        "Cow Census Institute (2024). Global Cow Census.",
                },
            ],
            // notes shown on the chart's series (see below)
            annotations: [
                {
                    text: "Census method changed",
                    timeScope: "point",
                    time: 2010,
                    entityNames: ["Germany"],
                },
            ],
        },
    ],
}).mount(container)
```

The footer's attribution line is assembled from `sourceName` and the origins' producers (or set it directly via the config's `sourceDesc`). `additionalInfo`, `descriptionFromProducer`, and `presentation` (e.g. `titlePublic`, `attributionShort`) are also supported — see the `OwidColumnDef` type for the full surface.

`annotations` attaches notes to the indicator's series. Each one has a `text` and a `timeScope`: `"all"` for the whole series, `"point"` with a `time`, or `"range"` with a `startTime` and an `endTime`. `entityNames` lists the entities it applies to; charts only show annotations that have it.
