export {
    type NoUndefinedValues,
    type AllKeysRequired,
    type PartialBy,
    type RequiredBy,
    type PartialRecord,
    type OwidGdocPageData,
    type OwidGdocPageProps,
    createFormatter,
    getRelativeMouse,
    exposeInstanceOnWindow,
    makeSafeForCSS,
    makeFigmaId,
    formatDay,
    formatYear,
    numberMagnitude,
    normaliseToSingleDigitNumber,
    roundSigFig,
    excludeNull,
    excludeNullish,
    excludeUndefined,
    firstOfNonEmptyArray,
    lastOfNonEmptyArray,
    next,
    previous,
    domainExtent,
    cagr,
    slugify,
    slugifySameCase,
    guid,
    TESTING_ONLY_disable_guid,
    pointsToPath,
    roundForSvg,
    SVG_PRECISION,
    sortedFindClosestIndex,
    sortedFindClosest,
    isMobile,
    isTouchDevice,
    type Json,
    trimObject,
    fetchText,
    fetchJson,
    fetchWithTimeout,
    TimeoutError,
    getUserCountryInformation,
    stripHTML,
    getRandomNumberGenerator,
    sampleFrom,
    getIdealGridParams,
    findClosestTimeIndex,
    findClosestTime,
    es6mapValues,
    type DataValue,
    diffDatesInDays,
    parseIntOrUndefined,
    anyToString,
    scrollIntoViewIfNeeded,
    rollingMap,
    keyMap,
    intersectionOfSets,
    areSetsEqual,
    intersection,
    sortByUndefinedLast,
    mapNullToUndefined,
    lowerCaseFirstLetterUnlessAbbreviation,
    sortNumeric,
    getClosestTimePairs,
    omitUndefinedValues,
    isInIFrame,
    isInSameOriginIFrame,
    openLinkInNewTabAttrs,
    differenceObj,
    findDOMParent,
    textAnchorFromAlign,
    dyFromAlign,
    stringifyUnknownError,
    toRectangularMatrix,
    checkIsStringIndexable,
    checkIsTouchEvent,
    removeAllWhitespace,
    moveArrayItemToIndex,
    getIndexableKeys,
    retryPromise,
    fetchWithRetry,
    getOwidDataFetchUserAgent,
    getOwidGdocFromJSON,
    extractGdocPageData,
    deserializeOwidGdocPageData,
    formatDate,
    hasClipboardWriteApi,
    canWriteToClipboard,
    isNegativeInfinity,
    isPositiveInfinity,
    imemo,
    recursivelyMapArticleContent,
    traverseEnrichedBlock,
    getParseFindings,
    checkNodeIsSpan,
    generateToc,
    toSentenceCase,
    getTopicPageHeading,
    sentenceCaseIfNotTopicPage,
    groupTocIntoSections,
    getResearchAndWritingId,
    extractLinksFromMarkdown,
    getPaginationPageNumbers,
    spansToUnformattedPlainText,
    checkIsOwidGdocType,
    isArrayOfNumbers,
    greatestCommonDivisor,
    findGreatestCommonDivisorOfArray,
    withUniformSpacing,
    type NodeWithUrl,
    traverseEnrichedSpan,
    copyToClipboard,
    checkIsGdocPost,
    checkIsGdocPostExcludingFragments,
    checkIsAnnouncement,
    deriveAnnouncementLatestType,
    checkIsDataInsight,
    checkIsAuthor,
    checkIsFeaturedViz,
    checkIsChronologicalGdoc,
    checkIsLatestFeedGdoc,
    cartesian,
    removeTrailingParenthetical,
    commafyNumber,
    isFiniteWithGuard,
    formatInlineList,
    formatAuthors,
    formatAuthorsForBibtex,
    lazy,
    getParentIndicatorIdFromChartConfig,
    isArrayDifferentFromReference,
    readFromAssetMap,
    getUserNavigatorLanguages,
    getUserNavigatorLanguagesNonEnglish,
    convertDaysSinceEpochToDate,
    getYearFromDaysSinceEpoch,
    convertDateToDaysSinceEpoch,
    plainUtcTimestamp,
    epochDate,
    getTimeInterval,
    isSubYearly,
    findFinestCommonTimeInterval,
    snapToIntervalStart,
    positiveModulo,
    logPerf,
    sleep,
    lowercaseObjectKeys,
    detailOnDemandRegex,
    guidedChartRegex,
    plaintextCalloutRegex,
    extractDetailsFromSyntax,
    stripDetailOnDemandLinks,
    parseFloatOrUndefined,
    bind,
    merge,
    calculateTrendDirection,
    getDisplayUnit,
    stripOuterParentheses,
    dimensionsToViewId,
    type Pair,
} from "./Util.js"

export {
    getOriginAttributions,
    getAttributionFragmentsFromVariable,
    getAttributionShortFromVariable,
    getAttributionFragmentsFromBespokeMetadata,
    formatAttributions,
    formatAttributionsShortened,
    getETLPathComponents,
    getLastUpdatedFromVariable,
    getNextUpdateFromVariable,
    getAttributionWithProcessing,
    getProcessingPhraseForAttribution,
    prepareSourcesForDisplay,
    formatSourceDate,
    getDateRange,
    getDateRangeLabel,
    parseTimespan,
    getIndicatorCitations,
} from "./metadataHelpers.js"

export { getAllVariableIds } from "./multiDim.js"

export { isPresent } from "./isPresent.js"

export {
    downloadImage,
    makeDownloadCodeExamples,
    makeFilteredDownloadDescription,
    makeFullDownloadDescription,
    makeNumberOfRowsSnippet,
    SERVER_SIDE_DOWNLOAD_HELP_TEXT,
    triggerDownloadFromBlob,
    triggerDownloadFromUrl,
} from "./download.js"

import dayjs from "./dayjs.js"
export { dayjs }

export type {
    Dayjs,
    customParseFormatType,
    isTodayType,
    isYesterdayType,
    relativeTimeType,
    utcType,
} from "./dayjs.js"

export { formatValue, checkIsVeryShortUnit } from "./formatValue.js"

export {
    timeFromTimebounds,
    minTimeBoundFromJSONOrNegativeInfinity,
    maxTimeBoundFromJSONOrPositiveInfinity,
    minTimeToJSON,
    maxTimeToJSON,
    timeBoundToTimeBoundString,
    getTimeDomainFromQueryString,
} from "./TimeBounds.js"

export {
    type RegionType,
    type Region,
    type Country,
    type IncomeGroup,
    type OwidIncomeGroupCode,
    type OwidIncomeGroupName,
    type Continent,
    type OwidContinentName,
    type Aggregate,
    type AggregateWithPublisher,
    type RegionSet,
    type RegionPublisher,
    type SuffixedRegionName,
    regions,
    countries,
    listedRegionsNames,
    checkIsOwidIncomeGroupCode,
    getCountryBySlug,
    getCountryByName,
    getRegionByNameOrVariantName,
    getContinents,
    getAggregates,
    getAggregatesInRegionSet,
    getRegionSets,
    getRegionPublishers,
    parseRegionNameSuffix,
    toPublisherLookupKey,
    type RegionNameSuffix,
    countriesByName,
    incomeGroupsByCode,
    getRegionAlternativeNames,
    mappableCountries,
    checkIsCountry,
    checkIsCountryName,
    checkIsOwidContinent,
    checkIsIncomeGroup,
    checkIsAggregate,
    getIncomeGroups,
    getCountryNamesForRegion,
    checkHasMembers,
    getRegionByName,
    getRegionByCode,
    getRegionBySlug,
    getRegionByShortName,
    getParentRegions,
    getSiblingRegions,
    getContinentForCountry,
    articulateEntity,
    checkHasDefiniteArticle,
} from "./regions/index.js"
export {
    instantiateProfile,
    type ProfileEntity,
    getEntitiesForProfile,
    validateConditionalSectionLists,
    makeCalloutGrapherStateKey,
    makeLinkedCalloutKey,
    checkShouldDataCalloutRender,
    getCalloutValue,
} from "./profiles.js"

export {
    type PadObject,
    type GridBounds,
    type SplitBoundsPadding,
    Bounds,
} from "./Bounds.js"

export { FontFamily, cssFontFamily } from "./fonts.js"

export {
    type Persistable,
    type PersistedObject,
    objectWithPersistablesToObject,
    updatePersistables,
    deleteRuntimeAndUnchangedProps,
} from "./persistable/Persistable.js"

export { PointVector, type Point } from "./PointVector.js"

export { OwidVariableDisplayConfig } from "./OwidVariable.js"

export {
    strToQueryParams,
    safeDecodeURIComponent,
    queryParamsToStr,
    multiDimDimensionsToViewQueryStr,
    getWindowQueryStr,
    setWindowQueryStr,
} from "./urls/UrlUtils.js"

export { Url, setWindowUrl, getWindowUrl } from "./urls/Url.js"

export { getPrefixedGdocPath } from "./urls/gdocPaths.js"

export { type UrlMigration, performUrlMigrations } from "./urls/UrlMigration.js"

export {
    camelCaseProperties,
    titleCase,
    toAsciiQuotes,
    removeDiacritics,
} from "./string.js"

export {
    serializeJSONForHTML,
    serializeJSONForInlineScript,
    deserializeJSONFromHTML,
    escapeJSONStringForInlineScript,
} from "./serializers.js"

export { PromiseCache } from "./PromiseCache.js"

export { PromiseSwitcher } from "./PromiseSwitcher.js"

export {
    THUMBNAIL_WIDTH,
    LARGE_THUMBNAIL_WIDTH,
    LARGEST_IMAGE_WIDTH,
    appendImageSizeSuffix,
    getSizes,
    generateSrcSet,
    getFilenameWithoutExtension,
    getFilenameAsPng,
    getFilenameExtension,
    getFilenameMIMEType,
    type SourceProps,
    generateSourceProps,
    getFeaturedImageFilename,
} from "./image.js"

export { Tippy, TippyIfInteractive } from "./Tippy.js"

export { useSpinDelay } from "./useSpinDelay.js"

// This re-exports everything in the types package from the utils package. This is done so that
// the transition is easier - we might want to get rid of this and rewrite all the imports instead
// but it's a lot of work
export * from "@ourworldindata/types"

export {
    getErrorMessageDonation,
    getCurrencySymbol,
    SUPPORTED_CURRENCY_CODES,
    MIN_DONATION_AMOUNT,
    MAX_DONATION_AMOUNT,
    PLEASE_TRY_AGAIN,
    PLEASE_GET_IN_TOUCH,
} from "./DonateUtils.js"

export { isAndroid, isIOS } from "./BrowserUtils.js"

export { registerKeyboardShortcuts } from "./keyboardShortcuts.js"

export {
    diffGrapherConfigs,
    mergeGrapherConfigs,
    KEYS_EXCLUDED_FROM_INHERITANCE,
} from "./grapherConfigInheritance.js"

export {
    MultiDimDataPageConfig,
    extractMultiDimChoicesFromSearchParams,
    getMultiDimPageTitle,
    isMultiDimDataExplorer,
    MultiDimViewNotFoundError,
    resolveDimensionPresentationType,
    searchParamsToMultiDimView,
} from "./MultiDimDataPageConfig.js"

export { FuzzySearch, type FuzzySearchResult } from "./FuzzySearch.js"

export {
    type ArchivalTimestamp,
    type DateInput,
    convertToArchivalDateStringIfNecessary,
    formatAsArchivalDate,
    getDateForArchival,
    getPhraseForArchivalDate,
    parseArchivalDate,
} from "./archival/archivalDate.js"

export { experiments, isUrlInActiveExperiment } from "./experiments/config.js"
export {
    Experiment,
    validateUniqueExperimentIds,
    type ExperimentArm,
} from "./experiments/Experiment.js"
export {
    getExperimentState,
    defaultExperimentState,
    type ExperimentState,
} from "./experiments/state.js"
export {
    EXPERIMENT_ARM_SEPARATOR,
    EXPERIMENT_PREFIX,
    LATEST_STICKY_FILTERS_EXPERIMENT_ID,
    LATEST_STICKY_FILTERS_ARMS,
    LATEST_DATA_INSIGHTS_EXPERIMENT_ID,
    LATEST_DATA_INSIGHTS_ARMS,
    type LatestDataInsightsArm,
} from "./experiments/constants.js"

export {
    buildChartHitDataDisplayProps,
    getTableColumnCountForGridSlotKey,
} from "./search/SearchHelpers.js"

export {
    type SearchFacetAttribute,
    getFilterNamesOfType,
    setToFacetFilters,
    formatDisjunctiveFacetFilters,
    formatConjunctiveFacetFilters,
    formatFeaturedMetricFacetFilter,
    formatCountryFacetFilters,
    formatTopicFacetFilters,
    buildChartsFacetFilters,
    MAX_FACET_VALUES,
} from "./search/searchFacetFilters.js"

export {
    searchSingleForHits,
    searchSingleForHitsWithClosestMatches,
    searchSingleForHitsWithWholeShortWords,
} from "./search/searchClosestMatches.js"

export {
    TOPIC_PAGE_TYPE_FILTER,
    recommendTopicPages,
} from "./search/searchTopicPages.js"

export { isEmptyQuerySearchPayload } from "./search/emptyQuerySearchPayload.js"
export {
    MAX_SEARCH_QUERY_BYTES,
    truncateSearchPayloadQueries,
    truncateToUtf8Bytes,
    utf8ByteLength,
} from "./search/searchQueryLength.js"
export { synonyms, buildSynonymMap, getSynonymMap } from "./search/synonyms.js"
export {
    TOPIC_PAGE_TYPES,
    TOPIC_VOTING_CHART_HITS,
    rankTopicsOfChartHits,
} from "./search/topicRecommendations.js"
export {
    TURBOPUFFER_REGIONS,
    type TurbopufferRegion,
    DEFAULT_TURBOPUFFER_REGION,
    isTurbopufferRegion,
    parseTurbopufferRegions,
    turbopufferRegionsForReader,
    type ReaderLocation,
    TURBOPUFFER_REGION_TIMEOUT_MS,
    type TurbopufferIndex,
    TURBOPUFFER_CHARTS_INDEX,
    TURBOPUFFER_PAGES_INDEX,
    TURBOPUFFER_INDEXES,
    type TurbopufferIndexName,
    prefixedIndex,
    type TurbopufferQuery,
    type TurbopufferResult,
    chartFilters,
    pageFilters,
    queryTurbopuffer,
    countTurbopuffer,
} from "./search/turbopuffer.js"
export {
    topicPickList,
    topicPickOrder,
    parseTopicPickOrders,
    TOPIC_PICK_INCOME_GROUP_CODES,
    incomeGroupOfCountries,
} from "./search/topicPicks.js"
export {
    type AlgoliaHostOption,
    getAlgoliaBaseUrl,
    getAlgoliaHostClientOptions,
} from "./search/algoliaHost.js"

export {
    PINNED_SEARCHES_ATTRIBUTE,
    normalizePinnedSearch,
    parsePinnedSearches,
} from "./search/pinnedSearch.js"

export { placeGrapherTabsInLargeVariantGrid } from "./search/LargeVariantRichDataHelpers.js"
export { placeGrapherTabsInMediumVariantGridLayout } from "./search/MediumVariantRichDataHelpers.js"

export {
    type DecisionTreeNode,
    type QueryParamMatchRule,
    buildQueryParamDecisionTree,
    matchQueryParamDecisionTree,
    serializeDecisionTree,
    deserializeDecisionTree,
} from "./QueryParamDecisionTree.js"

export { SENTRY_DATA_COLLECTION } from "./sentry.js"

export {
    TagGraph,
    validateTagGraphEdges,
    type TagGraphValidationResult,
} from "./tagGraph/TagGraph.js"

export { binarySearchSortedIndex, int32Range } from "./TypedArrayUtils.js"
