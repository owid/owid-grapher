# TypeScript Project References and Import Structure

This document shows the TypeScript project reference structure based on the tsconfig.json files throughout the codebase.

## Project Structure Diagram

```mermaid
graph TD;
    types["packages/@ourworldindata/types"];
    utils["packages/@ourworldindata/utils"];
    components["packages/@ourworldindata/components"];
    core_table["packages/@ourworldindata/core-table"];
    gdoc_pipeline["packages/@ourworldindata/gdoc-pipeline"];
    grapher["packages/@ourworldindata/grapher"];

    settings["settings"];
    serverUtils["serverUtils"];

    db["db"];

    adminShared["adminShared"];
    adminSiteServer["adminSiteServer"];
    adminSiteClient["adminSiteClient"];
    baker["baker"];
    site["site"];

    cf_functions["functions"];

    utils --> types;

    serverUtils --> types;
    serverUtils --> utils;
    serverUtils --> settings;

    settings --> utils;

    gdoc_pipeline --> components;
    gdoc_pipeline --> types;
    gdoc_pipeline --> utils;

    db --> adminShared;
    db --> components;
    db --> gdoc_pipeline;
    db --> grapher;
    db --> types;
    db --> utils;
    db --> serverUtils;
    db --> settings;
    db --> site;

    adminSiteServer --> grapher;
    adminSiteServer --> types;
    adminSiteServer --> utils;
    adminSiteServer --> adminShared;
    adminSiteServer --> adminSiteClient;
    adminSiteServer --> baker;
    adminSiteServer --> db;
    adminSiteServer --> serverUtils;
    adminSiteServer --> settings;
    adminSiteServer --> site;

    baker --> components;
    baker --> core_table;
    baker --> gdoc_pipeline;
    baker --> grapher;
    baker --> types;
    baker --> utils;
    baker --> db;
    baker --> serverUtils;
    baker --> settings;
    baker --> site;

    classDef packageLayer fill:#e1f5fe;
    classDef infraLayer fill:#f3e5f5;
    classDef coreLayer fill:#e8f5e8;
    classDef appLayer fill:#fff3e0;
    classDef toolLayer fill:#fce4ec;

    class types,utils,components,core_table,gdoc_pipeline,grapher packageLayer;
    class settings,serverUtils infraLayer;
    class db coreLayer;
    class adminShared,adminSiteServer,adminSiteClient,baker,site appLayer;
    class cf_functions toolLayer;
```

## Key Observations

### Circular Import Issues

The current structure shows several problematic patterns:

1. **db → [many modules]**: DB has many outbound references but should be more foundational
2. **adminSiteServer → [many modules]**: AdminSiteServer imports from many places including baker

### Recent Improvements

The circular import issues have been resolved through refactoring:

1. **R2 helpers moved**: `adminSiteServer/R2/*` helpers moved to `serverUtils/r2/*`

### Current Architecture

The current structure follows a cleaner dependency hierarchy:

1. **Foundation**: `types` → `utils` → `settings` → `serverUtils`
2. **Core**: `db` (depends only on foundation + packages)
3. **Applications**: `adminSiteServer`, `baker`, etc. (can depend on core + foundation)
4. **Tools**: `devTools/*` (can depend on applications and core but shouldn't be imported by core)

## Remaining Structure Issues

- **db**: Still depends on `site`, `components` - these should depend on db instead
- **adminSiteServer**: Has very broad dependencies - consider splitting into smaller modules

## Recent Completed Refactoring ✅

1. ✅ **Moved shared utilities**: R2 helpers moved from `adminSiteServer/R2/` to `serverUtils/r2/`
2. ✅ **Cleaner separation**: Each module now has clearer responsibilities and dependencies
