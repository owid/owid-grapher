```mermaid
%% This file is manually generated from the different tsconfig files.

graph TD;
    adminSiteClient;
    adminSiteServer;
    baker;
    clientUtils;
    coreTable;
    db;
    grapher;
    serverUtils;
    settings;
    site;

    adminSiteClient --> clientUtils;
    adminSiteClient --> grapher;
    adminSiteClient --> settings;
    adminSiteClient --> site;
    adminSiteServer --> adminSiteClient;
    adminSiteServer --> baker;
    adminSiteServer --> clientUtils;
    adminSiteServer --> db;
    adminSiteServer --> grapher;
    adminSiteServer --> serverUtils;
    adminSiteServer --> settings;
    adminSiteServer --> site;

    baker --> clientUtils;
    baker --> db;
    baker --> serverUtils;
    baker --> settings;
    baker --> site;

    coreTable --> clientUtils;

    db --> clientUtils;
    db --> grapher;
    db --> settings;

    grapher --> clientUtils;
    grapher --> coreTable;
    grapher --> settings;

    serverUtils --> clientUtils;
    serverUtils --> settings;

    settings --> clientUtils;

    site --> clientUtils;
    site --> grapher;
    site --> settings;
```
