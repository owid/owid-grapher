/* eslint @typescript-eslint/no-unused-vars: [ "warn", { argsIgnorePattern: "^(res|req)$" } ] */

import express from "express"
import { registerAgentRoutes } from "./apiRoutes/agentTools.js"
import { TaggableType } from "@ourworldindata/types"
import {
    getSlideshows,
    getSlideshowById,
    createSlideshow,
    updateSlideshow,
    deleteSlideshow,
} from "./apiRoutes/slideshows.js"
import { BuildkiteTrigger } from "../baker/BuildkiteTrigger.js"
import {
    getChartBulkUpdate,
    updateBulkChartConfigs,
} from "./apiRoutes/bulkUpdates.js"
import {
    getNarrativeCharts,
    getNarrativeChartById,
    createNarrativeChart,
    updateNarrativeChart,
    deleteNarrativeChart,
    getNarrativeChartReferences,
} from "./apiRoutes/narrativeCharts.js"
import {
    getDatasets,
    getDataset,
    updateDataset,
    setArchived,
    setTags,
    republishCharts,
} from "./apiRoutes/datasets.js"
import {
    addExplorerTags,
    deleteExplorerTags,
    handleGetExplorer,
    handlePutExplorer,
    handleDeleteExplorer,
    getExplorerRecordsJson,
} from "./apiRoutes/explorer.js"
import {
    getAllGdocIndexItems,
    getIndividualGdoc,
    getGdocCalloutCoverage,
    getCalloutFunctionStrings,
    createOrUpdateGdoc,
    deleteGdoc,
    setGdocTags,
    refreshGdocComponentPreviewsInDoc,
    getPreviewGdocIndexRecords,
    getPublishedGdocTopicSlugs,
    getResearchAndWritingOrphans,
} from "./apiRoutes/gdocs.js"
import {
    getEmailNotificationsPreview,
    getEmailNotificationsPreviewTopics,
} from "./apiRoutes/emailNotifications.js"
import {
    createGdocArchieMl,
    getGdocArchieMl,
    putGdocArchieMl,
} from "./apiRoutes/gdocArchieMl.js"
import {
    getImagesHandler,
    postImageHandler,
    putImageHandler,
    patchImageHandler,
    deleteImageHandler,
    getImageUsageHandler,
} from "./apiRoutes/images.js"
import { getFiles, uploadFileToR2 } from "./apiRoutes/files.js"
import { getComponentsReference } from "./apiRoutes/components.js"
import { getBespokeVizReference } from "./apiRoutes/bespokeViz.js"
import { getTemplatesReference } from "./apiRoutes/templates.js"
import { getGuidesReference } from "./apiRoutes/guides.js"
import {
    getBespokeVizUsage,
    getComponentInstances,
    getGdocsReferenceUsage,
    getTemplateExemplars,
} from "./apiRoutes/gdocsReference.js"
import {
    handlePutMultiDim,
    handleGetMultiDim,
    handleGetMultiDims,
    handlePatchMultiDim,
    handleDeleteMultiDim,
    handleGetMultiDimRedirects,
    handleGetRedirectsToPath,
    handlePostMultiDimRedirect,
    handleBulkCreateMultiDimRedirects,
    handleDeleteMultiDimRedirect,
    handleGetAllMultiDimRedirects,
    getMdimRecordsJson,
} from "./apiRoutes/mdims.js"
import { fetchAllWork, fetchSourceById } from "./apiRoutes/misc.js"
import {
    handleGetSiteRedirects,
    handlePostNewSiteRedirect,
    handleDeleteSiteRedirect,
    handleGetRedirects,
    handlePostNewChartRedirect,
    handleDeleteChartRedirect,
} from "./apiRoutes/redirects.js"
import { requestManualDeploy } from "../baker/DeployUtils.js"
import {
    BAKE_ON_CHANGE,
    BUILDKITE_API_ACCESS_TOKEN,
} from "../settings/serverSettings.js"
import {
    suggestTopics,
    suggestAltTextForCloudflareImage,
    suggestAltText,
    extractTextFromImage,
} from "./apiRoutes/suggest.js"
import {
    handleGetTagGraph,
    handleGetTopicTagGraph,
    handlePostTagGraph,
} from "./apiRoutes/tagGraph.js"
import {
    getTagById,
    updateTag,
    createTag,
    getAllTags,
    deleteTag,
} from "./apiRoutes/tags.js"
import {
    getUsers,
    getUserByIdHandler,
    deleteUser,
    updateUserHandler,
    addUser,
    addImageToUser,
    removeUserImage,
} from "./apiRoutes/users.js"
import {
    getVariableDataJson,
    getVariableMetadataJson,
    getVariablesJson,
    getLatestIndicatorIdsByCatalogPathJson,
    getIndicatorChartConfigJson,
    getVariableJson,
    putIndicatorChartConfig,
    deleteIndicatorChartConfig,
    postVariablesDelete,
} from "./apiRoutes/variables.js"
import { FunctionalRouter } from "./FunctionalRouter.js"
import {
    patchRouteWithRWTransaction,
    getRouteWithROTransaction,
    postRouteWithRWTransaction,
    putRouteWithRWTransaction,
    deleteRouteWithRWTransaction,
    getRouteNonIdempotentWithRWTransaction,
    postFileUploadWithRWTransaction,
} from "./functionalRouterHelpers.js"
import {
    getChartsJson,
    getChartConfigJson,
    getChartParentJson,
    getChartSettingsJson,
    getChartPatchConfigJson,
    getChartLogsJson,
    getChartReferencesJson,
    getChartRedirectsJson,
    getChartViewsJson,
    createChart,
    setChartTagsHandler,
    updateChart,
    patchChart,
    deleteChart,
    getChartTagsJson,
    getChartRecordsJson,
    upsertEtlConfigByChartConfigId,
    deleteChartsChartIdEtlConfig,
} from "./apiRoutes/charts.js"
import {
    getChartConfig,
    validateChartConfigs,
} from "./apiRoutes/chartConfigs.js"
import {
    createDataInsightGDoc,
    getAllDataInsightIndexItems,
    refreshDataInsights,
} from "./apiRoutes/dataInsights.js"
import { getFigmaImageUrl } from "./apiRoutes/figma.js"
import {
    getSvgTesterResults,
    getSvgTesterSuites,
    getSvgTesterSvg,
} from "./apiRoutes/svgTester.js"
import { sendMessageToSlack } from "./apiRoutes/slack.js"
import {
    createFeaturedMetric,
    deleteFeaturedMetric,
    fetchFeaturedMetrics,
    rerankFeaturedMetrics,
    updateFeaturedMetricBoost,
} from "./apiRoutes/featuredMetrics.js"
import {
    getDods,
    updateDod,
    createDod,
    deleteDod,
    getDodsUsage,
    getParsedDods,
} from "./apiRoutes/dods.js"
import {
    getStaticVizListHandler,
    getStaticVizByIdHandler,
    createStaticViz,
    updateStaticViz,
    deleteStaticViz,
} from "./apiRoutes/staticViz.js"

const apiRouter = new FunctionalRouter()

// Bulk chart update routes
getRouteWithROTransaction(apiRouter, "/chart-bulk-update", getChartBulkUpdate)
patchRouteWithRWTransaction(
    apiRouter,
    "/chart-bulk-update",
    updateBulkChartConfigs
)

// Chart routes
getRouteWithROTransaction(apiRouter, "/charts.json", getChartsJson)
getRouteWithROTransaction(
    apiRouter,
    "/charts/:chartId.config.json",
    getChartConfigJson
)
getRouteWithROTransaction(
    apiRouter,
    "/charts/:chartId.parent.json",
    getChartParentJson
)
getRouteWithROTransaction(
    apiRouter,
    "/charts/:chartId.settings.json",
    getChartSettingsJson
)
getRouteWithROTransaction(
    apiRouter,
    "/charts/:chartId.patchConfig.json",
    getChartPatchConfigJson
)
getRouteWithROTransaction(
    apiRouter,
    "/charts/:chartId.logs.json",
    getChartLogsJson
)
getRouteWithROTransaction(
    apiRouter,
    "/charts/:chartId.references.json",
    getChartReferencesJson
)
getRouteWithROTransaction(
    apiRouter,
    "/charts/:chartId.redirects.json",
    getChartRedirectsJson
)
getRouteWithROTransaction(
    apiRouter,
    "/charts/:chartId.views.json",
    getChartViewsJson
)
getRouteWithROTransaction(
    apiRouter,
    "/charts/:chartId.tags.json",
    getChartTagsJson
)
getRouteWithROTransaction(
    apiRouter,
    "/charts/:chartId/records",
    getChartRecordsJson
)
postRouteWithRWTransaction(apiRouter, "/charts", createChart)
postRouteWithRWTransaction(
    apiRouter,
    "/charts/:chartId/setTags",
    setChartTagsHandler
)
putRouteWithRWTransaction(apiRouter, "/charts/:chartId", updateChart)
patchRouteWithRWTransaction(apiRouter, "/charts/:chartId", patchChart)
deleteRouteWithRWTransaction(apiRouter, "/charts/:chartId", deleteChart)
deleteRouteWithRWTransaction(
    apiRouter,
    "/charts/:chartId/etlConfig",
    deleteChartsChartIdEtlConfig
)
// ETL config pushes are addressed by the chart's config UUID and have upsert
// semantics: the chart is created if it doesn't exist yet
putRouteWithRWTransaction(
    apiRouter,
    "/charts/by-config/:chartConfigId/etlConfig",
    upsertEtlConfigByChartConfigId
)

// Chart config routes
getRouteWithROTransaction(
    apiRouter,
    "/chart-configs/:chartConfigId.config.json",
    getChartConfig
)
apiRouter.post("/chart-configs/validate", validateChartConfigs)

// Narrative chart routes
getRouteWithROTransaction(apiRouter, "/narrative-charts", getNarrativeCharts)
getRouteWithROTransaction(
    apiRouter,
    "/narrative-charts/:id.config.json",
    getNarrativeChartById
)
postRouteWithRWTransaction(apiRouter, "/narrative-charts", createNarrativeChart)
putRouteWithRWTransaction(
    apiRouter,
    "/narrative-charts/:id",
    updateNarrativeChart
)
deleteRouteWithRWTransaction(
    apiRouter,
    "/narrative-charts/:id",
    deleteNarrativeChart
)
getRouteWithROTransaction(
    apiRouter,
    "/narrative-charts/:id.references.json",
    getNarrativeChartReferences
)

// Slideshow routes
getRouteWithROTransaction(apiRouter, "/slideshows.json", getSlideshows)
getRouteWithROTransaction(apiRouter, "/slideshows/:id.json", getSlideshowById)
postRouteWithRWTransaction(apiRouter, "/slideshows", createSlideshow)
putRouteWithRWTransaction(apiRouter, "/slideshows/:id", updateSlideshow)
deleteRouteWithRWTransaction(apiRouter, "/slideshows/:id", deleteSlideshow)

// Dataset routes
getRouteWithROTransaction(apiRouter, "/datasets.json", getDatasets)
getRouteWithROTransaction(apiRouter, "/datasets/:datasetId.json", getDataset)
putRouteWithRWTransaction(apiRouter, "/datasets/:datasetId", updateDataset)
postRouteWithRWTransaction(
    apiRouter,
    "/datasets/:datasetId/setArchived",
    setArchived
)
postRouteWithRWTransaction(apiRouter, "/datasets/:datasetId/setTags", setTags)
postRouteWithRWTransaction(
    apiRouter,
    "/datasets/:datasetId/charts",
    republishCharts
)

deleteRouteWithRWTransaction(apiRouter, "/dods/:id", deleteDod)
getRouteWithROTransaction(apiRouter, "/dods.json", getDods)
getRouteWithROTransaction(apiRouter, "/parsed-dods.json", getParsedDods)
getRouteWithROTransaction(apiRouter, "/dods-usage.json", getDodsUsage)
patchRouteWithRWTransaction(apiRouter, "/dods/:id", updateDod)
postRouteWithRWTransaction(apiRouter, "/dods", createDod)

// Static viz routes
getRouteWithROTransaction(
    apiRouter,
    "/static-viz.json",
    getStaticVizListHandler
)
getRouteWithROTransaction(
    apiRouter,
    "/static-viz/:staticVizId.json",
    getStaticVizByIdHandler
)
postRouteWithRWTransaction(apiRouter, "/static-viz", createStaticViz)
putRouteWithRWTransaction(
    apiRouter,
    "/static-viz/:staticVizId",
    updateStaticViz
)
deleteRouteWithRWTransaction(
    apiRouter,
    "/static-viz/:staticVizId",
    deleteStaticViz
)

// explorer routes
postRouteWithRWTransaction(apiRouter, "/explorer/:slug/tags", addExplorerTags)
deleteRouteWithRWTransaction(
    apiRouter,
    "/explorer/:slug/tags",
    deleteExplorerTags
)

// File routes
postFileUploadWithRWTransaction(apiRouter, "/files", uploadFileToR2)
getRouteWithROTransaction(apiRouter, "/files.json", getFiles)

// Gdoc routes
getRouteWithROTransaction(apiRouter, "/gdocs", getAllGdocIndexItems)
getRouteWithROTransaction(
    apiRouter,
    "/gdocs/publishedTopicSlugs",
    getPublishedGdocTopicSlugs
)
getRouteWithROTransaction(
    apiRouter,
    "/gdocs/researchAndWritingOrphans",
    getResearchAndWritingOrphans
)
getRouteNonIdempotentWithRWTransaction(
    apiRouter,
    "/gdocs/:id",
    getIndividualGdoc
)
getRouteWithROTransaction(
    apiRouter,
    "/gdocs/:id/coverage",
    getGdocCalloutCoverage
)
// ArchieML read and write for agents. GET reads any registered doc; writes
// need unpublished docs the service account can edit
getRouteWithROTransaction(apiRouter, "/gdocs/:id/archieml", getGdocArchieMl)
// The writes' body is plain text, which FunctionalRouter's parsers don't
// cover. They open their own short transactions, rather than holding one
// across the Google API calls
const archieMlTextBody = express.text({ type: "text/plain", limit: "50mb" })
apiRouter.router.put(
    "/gdocs/:id/archieml",
    archieMlTextBody,
    apiRouter.wrap(putGdocArchieMl)
)
// Creates a doc of any type, in the `folderId` query parameter's folder (else
// GDOCS_EDIT_GDOC_FOLDER_ID's) and shared with its `email`
apiRouter.router.post(
    "/gdocs/archieml",
    archieMlTextBody,
    apiRouter.wrap(createGdocArchieMl)
)
getRouteWithROTransaction(
    apiRouter,
    "/callout-functions",
    getCalloutFunctionStrings
)
getRouteWithROTransaction(
    apiRouter,
    "/email-notifications-preview",
    getEmailNotificationsPreview
)
getRouteWithROTransaction(
    apiRouter,
    "/email-notifications-preview/topics",
    getEmailNotificationsPreviewTopics
)
getRouteWithROTransaction(
    apiRouter,
    "/gdocs/:id/records",
    getPreviewGdocIndexRecords
)
putRouteWithRWTransaction(apiRouter, "/gdocs/:id", createOrUpdateGdoc)
deleteRouteWithRWTransaction(apiRouter, "/gdocs/:id", deleteGdoc)
postRouteWithRWTransaction(apiRouter, "/gdocs/:gdocId/setTags", setGdocTags)
// Opens its own short transaction, rather than holding one across the Google
// API calls
apiRouter.post(
    "/gdocs/:gdocId/refreshComponentPreviews",
    refreshGdocComponentPreviewsInDoc
)

// Data insight routes
getRouteWithROTransaction(
    apiRouter,
    "/dataInsights",
    getAllDataInsightIndexItems
)
postRouteWithRWTransaction(
    apiRouter,
    "/dataInsights/create",
    createDataInsightGDoc
)
postRouteWithRWTransaction(
    apiRouter,
    "/dataInsights/refresh",
    refreshDataInsights
)

// Images routes
getRouteNonIdempotentWithRWTransaction(
    apiRouter,
    "/images.json",
    getImagesHandler
)
postRouteWithRWTransaction(apiRouter, "/images", postImageHandler)
putRouteWithRWTransaction(apiRouter, "/images/:id", putImageHandler)
// Update alt text via patch
patchRouteWithRWTransaction(apiRouter, "/images/:id", patchImageHandler)
deleteRouteWithRWTransaction(apiRouter, "/images/:id", deleteImageHandler)
getRouteWithROTransaction(apiRouter, "/images/usage", getImageUsageHandler)

// Mdim routes
getRouteWithROTransaction(apiRouter, "/multi-dims.json", handleGetMultiDims)
getRouteWithROTransaction(apiRouter, "/multi-dims/:id", handleGetMultiDim)
getRouteWithROTransaction(
    apiRouter,
    "/multi-dims/:id/records",
    getMdimRecordsJson
)
// Runs at READ COMMITTED so locking a missing catalogPath with SELECT ... FOR
// UPDATE doesn't take a gap lock and deadlock concurrent creates of new
// multi-dims.
putRouteWithRWTransaction(
    apiRouter,
    "/multi-dims/:catalogPath",
    handlePutMultiDim,
    { isolationLevel: "read committed" }
)
patchRouteWithRWTransaction(apiRouter, "/multi-dims/:id", handlePatchMultiDim)
deleteRouteWithRWTransaction(apiRouter, "/multi-dims/:id", handleDeleteMultiDim)
getRouteWithROTransaction(
    apiRouter,
    "/multi-dim-redirects.json",
    handleGetAllMultiDimRedirects
)
getRouteWithROTransaction(
    apiRouter,
    "/multi-dims/:id/redirects",
    handleGetMultiDimRedirects
)
getRouteWithROTransaction(
    apiRouter,
    "/multi-dim-redirects/redirects-to",
    handleGetRedirectsToPath
)
postRouteWithRWTransaction(
    apiRouter,
    "/multi-dims/:id/redirects",
    handlePostMultiDimRedirect
)
postRouteWithRWTransaction(
    apiRouter,
    "/multi-dim-redirects/bulk",
    handleBulkCreateMultiDimRedirects
)
deleteRouteWithRWTransaction(
    apiRouter,
    "/multi-dims/:id/redirects/:redirectId",
    handleDeleteMultiDimRedirect
)

// Explorer routes
getRouteWithROTransaction(apiRouter, "/explorers/:slug", handleGetExplorer)
getRouteWithROTransaction(
    apiRouter,
    "/explorers/:slug/records",
    getExplorerRecordsJson
)
putRouteWithRWTransaction(apiRouter, "/explorers/:slug", handlePutExplorer)
deleteRouteWithRWTransaction(
    apiRouter,
    "/explorers/:slug",
    handleDeleteExplorer
)

// Featured Metric routes
getRouteWithROTransaction(
    apiRouter,
    "/featured-metrics.json",
    fetchFeaturedMetrics
)
postRouteWithRWTransaction(
    apiRouter,
    "/featured-metrics/new",
    createFeaturedMetric
)
postRouteWithRWTransaction(
    apiRouter,
    "/featured-metrics/rerank",
    rerankFeaturedMetrics
)
putRouteWithRWTransaction(
    apiRouter,
    "/featured-metrics/:id/boost",
    updateFeaturedMetricBoost
)
deleteRouteWithRWTransaction(
    apiRouter,
    "/featured-metrics/:id",
    deleteFeaturedMetric
)

// Misc routes
getRouteWithROTransaction(apiRouter, "/all-work", fetchAllWork)
getRouteWithROTransaction(apiRouter, "/sources/:sourceId.json", fetchSourceById)

// Redirects routes
getRouteWithROTransaction(
    apiRouter,
    "/site-redirects.json",
    handleGetSiteRedirects
)
postRouteWithRWTransaction(
    apiRouter,
    "/site-redirects/new",
    handlePostNewSiteRedirect
)
deleteRouteWithRWTransaction(
    apiRouter,
    "/site-redirects/:id",
    handleDeleteSiteRedirect
)
getRouteWithROTransaction(apiRouter, "/redirects.json", handleGetRedirects)
postRouteWithRWTransaction(
    apiRouter,
    "/charts/:chartId/redirects/new",
    handlePostNewChartRedirect
)
deleteRouteWithRWTransaction(
    apiRouter,
    "/redirects/:id",
    handleDeleteChartRedirect
)

// LLM suggestion routes (the /gpt/ paths predate the move to Claude)
getRouteWithROTransaction(
    apiRouter,
    `/gpt/suggest-topics/${TaggableType.Charts}/:chartId.json`,
    suggestTopics
)
getRouteWithROTransaction(
    apiRouter,
    `/gpt/suggest-alt-text/:imageId`,
    suggestAltTextForCloudflareImage
)
getRouteWithROTransaction(apiRouter, `/gpt/suggest-alt-text`, suggestAltText)
getRouteWithROTransaction(
    apiRouter,
    `/gpt/extract-text-from-image`,
    extractTextFromImage
)

// Tag graph routes
getRouteWithROTransaction(apiRouter, "/tagGraph.json", handleGetTagGraph)
getRouteWithROTransaction(
    apiRouter,
    "/topicTagGraph.json",
    handleGetTopicTagGraph
)
postRouteWithRWTransaction(apiRouter, "/tagGraph", handlePostTagGraph)
getRouteWithROTransaction(apiRouter, "/tags/:tagId.json", getTagById)
putRouteWithRWTransaction(apiRouter, "/tags/:tagId", updateTag)
postRouteWithRWTransaction(apiRouter, "/tags/new", createTag)
getRouteWithROTransaction(apiRouter, "/tags.json", getAllTags)
deleteRouteWithRWTransaction(apiRouter, "/tags/:tagId/delete", deleteTag)

// User routes
getRouteWithROTransaction(apiRouter, "/users.json", getUsers)
getRouteWithROTransaction(apiRouter, "/users/:userId.json", getUserByIdHandler)
deleteRouteWithRWTransaction(apiRouter, "/users/:userId", deleteUser)
putRouteWithRWTransaction(apiRouter, "/users/:userId", updateUserHandler)
postRouteWithRWTransaction(apiRouter, "/users/add", addUser)
postRouteWithRWTransaction(
    apiRouter,
    "/users/:userId/images/:imageId",
    addImageToUser
)
deleteRouteWithRWTransaction(
    apiRouter,
    "/users/:userId/images/:imageId",
    removeUserImage
)

// Variable routes
getRouteWithROTransaction(
    apiRouter,
    "/data/variables/data/:variableStr.json",
    getVariableDataJson
)
getRouteWithROTransaction(
    apiRouter,
    "/data/variables/metadata/:variableStr.json",
    getVariableMetadataJson
)
getRouteWithROTransaction(apiRouter, "/variables.json", getVariablesJson)
postRouteWithRWTransaction(apiRouter, "/variables/delete", postVariablesDelete)
getRouteWithROTransaction(
    apiRouter,
    "/variables.latestByCatalogPath.json",
    getLatestIndicatorIdsByCatalogPathJson
)
getRouteWithROTransaction(
    apiRouter,
    "/variables/:variableId.config.json",
    getIndicatorChartConfigJson
)
// Used in VariableEditPage
getRouteWithROTransaction(
    apiRouter,
    "/variables/:variableId.json",
    getVariableJson
)
// inserts a new config or updates an existing one
putRouteWithRWTransaction(
    apiRouter,
    "/variables/:variableId/grapherConfigETL",
    putIndicatorChartConfig
)
deleteRouteWithRWTransaction(
    apiRouter,
    "/variables/:variableId/grapherConfigETL",
    deleteIndicatorChartConfig
)

// Figma routes
getRouteWithROTransaction(apiRouter, "/figma/image", getFigmaImageUrl)

// Slack routes
postRouteWithRWTransaction(apiRouter, "/slack/sendMessage", sendMessageToSlack)

// SVG tester
apiRouter.get("/svgtester/suites.json", getSvgTesterSuites)
apiRouter.get("/svgtester/:suite/results.json", getSvgTesterResults)
apiRouter.router.get("/svgtester/:suite/:kind/:filename", getSvgTesterSvg)

// ArchieML component, gdoc template, guide and bespoke viz references
// (served from the committed registry JSONs)
apiRouter.get("/gdocs-reference/components.json", getComponentsReference)
apiRouter.get("/gdocs-reference/templates.json", getTemplatesReference)
apiRouter.get("/gdocs-reference/guides.json", getGuidesReference)
apiRouter.get("/gdocs-reference/bespoke-viz.json", getBespokeVizReference)

// The live half of the writing reference: component usage across published
// docs, real instances with provenance, and template exemplar outlines
getRouteWithROTransaction(
    apiRouter,
    "/gdocs-reference/usage.json",
    getGdocsReferenceUsage
)
getRouteWithROTransaction(
    apiRouter,
    "/gdocs-reference/components/:id/instances.json",
    getComponentInstances
)
getRouteWithROTransaction(
    apiRouter,
    "/gdocs-reference/templates/:id/exemplars.json",
    getTemplateExemplars
)
getRouteWithROTransaction(
    apiRouter,
    "/gdocs-reference/bespoke-viz/usage.json",
    getBespokeVizUsage
)

// The allowlisted tools for agents, under /agent/
registerAgentRoutes(apiRouter)

// Deploy helpers
apiRouter.get("/deploys.json", async () => ({
    // Local dev has no token, and so no deploys to list
    builds: BUILDKITE_API_ACCESS_TOKEN
        ? await new BuildkiteTrigger().listRecentBuilds()
        : [],
}))

apiRouter.put("/deploy", async (req, res) => {
    // Not `error`: the admin client treats that key as a failed request
    if (!BAKE_ON_CHANGE) return { success: false, message: "Deploys are off" }
    const buildNumber = await requestManualDeploy(res.locals.user)
    return { success: true, buildNumber }
})

export { apiRouter }
