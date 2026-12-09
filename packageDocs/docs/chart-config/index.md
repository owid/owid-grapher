# The chart config

The `config` object accepted by all three `GrapherLoader` factories is a [`GrapherProgrammaticInterface`](../api/reference/interfaces/GrapherProgrammaticInterface.md): a standard Grapher config (`GrapherInterface`) — the same format OWID stores for every chart on the site — plus [options beyond the schema](#options-beyond-the-schema). Commonly used fields include `title`, `subtitle`, `note`, `chartTypes`, `tab`, `hasMapTab`, and `selectedEntityNames`.

```js
GrapherLoader.fromCsv({
    config: {
        title: "Life expectancy",
        subtitle: "The period life expectancy at birth.",
        chartTypes: ["LineChart"],
        hasMapTab: true,
        selectedEntityNames: ["France", "Germany"],
    },
    csvUrl: "./data.csv",
}).mount(container)
```

The authoritative definition of every field is the JSON schema at
[`https://files.ourworldindata.org/schemas/grapher-schema.014.json`](https://files.ourworldindata.org/schemas/grapher-schema.014.json),
maintained in [`packages/@ourworldindata/grapher/src/schema/`](https://github.com/owid/owid-grapher/tree/master/packages/@ourworldindata/grapher/src/schema)
and also shipped with the package as `@ourworldindata/grapher/grapher-schema.json`.

A browsable, field-by-field rendering of that schema is available in the [schema reference](../schema-reference/index.md).

## Options beyond the schema

The config also accepts options that control how the chart is embedded and which parts of its interface are shown, rather than what it shows. They aren't part of the persisted schema; the full list is in the [`GrapherProgrammaticInterface`](../api/reference/interfaces/GrapherProgrammaticInterface.md) reference. The ones you're most likely to need:

- `chartPageUrl` — the URL of the chart's own page, without a query string, which the title and the "Explore the data" button link to and the share menu shares. Grapher adds the reader's current view to these links. Without it, the chart has no such page: the title is then plain text, the "Explore the data" button, share menu and embed code are not shown.
- `enableServerSideDownloads` — set to `true` if your server serves `<chartPageUrl>.zip`, `.csv`, `.metadata.json` and `.png`, as ourworldindata.org does. Otherwise downloads are built in the browser.
- `fontsCssUrl` — the stylesheet that downloaded SVGs load their fonts from. Defaults to `/fonts.css`; pass `"https://ourworldindata.org/fonts.css"` to use OWID's fonts.
- `hideScreenshotButton`, `hideDownloadButton`, `hideShareButton`, `hideDonateButton`, `hideFullscreenButton` — set to `true` to remove these buttons below the chart. The "Donate" button is only shown when the chart is rendered inside an iframe.
- `hideTitle`, `hideSubtitle`, `hideNote`, `hideEntityControls`, `hasTableTab` — trim parts of the chart's interface.

```js
GrapherLoader.fromCsv({
    config: {
        ...config,
        chartPageUrl: "https://example.com/charts/life-expectancy",
    },
    csvUrl: "./data.csv",
}).mount(container)
```

## Requiredness

The schema describes **persisted** configs, which must carry `$schema` and `dimensions`. Configs passed to `GrapherLoader` are looser — `$schema` is never needed (but recommended; if present it will be migrated to the latest schema version, easing package updates), and `dimensions` is only required for [`fromApi`](../api/index.md#grapherloaderfromapi-config-dataapiurl), where it says which indicators to fetch.
