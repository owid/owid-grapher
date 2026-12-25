import {
    MarkdownTextWrap,
    sumTextWrapHeights,
    reactRenderToStringClientOnly,
    getWindowDetails,
} from "@ourworldindata/components"
import {
    OwidTable,
    BlankOwidTable,
    CoreColumn,
    ColumnTypeMap,
    TimeColumn,
    MissingColumn,
    makeOriginalTimeSlugFromColumnSlug,
    ErrorValueTypes,
} from "@ourworldindata/core-table"
import {
    GrapherChartType,
    GRAPHER_CHART_TYPES,
    AnnotationFieldsInTitle,
    TimeBound,
    Time,
    EntitySelectionMode,
    StackMode,
    LogoOption,
    LicenseOption,
    GrapherTabConfigOption,
    GRAPHER_TAB_CONFIG_OPTIONS,
    ColorSchemeName,
    ScatterPointLabelStrategy,
    MissingDataStrategy,
    ColumnSlugs,
    ColumnSlug,
    EntityName,
    SeriesName,
    ComparisonLineConfig,
    RelatedQuestionsConfig,
    FacetStrategy,
    SortBy,
    SortOrder,
    QueryParams,
    LegacyGrapherInterface,
    ArchiveContext,
    AdditionalGrapherDataFetchFn,
    GrapherInterface,
    grapherKeysToSerialize,
    GrapherQueryParams,
    GRAPHER_QUERY_PARAM_KEYS,
    ScaleType,
    TimeBounds,
    GrapherTabName,
    GRAPHER_TAB_NAMES,
    AxisConfigInterface,
    SeriesStrategy,
    GRAPHER_MAP_TYPE,
    GrapherVariant,
    ChartLabelMode,
    SeriesColorMap,
    OwidChartDimensionInterface,
    DimensionProperty,
    DetailsMarker,
    EnrichedDetail,
    ProjectionColumnInfo,
    OwidColumnDef,
    SortConfig,
    GlobeRegionName,
    GrapherWindowType,
    MapRegionName,
    OwidTableSlugs,
    OwidEntityCodeColumnDef,
    PeerCountryStrategy,
} from "@ourworldindata/types"
import {
    objectWithPersistablesToObject,
    deleteRuntimeAndUnchangedProps,
    minTimeToJSON,
    maxTimeToJSON,
    updatePersistables,
    minTimeBoundFromJSONOrNegativeInfinity,
    maxTimeBoundFromJSONOrPositiveInfinity,
    Url,
    getTimeDomainFromQueryString,
    findClosestTime,
    Bounds,
    excludeUndefined,
    isInIFrame,
    slugify,
    extractDetailsFromSyntax,
    lowerCaseFirstLetterUnlessAbbreviation,
    isTouchDevice,
    omitUndefinedValues,
    firstOfNonEmptyArray,
    getWindowUrl,
    isArrayDifferentFromReference,
    differenceObj,
    queryParamsToStr,
    timeBoundToTimeBoundString,
    getRegionByName,
    checkIsCountry,
    checkIsOwidContinent,
    checkIsIncomeGroup,
    checkHasMembers,
    sortNumeric,
    isMobile,
    guid,
} from "@ourworldindata/utils"
import * as _ from "lodash-es"
import {
    computed,
    action,
    makeObservable,
    observable,
    autorun,
    runInAction,
    untracked,
} from "mobx"
import React from "react"
import * as R from "remeda"
import { match } from "ts-pattern"
import { AxisConfig, AxisManager } from "../axis/AxisConfig.js"
import {
    GrapherRasterizeFn,
    GrapherRasterizeOptions,
    rasterizeSvg,
} from "../captionedChart/rasterizeSvg.js"
import { Chart } from "../chart/Chart.js"
import {
    ChartDimension,
    LegacyDimensionsManager,
} from "../chart/ChartDimension.js"
import { ChartState } from "../chart/ChartInterface.js"
import {
    isChartTypeName,
    isChartTab,
    isMapTab,
    findValidChartTypeCombination,
    mapChartTypeNameToTabConfigOption,
    mapTabConfigOptionToChartTypeName,
    getSupportedDimensionsForChartTypes,
} from "../chart/ChartTabs.js"
import { makeChartState } from "../chart/ChartTypeMap.js"
import {
    autoDetectSeriesStrategy,
    autoDetectYColumnSlugs,
    scaleFontSize,
} from "../chart/ChartUtils.js"
import { getVisibleLabels } from "../chart/VisibleChartLabels.js"
import { DimensionSlot } from "../chart/DimensionSlot.js"
import { GRAPHER_LIGHT_TEXT } from "../color/ColorConstants.js"
import { ColorScaleConfig } from "../color/ColorScaleConfig.js"
import {
    DataTableConfig,
    DataTableSortState,
    DataTableColumnFilter,
    DataTableExtraColumn,
    DataTableFilter,
    DataTableFilterOption,
    DataTableManager,
} from "../dataTable/DataTableConstants.js"
import {
    buildDataTableFilterOptions,
    DataTableEntities,
    getEntityNamesForDataTableFilter,
    pickDefaultDataTableFilter,
} from "../dataTable/DataTableHelpers.js"
import {
    type EntitySelectorState,
    EntitySelector,
} from "../entitySelector/EntitySelector.js"
import { FacetChart } from "../facet/FacetChart.js"
import { FocusArray } from "../focus/FocusArray.js"
import { GlobeController } from "../mapCharts/GlobeController.js"
import {
    MAP_REGION_LABELS,
    MAP_REGION_NAMES,
    MapChartManager,
} from "../mapCharts/MapChartConstants.js"
import { MapConfig } from "../mapCharts/MapConfig.js"
import { DumbbellChartConfig } from "../dumbbellCharts/DumbbellChartConfig.js"
import { SwimlaneChartConfig } from "../swimlaneCharts/SwimlaneChartConfig.js"
import { getCountriesByRegion } from "../mapCharts/MapHelpers.js"
import {
    DownloadModalManager,
    DownloadModalTabName,
} from "../modal/DownloadModal.js"
import { SelectionArray } from "../selection/SelectionArray.js"
import { SlideShowController } from "../slideshowController/SlideShowController.js"
import {
    TimelineDragTarget,
    TimelineController,
    TimelineManager,
} from "../timeline/TimelineController.js"
import { TooltipManager } from "../tooltip/TooltipProps.js"
import {
    RegionGroup,
    groupEntitiesByRegionType,
    EntitiesByRegionGroup,
} from "./RegionGroups.js"
import {
    NarrativeChartContext,
    GrapherProgrammaticInterface,
    GrapherManager,
} from "./Grapher.js"
import { GrapherAnalytics } from "./GrapherAnalytics.js"
import { getEntityCodeByName } from "./EntityCodes.js"
import {
    type GrapherAnalyticsContext,
    type EntitySelectorEvent,
    type GrapherImageDownloadEvent,
    type GrapherInteractionEvent,
    type SelectedEntityColors,
    type CatalogNumericDataPoint,
    type NumericCatalogKey,
} from "@ourworldindata/types"
import {
    latestGrapherConfigSchema,
    DEFAULT_GRAPHER_ENTITY_TYPE,
    DEFAULT_GRAPHER_ENTITY_TYPE_PLURAL,
    GRAPHER_FRAME_PADDING_HORIZONTAL,
    GRAPHER_FRAME_PADDING_VERTICAL,
    DEFAULT_GRAPHER_BOUNDS,
    ActionMenu,
    GrapherModal,
    DEFAULT_GRAPHER_WIDTH,
    DEFAULT_GRAPHER_HEIGHT,
    STATIC_EXPORT_DETAIL_SPACING,
    DEFAULT_GRAPHER_BOUNDS_SQUARE,
    CHART_TYPES_THAT_SHOW_ALL_ENTITIES,
} from "./GrapherConstants.js"
import { grapherObjectToQueryParams } from "./GrapherUrl.js"
import {
    parseGrapherQueryParams,
    logInvalidQueryParams,
} from "./GrapherQueryParamParser.js"
import { legacyToCurrentGrapherQueryParams } from "./GrapherUrlMigrations.js"
import { getErrorMessageRelatedQuestionUrl } from "./relatedQuestion.js"
import { shouldShowStaffControls } from "./staffControls.js"
import {
    buildSourcesLineFromColumns,
    pickColumnsForSourcesLine,
} from "./sourcesLine.js"
import { ChartManager } from "../chart/ChartManager.js"
import { CaptionedChartManager } from "../captionedChart/CaptionedChart.js"
import { SourcesModalManager } from "../modal/SourcesModal.js"
import { DiscreteBarChartManager } from "../barCharts/DiscreteBarChartConstants.js"
import { ShareMenuManager } from "../controls/ShareMenu.js"
import { EmbedModalManager } from "../modal/EmbedModal.js"
import { ScreenshotMenuManager } from "../controls/ScreenshotMenu.js"
import { ScatterPlotManager } from "../scatterCharts/ScatterPlotChartConstants.js"
import { MarimekkoChartManager } from "../marimekko/MarimekkoChartConstants.js"
import { FacetChartManager } from "../facet/FacetChartConstants.js"
import { EntitySelectorModalManager } from "../modal/EntitySelectorModal.js"
import { SettingsMenuManager } from "../controls/SettingsMenu.js"
import { isRelativeModeBlockedByScale } from "../controls/SettingsMenuHelpers.js"
import { SlopeChartManager } from "../slopeCharts/SlopeChartConstants.js"
import {
    findPeerTargetTimeForGrapher,
    selectPeersForGrapherWithGuards,
} from "./PeerSelection.js"

// The admin client sets `window.admin`. It's typed here locally instead of
// via a `declare global` Window augmentation: that augmentation would end up
// in the published package's type declarations, polluting consumers' global
// types (and JSR rejects global augmentations outright).
function getWindowAdmin(): { isSuperuser?: unknown } | undefined {
    return (window as { admin?: { isSuperuser?: unknown } }).admin
}

/**
 * Experimental: lets the page hosting a Grapher fill its side panel, e.g. to
 * put tabs around the entity selector. `entitySelector` is null on tabs where
 * entities can't be selected; the panel is shown on every tab while a
 * renderer is set.
 */
export type SidePanelRenderer = (args: {
    entitySelector: React.ReactElement | null
}) => React.ReactElement

export class GrapherState
    implements
        AxisManager,
        TooltipManager,
        CaptionedChartManager,
        ChartManager,
        DiscreteBarChartManager,
        ScatterPlotManager,
        MarimekkoChartManager,
        MapChartManager,
        SlopeChartManager,
        DataTableManager,
        FacetChartManager,
        TimelineManager,
        SettingsMenuManager,
        EntitySelectorModalManager,
        DownloadModalManager,
        SourcesModalManager,
        EmbedModalManager,
        ScreenshotMenuManager,
        ShareMenuManager,
        LegacyDimensionsManager
{
    //
    // Chart settings persisted in the config
    //

    /** Url of the concrete schema version to use to validate this document */
    $schema = latestGrapherConfigSchema

    /** Internal database id */
    id: number | undefined = undefined

    /** Chart config version */
    version = 1

    /** Slug of the chart on Our World In Data */
    slug: string | undefined = undefined

    /** Big title text of the chart */
    title: string | undefined = undefined

    /** The longer subtitle text to show beneath the title */
    subtitle: string | undefined = undefined

    /** The page containing this chart where more context can be found */
    originUrl: string | undefined = undefined

    /** The license the chart is published under, linked in the chart footer */
    license: LicenseOption | undefined = undefined

    /** Short comma-separated list of source names */
    sourceDesc: string | undefined = undefined

    /** Note displayed in the footer of the chart */
    note: string | undefined = undefined

    /** Additional text used internally to differentiate charts with the same title */
    internalNotes: string | undefined = undefined

    /** Optional internal variant name for distinguishing charts with the same title */
    variantName: string | undefined = undefined

    /** List of dimensions and their mapping to variables */
    dimensions: ChartDimension[] = []

    /** The initial selection of entities */
    selectedEntityNames: EntityName[] = []

    /** The initially focused chart elements. Is either a list of entity or variable names. Only works for line and slope charts for now. */
    focusedSeriesNames: SeriesName[] = []

    /** Entities that should be excluded (opposite of includedEntityNames) */
    excludedEntityNames: EntityName[] | undefined = undefined

    /** Entities that should be included (opposite of excludedEntityNames). If empty, all available entities are used. If set, all entities not specified here are excluded. excludedEntityNames are evaluated afterwards and can still remove entities even if they were included before. */
    includedEntityNames: EntityName[] | undefined = undefined

    /** Entities the indicator's data can't apply to by construction, e.g. Mexico for "Where do Mexican emigrants live?" */
    inapplicableEntityNames: EntityName[] | undefined = undefined

    /** Colors for selected entities */
    selectedEntityColors: SelectedEntityColors = {}

    /** Strategy for selecting peer countries for comparison */
    peerCountryStrategy: PeerCountryStrategy | undefined = undefined

    /** Maximum number of peers to add to the selection */
    peerCount: number | undefined = undefined

    /** Whether the user can change countries, add additional ones or neither */
    addCountryMode = EntitySelectionMode.MultipleEntities

    /**
     * Display string for naming the primary entities of the data.
     *
     * The default is 'country or region', but you can specify a different one
     * such as 'state' or 'region'
     */
    entityType = DEFAULT_GRAPHER_ENTITY_TYPE

    /** Plural of the entity type (e.g. when entityType is 'country' this would be 'countries') */
    entityTypePlural = DEFAULT_GRAPHER_ENTITY_TYPE_PLURAL

    /**
     * Display string that replaces 'metric' in the 'Split by metric' label in
     * facet controls (e.g. 'product' displays 'Split by product')
     */
    facettingLabelByYVariables = "metric"

    /** Which chart types should be shown */
    chartTypes: GrapherChartType[] = [
        GRAPHER_CHART_TYPES.LineChart,
        GRAPHER_CHART_TYPES.DiscreteBar,
    ]

    /** Indicates if the map tab should be shown */
    hasMapTab = false

    /** The tab that is shown initially */
    tab: GrapherTabConfigOption = GRAPHER_TAB_CONFIG_OPTIONS.chart

    /** Configuration of the x-axis */
    xAxis = new AxisConfig(undefined, this)

    /** Configuration of the y-axis */
    yAxis = new AxisConfig(undefined, this)

    /** Color scale definition */
    colorScale = new ColorScaleConfig()

    /** Configuration of the world map chart */
    map = new MapConfig()

    /** Configuration of the dumbbell chart */
    dumbbell = new DumbbellChartConfig()

    /** Configuration of the swimlane chart */
    swimlane = new SwimlaneChartConfig()

    /** One of the predefined base color schemes. If not provided, a default is automatically chosen based on the chart type. */
    baseColorScheme: ColorSchemeName | undefined = undefined

    /** Reverse the order of colors in the color scheme */
    invertColorScheme: boolean | undefined = undefined

    /** Which logo to show on the upper right side */
    logo: LogoOption | undefined = undefined

    /**
     * Whether to hide the inline series labels drawn at the end of each
     * series. Applies to line, slope, and stacked area charts
     */
    hideSeriesLabels: boolean | undefined = false

    /** Whether to hide the logo */
    hideLogo: boolean | undefined = undefined

    /** Whether to hide the relative mode UI toggle */
    hideRelativeToggle: boolean | undefined = true

    /** Whether to hide connecting lines on scatter plots when a time range is selected */
    hideConnectedScatterLines: boolean | undefined = undefined

    /** Hide entity names in Scatter plots */
    hideScatterLabels: boolean | undefined = undefined

    /** Whether to hide the total value label (used on stacked discrete bar charts) */
    hideTotalValueLabel: boolean | undefined = undefined

    /** Whether to hide the faceting control */
    hideFacetControl = true

    /** Whether to hide any automatically added title annotations like the selected year */
    hideAnnotationFieldsInTitle: AnnotationFieldsInTitle | undefined = undefined

    /** Start point of the initially selected time span */
    minTime: TimeBound | undefined = undefined

    /** End point of the initially selected time span */
    maxTime: TimeBound | undefined = undefined

    /**
     * The lowest year to show in the timeline.
     *
     * If this is set then the user is not able to see any data before this year.
     * If set to "earliest", then the earliest year in the data is used.
     */
    timelineMinTime: Time | undefined = undefined

    /** The highest year to show in the timeline.
     *
     * If this is set then the user is not able to see any data after this year.
     * If set to "latest", then the latest year in the data is used.
     */
    timelineMaxTime: Time | undefined = undefined

    /**
     * Whether to hide the timeline from the user. If it is hidden then the
     * user can't change the time
     */
    hideTimeline: boolean | undefined = undefined

    /** Stack mode */
    stackMode = StackMode.absolute

    /** Whether to zoom to the selected data points */
    zoomToSelection: boolean | undefined = undefined

    /** Whether to show year labels in bar charts */
    showYearLabels: boolean | undefined = undefined

    /** Whether to show an area for entities that have no data (used in marimekko charts) */
    showNoDataArea = true

    /** Drops in between points in scatter plots */
    compareEndPointsOnly: boolean | undefined = undefined

    /** Exclude entities that do not belong in any color group */
    matchingEntitiesOnly: boolean | undefined = undefined

    /** The desired strategy for handling entities with missing data */
    missingDataStrategy: MissingDataStrategy | undefined = undefined

    /** When a user hovers over a connected series line in a ScatterPlot we show a label for each point. By default that value will be from the "year" column but by changing this option the column used for the x or y axis could be used instead. */
    scatterPointLabelStrategy: ScatterPointLabelStrategy | undefined = undefined

    /** The desired facetting strategy (none for no facetting) */
    selectedFacetStrategy: FacetStrategy | undefined = undefined

    /** Sort criterion (used by stacked bar charts and marimekko) */
    sortBy: SortBy | undefined = SortBy.total

    /** Sort order (used by stacked bar charts and marimekko) */
    sortOrder: SortOrder | undefined = SortOrder.desc

    /** Sort column if sortBy is column (used by stacked bar charts and marimekko) */
    sortColumnSlug: string | undefined = undefined

    /** List of comparison lines to draw */
    comparisonLines: ComparisonLineConfig[] | undefined = undefined

    /** Links to related questions */
    relatedQuestions: RelatedQuestionsConfig[] | undefined = undefined

    //
    // Internal state not persisted in the config
    //

    /** Optional external manager */
    private readonly manager: GrapherManager | undefined = undefined

    /** Reference to the root DOM element containing the grapher */
    base = React.createRef<HTMLDivElement>()

    /** Initial options passed when creating the GrapherState instance */
    initialOptions: GrapherProgrammaticInterface

    /** The complete data table for the chart */
    _inputTable: OwidTable = new OwidTable()

    /** Optional custom function for fetching additional data beyond the main table */
    additionalDataLoaderFn: AdditionalGrapherDataFetchFn | undefined = undefined

    /** The original config as authored, used to detect user changes from authored defaults */
    legacyConfigAsAuthored: Partial<LegacyGrapherInterface> = {}

    /** Query parameters that don't correspond to standard Grapher parameters (like tab, time, etc.) */
    externalQueryParams: QueryParams = {}

    // These are explicitly set to `false` if FetchingGrapher or some other
    // external code is fetching the config and data
    isConfigReady: boolean | undefined = true
    isDataReady: boolean | undefined = true

    // Used in explorers
    ySlugs: ColumnSlugs | undefined = undefined
    xSlug: ColumnSlug | undefined = undefined
    colorSlug: ColumnSlug | undefined = undefined
    sizeSlug: ColumnSlug | undefined = undefined
    tableSlugs: ColumnSlugs | undefined = undefined

    _chartPageUrl: string | undefined = undefined
    fontsCssUrl: string | undefined = undefined
    adminBaseUrl: string | undefined = undefined

    isEmbeddedInAnOwidPage?: boolean = false
    isEmbeddedInADataPage?: boolean = false

    archiveContext?: ArchiveContext
    narrativeChartContext?: NarrativeChartContext = undefined

    analytics: GrapherAnalytics

    tooltip?: TooltipManager["tooltip"] = observable.box(undefined, {
        deep: false,
    })

    variant = GrapherVariant.Default
    labelMode: ChartLabelMode = ChartLabelMode.All

    /** Whether to hide a chart's legends */
    hideLegend: boolean | undefined = false

    // Bounds
    staticBounds: Bounds = DEFAULT_GRAPHER_BOUNDS
    _externalBounds: Bounds | undefined = undefined

    selection: SelectionArray = new SelectionArray()
    focusArray = new FocusArray()

    dataTableConfig: DataTableConfig = { search: "" }
    dataTableSort: DataTableSortState | undefined = undefined
    dataTableColumnFilters: DataTableColumnFilter[] = []
    dataTableExtraColumns: DataTableExtraColumn[] | undefined = undefined
    dataTableCatalogData: Partial<
        Record<
            NumericCatalogKey,
            ReadonlyMap<EntityName, CatalogNumericDataPoint[]>
        >
    > = {}
    private readonly dataTableCatalogLoads = new Set<NumericCatalogKey>()

    entitySelectorState: Partial<EntitySelectorState> = {}

    /**
     * Used to highlight particular times in a line chart.
     * The sparkline in map tooltips makes use of this.
     */
    highlightedTimesInLineChart?: Time[]

    timelineController = new TimelineController(this)
    globeController = new GlobeController(this)

    /** Keeps a running cache of series colors at the Grapher level. */
    seriesColorMap: SeriesColorMap = new Map()

    isEntitySelectorModalOrDrawerOpen = false
    sidePanelRenderer: SidePanelRenderer | undefined = undefined
    activeModal?: GrapherModal
    activeDownloadModalTab: DownloadModalTabName = DownloadModalTabName.Vis
    activeActionMenu?: ActionMenu
    isCommandPaletteOpen = false

    isTimelineAnimationPlaying = false
    /** True if the timeline animation is either playing or paused but not finished */
    isTimelineAnimationActive = false
    disableChartRowAnimation = false
    animationStartTime: Time | undefined = undefined
    areHandlesOnSameTimeBeforeAnimation: boolean | undefined = undefined
    /** Which timeline element is currently being dragged */
    timelineDragTarget: TimelineDragTarget | undefined = undefined
    /** The tolerance notice as of the start of a timeline interaction */
    frozenToleranceNotice: { notice: string | undefined } | undefined =
        undefined

    // Display flags
    hasTableTab = true
    hideTitle = false
    hideSubtitle = false
    hideNote = false
    hideOriginUrl = false
    hideFullscreenButton = false
    hideDownloadButton = false
    hideScreenshotButton = false
    hideEntityControls = false
    hideShareButton = false
    hideDonateButton = false
    hideExploreTheDataButton = true
    hideControlsRow = false
    hideRelatedQuestion = false
    canHideExternalControlsInEmbed: boolean = false
    recommendedIframeEmbedHeight?: number
    hideExternalControlsInEmbedUrl: boolean =
        this.canHideExternalControlsInEmbed
    forceHideAnnotationFieldsInTitle: AnnotationFieldsInTitle = {
        entity: false,
        time: false,
        changeInPrefix: false,
    }

    /** Whether to allow entity selection via map interactions */
    enableMapSelection = false

    isExportingToSvgOrPng = false
    /** Non-observable guard set while renderStaticSvg is rendering an offscreen SVG */
    isRenderingStaticSvg = false
    isWikimediaExport = false
    shouldIncludeDetailsInStaticExport = true

    _isInFullScreenMode = false
    windowInnerWidth: number | undefined = undefined
    windowInnerHeight: number | undefined = undefined
    screenHeight: number | undefined = undefined

    enableKeyboardShortcuts: boolean = false
    bindUrlToWindow: boolean = false
    enableServerSideDownloads: boolean = true

    slideShow: SlideShowController<any> | undefined = undefined

    shouldApplyPeerCountries: boolean = false

    /**
     * Cached promise for peer country application to prevent duplicate operations.
     *
     * When peer countries are being applied asynchronously, this stores the promise
     * so that subsequent calls to applyPeerCountriesIfNeeded() will wait for the
     * existing operation instead of starting a new one. This prevents race conditions
     * when the function is called from multiple places (e.g., inputTable setter and
     * generateStaticSvg).
     */
    private peerCountriesPromise: Promise<void> | undefined = undefined

    /** Whether the grapher is running in the editor */
    private readonly isEditor =
        typeof window !== "undefined" && (window as any).isEditor === true

    disposers: (() => void)[] = []

    constructor(options: GrapherProgrammaticInterface) {
        makeObservable(this, {
            $schema: observable.ref,
            chartTypes: observable.ref,
            id: observable.ref,
            version: observable.ref,
            slug: observable.ref,
            title: observable.ref,
            subtitle: observable.ref,
            sourceDesc: observable.ref,
            note: observable.ref,
            internalNotes: observable.ref,
            variantName: observable.ref,
            originUrl: observable.ref,
            license: observable.ref,
            hideAnnotationFieldsInTitle: observable,
            minTime: observable.ref,
            maxTime: observable.ref,
            timelineMinTime: observable.ref,
            timelineMaxTime: observable.ref,
            addCountryMode: observable.ref,
            stackMode: observable.ref,
            showNoDataArea: observable.ref,
            hideLegend: observable.ref,
            hideSeriesLabels: observable.ref,
            logo: observable.ref,
            hideLogo: observable.ref,
            hideRelativeToggle: observable.ref,
            entityType: observable.ref,
            entityTypePlural: observable.ref,
            facettingLabelByYVariables: observable.ref,
            hideTimeline: observable.ref,
            zoomToSelection: observable.ref,
            showYearLabels: observable.ref,
            hasMapTab: observable.ref,
            tab: observable.ref,
            baseColorScheme: observable.ref,
            invertColorScheme: observable.ref,
            hideConnectedScatterLines: observable,
            hideScatterLabels: observable.ref,
            scatterPointLabelStrategy: observable,
            peerCountryStrategy: observable.ref,
            peerCount: observable.ref,
            compareEndPointsOnly: observable.ref,
            matchingEntitiesOnly: observable.ref,
            hideTotalValueLabel: observable.ref,
            missingDataStrategy: observable.ref,
            xAxis: observable.ref,
            yAxis: observable.ref,
            colorScale: observable,
            map: observable,
            dumbbell: observable,
            swimlane: observable,
            dimensions: observable.ref,
            ySlugs: observable,
            xSlug: observable,
            colorSlug: observable,
            sizeSlug: observable,
            tableSlugs: observable,
            selectedEntityColors: observable,
            selectedEntityNames: observable,
            focusedSeriesNames: observable,
            excludedEntityNames: observable,
            includedEntityNames: observable,
            inapplicableEntityNames: observable,
            comparisonLines: observable,
            relatedQuestions: observable,
            dataTableConfig: observable,
            dataTableSort: observable,
            dataTableColumnFilters: observable,
            dataTableExtraColumns: observable,
            dataTableCatalogData: observable.ref,
            highlightedTimesInLineChart: observable.ref,
            hideFacetControl: observable.ref,
            selectedFacetStrategy: observable,
            sortBy: observable,
            sortOrder: observable,
            sortColumnSlug: observable,
            _isInFullScreenMode: observable.ref,
            windowInnerWidth: observable.ref,
            windowInnerHeight: observable.ref,
            screenHeight: observable.ref,
            _chartPageUrl: observable,
            fontsCssUrl: observable,
            externalQueryParams: observable.ref,
            _inputTable: observable.ref,
            legacyConfigAsAuthored: observable.ref,
            entitySelectorState: observable,
            isConfigReady: observable,
            isDataReady: observable,
            shouldApplyPeerCountries: observable.ref,
            canHideExternalControlsInEmbed: observable.ref,
            recommendedIframeEmbedHeight: observable.ref,
            hideExternalControlsInEmbedUrl: observable.ref,
            isExportingToSvgOrPng: observable.ref,
            isWikimediaExport: observable.ref,
            variant: observable.ref,
            staticBounds: observable,
            isTimelineAnimationPlaying: observable.ref,
            isTimelineAnimationActive: observable.ref,
            disableChartRowAnimation: observable.ref,
            animationStartTime: observable.ref,
            areHandlesOnSameTimeBeforeAnimation: observable.ref,
            timelineDragTarget: observable.ref,
            frozenToleranceNotice: observable.ref,
            isEntitySelectorModalOrDrawerOpen: observable.ref,
            sidePanelRenderer: observable.ref,
            activeModal: observable.ref,
            activeDownloadModalTab: observable.ref,
            shouldIncludeDetailsInStaticExport: observable,
            _externalBounds: observable,
            slideShow: observable,
            activeActionMenu: observable.ref,
            isCommandPaletteOpen: observable,
            hideTitle: observable,
            hideSubtitle: observable,
            hideNote: observable,
            hideOriginUrl: observable,
            hideFullscreenButton: observable,
            hideDownloadButton: observable,
            hideScreenshotButton: observable,
            hideEntityControls: observable,
            hideControlsRow: observable,
            enableMapSelection: observable,
            forceHideAnnotationFieldsInTitle: observable,
            hasTableTab: observable,
            hideShareButton: observable,
            hideDonateButton: observable,
            hideExploreTheDataButton: observable,
            labelMode: observable,
        })

        this.updateFromObject(options)

        this.additionalDataLoaderFn = options.additionalDataLoaderFn
        this.isEmbeddedInAnOwidPage = options.isEmbeddedInAnOwidPage ?? false
        this.isEmbeddedInADataPage = options.isEmbeddedInADataPage ?? false

        this._inputTable =
            options.table ?? BlankOwidTable(`initialGrapherTable`)
        this.initialOptions = options
        this.analytics = new GrapherAnalytics(this.initialOptions.env ?? "")
        this.selection =
            this.manager?.selection ??
            new SelectionArray(this.initialOptions.selectedEntityNames ?? [])
        this.setAuthoredVersion(options)
        this.canHideExternalControlsInEmbed =
            options.canHideExternalControlsInEmbed ?? false
        this.recommendedIframeEmbedHeight = options.recommendedIframeEmbedHeight
        this.staticBounds = options.staticBounds ?? DEFAULT_GRAPHER_BOUNDS

        this.narrativeChartContext = options.narrativeChartContext
        this.archiveContext = options.archiveContext

        this.populateFromQueryParams(
            legacyToCurrentGrapherQueryParams(
                this.initialOptions.queryStr ?? ""
            )
        )
        if (this.isEditor) {
            this.ensureValidConfigWhenEditing()
        }
    }

    @action.bound updateFromObject(obj?: GrapherProgrammaticInterface): void {
        if (!obj) return

        updatePersistables(this, obj)

        // updatePersistables skips accessors, and chartPageUrl is one
        if ("chartPageUrl" in obj) this.chartPageUrl = obj.chartPageUrl

        // Update selection
        if (obj.selectedEntityNames)
            this.selection.setSelectedEntities(obj.selectedEntityNames)

        // Update focus
        if (obj.focusedSeriesNames)
            this.focusArray.clearAllAndAdd(...obj.focusedSeriesNames)

        // JSON doesn't support Infinity, so we use strings instead.
        this.minTime = minTimeBoundFromJSONOrNegativeInfinity(obj.minTime)
        this.maxTime = maxTimeBoundFromJSONOrPositiveInfinity(obj.maxTime)

        this.timelineMinTime = minTimeBoundFromJSONOrNegativeInfinity(
            obj.timelineMinTime
        )
        this.timelineMaxTime = maxTimeBoundFromJSONOrPositiveInfinity(
            obj.timelineMaxTime
        )

        if (obj?.dimensions?.length)
            this.setDimensionsFromConfigs(obj.dimensions)
    }

    toObject(): GrapherInterface {
        const obj: GrapherInterface = objectWithPersistablesToObject(
            this,
            grapherKeysToSerialize
        )

        // Persist selection and focus
        obj.selectedEntityNames = this.selection.selectedEntityNames
        obj.focusedSeriesNames = this.focusArray.seriesNames

        deleteRuntimeAndUnchangedProps(obj, defaultObject)

        // Always include the schema, even if it's the default
        obj.$schema = this.$schema || latestGrapherConfigSchema

        // JSON doesn't support Infinity, so we use strings instead
        if (obj.minTime) obj.minTime = minTimeToJSON(this.minTime)
        if (obj.maxTime) obj.maxTime = maxTimeToJSON(this.maxTime)

        if (obj.timelineMinTime)
            obj.timelineMinTime = minTimeToJSON(this.timelineMinTime)
        if (obj.timelineMaxTime)
            obj.timelineMaxTime = maxTimeToJSON(this.timelineMaxTime)

        // Don't serialize the tab if the default chart is currently shown
        if (
            this.activeChartType &&
            this.activeChartType === this.defaultChartType
        ) {
            delete obj.tab
        }

        // Explorers set color properties directly on column defs.
        // These properties wouldn't be serialized in the JSON config by default,
        // so this code extracts them and adds them to the serialized object.
        // Color properties from the color column are stored as obj.colorScale
        if (this.inputColorColumnSlug && !obj.colorScale) {
            const colorColumn = this.inputTable.get(this.inputColorColumnSlug)
            const colorScaleConfig = ColorScaleConfig.fromDSL(colorColumn.def)
            if (colorScaleConfig) obj.colorScale = colorScaleConfig.toObject()
        }

        // Similarly, color properties from the map column are stored as obj.map.colorScale
        if (this.hasMapTab && this.mapColumnSlug && !obj.map?.colorScale) {
            const mapColumn = this.inputTable.get(this.mapColumnSlug)
            const colorScaleConfig = ColorScaleConfig.fromDSL(mapColumn.def)
            if (colorScaleConfig) {
                obj.map ??= {}
                obj.map.colorScale = colorScaleConfig.toObject()
            }
        }

        return obj
    }

    /** Returns an object ready to be serialized to JSON */
    @computed get object(): GrapherInterface {
        return this.toObject()
    }

    /**
     * The complete, unfiltered data table for the chart.
     *
     * This is the raw input data provided to the Grapher. This table is the
     * starting point for all data transformations in the pipeline. It contains
     * all entities and all time periods present in the data before any filtering
     * or chart-specific transforms are applied.
     */
    get inputTable(): OwidTable {
        return this._inputTable
    }

    @action set inputTable(table: OwidTable) {
        this._inputTable = table

        if (this.manager?.selection?.hasSelection) {
            // Selection is managed externally, do nothing
        } else if (this.areSelectedEntitiesDifferentThanAuthors) {
            // User has changed the selection, use theirs
        } else this.applyOriginalSelectionAsAuthored()

        // Add peer countries if requested
        if (this.shouldApplyPeerCountries) {
            void this.applyPeerCountriesIfNeeded().finally(() => {
                // Ensure peer countries are only applied once on table load
                runInAction(() => (this.shouldApplyPeerCountries = false))
            })
        }
    }

    /**
     * Input table with color and size tolerance applied.
     *
     * This happens _before_ applying the author's timeline filter to avoid
     * accidentally dropping all color values before applying tolerance.
     * This is especially important for scatter plots and Marimekko charts,
     * where color and size columns are often transformed with infinite tolerance.
     *
     * Line and discrete bar charts also support a color dimension, but their
     * tolerance transformations run in their respective transformTable functions
     * since it's more efficient to run them on a table that has been filtered
     * by selected entities.
     */
    @computed get tableAfterColorAndSizeToleranceApplication(): OwidTable {
        let table = this.inputTable

        const slugs = excludeUndefined([
            this.hasScatter ? this.inputSizeColumnSlug : undefined,
            this.hasScatter || this.hasMarimekko
                ? this.inputCategoricalColorColumnSlug
                : undefined,
        ])

        for (const slug of slugs) {
            const tolerance = table.get(slug)?.display?.tolerance ?? Infinity
            table = table
                .interpolateColumnWithTolerance(slug, {
                    toleranceOverride: tolerance,
                })
                // The data table re-applies each column's own tolerance
                .updateDefs((def) =>
                    def.slug === slug
                        ? { ...def, display: { ...def.display, tolerance } }
                        : def
                )
        }

        return table
    }

    /**
     * Table after author-specified entity and timeline filters have been applied.
     *
     * This is the earliest filtering step in the pipeline. The author can configure
     * entity include/exclude patterns (includedEntityNames, excludedEntityNames) and
     * timeline bounds (timelineMinTime, timelineMaxTime). These filters are applied
     * before any chart-specific transforms, so to the charts it appears as if the
     * filtered times and entities do not exist in the data.
     */
    @computed get tableAfterAuthorTimelineAndEntityFilter(): OwidTable {
        let table = this.tableAfterColorAndSizeToleranceApplication

        // Filter entities
        table = table.filterByEntityNamesUsingIncludeExcludePattern({
            excluded: this.excludedEntityNames,
            included: this.includedEntityNames,
        })

        // Filter times
        if (
            this.timelineMinTime === undefined &&
            this.timelineMaxTime === undefined
        )
            return table
        return table.filterByTimeRange(
            this.timelineMinTime ?? -Infinity,
            this.timelineMaxTime ?? Infinity
        )
    }

    /** The base data table after author-configured filters have been applied */
    @computed get table(): OwidTable {
        return this.tableAfterAuthorTimelineAndEntityFilter
    }

    /**
     * Table after the active chart type's transformation has been applied.
     *
     * Different chart types (line, bar, scatter, etc.) have different data requirements
     * and transformations. This property applies the chart-specific transformTable()
     * method to prepare the data for that chart type's rendering. This happens before
     * any user-selected time range filtering (startTime/endTime).
     */
    @computed get tableAfterAuthorTimelineAndActiveChartTransform(): OwidTable {
        const table = this.table
        if (!this.isReady) return table

        const startMark = performance.now()

        const transformedTable = this.chartState.transformTable(table)

        this.createPerformanceMeasurement(
            "chartInstance.transformTable",
            startMark
        )
        return transformedTable
    }

    /**
     * Table after all chart transforms and user-selected time range filtering.
     *
     * This applies the final filtering step based on the currently selected time range
     * (startTime and endTime).
     */
    @computed
    private get tableAfterAllTransformsAndFilters(): OwidTable {
        const { startTime, endTime } = this
        const table = this.tableAfterAuthorTimelineAndActiveChartTransform

        if (startTime === undefined || endTime === undefined) return table

        if (this.isOnMapTab) {
            const targetTimes = this.isFaceted
                ? [startTime, endTime]
                : [endTime]

            return table.filterByTargetTimes(targetTimes)
        }

        if (
            this.isOnDiscreteBarTab ||
            this.isOnMarimekkoTab ||
            this.isOnTwoColumnDumbbellTab
        )
            return table.filterByTargetTimes([endTime])

        // Any dumbbell reaching this point plots a single indicator, and so
        // compares it across the two times the timeline handles sit on
        if (this.isOnSlopeChartTab || this.isOnDumbbellTab)
            return table.filterByTargetTimes([startTime, endTime])

        const filtered = table.filterByTimeRange(startTime, endTime)
        return filtered.timeColumn.isMissing
            ? filtered
            : filtered.sortBy([
                  filtered.entityNameSlug,
                  filtered.timeColumn.slug,
              ])
    }

    /** The final transformed table ready for chart rendering */
    @computed get transformedTable(): OwidTable {
        return this.tableAfterAllTransformsAndFilters
    }

    /** Table used to determine which entities can be selected in the entity selector */
    @computed get tableForSelection(): OwidTable {
        // Depending on the chart type, the criteria for being able to select an entity are
        // different; e.g. for scatterplots, the entity needs to (1) not be excluded and
        // (2) needs to have data for the x and y dimension.
        let table =
            this.isOnScatterTab || this.isOnMarimekkoTab
                ? this.tableAfterAuthorTimelineAndActiveChartTransform
                : this.table

        if (!this.isReady) return table

        // Some chart types (e.g. stacked area charts) choose not to show an entity
        // with incomplete data. Such chart types define a custom transform function
        // to ensure that the entity selector only offers entities that are actually plotted.
        if (this.chartState.transformTableForSelection) {
            table = this.chartState.transformTableForSelection(table)
        }

        return table
    }

    /** Base table for the data table tab */
    @computed get tableForDisplayBeforeEntityFilter(): OwidTable {
        let table = this.table

        if (!this.isReady || !this.isOnTableTab) return table

        if (this.chartState.transformTableForDisplay) {
            table = this.chartState.transformTableForDisplay(table)
        }

        if (this.shouldShowSelectionOnlyInDataTable) {
            table = table.filterByEntityNames(
                this.selection.selectedEntityNames
            )
        }

        return table
    }

    @computed private get dataTableEntities(): DataTableEntities {
        return {
            availableEntityNames:
                this.tableForDisplayBeforeEntityFilter.availableEntityNames,
            entitiesByRegionGroup: this.entitiesByRegionGroup,
            selectedEntityNames: this.dataTableSelection.selectedEntityNames,
        }
    }

    @computed get dataTableFilterOptions(): DataTableFilterOption[] {
        return buildDataTableFilterOptions(this.dataTableEntities, {
            canFilterBySelection:
                !this.shouldShowSelectionOnlyInDataTable &&
                this.dataTableSelection.hasSelection &&
                this.canChangeAddOrHighlightEntities,
        })
    }

    @computed get dataTableFilter(): DataTableFilter {
        if (this.dataTableConfig.filter) return this.dataTableConfig.filter
        if (this.dataTableConfig.search) return "all"
        if (this.shouldShowSelectionOnlyInDataTable) return "all"
        return pickDefaultDataTableFilter(this.dataTableFilterOptions)
    }

    /** Table for display in the data table tab */
    @computed get tableForDisplay(): OwidTable {
        const table = this.tableForDisplayBeforeEntityFilter
        const visibleEntities = getEntityNamesForDataTableFilter(
            this.dataTableFilter,
            this.dataTableEntities
        )
        return visibleEntities.length < table.availableEntityNames.length
            ? table.filterByEntityNames(visibleEntities)
            : table
    }

    /**
     * Table used for downloading when the user requests a data download
     * of the complete data set */
    @computed get tableForDownload(): OwidTable {
        return this.prepareTableForDownload(this.table)
    }

    /**
     * Table used for downloading when the user requests a data download
     * of the currently displayed data.
     */
    @computed get filteredTableForDownload(): OwidTable {
        if (this.isOnTableTab) {
            let table = this.tableForDisplay

            // The data table only shows data within the selected time range,
            // so restrict the download to that range as well
            const { startTime, endTime } = this
            if (startTime !== undefined && endTime !== undefined) {
                table = table.filterByTimeRange(startTime, endTime)
            }

            return this.prepareTableForDownload(table)
        }

        return this.prepareTableForDownload(this.transformedTable)
    }

    private prepareTableForDownload(table: OwidTable): OwidTable {
        const dataSlugs = this.inputColumnSlugs

        // x, y and map column slugs
        const primarySlugs = [
            this.inputXColumnSlug,
            ...this.inputYColumnSlugs,
            this.inputMapColumnSlug,
        ].filter((slug) => slug !== undefined)

        // Time column slug to include in the downloaded table
        const timeSlug = table.timeColumn.slug

        // Original time column slugs to include
        const originalTimeSlugs = primarySlugs
            .map((ySlug) => makeOriginalTimeSlugFromColumnSlug(ySlug))
            .filter((slug) => table.has(slug))

        // Select only relevant columns (in the right order)
        table = table.select([
            table.entityNameSlug, // Entity name column
            timeSlug, // Time column
            ...dataSlugs, // Data columns
            ...originalTimeSlugs, // Original time columns
        ])

        // Drop rows without any primary values
        if (primarySlugs.length > 0) {
            table = table.dropRowsWithErrorValuesForAllColumns(primarySlugs)
        }

        // Only keep original times that differ from the main time
        for (const originalTimeSlug of originalTimeSlugs) {
            if (!table.has(originalTimeSlug)) continue

            const times = table.get(timeSlug).valuesIncludingErrorValues

            // Replace original times that are the same as the main time
            // with a missing value placeholder
            table = table.replaceCells(
                [originalTimeSlug],
                (originalTime, index) => {
                    return originalTime === times[index]
                        ? ErrorValueTypes.MissingValuePlaceholder
                        : originalTime
                }
            )
        }

        // Drop original time columns that are now completely empty
        table = table.dropColumns(
            originalTimeSlugs.filter((slug) => table.get(slug).numValues === 0)
        )

        // Add entity codes, looked up by entity name from our list of regions.
        // The column is omitted if none of the entities has a code.
        const entityCodes =
            table.entityNameColumn.valuesIncludingErrorValues.map(
                (entityName) =>
                    getEntityCodeByName(entityName as string) ??
                    ErrorValueTypes.MissingValuePlaceholder
            )
        const hasEntityCodes = entityCodes.some(
            (code) => code !== ErrorValueTypes.MissingValuePlaceholder
        )
        if (hasEntityCodes) {
            const { entityNameSlug, columnSlugs } = table
            table = table
                .appendColumns([
                    { ...OwidEntityCodeColumnDef, values: entityCodes },
                ])
                .select([
                    entityNameSlug,
                    OwidTableSlugs.EntityCode,
                    ...columnSlugs.filter((slug) => slug !== entityNameSlug),
                ])
        }

        return table
    }

    /** Populates grapher state from URL query parameters */
    @action.bound populateFromQueryParams(params: GrapherQueryParams): void {
        // Store any external params not recognized by Grapher
        this.externalQueryParams = _.omit(params, GRAPHER_QUERY_PARAM_KEYS)

        // Parse all query params
        const parsed = parseGrapherQueryParams(params)

        // Log any invalid parameters for debugging
        logInvalidQueryParams(parsed)

        // Tab
        if (parsed.tab.status === "valid") {
            const tabName = this.mapTabConfigOptionToTabName(parsed.tab.value)
            this.setTab(tabName)
        } else if (parsed.tab.status === "invalid") {
            // Reset the tab if an invalid value is provided
            this.setTab(this.defaultTab)
        }

        // Overlay
        if (parsed.overlay.status === "valid") {
            this.activeModal = parsed.overlay.value.modal
            if (parsed.overlay.value.downloadTab) {
                this.activeDownloadModalTab = parsed.overlay.value.downloadTab
            }
        }

        // Stack mode
        if (parsed.stackMode.status === "valid") {
            this.stackMode = parsed.stackMode.value
        }

        // Zoom to selection
        if (parsed.zoomToSelection.status === "valid") {
            this.zoomToSelection = true
        }

        // X-axis scale
        if (parsed.xScale.status === "valid") {
            this.xAxis.scaleType = parsed.xScale.value
        }

        // Y-axis scale
        if (parsed.yScale.status === "valid") {
            this.yAxis.scaleType = parsed.yScale.value
        }

        // Time
        if (parsed.time.status === "valid") {
            this.setTimeFromTimeQueryParam(parsed.time.value)
        }

        // Endpoints only
        if (parsed.endpointsOnly.status === "valid") {
            this.compareEndPointsOnly = parsed.endpointsOnly.value
                ? true
                : undefined
        }

        // Globe mode
        if (parsed.globe.status === "valid") {
            this.mapConfig.globe.isActive = parsed.globe.value
        }

        // Globe rotation
        if (parsed.globeRotation.status === "valid") {
            this.mapConfig.globe.rotation = parsed.globeRotation.value
        }

        // Globe zoom
        if (parsed.globeZoom.status === "valid") {
            this.mapConfig.globe.zoom = parsed.globeZoom.value
        }

        // Map region
        if (parsed.region.status === "valid") {
            this.map.region = parsed.region.value
        }

        // Map selection
        if (parsed.mapSelect.status === "valid") {
            this.mapConfig.selection.setSelectedEntities(parsed.mapSelect.value)
        }

        // Entity selection (country param)
        if (
            parsed.country.status === "valid" &&
            this.addCountryMode !== EntitySelectionMode.Disabled
        ) {
            this.selection.setSelectedEntities(parsed.country.value)
        }

        // Focused series
        if (parsed.focus.status === "valid") {
            this.focusArray.clearAllAndAdd(...parsed.focus.value)
        }

        // Faceting
        if (parsed.facet.status === "valid") {
            this.selectedFacetStrategy = parsed.facet.value
        }

        // Uniform Y-axis (facet domain)
        if (parsed.uniformYAxis.status === "valid") {
            this.yAxis.facetDomain = parsed.uniformYAxis.value
        }

        // Show no data area (Marimekko charts)
        if (parsed.showNoDataArea.status === "valid") {
            this.showNoDataArea = parsed.showNoDataArea.value
        }

        // Deprecated: showSelectionOnlyInTable (legacy URL support)
        if (parsed.showSelectionOnlyInTable.status === "valid") {
            this.dataTableConfig.filter = parsed.showSelectionOnlyInTable.value
        }

        // Table filter (overrides deprecated param if both present)
        if (parsed.tableFilter.status === "valid") {
            this.dataTableConfig.filter = parsed.tableFilter.value
        } else if (parsed.tableFilter.status === "invalid") {
            this.dataTableConfig.filter = undefined
        }

        // Table search
        if (parsed.tableSearch.status === "valid") {
            this.dataTableConfig.search = parsed.tableSearch.value
        }

        // Peer countries
        if (parsed.peerCount.status === "valid")
            this.peerCount = parsed.peerCount.value
        if (parsed.peerCountries.status === "valid") {
            if (parsed.peerCountries.value === "auto") {
                this.peerCountryStrategy ??= PeerCountryStrategy.DataRange
            } else {
                this.peerCountryStrategy = parsed.peerCountries.value
            }

            // Apply immediately if we have data, otherwise set flag to apply later
            if (this.availableEntityNames.length > 0) {
                this.shouldApplyPeerCountries = true
                void this.applyPeerCountriesIfNeeded().finally(() => {
                    runInAction(() => (this.shouldApplyPeerCountries = false))
                })
            } else {
                this.shouldApplyPeerCountries = true
            }
        } else if (parsed.peerCountries.status === "invalid") {
            // Clear the strategy if an invalid value was provided
            this.peerCountryStrategy = undefined
        }
    }

    @action.bound setTimeFromTimeQueryParam(time: string): void {
        this.timelineHandleTimeBounds = getTimeDomainFromQueryString(time).map(
            (time) => findClosestTime(this.times, time) ?? time
        ) as TimeBounds
    }

    @computed private get isDev(): boolean {
        return this.initialOptions.env === "dev"
    }

    @computed get dataTableSlugs(): ColumnSlug[] {
        return this.tableSlugs ? this.tableSlugs.split(" ") : this.newSlugs
    }

    @action.bound setAuthoredVersion(
        config: Partial<LegacyGrapherInterface>
    ): void {
        this.legacyConfigAsAuthored = config
    }

    @action.bound updateAuthoredVersion(
        config: Partial<LegacyGrapherInterface>
    ): void {
        this.legacyConfigAsAuthored = {
            ...this.legacyConfigAsAuthored,
            ...config,
        }
    }

    @computed get activeTab(): GrapherTabName {
        return this.mapTabConfigOptionToTabName(this.tab)
    }

    @computed get activeChartType(): GrapherChartType | undefined {
        return isChartTypeName(this.activeTab) ? this.activeTab : undefined
    }

    @computed private get defaultChartType(): GrapherChartType {
        return this.chartType ?? GRAPHER_CHART_TYPES.LineChart
    }

    @computed private get defaultTab(): GrapherTabName {
        if (this.chartType) return this.chartType
        if (this.hasMapTab) return GRAPHER_TAB_NAMES.WorldMap
        return GRAPHER_TAB_NAMES.Table
    }

    @action.bound resetToDefaultTab(): void {
        this.setTab(this.defaultTab)
    }

    @computed get chartType(): GrapherChartType | undefined {
        return this.validChartTypes[0]
    }

    @computed get hasChartTab(): boolean {
        return this.validChartTypes.length > 0
    }

    @computed get isOnChartTab(): boolean {
        return !this.isOnMapTab && !this.isOnTableTab
    }

    @computed get isOnMapTab(): boolean {
        return this.activeTab === GRAPHER_TAB_NAMES.WorldMap
    }

    @computed get isOnTableTab(): boolean {
        return this.activeTab === GRAPHER_TAB_NAMES.Table
    }

    @computed get isOnChartOrMapTab(): boolean {
        return this.isOnChartTab || this.isOnMapTab
    }

    @computed get yAxisConfig(): Readonly<AxisConfigInterface> {
        return this.yAxis.toObject()
    }

    @computed get xAxisConfig(): Readonly<AxisConfigInterface> {
        return this.xAxis.toObject()
    }

    @computed get showSeriesLabels(): boolean {
        return !this.hideSeriesLabels
    }

    @computed get showLegend(): boolean {
        if (!getVisibleLabels(this.labelMode).legends) return false

        // Hide the legend for stacked bar charts if the legend only ever shows a single entity
        if (this.isOnStackedBarTab) {
            const seriesStrategy =
                this.chartState.seriesStrategy ||
                autoDetectSeriesStrategy(this, true)
            const isEntityStrategy = seriesStrategy === SeriesStrategy.entity
            const hasSingleEntity = this.selection.numSelectedEntities === 1
            const hideLegend =
                this.hideLegend || (isEntityStrategy && hasSingleEntity)
            return !hideLegend
        }

        return !this.hideLegend
    }

    private isChartTypeThatShowsAllEntities(
        chartType: GrapherChartType
    ): boolean {
        return CHART_TYPES_THAT_SHOW_ALL_ENTITIES.includes(chartType)
    }

    @computed private get hasChartThatShowsAllEntities(): boolean {
        return this.validChartTypes.some((chartType) =>
            this.isChartTypeThatShowsAllEntities(chartType)
        )
    }

    @computed get isOnArchivalPage(): boolean {
        return this.archiveContext?.type === "archive-page"
    }

    @computed get hasArchivedPage(): boolean {
        return this.archiveContext?.type === "archived-page-version"
    }

    /**
     * We only show the selected entities in the data table if entity selection
     * is disabled – unless there is a view that displays all data points, like
     * a map or a scatter plot.
     */
    @computed get shouldShowSelectionOnlyInDataTable(): boolean {
        return (
            this.selection.hasSelection &&
            !this.canChangeAddOrHighlightEntities &&
            this.hasChartTab &&
            !this.hasChartThatShowsAllEntities &&
            !this.hasMapTab
        )
    }

    /**
     * Selection used in Grapher's data table.
     *
     * If a map selection is set, it is preferred over the chart selection.
     */
    @computed get dataTableSelection(): SelectionArray {
        return this.mapConfig.selection.hasSelection
            ? this.mapConfig.selection
            : this.selection
    }

    @computed get chartState(): ChartState {
        return this.isOnMapTab
            ? makeChartState(GRAPHER_MAP_TYPE, this)
            : this.chartStateExceptMap
    }

    @computed get facetChartInstance(): FacetChart | undefined {
        if (!this.isFaceted) return undefined
        return new FacetChart({
            manager: this,
            chartTypeName: this.activeChartType,
        })
    }

    @computed private get activeChartTypeOrDefault(): GrapherChartType {
        return this.activeChartType ?? this.defaultChartType
    }

    @computed get chartStateExceptMap(): ChartState {
        return makeChartState(this.activeChartTypeOrDefault, this)
    }

    @computed private get chartSeriesNames(): SeriesName[] {
        if (!this.isReady) return []

        // Collect series names from all chart instances when faceted
        if (this.isFaceted) {
            return _.uniq(
                this.facetChartInstance?.intermediateChartInstances.flatMap(
                    (chartInstance) =>
                        chartInstance.chartState.series.map(
                            (series) => series.seriesName
                        )
                ) ?? []
            )
        }

        return this.chartState.series.map((series) => series.seriesName)
    }

    @computed get focusableSeriesNames(): SeriesName[] {
        if (this.isOnStackedDiscreteBarTab) {
            return [
                ...this.chartSeriesNames,
                ...this.selection.selectedEntityNames,
            ]
        }
        return this.chartSeriesNames
    }

    @computed get invalidFocusedSeriesNames(): SeriesName[] {
        if (!this.isReady) return []
        return _.difference(
            this.focusArray.seriesNames,
            this.focusableSeriesNames
        )
    }

    @action.bound removeInvalidFocusedSeriesNames(): void {
        this.focusArray.remove(...this.invalidFocusedSeriesNames)
    }

    @computed get isStatic(): boolean {
        return this.isExportingToSvgOrPng
    }

    @computed get editUrl(): string | undefined {
        if (this.showAdminControls && this.adminBaseUrl && this.id) {
            return `${this.adminBaseUrl}/admin/charts/${this.id}/edit`
        }
        return undefined
    }

    @computed get createNarrativeChartUrl(): string | undefined {
        const adminPath = this.manager?.adminCreateNarrativeChartPath
        if (!this.showAdminControls || !this.adminBaseUrl || !adminPath)
            return undefined

        const url = Url.fromURL(`${this.adminBaseUrl}/admin/${adminPath}`)

        // Pass the live grapher state along so that the narrative chart starts
        // out matching what the user is currently looking at, rather than the
        // authored defaults. We send it as a single encoded param so that it
        // can't collide with the params already present in `adminPath`.
        const grapherQueryStr = this.queryStr.replace(/^\?/, "")
        if (!grapherQueryStr) return url.fullUrl

        return url.updateQueryParams({ grapherQueryStr }).fullUrl
    }

    @computed private get isAdminObjectAvailable(): boolean {
        if (typeof window === "undefined") return false
        const admin = getWindowAdmin()
        return (
            admin !== undefined &&
            // Ensure that we're not accidentally matching on a DOM element with an ID of "admin"
            typeof admin.isSuperuser === "boolean"
        )
    }

    @computed get isAdmin(): boolean {
        if (typeof window === "undefined") return false
        if (this.isAdminObjectAvailable) return true

        // Using this.isAdminObjectAvailable is not enough because it's not
        // available in gdoc previews, which render in an iframe without the
        // admin scaffolding.
        if (this.adminBaseUrl && this.isInIFrame) {
            try {
                const adminUrl = new URL(this.adminBaseUrl)
                const currentUrl = new URL(window.location.href)
                return adminUrl.host === currentUrl.host
            } catch {
                return false
            }
        }

        return false
    }

    @computed get showAdminControls(): boolean {
        return (
            shouldShowStaffControls() ||
            this.isAdmin || // Useful for gdoc previews.
            this.isDev
        )
    }

    // Exclusively used for the performance.measurement API, so that DevTools can show some context
    createPerformanceMeasurement(name: string, startMark: number): void {
        const endMark = performance.now()
        // This runs inside computeds; keep performance metadata reads from becoming dependencies
        const detail = untracked(() => ({
            // Top-level so Sentry's userTimingIntegration records it as its
            // own span attribute
            slug: this.slug,
            devtools: {
                track: "Grapher",
                properties: [
                    // might be missing for charts within explorers or mdims
                    ["slug", this.slug ?? "missing-slug"],
                    ["chartTypes", this.validChartTypes],
                    ["tab", this.tab],
                ],
            },
        }))

        try {
            performance.measure(name, {
                start: startMark,
                end: endMark,
                detail,
            })
        } catch {
            // In old browsers, the above may throw an error - just ignore it
        }
    }

    @action.bound private applyOriginalFocusAsAuthored(): void {
        const authoredSeriesNames =
            this.legacyConfigAsAuthored.focusedSeriesNames ??
            this.focusedSeriesNames

        if (authoredSeriesNames?.length)
            this.focusArray.clearAllAndAdd(...authoredSeriesNames)
    }

    @action.bound private applyOriginalSelectionAsAuthored(): void {
        const authoredEntityNames =
            this.legacyConfigAsAuthored.selectedEntityNames ??
            this.selectedEntityNames

        if (authoredEntityNames?.length)
            this.selection.setSelectedEntities(authoredEntityNames)
    }

    @computed get hasData(): boolean {
        return this.dimensions.length > 0 || this.newSlugs.length > 0
    }

    /**
     * Ready to go if we have retrieved data for every variable associated
     * with the chart or the config and data are marked as ready
     */
    @computed get isReady(): boolean {
        if (!this.isConfigReady) return false
        if (!this.isDataReady) return false
        return this.whatAreWeWaitingFor === ""
    }

    @computed get whatAreWeWaitingFor(): string {
        const { newSlugs, inputTable, dimensions } = this
        if (newSlugs.length || dimensions.length === 0) {
            const missingColumns = newSlugs.filter(
                (slug) => !inputTable.has(slug)
            )
            return missingColumns.length
                ? `Waiting for columns ${missingColumns.join(",")} in table '${inputTable.tableSlug}'. ${inputTable.tableDescription}`
                : ""
        }
        if (dimensions.length > 0 && this.loadingDimensions.length === 0)
            return ""
        return `Waiting for dimensions ${this.loadingDimensions.map((dim) => dim.columnSlug).join(", ")}.`
    }

    @computed get newSlugs(): string[] {
        const { xSlug, colorSlug, sizeSlug } = this
        const ySlugs = this.ySlugs ? this.ySlugs.split(" ") : []
        return excludeUndefined([...ySlugs, xSlug, colorSlug, sizeSlug])
    }

    @computed private get loadingDimensions(): ChartDimension[] {
        return this.dimensions.filter(
            (dim) => !this.inputTable.has(dim.columnSlug)
        )
    }

    @computed get isInIFrame(): boolean {
        return isInIFrame()
    }

    @computed get times(): Int32Array {
        const columnSlugs = this.primaryColumnSlugs

        // Generate the times only after the chart transform has been applied,
        // so that we don't show times on the timeline for which data may not
        // exist, e.g. when the selected entity doesn't contain data for all
        // years in the table. The table tab is the exception: it uses the
        // table it displays.
        const table = this.isOnTableTab
            ? this.tableForDisplayBeforeEntityFilter
            : this.tableAfterAuthorTimelineAndActiveChartTransform
        return new Int32Array(
            table.getTimesUniqSortedAscForColumns(columnSlugs)
        )
    }

    /** Plots time on the x-axis */
    @computed private get hasTimeDimension(): boolean {
        return (
            this.isStackedBar ||
            this.isStackedArea ||
            this.isLineChart ||
            this.isSwimlane
        )
    }

    @computed private get hasTimeDimensionButTimelineIsHidden(): boolean {
        return this.hasTimeDimension && !!this.hideTimeline
    }

    @computed get startHandleTimeBound(): TimeBound {
        if (this.isSingleTimeSelectionActive) return this.endHandleTimeBound
        return this.timelineHandleTimeBounds[0]
    }

    private set startHandleTimeBound(newValue: TimeBound) {
        if (this.isSingleTimeSelectionActive)
            this.timelineHandleTimeBounds = [newValue, newValue]
        else
            this.timelineHandleTimeBounds = [
                newValue,
                this.timelineHandleTimeBounds[1],
            ]
    }

    private set endHandleTimeBound(newValue: TimeBound) {
        if (this.isSingleTimeSelectionActive)
            this.timelineHandleTimeBounds = [newValue, newValue]
        else
            this.timelineHandleTimeBounds = [
                this.timelineHandleTimeBounds[0],
                newValue,
            ]
    }

    @computed get endHandleTimeBound(): TimeBound {
        return this.timelineHandleTimeBounds[1]
    }

    @computed get closestTimelineMinTime(): Time | undefined {
        return findClosestTime(this.times, this.timelineMinTime ?? -Infinity)
    }

    @computed get closestTimelineMaxTime(): Time | undefined {
        return findClosestTime(this.times, this.timelineMaxTime ?? Infinity)
    }

    @computed get startTime(): Time | undefined {
        return findClosestTime(this.times, this.startHandleTimeBound)
    }

    @computed get endTime(): Time | undefined {
        return findClosestTime(this.times, this.endHandleTimeBound)
    }

    @computed get isSingleTimeScatterAnimationActive(): boolean {
        return (
            this.isTimelineAnimationActive &&
            this.isOnScatterTab &&
            !this.isRelativeMode &&
            !!this.areHandlesOnSameTimeBeforeAnimation
        )
    }

    @computed private get isSingleTimeMapAnimationActive(): boolean {
        return (
            this.isTimelineAnimationActive &&
            this.isOnMapTab &&
            !!this.areHandlesOnSameTimeBeforeAnimation
        )
    }

    @computed private get onlySingleTimeSelectionPossible(): boolean {
        return this.checkOnlySingleTimeSelectionPossible(this.activeTab)
    }

    @computed get onlyTimeRangeSelectionPossible(): boolean {
        return this.checkOnlyTimeRangeSelectionPossible(this.activeTab)
    }

    @computed get isSingleTimeSelectionActive(): boolean {
        return (
            this.onlySingleTimeSelectionPossible ||
            this.isSingleTimeScatterAnimationActive ||
            this.isSingleTimeMapAnimationActive
        )
    }

    @computed get shouldLinkToOwid(): boolean {
        if (
            this.isEmbeddedInAnOwidPage ||
            this.isExportingToSvgOrPng ||
            !this.isInIFrame
        )
            return false

        return true
    }

    @computed get hasOWIDLogo(): boolean {
        return (
            !this.hideLogo && (this.logo === undefined || this.logo === "owid")
        )
    }

    @computed get hasFatalErrors(): boolean {
        const { relatedQuestions = [] } = this
        return relatedQuestions.some(
            (question) => !!getErrorMessageRelatedQuestionUrl(question)
        )
    }

    @action.bound setTab(newTab: GrapherTabName): void {
        this.tab = this.mapTabNameToTabConfigOption(newTab)
    }

    @action.bound private ensureHandlesAreOnSameTime(): void {
        if (this.areHandlesOnSameTime) return

        this.timelineHandleTimeBounds = [
            this.endHandleTimeBound,
            this.endHandleTimeBound,
        ]
    }

    @action.bound private ensureHandlesAreOnDifferentTimes(): void {
        if (!this.areHandlesOnSameTime) return

        const timeBound = this.endHandleTimeBound // same as startHandleTimeBound
        if (this.startTime === this.closestTimelineMinTime) {
            this.timelineHandleTimeBounds = [timeBound ?? -Infinity, Infinity]
        } else {
            this.timelineHandleTimeBounds = [-Infinity, timeBound ?? Infinity]
        }
    }

    @computed get entitySelector(): EntitySelector {
        const entitySelectorArray = this.isOnMapTab
            ? this.mapConfig.selection
            : this.selection
        return new EntitySelector({
            manager: this,
            selection: entitySelectorArray,
        })
    }

    /**
     * Dumbbell charts plotting two indicators compare them at a single time,
     * whereas those plotting one indicator compare it across two times
     */
    private readonly checkIsTwoColumnDumbbell = (
        tabName: GrapherTabName
    ): boolean => {
        return (
            tabName === GRAPHER_TAB_NAMES.Dumbbell &&
            this.yColumnSlugs.length >= 2
        )
    }

    private readonly checkOnlySingleTimeSelectionPossible = (
        tabName: GrapherTabName
    ): boolean => {
        return (
            tabName === GRAPHER_TAB_NAMES.DiscreteBar ||
            tabName === GRAPHER_TAB_NAMES.StackedDiscreteBar ||
            tabName === GRAPHER_TAB_NAMES.Marimekko ||
            this.checkIsTwoColumnDumbbell(tabName)
        )
    }

    /** Whether the authored config selects a time range rather than a single time */
    @computed private get isAuthoredTimeRange(): boolean {
        const { minTime, maxTime } = this.authorsVersion
        return (
            minTimeBoundFromJSONOrNegativeInfinity(minTime) !==
            maxTimeBoundFromJSONOrPositiveInfinity(maxTime)
        )
    }

    private readonly checkSingleTimeSelectionPreferred = (
        tabName: GrapherTabName
    ): boolean => {
        if (tabName === GRAPHER_TAB_NAMES.Table) return true

        if (tabName !== GRAPHER_TAB_NAMES.ScatterPlot) return false
        if (this.isRelativeMode) return false

        // A secondary scatter prefers a single time, a primary one follows its
        // authored time mode
        return !this.isScatter || !this.isAuthoredTimeRange
    }

    private readonly checkOnlyTimeRangeSelectionPossible = (
        tabName: GrapherTabName
    ): boolean => {
        return (
            tabName === GRAPHER_TAB_NAMES.LineChart ||
            tabName === GRAPHER_TAB_NAMES.SlopeChart ||
            tabName === GRAPHER_TAB_NAMES.Swimlane ||
            (tabName === GRAPHER_TAB_NAMES.Dumbbell &&
                !this.checkIsTwoColumnDumbbell(tabName))
        )
    }

    private readonly checkTimeRangeSelectionPreferred = (
        tabName: GrapherTabName
    ): boolean => {
        // In relative mode, a scatter shows the average annual change, which
        // requires a time range
        if (tabName === GRAPHER_TAB_NAMES.ScatterPlot)
            return (
                this.isRelativeMode ||
                (this.isScatter && this.isAuthoredTimeRange)
            )

        return [
            GRAPHER_TAB_NAMES.StackedArea,
            GRAPHER_TAB_NAMES.StackedBar,
        ].includes(tabName as any)
    }

    @action.bound ensureTimeHandlesAreSensibleForTab(
        tab: GrapherTabName
    ): void {
        if (
            this.checkOnlySingleTimeSelectionPossible(tab) ||
            this.checkSingleTimeSelectionPreferred(tab)
        ) {
            this.ensureHandlesAreOnSameTime()
        } else if (
            this.checkOnlyTimeRangeSelectionPossible(tab) ||
            this.checkTimeRangeSelectionPreferred(tab)
        ) {
            this.ensureHandlesAreOnDifferentTimes()
        }
    }

    @action.bound private ensureEntitySelectionIsSensibleForTab(
        tab: GrapherTabName
    ): void {
        // No-op if the current tab is a map or table tab
        if (!isChartTab(tab)) return

        // Don't modify the selection for time scatters or primary scatter plots
        if (this.isOnTimeScatterTab || (this.isOnScatterTab && this.isScatter))
            return

        const isChartTypeThatShowsAllEntities =
            this.isChartTypeThatShowsAllEntities(tab)

        // If the chart show all entities (e.g. scatter plot or Marimekko chart),
        // then we typically prefer no selection unless the user has explicitly
        // made changes to the default selection
        if (
            isChartTypeThatShowsAllEntities &&
            !this.areSelectedEntitiesDifferentThanAuthors
        ) {
            this.selection.clearSelection()
        }

        // If the chart type only shows a subset of entities at a time
        // (e.g. line chart), then an empty selection is not useful, so we
        // automatically apply the author's selection
        if (!isChartTypeThatShowsAllEntities && !this.selection.hasSelection) {
            this.applyOriginalSelectionAsAuthored()
        }
    }

    /** Call after `setTab`, so that `activeTab` is already the given tab */
    @action.bound adjustStateForTab(tab: GrapherTabName): void {
        if (!this.isReady)
            console.warn(
                "adjustStateForTab has been called before grapher has loaded its data, this is probably a mistake"
            )

        if (tab !== this.activeTab)
            console.warn(
                `adjustStateForTab has been called with ${tab} while the active tab is ${this.activeTab}; call setTab first, since the adjustments read the active tab`
            )

        // Skip in the editor: these adjustments mutate the entity selection
        // and time handles as a side effect of switching tabs, and the editor
        // persists the live state on save, which would silently alter the
        // authored config (see #6794)
        if (!this.isEditor) {
            this.ensureEntitySelectionIsSensibleForTab(tab)
            this.ensureTimeHandlesAreSensibleForTab(tab)
        }

        // Stop animation when switching to a tab where playback is disabled
        if (this.disablePlay && this.isTimelineAnimationActive) {
            this.timelineController.stop()
        }
    }

    @action.bound syncEntitySelectionBetweenChartAndMap(
        oldTab: GrapherTabName,
        newTab: GrapherTabName
    ): void {
        // Sync entity selection between the map and the chart tab if entity
        // selection is enabled for the map, and the map has been interacted
        // with, i.e. at least one country has been selected on the map
        const shouldSyncSelection =
            this.addCountryMode !== EntitySelectionMode.Disabled &&
            this.isMapSelectionEnabled &&
            this.mapConfig.selection.hasSelection

        // Switching from the chart tab to the map tab
        if (!isMapTab(oldTab) && isMapTab(newTab) && shouldSyncSelection) {
            this.mapConfig.selection.setSelectedEntities(
                this.selection.selectedEntityNames
            )
        }

        // Switching from the map tab to the chart tab
        if (isMapTab(oldTab) && !isMapTab(newTab) && shouldSyncSelection) {
            this.selection.setSelectedEntities(
                this.mapConfig.selection.selectedEntityNames
            )
        }
    }

    @action.bound private validateEntitySelectorState(
        newTab: GrapherTabName
    ): void {
        if (isMapTab(newTab) || isChartTab(newTab)) {
            const { entitySelector } = this

            // The map and chart tab might have a different set of sort columns;
            // if the currently selected sort column is invalid, reset it to the default
            const sortSlug = entitySelector.sortConfig.slug
            if (!entitySelector.isSortSlugValid(sortSlug)) {
                this.entitySelectorState.sortConfig =
                    entitySelector.getDefaultSortConfig()
            }

            // The map and chart tab might have a different set of entity filters;
            // if the currently selected entity filter is invalid, reset it
            const { entityFilter } = this.entitySelectorState
            if (entityFilter) {
                if (!this.entitySelector.isEntityFilterValid(entityFilter)) {
                    this.entitySelectorState.entityFilter = undefined
                }
            }

            // The map column slug might be interpolated with different
            // tolerance values on the chart and the map tab
            entitySelector.resetInterpolatedMapColumn()
        }
    }

    @action.bound onTabChange(
        oldTab: GrapherTabName,
        newTab: GrapherTabName
    ): void {
        this.adjustStateForTab(newTab)
        this.syncEntitySelectionBetweenChartAndMap(oldTab, newTab)
        this.validateEntitySelectorState(newTab)
    }

    @action.bound private ensureValidConfigWhenEditing(): void {
        const disposers = [
            autorun(() => {
                if (!this.availableTabs.includes(this.activeTab))
                    runInAction(() => this.setTab(this.availableTabs[0]))
            }),
            autorun(() => {
                const validDimensions = this.validDimensions
                if (!_.isEqual(this.dimensions, validDimensions))
                    this.dimensions = validDimensions
            }),
        ]
        this.disposers.push(...disposers)
    }

    @computed private get validDimensions(): ChartDimension[] {
        const { dimensions } = this
        const validProperties = this.dimensionSlots.map((d) => d.property)
        let validDimensions = dimensions.filter((dim) =>
            validProperties.includes(dim.property)
        )

        this.dimensionSlots.forEach((slot) => {
            if (!slot.allowMultiple)
                validDimensions = _.uniqWith(
                    validDimensions,
                    (a: ChartDimension, b: ChartDimension) =>
                        a.property === slot.property &&
                        a.property === b.property
                )
        })

        return validDimensions
    }

    @computed get timelineHandleTimeBounds(): TimeBounds {
        if (this.isOnMapTab) {
            const endTime = maxTimeBoundFromJSONOrPositiveInfinity(
                this.map.time
            )

            // If a start time is provided, use it; otherwise, set it to the end time
            // so that a single map (not a faceted one) is shown by default
            const startTime =
                this.map.startTime === undefined
                    ? endTime
                    : minTimeBoundFromJSONOrNegativeInfinity(this.map.startTime)

            return [startTime, endTime]
        }

        // If the timeline is hidden on the chart tab but displayed on the table tab
        // (which is the case for charts that plot time on the x-axis),
        // we always want to use the authored `minTime` and `maxTime` for the chart,
        // irrespective of the time range the user might have selected on the table tab
        if (this.isOnChartTab && this.hasTimeDimensionButTimelineIsHidden) {
            const { minTime, maxTime } = this.authorsVersion
            return [
                minTimeBoundFromJSONOrNegativeInfinity(minTime),
                maxTimeBoundFromJSONOrPositiveInfinity(maxTime),
            ]
        }

        return [
            // Handle `undefined` values in minTime/maxTime
            minTimeBoundFromJSONOrNegativeInfinity(this.minTime),
            maxTimeBoundFromJSONOrPositiveInfinity(this.maxTime),
        ]
    }

    set timelineHandleTimeBounds(value: TimeBounds) {
        if (this.isOnMapTab) {
            this.map.startTime = value[0]
            this.map.time = value[1]
        } else {
            this.minTime = value[0]
            this.maxTime = value[1]
        }
    }

    /** Dimension slots appropriate for the given chart types */
    @computed get dimensionSlots(): DimensionSlot[] {
        const dimensionProperties: DimensionProperty[] = [
            ...getSupportedDimensionsForChartTypes(this.validChartTypes),
        ]
        if (this.hasMapTab) dimensionProperties.push(DimensionProperty.map)
        return dimensionProperties.map(
            (property) => new DimensionSlot(this, property)
        )
    }

    /** Same as `dimensions`, but empty until data for all of them has been loaded */
    @computed.struct get loadedDimensions(): ChartDimension[] {
        return this.isReady ? this.dimensions : []
    }

    @computed get dimensionConfigs(): OwidChartDimensionInterface[] {
        return this.dimensions.map((dimension) => dimension.toObject())
    }

    @action.bound addDimension(config: OwidChartDimensionInterface): void {
        this.dimensions.push(new ChartDimension(config, this))
    }

    @action.bound setDimensionsForProperty(
        property: DimensionProperty,
        newConfigs: OwidChartDimensionInterface[]
    ): void {
        let newDimensions: ChartDimension[] = []
        this.dimensionSlots.forEach((slot) => {
            if (slot.property === property)
                newDimensions = newDimensions.concat(
                    newConfigs.map((config) => new ChartDimension(config, this))
                )
            else newDimensions = newDimensions.concat(slot.dimensions)
        })
        this.dimensions = newDimensions
    }

    @action.bound setDimensionsFromConfigs(
        configs: OwidChartDimensionInterface[]
    ): void {
        this.dimensions = configs.map(
            (config) => new ChartDimension(config, this)
        )
    }

    @computed get defaultSlug(): string {
        return slugify(this.effectiveTitle)
    }

    @computed get displaySlug(): string {
        return this.slug ?? this.defaultSlug
    }

    // Used for superscript numbers in static exports
    @computed get detailsOrderedByReference(): string[] {
        if (typeof window === "undefined") return []

        // Extract details from supporting text
        const subtitleDetails = !this.hideSubtitle
            ? extractDetailsFromSyntax(this.effectiveSubtitle)
            : []
        const noteDetails = !this.hideNote
            ? extractDetailsFromSyntax(this.note ?? "")
            : []

        // Extract details from axis labels
        const yAxisDetails = extractDetailsFromSyntax(
            this.yAxisConfig.label || ""
        )
        const xAxisDetails = extractDetailsFromSyntax(
            this.xAxisConfig.label || ""
        )

        // Text fragments are ordered by appearance
        const uniqueDetails = _.uniq([
            ...subtitleDetails,
            ...yAxisDetails,
            ...xAxisDetails,
            ...noteDetails,
        ])

        return uniqueDetails
    }

    @computed get detailsMarkerInSvg(): DetailsMarker {
        const { isStatic, shouldIncludeDetailsInStaticExport } = this
        return !isStatic
            ? "underline"
            : shouldIncludeDetailsInStaticExport
              ? "superscript"
              : "none"
    }

    // Used for static exports
    @computed get detailRenderers(): MarkdownTextWrap[] {
        if (typeof window === "undefined") return []
        return this.detailsOrderedByReference.map((term, i) => {
            const referenceLabel = `${i + 1}.`
            let text = `**${referenceLabel}** `
            const detail: EnrichedDetail | undefined =
                getWindowDetails()?.[term]
            if (detail?.text) {
                const lines = detail.text.split("\n")
                const title = lines[0].trim()
                const description = lines.slice(2).join("\n")
                text = title
                    ? `**${referenceLabel} ${title}** ${description}`
                    : `**${referenceLabel}** ${description}`
            }

            // We can't use the computed property here because Grapher might
            // not currently be in static mode
            const baseFontSize = this.areStaticBoundsSmall
                ? this.computeBaseFontSizeFromHeight(this.staticBounds)
                : 18

            return new MarkdownTextWrap({
                text,
                fontSize: scaleFontSize(11, baseFontSize),
                // Leave room for padding on the left and right
                maxWidth:
                    this.staticBounds.width -
                    2 * GRAPHER_FRAME_PADDING_HORIZONTAL,
                lineHeight: 1.2,
                style: { fill: GRAPHER_LIGHT_TEXT },
            })
        })
    }

    @computed get hasProjectedData(): boolean {
        return this.inputTable.numericColumnSlugs.some(
            (slug) => this.inputTable.get(slug).isProjection
        )
    }

    @computed get projectionColumnInfoBySlug(): Map<
        ColumnSlug,
        ProjectionColumnInfo
    > {
        const table = this.inputTable

        const [projectionSlugs, nonProjectionSlugs] = R.partition(
            this.yColumnSlugs,
            (slug) => table.get(slug).isProjection
        )

        if (!projectionSlugs.length) return new Map()

        const projectionColumnInfoBySlug = new Map<
            ColumnSlug,
            ProjectionColumnInfo
        >()

        const findHistoricalSlugForProjection = (
            projectedSlug: ColumnSlug
        ): ColumnSlug | undefined => {
            // If there is only one non-projection column, we trivially match it to the projection
            if (nonProjectionSlugs.length === 1) return nonProjectionSlugs[0]

            // Try to find a historical column with the same display name
            const displayName = table.get(projectedSlug).displayName
            return nonProjectionSlugs.find(
                (slug) => table.get(slug).displayName === displayName
            )
        }

        for (const projectedSlug of projectionSlugs) {
            const historicalSlug =
                findHistoricalSlugForProjection(projectedSlug)
            if (historicalSlug) {
                const combinedSlug = `${projectedSlug}-${historicalSlug}`
                const slugForIsProjectionColumn = `${combinedSlug}-isProjection`

                projectionColumnInfoBySlug.set(projectedSlug, {
                    projectedSlug,
                    historicalSlug,
                    combinedSlug,
                    slugForIsProjectionColumn,
                })
            }
        }

        return projectionColumnInfoBySlug
    }

    @computed get validChartTypes(): GrapherChartType[] {
        const chartTypeSet = new Set(this.chartTypes)

        // All single-chart Graphers are valid
        if (chartTypeSet.size <= 1) return Array.from(chartTypeSet)

        // Find valid combination in a pre-defined list
        const validChartTypes = findValidChartTypeCombination(
            Array.from(chartTypeSet)
        )

        // If the given combination is not valid, then ignore all but the first chart type
        if (!validChartTypes) return this.chartTypes.slice(0, 1)

        // Projected data is only supported for line and discrete bar charts
        const isLineChart = validChartTypes[0] === GRAPHER_CHART_TYPES.LineChart
        if (isLineChart && this.hasProjectedData) {
            return validChartTypes.filter(
                (type) =>
                    type === GRAPHER_CHART_TYPES.LineChart ||
                    type === GRAPHER_CHART_TYPES.DiscreteBar
            )
        }

        return validChartTypes
    }

    @computed get validChartTypeSet(): Set<GrapherChartType> {
        return new Set(this.validChartTypes)
    }

    @computed get availableTabs(): GrapherTabName[] {
        const availableTabs: GrapherTabName[] = []
        if (this.hasTableTab) availableTabs.push(GRAPHER_TAB_NAMES.Table)
        if (this.hasMapTab) availableTabs.push(GRAPHER_TAB_NAMES.WorldMap)
        availableTabs.push(...this.validChartTypes)
        return availableTabs
    }

    @computed get hasMultipleChartTypes(): boolean {
        return this.validChartTypes.length > 1
    }

    /** Effective subtitle resolved from authored subtitle or fallback description */
    @computed get effectiveSubtitle(): string {
        const subtitle = this.subtitle
        if (subtitle !== undefined) return subtitle

        // The map tab might render a dedicated map column that is different
        // from the y columns
        if (this.isOnMapTab && this.mapColumnFromDimensions)
            return this.mapColumnFromDimensions.def.descriptionShort ?? ""

        const yColumns = this.yColumnsFromDimensions
        if (yColumns.length === 1) return yColumns[0].def.descriptionShort ?? ""
        return ""
    }

    /**
     * Explains that some of the values on screen aren't from the time the
     * chart is labelled with, because tolerance was applied.
     */
    @computed get toleranceNotice(): string | undefined {
        // No need to show a notice on the table tab because the table
        // shows the original time for each value
        if (!this.isReady || !this.isOnChartOrMapTab) return undefined

        // Freeze the notice during timeline interactions so it doesn't change
        // while the user is dragging or playing an animation
        if (this.frozenToleranceNotice && this.isTimelineInteractionActive)
            return this.frozenToleranceNotice.notice

        return this.chartState.toleranceNotice
    }

    /** Whether the timeline is being dragged or is playing an animation */
    @computed get isTimelineInteractionActive(): boolean {
        return !!this.timelineDragTarget || this.isTimelineAnimationPlaying
    }

    @action.bound setToleranceNoticeFrozen(isFrozen: boolean): void {
        this.frozenToleranceNotice = isFrozen
            ? { notice: this.toleranceNotice }
            : undefined
    }

    /**
     * Effective note resolved from the authored note, with the tolerance
     * notice appended when tolerance was applied to something on screen
     */
    @computed get effectiveNote(): string | undefined {
        const { note, toleranceNotice } = this
        if (!toleranceNotice) return note

        const authoredNote = note?.trim()
        if (!authoredNote) return toleranceNotice

        // Run the two together as sentences
        const separator = /[.!?]$/.test(authoredNote) ? " " : ". "
        return `${authoredNote}${separator}${toleranceNotice}`
    }

    @computed get shouldAddEntitySuffixToTitle(): boolean {
        const selectedEntityNames = this.selection.selectedEntityNames
        const showEntityAnnotation = !this.hideAnnotationFieldsInTitle?.entity

        const seriesStrategy =
            this.chartState.seriesStrategy ||
            autoDetectSeriesStrategy(this, true)

        return !!(
            !this.forceHideAnnotationFieldsInTitle?.entity &&
            this.isOnChartTab &&
            (seriesStrategy !== SeriesStrategy.entity ||
                !this.showLegend ||
                !this.showSeriesLabels) &&
            selectedEntityNames.length === 1 &&
            (showEntityAnnotation ||
                this.canChangeEntity ||
                this.canSelectMultipleEntities)
        )
    }

    @computed get shouldAddTimeSuffixToTitle(): boolean {
        const showTimeAnnotation = !this.hideAnnotationFieldsInTitle?.time
        return (
            !this.forceHideAnnotationFieldsInTitle?.time &&
            this.isReady &&
            (showTimeAnnotation ||
                (this.hasTimeline &&
                    // Chart types that refer to the current time only in the timeline
                    (this.isOnDiscreteBarTab ||
                        this.isOnStackedDiscreteBarTab ||
                        this.isOnMarimekkoTab ||
                        this.isOnMapTab ||
                        (this.isOnScatterTab &&
                            !this.isOnTimeScatterTab &&
                            !this.isOnConnectedScatterTab))))
        )
    }

    @computed get shouldAddChangeInPrefixToTitle(): boolean {
        const showChangeInPrefix =
            !this.hideAnnotationFieldsInTitle?.changeInPrefix
        return (
            !this.forceHideAnnotationFieldsInTitle?.changeInPrefix &&
            (this.isOnLineChartTab || this.isOnSlopeChartTab) &&
            this.isRelativeMode &&
            showChangeInPrefix
        )
    }

    /** Check if 'vs. x-axis label' should be added to the title */
    @computed private get shouldAddXIndicatorLabelToTitle(): boolean {
        return (
            // Only add if currently on the scatter tab
            this.isOnScatterTab &&
            // Don't add if the main chart type is a scatter
            !this.isScatter &&
            // Check if an x-column is available
            this.isReady &&
            !!this.xColumnSlug &&
            this.inputTable.has(this.xColumnSlug)
        )
    }

    /** Effective title resolved from authored title or default title derived from metadata */
    @computed get effectiveTitle(): string {
        if (this.title) return this.title
        if (this.isReady) return this.defaultTitle
        return ""
    }

    /**
     * The main line of the chart title, without the entity/time annotation,
     * but including the "Change in" prefix and the x-indicator label where
     * applicable.
     */
    @computed get mainTitle(): string {
        let text = this.effectiveTitle.trim()
        if (text.length === 0) return text

        // Add the x-axis label to the title for secondary scatter plots
        if (this.shouldAddXIndicatorLabelToTitle) {
            const xAxisLabel =
                this.xAxisConfig.label ??
                this.inputTable.get(this.xColumnSlug).titlePublicOrDisplayName
                    .title
            if (xAxisLabel) text += ` vs. ${xAxisLabel}`
        }

        if (this.shouldAddChangeInPrefixToTitle)
            text = "Change in " + lowerCaseFirstLetterUnlessAbbreviation(text)

        return text.trim()
    }

    /** The entity/time annotation of the chart title, e.g. "World, 2020" */
    @computed get titleAnnotation(): string | undefined {
        if (!this.mainTitle) return undefined

        const parts: string[] = []

        if (this.shouldAddEntitySuffixToTitle) {
            const entityStr = this.selection.selectedEntityNames[0]
            if (entityStr?.length) parts.push(entityStr)
        }

        if (this.shouldAddTimeSuffixToTitle && this.timeTitleSuffix)
            parts.push(this.timeTitleSuffix)

        return parts.length > 0 ? parts.join(", ") : undefined
    }

    /** The complete chart title: the main title plus the entity/time annotation */
    @computed get fullTitle(): string {
        if (!this.mainTitle || !this.titleAnnotation) return this.mainTitle

        // Only add a comma if the title does not end with a question mark
        const separator = this.mainTitle.endsWith("?") ? " " : ", "
        return `${this.mainTitle}${separator}${this.titleAnnotation}`
    }

    /**
     * Uses some explicit and implicit information to decide whether a timeline is shown.
     */
    @computed get hasTimeline(): boolean {
        // We don't have more than one distinct time point in our data, so it doesn't make sense to show a timeline
        if (this.times.length <= 1) return false

        switch (this.activeTab) {
            // The map tab has its own `hideTimeline` option
            case GRAPHER_TAB_NAMES.WorldMap:
                return !this.map.hideTimeline

            // Use the chart-level `hideTimeline` option for the table, with some exceptions
            case GRAPHER_TAB_NAMES.Table:
                // Always show the timeline for charts that plot time on the x-axis
                if (this.hasTimeDimension) return true
                return !this.hideTimeline

            // Use the chart-level `hideTimeline` option
            case GRAPHER_CHART_TYPES.LineChart:
            case GRAPHER_CHART_TYPES.ScatterPlot:
            case GRAPHER_CHART_TYPES.StackedArea:
            case GRAPHER_CHART_TYPES.DiscreteBar:
            case GRAPHER_CHART_TYPES.StackedDiscreteBar:
            case GRAPHER_CHART_TYPES.SlopeChart:
            case GRAPHER_CHART_TYPES.StackedBar:
            case GRAPHER_CHART_TYPES.Marimekko:
            case GRAPHER_CHART_TYPES.Dumbbell:
            case GRAPHER_CHART_TYPES.Swimlane:
                return !this.hideTimeline
        }
    }

    @computed private get areHandlesOnSameTime(): boolean {
        const times = sortNumeric(this.table.timeColumn.uniqValues.slice())
        const [start, end] = this.timelineHandleTimeBounds.map((time) =>
            findClosestTime(times, time)
        )
        return start === end
    }

    /** The chart's dedicated map dimension, if any */
    @computed get mapDimension(): ChartDimension | undefined {
        return this.dimensions.find(
            (dim) => dim.property === DimensionProperty.map
        )
    }

    @computed get mapColumnSlug(): string {
        if (this.mapDimension) return this.mapDimension.columnSlug

        const mapColumnSlug = this.map.columnSlug
        // If there's no mapColumnSlug or there is one but it's not in the dimensions array, use the first ycolumn
        if (
            !mapColumnSlug ||
            !this.dimensions.some((dim) => dim.columnSlug === mapColumnSlug)
        )
            return this.yColumnSlug!
        return mapColumnSlug
    }

    /** Projection info for the map column */
    @computed get mapProjectionColumnInfo(): ProjectionColumnInfo | undefined {
        // If the map has a dedicated map dimension, then we take this at face
        // value and don't try to stitch together a projected and historical
        // column
        if (this.mapDimension) return undefined
        return this.projectionColumnInfoBySlug.get(this.mapColumnSlug)
    }

    /**
     * Slugs of all columns the map renders data from, in time order: the
     * historical column before the projected one if the map combines both
     */
    @computed get mapColumnSlugs(): ColumnSlug[] {
        const mapColumnInfo = this.mapProjectionColumnInfo
        return mapColumnInfo
            ? [mapColumnInfo.historicalSlug, mapColumnInfo.projectedSlug]
            : [this.mapColumnSlug]
    }

    /** Slugs of the columns the tab plots in the y role, never x or color */
    getPrimaryColumnSlugsForTab(tab: GrapherTabName): ColumnSlug[] {
        return isMapTab(tab) ? this.mapColumnSlugs : this.yColumnSlugs
    }

    /** Slugs of the primary columns the active tab renders data from */
    @computed get primaryColumnSlugs(): ColumnSlug[] {
        return this.getPrimaryColumnSlugsForTab(this.activeTab)
    }

    private getSlugForProperty(
        property: DimensionProperty
    ): string | undefined {
        return this.dimensions.find((dim) => dim.property === property)
            ?.columnSlug
    }

    @computed get yColumnsFromDimensions(): CoreColumn[] {
        return this.loadedDimensions
            .filter((dim) => dim.property === DimensionProperty.y)
            .map((dim) => dim.column)
    }

    @computed private get mapColumnFromDimensions(): CoreColumn | undefined {
        return this.loadedDimensions.find(
            (dim) => dim.property === DimensionProperty.map
        )?.column
    }

    @computed private get inputYColumnSlugs(): string[] {
        return this.ySlugs
            ? this.ySlugs.split(" ")
            : this.dimensions
                  .filter((dim) => dim.property === DimensionProperty.y)
                  .map((dim) => dim.columnSlug)
    }

    @computed private get inputYColumnSlug(): string | undefined {
        return this.ySlugs
            ? this.ySlugs.split(" ")[0]
            : this.getSlugForProperty(DimensionProperty.y)
    }

    @computed private get inputXColumnSlug(): string | undefined {
        return this.xSlug ?? this.getSlugForProperty(DimensionProperty.x)
    }

    @computed private get inputSizeColumnSlug(): string | undefined {
        return this.sizeSlug ?? this.getSlugForProperty(DimensionProperty.size)
    }

    @computed private get inputColorColumnSlug(): string | undefined {
        return (
            this.colorSlug ?? this.getSlugForProperty(DimensionProperty.color)
        )
    }

    @computed private get inputMapColumnSlug(): string | undefined {
        return this.mapDimension?.columnSlug
    }

    @computed private get inputNumericColorColumnSlug(): string | undefined {
        if (!this.inputColorColumnSlug) return undefined

        const colorColumn = this.inputTable.get(this.inputColorColumnSlug)
        if (!colorColumn.isMissing && colorColumn.hasNumberFormatting)
            return this.inputColorColumnSlug

        return undefined
    }

    @computed private get inputCategoricalColorColumnSlug():
        | string
        | undefined {
        if (!this.inputColorColumnSlug) return undefined
        return this.inputNumericColorColumnSlug
            ? undefined
            : this.inputColorColumnSlug
    }

    /** Y column slugs used by the active tab */
    @computed get yColumnSlugs(): ColumnSlug[] {
        return this.inputYColumnSlugs
    }

    /** Y column slug used by the active tab */
    @computed get yColumnSlug(): ColumnSlug | undefined {
        return this.inputYColumnSlug
    }

    /** Color column slug used by the active tab */
    @computed get colorColumnSlug(): ColumnSlug | undefined {
        if (!this.inputColorColumnSlug) return undefined

        // Line and DiscreteBar charts only support numeric color columns
        if (this.isOnLineChartTab || this.isOnDiscreteBarTab) {
            return this.inputNumericColorColumnSlug
        }

        // ScatterPlot and Marimekko charts only support categorical color columns
        if (this.isOnScatterTab || this.isOnMarimekkoTab) {
            return this.inputCategoricalColorColumnSlug
        }

        return this.inputColorColumnSlug
    }

    /** X column slug used by the active tab */
    @computed get xColumnSlug(): ColumnSlug | undefined {
        // Marimekkos ignore the x column when there's also a scatter plot
        if (this.isOnMarimekkoTab && this.hasScatter) return undefined

        return this.inputXColumnSlug
    }

    /** Size column slug used by the active tab */
    @computed get sizeColumnSlug(): ColumnSlug | undefined {
        return this.inputSizeColumnSlug
    }

    @computed private get yScaleType(): ScaleType | undefined {
        return this.yAxis.scaleType
    }

    @computed
    private get isOnScatterWithTimeOverride(): boolean {
        const xColumn = this.inputTable.get(this.xColumnSlug)
        const yColumn = this.inputTable.get(this.yColumnSlug)

        return !!(
            this.isOnScatterTab &&
            xColumn.def.owidVariableId !== undefined &&
            xColumn.def.owidVariableId === yColumn.def.owidVariableId &&
            this.xOverrideTime
        )
    }

    @computed private get comparesTwoTimePoints(): boolean {
        // Faceted maps show one map per timeline handle
        if (this.isOnMapTab) return this.isFaceted

        // Dumbbell charts compare two time points if not single-time
        if (this.isOnDumbbellTab) return true

        // Relative slope charts show the change over a period ("Change in X,
        // 1990 to 2020"), not two snapshots side by side
        return this.isOnSlopeChartTab && !this.isRelativeMode
    }

    @computed private get timeTitleSuffix(): string | undefined {
        const { startTime, endTime, xOverrideTime } = this

        const timeColumn = this.table.timeColumn

        // Do not show year until data is loaded
        if (timeColumn.isMissing) return undefined

        // Add 'Time vs. Time' suffix for scatter plots with time override
        if (
            this.isOnScatterWithTimeOverride &&
            endTime !== undefined &&
            xOverrideTime !== undefined
        ) {
            const [start, end] = _.sortBy([endTime, xOverrideTime])
            return timeColumn.formatTimeComparison(start, end)
        }

        if (startTime === undefined || endTime === undefined) return undefined

        if (startTime === endTime) return timeColumn.formatTime(startTime)

        return this.comparesTwoTimePoints
            ? timeColumn.formatTimeComparison(startTime, endTime)
            : timeColumn.formatTimeRange(startTime, endTime)
    }

    @computed get sourcesLine(): string {
        return this.sourceDesc ?? this.defaultSourcesLine
    }

    /** All column slugs configured by the author (y, x, size, color, map) */
    @computed get inputColumnSlugs(): ColumnSlug[] {
        return _.uniq(
            excludeUndefined([
                ...this.inputYColumnSlugs,
                this.inputXColumnSlug,
                this.inputSizeColumnSlug,
                this.inputColorColumnSlug,
                this.inputMapColumnSlug,
            ])
        )
    }

    @computed get inputColumnsWithSources(): CoreColumn[] {
        return this.inputTable
            .getColumns(this.inputColumnSlugs)
            .filter(
                (column) =>
                    !!column.source.name || !_.isEmpty(column.def.origins)
            )
    }

    private set facetStrategy(facet: FacetStrategy) {
        this.selectedFacetStrategy = facet
    }

    @computed private get defaultSourcesLine(): string {
        const columnSlugs = pickColumnsForSourcesLine({
            table: this.inputTable,
            yColumnSlugs: this.yColumnSlugs,
            xColumnSlug: this.xColumnSlug,
            sizeColumnSlug: this.sizeColumnSlug,
            colorColumnSlug: this.colorColumnSlug,
            mapColumnSlugs: this.mapColumnSlugs,
            activeTab: this.activeTab,
        })
        const columns = this.inputTable.getColumns(columnSlugs)
        return buildSourcesLineFromColumns(columns)
    }

    @computed private get axisDimensions(): ChartDimension[] {
        return this.loadedDimensions.filter(
            (dim) =>
                dim.property === DimensionProperty.y ||
                dim.property === DimensionProperty.x
        )
    }

    @computed get yColumnsFromDimensionsOrSlugsOrAuto(): CoreColumn[] {
        return this.yColumnsFromDimensions.length
            ? this.yColumnsFromDimensions
            : this.table.getColumns(autoDetectYColumnSlugs(this))
    }

    @computed get defaultTitle(): string {
        if (this.isOnMapTab && this.mapColumnFromDimensions)
            return this.mapColumnFromDimensions.titlePublicOrDisplayName.title

        const yColumns = this.yColumnsFromDimensionsOrSlugsOrAuto

        if (this.isScatter)
            return this.axisDimensions
                .map(
                    (dimension) =>
                        dimension.column.titlePublicOrDisplayName.title
                )
                .join(" vs. ")

        const uniqueDatasetNames = _.uniq(
            excludeUndefined(
                yColumns.map((col) => (col.def as OwidColumnDef).datasetName)
            )
        )

        if (this.hasMultipleYColumns && uniqueDatasetNames.length === 1)
            return uniqueDatasetNames[0]

        if (yColumns.length === 2)
            return yColumns
                .map((col) => col.titlePublicOrDisplayName.title)
                .join(" and ")

        return yColumns
            .map((col) => col.titlePublicOrDisplayName.title)
            .join(", ")
    }

    @computed get isLineChart(): boolean {
        return (
            this.chartType === GRAPHER_CHART_TYPES.LineChart || !this.chartType
        )
    }

    @computed get isScatter(): boolean {
        return this.chartType === GRAPHER_CHART_TYPES.ScatterPlot
    }

    @computed get isStackedArea(): boolean {
        return this.chartType === GRAPHER_CHART_TYPES.StackedArea
    }

    @computed get isSlopeChart(): boolean {
        return this.chartType === GRAPHER_CHART_TYPES.SlopeChart
    }

    @computed get isDiscreteBar(): boolean {
        return this.chartType === GRAPHER_CHART_TYPES.DiscreteBar
    }

    @computed get isStackedBar(): boolean {
        return this.chartType === GRAPHER_CHART_TYPES.StackedBar
    }

    @computed get isMarimekko(): boolean {
        return this.chartType === GRAPHER_CHART_TYPES.Marimekko
    }

    @computed get isStackedDiscreteBar(): boolean {
        return this.chartType === GRAPHER_CHART_TYPES.StackedDiscreteBar
    }

    @computed get isDumbbell(): boolean {
        return this.chartType === GRAPHER_CHART_TYPES.Dumbbell
    }

    @computed get isSwimlane(): boolean {
        return this.chartType === GRAPHER_CHART_TYPES.Swimlane
    }

    @computed get isOnLineChartTab(): boolean {
        return this.activeChartType === GRAPHER_CHART_TYPES.LineChart
    }

    @computed get isOnScatterTab(): boolean {
        return this.activeChartType === GRAPHER_CHART_TYPES.ScatterPlot
    }

    @computed get isOnStackedAreaTab(): boolean {
        return this.activeChartType === GRAPHER_CHART_TYPES.StackedArea
    }

    @computed get isOnSlopeChartTab(): boolean {
        return this.activeChartType === GRAPHER_CHART_TYPES.SlopeChart
    }

    @computed get isOnDiscreteBarTab(): boolean {
        return this.activeChartType === GRAPHER_CHART_TYPES.DiscreteBar
    }

    @computed get isOnStackedBarTab(): boolean {
        return this.activeChartType === GRAPHER_CHART_TYPES.StackedBar
    }

    @computed get isOnMarimekkoTab(): boolean {
        return this.activeChartType === GRAPHER_CHART_TYPES.Marimekko
    }

    @computed get isOnStackedDiscreteBarTab(): boolean {
        return this.activeChartType === GRAPHER_CHART_TYPES.StackedDiscreteBar
    }

    @computed get isOnSwimlaneTab(): boolean {
        return this.activeChartType === GRAPHER_CHART_TYPES.Swimlane
    }

    @computed get isOnDumbbellTab(): boolean {
        return this.activeChartType === GRAPHER_CHART_TYPES.Dumbbell
    }

    @computed private get isOnTwoColumnDumbbellTab(): boolean {
        return this.checkIsTwoColumnDumbbell(this.activeTab)
    }

    @computed get hasLineChart(): boolean {
        return this.validChartTypeSet.has(GRAPHER_CHART_TYPES.LineChart)
    }

    @computed get hasSlopeChart(): boolean {
        return this.validChartTypeSet.has(GRAPHER_CHART_TYPES.SlopeChart)
    }

    @computed get hasDiscreteBar(): boolean {
        return this.validChartTypeSet.has(GRAPHER_CHART_TYPES.DiscreteBar)
    }

    @computed get hasMarimekko(): boolean {
        return this.validChartTypeSet.has(GRAPHER_CHART_TYPES.Marimekko)
    }

    @computed get hasScatter(): boolean {
        return this.validChartTypeSet.has(GRAPHER_CHART_TYPES.ScatterPlot)
    }

    @computed get hasStackedArea(): boolean {
        return this.validChartTypeSet.has(GRAPHER_CHART_TYPES.StackedArea)
    }

    @computed get hasStackedBar(): boolean {
        return this.validChartTypeSet.has(GRAPHER_CHART_TYPES.StackedBar)
    }

    @computed get hasStackedDiscreteBar(): boolean {
        return this.validChartTypeSet.has(
            GRAPHER_CHART_TYPES.StackedDiscreteBar
        )
    }

    @computed get hasDumbbellChart(): boolean {
        return this.validChartTypeSet.has(GRAPHER_CHART_TYPES.Dumbbell)
    }

    @computed get hasSwimlane(): boolean {
        return this.validChartTypeSet.has(GRAPHER_CHART_TYPES.Swimlane)
    }

    @computed get supportsMultipleYColumns(): boolean {
        return !this.isScatter && !this.isMarimekko && !this.isSwimlane
    }

    /** Time scatters plot time on the x-axis */
    @computed private get isOnTimeScatterTab(): boolean {
        return !!this.isOnScatterTab && this.xColumnSlug === undefined
    }

    /** Connected scatters plot lines between points over time */
    @computed private get isOnConnectedScatterTab(): boolean {
        return this.isOnScatterTab && !this.areHandlesOnSameTime
    }

    @computed private get xDimension(): ChartDimension | undefined {
        return this.dimensions.find((d) => d.property === DimensionProperty.x)
    }

    /** Overrides the x axis dimension to target a special year */
    @computed get xOverrideTime(): number | undefined {
        return this.xDimension?.targetYear
    }

    set xOverrideTime(value: number | undefined) {
        this.xDimension!.targetYear = value
    }

    @computed get canOverrideXTime(): boolean {
        return this.xDimension?.variableId !== undefined
    }

    @computed get defaultBounds(): Bounds {
        return new Bounds(0, 0, DEFAULT_GRAPHER_WIDTH, DEFAULT_GRAPHER_HEIGHT)
    }

    async generateStaticSvg(
        renderToHtmlString: (element: React.ReactElement) => string
    ): Promise<string> {
        await this.waitForPeerCountries()
        return this.renderStaticSvg(renderToHtmlString)
    }

    /** Waits for peer countries that were requested but not yet applied */
    async waitForPeerCountries(): Promise<void> {
        if (this.shouldApplyPeerCountries)
            await this.applyPeerCountriesIfNeeded()
    }

    renderStaticSvg(
        renderToHtmlString: (element: React.ReactElement) => string
    ): string {
        this.removeInvalidFocusedSeriesNames()

        // A single action keeps the temporary isExportingToSvgOrPng from
        // reaching observers, such as a mounted Grapher
        return runInAction(() => {
            const _isExportingToSvgOrPng = this.isExportingToSvgOrPng
            const _isRenderingStaticSvg = this.isRenderingStaticSvg
            this.isExportingToSvgOrPng = true
            this.isRenderingStaticSvg = true
            try {
                return renderToHtmlString(<Chart manager={this} />)
            } finally {
                this.isExportingToSvgOrPng = _isExportingToSvgOrPng
                this.isRenderingStaticSvg = _isRenderingStaticSvg
            }
        })
    }

    @computed get staticBoundsWithDetails(): Bounds {
        const includeDetails =
            this.shouldIncludeDetailsInStaticExport &&
            !_.isEmpty(this.detailRenderers)

        let height = this.staticBounds.height
        if (includeDetails) {
            height +=
                2 * GRAPHER_FRAME_PADDING_VERTICAL +
                sumTextWrapHeights(
                    this.detailRenderers,
                    STATIC_EXPORT_DETAIL_SPACING
                )
        }

        return new Bounds(0, 0, this.staticBounds.width, height)
    }

    rasterize: GrapherRasterizeFn = async (options) => {
        await this.waitForPeerCountries()
        const { svg, width, height } = this.renderStaticSvgForRaster(options)
        return rasterizeSvg(svg, width, height)
    }

    private renderStaticSvgForRaster({
        includeDetails,
        bounds,
        isWikimediaExport,
    }: GrapherRasterizeOptions): {
        svg: string
        width: number
        height: number
    } {
        // Keep all temporary export mutations inside one MobX action so
        // observers on a mounted Grapher never see the intermediate state.
        return runInAction(() => {
            const _shouldIncludeDetailsInStaticExport =
                this.shouldIncludeDetailsInStaticExport
            const _staticBounds = this.staticBounds
            const _isWikimediaExport = this.isWikimediaExport
            this.shouldIncludeDetailsInStaticExport = includeDetails
            if (bounds) this.staticBounds = bounds
            if (isWikimediaExport !== undefined)
                this.isWikimediaExport = isWikimediaExport

            try {
                const { width, height } = this.staticBoundsWithDetails
                // We need to ensure `rasterize` is only called on the client-side, otherwise this will fail
                const svg = this.renderStaticSvg(reactRenderToStringClientOnly)
                return { svg, width, height }
            } finally {
                this.shouldIncludeDetailsInStaticExport =
                    _shouldIncludeDetailsInStaticExport
                if (bounds) this.staticBounds = _staticBounds
                if (isWikimediaExport !== undefined)
                    this.isWikimediaExport = _isWikimediaExport
            }
        })
    }

    @computed get mapConfig(): MapConfig {
        return this.map
    }

    @computed get relativeToggleLabel(): string {
        if (this.isOnScatterTab) return "Display average annual change"
        else if (this.isOnLineChartTab || this.isOnSlopeChartTab)
            return "Display relative change"
        return "Display relative values"
    }

    @computed get isRelativeMode(): boolean {
        if (
            this.hasSingleMetricInFacets ||
            this.hasSingleEntityInFacets ||
            this.isStackedChartSplitByMetric
        )
            return false
        return this.stackMode === StackMode.relative
    }

    @computed get canToggleRelativeMode(): boolean {
        return (
            this.isRelativeModeAllowedByChart &&
            !isRelativeModeBlockedByScale(this.activeChartType, this.yScaleType)
        )
    }

    @computed get isRelativeModeAllowedByChart(): boolean {
        const {
            isOnLineChartTab,
            isOnSlopeChartTab,
            hideRelativeToggle,
            areHandlesOnSameTime,
            xColumnSlug,
            isOnMarimekkoTab,
        } = this

        if (isOnLineChartTab || isOnSlopeChartTab)
            return !hideRelativeToggle && !areHandlesOnSameTime

        // Exclude relative mode with just one metric or entity
        if (
            this.hasSingleEntityInFacets ||
            this.hasSingleMetricInFacets ||
            this.isStackedChartSplitByMetric
        )
            return false

        // Disable relative mode for Marimekko charts without an x dimension
        if (isOnMarimekkoTab && !xColumnSlug) return false

        return !hideRelativeToggle
    }

    @computed private get isTouchDevice(): boolean {
        return isTouchDevice()
    }

    @computed private get isMobile(): boolean {
        return isMobile()
    }

    /** externalBounds should be set to the available plotting area for a
        Grapher that resizes itself to fit. When this area changes,
        externalBounds should be updated. Updating externalBounds can
        trigger a bunch of somewhat expensive recalculations so it might
        be worth debouncing updates (e.g. when drag-resizing) */
    @computed get externalBounds(): Bounds {
        const { _externalBounds, initialOptions } = this
        return (
            _externalBounds ?? initialOptions.bounds ?? DEFAULT_GRAPHER_BOUNDS
        )
    }

    set externalBounds(bounds: Bounds) {
        this._externalBounds = bounds
    }

    @computed get isPortrait(): boolean {
        return (
            this.externalBounds.width < this.externalBounds.height &&
            this.externalBounds.width < DEFAULT_GRAPHER_WIDTH
        )
    }

    @computed private get widthForDeviceOrientation(): number {
        return this.isPortrait ? 400 : 680
    }

    @computed private get heightForDeviceOrientation(): number {
        return this.isPortrait ? 640 : 480
    }

    @computed private get useIdealBounds(): boolean {
        const {
            isEditor,
            isExportingToSvgOrPng,
            externalBounds,
            widthForDeviceOrientation,
            heightForDeviceOrientation,
            isInIFrame,
            isInFullScreenMode,
            windowInnerWidth,
            windowInnerHeight,
        } = this

        // In full-screen mode, we usually use all space available to us
        // We use the ideal bounds only if the available space is very large
        if (isInFullScreenMode) {
            if (
                windowInnerHeight! > 2 * heightForDeviceOrientation &&
                windowInnerWidth! > 2 * widthForDeviceOrientation
            )
                return true
            return false
        }

        // For these, defer to the bounds that are set externally
        if (
            this.isEmbeddedInADataPage ||
            this.isEmbeddedInAnOwidPage ||
            this.manager ||
            isInIFrame
        )
            return false

        // If the user is using interactive version and then goes to export chart, use current bounds to maintain WYSIWYG
        if (isExportingToSvgOrPng) return false

        // In the editor, we usually want ideal bounds, except when we're rendering a static preview;
        // in that case, we want to use the given static bounds
        if (isEditor) return !this.isExportingToSvgOrPng

        // If the available space is very small, we use all of the space given to us
        if (
            externalBounds.height < heightForDeviceOrientation ||
            externalBounds.width < widthForDeviceOrientation
        )
            return false

        return true
    }

    // If we have a big screen to be in, we can define our own aspect ratio and sit in the center
    @computed private get scaleToFitIdeal(): number {
        return Math.min(
            (this.availableWidth * 0.95) / this.widthForDeviceOrientation,
            (this.availableHeight * 0.95) / this.heightForDeviceOrientation
        )
    }

    @computed private get fullScreenPadding(): number {
        const { windowInnerWidth } = this
        if (!windowInnerWidth) return 0
        return windowInnerWidth < 940 ? 0 : 40
    }

    @computed get hideFullScreenButton(): boolean {
        if (this.hideFullscreenButton) return true
        if (this.isInFullScreenMode) return false
        if (!this.isSmall || !this.isMobile || !this.screenHeight) return false

        // Approximate full screen height on mobile devices
        // that doesn't update when browser UI is shown/hidden
        const fullScreenHeight = this.screenHeight

        // Hide the full screen button if the full screen height
        // is barely larger than the current chart height
        return fullScreenHeight < this.frameBounds.height + 80
    }

    @computed private get availableWidth(): number {
        const {
            externalBounds,
            isInFullScreenMode,
            windowInnerWidth,
            fullScreenPadding,
        } = this

        return Math.floor(
            isInFullScreenMode
                ? windowInnerWidth! - 2 * fullScreenPadding
                : externalBounds.width
        )
    }

    @computed private get availableHeight(): number {
        const {
            externalBounds,
            isInFullScreenMode,
            windowInnerHeight,
            fullScreenPadding,
        } = this

        return Math.floor(
            isInFullScreenMode
                ? windowInnerHeight! - 2 * fullScreenPadding
                : externalBounds.height
        )
    }

    @computed private get idealWidth(): number {
        return Math.floor(this.widthForDeviceOrientation * this.scaleToFitIdeal)
    }

    @computed private get idealHeight(): number {
        return Math.floor(
            this.heightForDeviceOrientation * this.scaleToFitIdeal
        )
    }

    /** Bounds of the entire Grapher frame including the chart area and entity selector panel */
    @computed get frameBounds(): Bounds {
        return this.useIdealBounds
            ? new Bounds(0, 0, this.idealWidth, this.idealHeight)
            : new Bounds(0, 0, this.availableWidth, this.availableHeight)
    }

    @computed get activeBounds(): Bounds {
        return this.isExportingToSvgOrPng ? this.staticBounds : this.frameBounds
    }

    /** Bounds of the CaptionedChart that renders the header, chart area and footer */
    @computed get captionedChartBounds(): Bounds {
        // If there's no panel, the chart takes up the whole frame
        if (!this.isEntitySelectorPanelActive) {
            return new Bounds(
                0,
                0,
                this.frameBounds.width - 2, // 2px accounts for the left/right border
                this.frameBounds.height - 2 // 2px accounts for the top/bottom border
            )
        }

        return new Bounds(
            0,
            0,
            // The chart takes up 9 columns in 12-column grid
            (9 / 12) * this.frameBounds.width,
            this.frameBounds.height - 2 // 2px accounts for the border
        )
    }

    @computed get chartAreaPadding(): number {
        // Choose padding based on chart size, ensuring it's at most 24px
        return Math.min(24, Math.ceil(0.025 * this.activeBounds.width))
    }

    /** Bounds of the chart area if no CaptionedChart is rendered */
    @computed get chartAreaBounds(): Bounds {
        return this.activeBounds.pad(this.chartAreaPadding)
    }

    /** Bounds of the entity selector if rendered into the side panel */
    @computed get sidePanelBounds(): Bounds | undefined {
        if (!this.isEntitySelectorPanelActive) return

        return new Bounds(
            0, // not in use; intentionally set to zero
            0, // not in use; intentionally set to zero
            this.frameBounds.width - this.captionedChartBounds.width,
            this.captionedChartBounds.height
        )
    }

    @computed get containerElement(): HTMLDivElement | undefined {
        return this.base.current || undefined
    }

    @computed get analyticsContext(): GrapherAnalyticsContext {
        const ctx = this.manager?.analyticsContext
        return {
            slug: ctx?.slug ?? this.slug,
            viewConfigId: ctx?.viewConfigId,
            narrativeChartName: this.narrativeChartContext?.name,
        }
    }

    logEntitySelectorEvent(action: EntitySelectorEvent, target?: string): void {
        this.analytics.logEntitySelectorEvent(action, {
            ...this.analyticsContext,
            target,
        })
    }

    logImageDownloadEvent(action: GrapherImageDownloadEvent): void {
        this.analytics.logGrapherImageDownloadEvent(action, {
            ...this.analyticsContext,
            context: omitUndefinedValues({
                tab: this.activeTab,
                globe: this.isOnMapTab
                    ? this.mapConfig.globe.isActive
                    : undefined,
            }),
        })
    }

    logGrapherInteractionEvent(
        action: GrapherInteractionEvent,
        target?: string
    ): void {
        this.analytics.logGrapherInteractionEvent(action, {
            ...this.analyticsContext,
            target,
        })
    }

    @computed get timeColumn(): TimeColumn | undefined {
        const timeColumn = this.inputTable.timeColumn
        if (timeColumn instanceof MissingColumn) return undefined
        return timeColumn
    }

    @computed get availableEntityNames(): EntityName[] {
        return this.tableForSelection.availableEntityNames
    }

    @computed private get canApplyPeerCountries(): boolean {
        return (
            this.peerCountryStrategy !== undefined &&
            this.availableEntityNames.length > 0
        )
    }

    /**
     * Adds peer countries to Grapher's selection
     *
     * Uses a cached promise pattern to prevent duplicate operations and allow
     * generateStaticSvg() to wait for peer country application that was already
     * initiated by the inputTable setter.
     *
     * This approach avoids making inputTable async, which would complicate the
     * codebase since many parts assume synchronous data access.
     */
    @action.bound private async applyPeerCountriesIfNeeded(): Promise<void> {
        // If already running, return the existing promise to wait for
        if (this.peerCountriesPromise) return this.peerCountriesPromise

        if (!this.canApplyPeerCountries) return

        // Create and cache the promise immediately so that concurrent calls
        // will find and wait for this same promise
        this.peerCountriesPromise = (async (): Promise<void> => {
            this.moveEndHandleToPeerTargetTime()
            const peerCountries = await selectPeersForGrapherWithGuards(this)
            this.selection.addToSelection(peerCountries)
        })()

        try {
            await this.peerCountriesPromise
        } finally {
            // Clear the promise cache after completion (success or failure)
            // so future calls will trigger a new operation if needed
            this.peerCountriesPromise = undefined
        }
    }

    @action.bound private moveEndHandleToPeerTargetTime(): void {
        const targetTime = findPeerTargetTimeForGrapher(this)
        if (targetTime !== undefined) this.endHandleTimeBound = targetTime
    }

    @computed get regionGroups(): RegionGroup[] {
        return groupEntitiesByRegionType(this.availableEntityNames)
    }

    @computed get entitiesByRegionGroup(): EntitiesByRegionGroup {
        return new Map(
            this.regionGroups.map(({ regionGroupKey, entityNames }) => [
                regionGroupKey,
                entityNames,
            ])
        )
    }

    @computed get _sortConfig(): Readonly<SortConfig> {
        return {
            sortBy: this.sortBy ?? SortBy.total,
            sortOrder: this.sortOrder ?? SortOrder.desc,
            sortColumnSlug: this.sortColumnSlug,
        }
    }

    @computed get sortConfig(): SortConfig {
        const sortConfig = { ...this._sortConfig }
        // In relative mode, where the values for every entity sum up to 100%,
        // sorting by total doesn't make sense. It's also jumpy because of some
        // rounding errors. For this reason, we sort by entity name instead
        if (
            this.isRelativeMode &&
            sortConfig.sortBy === SortBy.total &&
            // Discrete bar charts don't support relative mode
            !this.isOnDiscreteBarTab
        ) {
            sortConfig.sortBy = SortBy.entityName
            sortConfig.sortOrder = SortOrder.asc
        }
        return sortConfig
    }

    @computed get hasMultipleYColumns(): boolean {
        return this.yColumnSlugs.length > 1
    }

    @computed private get hasSingleMetricInFacets(): boolean {
        const {
            isOnStackedDiscreteBarTab,
            isOnStackedAreaTab,
            isOnStackedBarTab,
            hasMultipleYColumns,
        } = this

        if (isOnStackedDiscreteBarTab) {
            return (
                this.facetStrategy === FacetStrategy.entity ||
                this.facetStrategy === FacetStrategy.metric
            )
        }

        if (isOnStackedAreaTab || isOnStackedBarTab) {
            return (
                this.facetStrategy === FacetStrategy.entity &&
                !hasMultipleYColumns
            )
        }

        return false
    }

    @computed private get hasSingleEntityInFacets(): boolean {
        const { isOnStackedAreaTab, isOnStackedBarTab, selection } = this

        if (isOnStackedAreaTab || isOnStackedBarTab) {
            return (
                this.facetStrategy === FacetStrategy.metric &&
                selection.numSelectedEntities === 1
            )
        }

        return false
    }

    /** Relative mode is wrong for these charts: https://github.com/owid/owid-grapher/issues/2136 */
    @computed
    private get isStackedChartSplitByMetric(): boolean {
        if (!this.isOnStackedAreaTab && !this.isOnStackedBarTab) return false
        return this.facetStrategy === FacetStrategy.metric
    }

    @computed get availableFacetStrategies(): FacetStrategy[] {
        return this.chartState.availableFacetStrategies?.length
            ? this.chartState.availableFacetStrategies
            : [FacetStrategy.none]
    }

    /** The actual facet setting used by a chart, potentially overriding selectedFacetStrategy */
    @computed get facetStrategy(): FacetStrategy {
        if (
            this.selectedFacetStrategy &&
            this.availableFacetStrategies.includes(this.selectedFacetStrategy)
        )
            return this.selectedFacetStrategy

        if (
            !this.isOnDumbbellTab &&
            !this.isOnSwimlaneTab &&
            this.addCountryMode === EntitySelectionMode.SingleEntity &&
            this.selection.selectedEntityNames.length > 1
        ) {
            return FacetStrategy.entity
        }

        if (this.availableFacetStrategies.length === 0)
            throw new Error("No facet strategy available")

        return firstOfNonEmptyArray(this.availableFacetStrategies)
    }

    @computed get isFaceted(): boolean {
        // Show map facets if start and end time are different
        if (this.isOnMapTab) return this.startTime !== this.endTime

        const hasFacetStrategy = this.facetStrategy !== FacetStrategy.none
        return this.isOnChartTab && hasFacetStrategy
    }

    @computed get hasMultipleSeriesPerFacet(): boolean {
        return (
            this.isFaceted &&
            this.selection.numSelectedEntities > 1 &&
            this.yColumnSlugs.length > 1
        )
    }

    @computed get supportedSortConfig(): SortConfig {
        const { sortBy } = this._sortConfig
        if (sortBy && this.availableSortKeysAcrossChartTypes.includes(sortBy))
            return this._sortConfig
        return (
            this.chartStateExceptMap.defaultSortConfig ?? {
                sortBy: SortBy.total,
                sortOrder: SortOrder.desc,
            }
        )
    }

    @computed get availableSortKeysAcrossChartTypes(): SortBy[] {
        const keys = this.validChartTypes.flatMap(
            (chartType) =>
                makeChartState(chartType, this).availableSortKeys ?? []
        )
        return _.uniq(keys)
    }

    @computed get isInFullScreenMode(): boolean {
        return this._isInFullScreenMode
    }

    set isInFullScreenMode(newValue: boolean) {
        // Prevent scrolling when in full-screen mode
        if (newValue) {
            document.documentElement.classList.add("no-scroll")
        } else {
            document.documentElement.classList.remove("no-scroll")
        }

        this.activeActionMenu = undefined

        this._isInFullScreenMode = newValue
    }

    @action.bound setHideExternalControlsInEmbedUrl(value: boolean): void {
        this.hideExternalControlsInEmbedUrl = value
    }

    @computed get isModalOpen(): boolean {
        return this.isEntitySelectorModalOpen || this.activeModal !== undefined
    }

    // Whether a server-side download is available for the download modal
    @computed get isServerSideDownloadAvailable(): boolean {
        return (
            this.enableServerSideDownloads &&
            // We're not on an archival grapher page
            !this.isOnArchivalPage &&
            // We're not inside the admin
            getWindowAdmin() === undefined &&
            // We have a page url to send the request to
            !!this.chartPageUrl
        )
    }

    @computed get baseFontSize(): number {
        if (this.explicitBaseFontSize !== undefined)
            return this.explicitBaseFontSize
        if (!this.isLayoutFixed) {
            return this.computeBaseFontSizeFromWidth(this.captionedChartBounds)
        }
        if (this.isStaticAndSmall) {
            return this.computeBaseFontSizeFromHeight(this.staticBounds)
        }
        return 18
    }

    // The header and footer don't rely on the base font size unless explicitly specified
    @computed get useBaseFontSize(): boolean {
        return this.explicitBaseFontSize !== undefined
    }

    /** The baseFontSize option, which only static exports honor */
    @computed private get explicitBaseFontSize(): number | undefined {
        return this.isStatic ? this.initialOptions.baseFontSize : undefined
    }

    private computeBaseFontSizeFromHeight(bounds: Bounds): number {
        const squareBounds = DEFAULT_GRAPHER_BOUNDS_SQUARE
        const factor = squareBounds.height / 21
        return Math.max(10, bounds.height / factor)
    }

    private computeBaseFontSizeFromWidth(bounds: Bounds): number {
        if (bounds.width <= 400) return 14
        else if (bounds.width < 1080) return 16
        else if (bounds.width >= 1080) return 18
        else return 16
    }

    @computed get fontSize(): number {
        return this.baseFontSize
    }

    @computed get isLayoutFixed(): boolean {
        return this.isStatic && !this.initialOptions.isStaticLayoutResponsive
    }

    @computed get isNarrow(): boolean {
        if (this.isLayoutFixed) return false
        return this.frameBounds.width <= 420
    }

    @computed get isSemiNarrow(): boolean {
        if (this.isLayoutFixed) return false
        return this.frameBounds.width <= 550
    }

    /**
     * Small charts are typically rendered into 6 or 7 columns in a 12-column
     * grid layout (e.g. side-by-side charts or charts in the All Charts block)
     */
    @computed get isSmall(): boolean {
        if (this.isLayoutFixed) return false
        return this.frameBounds.width <= 740
    }

    /**
     * Medium charts are typically rendered into 8 columns in a 12-column
     * grid layout (e.g. stand-alone charts in the main text of an article)
     */
    @computed get isMedium(): boolean {
        if (this.isLayoutFixed) return false
        return this.frameBounds.width <= 845
    }

    @computed get isStaticAndSmall(): boolean {
        if (!this.isLayoutFixed) return false
        return this.areStaticBoundsSmall
    }

    @computed private get areStaticBoundsSmall(): boolean {
        const { defaultBounds, staticBounds } = this
        const idealPixelCount = defaultBounds.width * defaultBounds.height
        const staticPixelCount = staticBounds.width * staticBounds.height
        return staticPixelCount < 0.66 * idealPixelCount
    }

    @computed get patternScale(): number {
        if (!this.isLayoutFixed) return 1
        const { defaultBounds, staticBounds } = this
        const sizeRatio = Math.min(
            staticBounds.width / defaultBounds.width,
            staticBounds.height / defaultBounds.height
        )
        return R.clamp(Math.sqrt(sizeRatio), { min: 0.75, max: 1 })
    }

    private readonly patternIdGuid = guid()

    // Static exports are standalone SVGs, so they can keep plain pattern ids
    @computed get patternIdSuffix(): string | undefined {
        return this.isStatic ? undefined : String(this.patternIdGuid)
    }

    @computed get isExportingForWikimedia(): boolean {
        return this.isExportingToSvgOrPng && this.isWikimediaExport
    }

    @computed get shouldPinTooltipToBottom(): boolean {
        return this.isTouchDevice
    }

    @computed private get hasRelatedQuestion(): boolean {
        if (this.hideRelatedQuestion || !this.relatedQuestions?.length)
            return false
        const question = this.relatedQuestions[0]
        return !!question && !!question.text && !!question.url
    }

    @computed
    private get isRelatedQuestionTargetDifferentFromCurrentPage(): boolean {
        // Comparing paths rather than full URLs for this to work as
        // expected on local and staging where the origin (e.g.
        // hans.owid.cloud) doesn't match the production origin that has
        // been entered in the related question URL field:
        // "ourworldindata.org" and yet should still yield a match.
        // - Note that this won't work on production previews (where the
        //   path is /admin/posts/preview/ID)
        const { relatedQuestions = [], hasRelatedQuestion } = this
        const relatedQuestion = relatedQuestions[0]
        return (
            hasRelatedQuestion &&
            !!relatedQuestion &&
            getWindowUrl().pathname !==
                Url.fromURL(relatedQuestion.url).pathname
        )
    }

    @computed get showRelatedQuestion(): boolean {
        return (
            !!this.relatedQuestions &&
            !!this.hasRelatedQuestion &&
            !!this.isRelatedQuestionTargetDifferentFromCurrentPage
        )
    }

    @action.bound clearSelection(): void {
        this.selection.clearSelection()
        this.applyOriginalSelectionAsAuthored()
    }

    @action.bound private clearFocus(): void {
        this.focusArray.clear()
        this.applyOriginalFocusAsAuthored()
    }

    @action.bound clearQueryParams(): void {
        const { authorsVersion } = this
        this.tab = authorsVersion.tab
        this.xAxis.scaleType = authorsVersion.xAxis.scaleType
        this.yAxis.scaleType = authorsVersion.yAxis.scaleType
        this.stackMode = authorsVersion.stackMode
        this.zoomToSelection = authorsVersion.zoomToSelection
        this.compareEndPointsOnly = authorsVersion.compareEndPointsOnly
        this.minTime = authorsVersion.minTime
        this.maxTime = authorsVersion.maxTime
        this.map.time = authorsVersion.map.time
        this.map.startTime = authorsVersion.map.startTime
        this.map.region = authorsVersion.map.region
        this.showNoDataArea = authorsVersion.showNoDataArea
        this.dataTableConfig.filter = authorsVersion.dataTableConfig.filter
        this.dataTableConfig.search = authorsVersion.dataTableConfig.search
        this.dataTableSort = undefined
        this.dataTableColumnFilters = []
        this.dataTableExtraColumns = undefined
        this.mapConfig.globe.isActive = authorsVersion.mapConfig.globe.isActive
        this.mapConfig.globe.rotation = authorsVersion.mapConfig.globe.rotation
        this.mapConfig.globe.zoom = authorsVersion.mapConfig.globe.zoom
        this.selectedFacetStrategy = authorsVersion.selectedFacetStrategy
        this.yAxis.facetDomain = authorsVersion.yAxis.facetDomain
        this.peerCountryStrategy = authorsVersion.peerCountryStrategy
        this.peerCount = authorsVersion.peerCount
        this.clearSelection()
        this.clearFocus()
        this.mapConfig.selection.clearSelection()
    }

    /**
     * Resets the Grapher to a blank slate, so that if you updateFromObject and
     * the object contains some blanks, those blanks won't overwrite defaults.
     */
    /**
     * Loads a catalog indicator (population or GDP per capita) for the data
     * table's additional metrics, keeping only the entities the chart has
     */
    loadDataTableCatalogData(key: NumericCatalogKey): void {
        if (this.dataTableCatalogLoads.has(key)) return
        const loader = this.additionalDataLoaderFn
        if (!loader) return
        this.dataTableCatalogLoads.add(key)
        void loader(key)
            .then((rows) => {
                const byEntity = new Map<
                    EntityName,
                    CatalogNumericDataPoint[]
                >()
                for (const row of rows) {
                    const points = byEntity.get(row.entity)
                    if (points) points.push(row)
                    else byEntity.set(row.entity, [row])
                }
                for (const points of byEntity.values())
                    points.sort((a, b) => a.year - b.year)
                runInAction(() => {
                    this.dataTableCatalogData = {
                        ...this.dataTableCatalogData,
                        [key]: byEntity,
                    }
                })
            })
            .catch((error) => {
                this.dataTableCatalogLoads.delete(key)
                console.error(`Failed to load data from catalog: ${key}`, error)
            })
    }

    @action.bound reset(): void {
        const grapherState = new GrapherState({})
        for (const key of grapherKeysToSerialize) {
            // @ts-expect-error grapherKeysToSerialize is not properly typed
            this[key] = grapherState[key]
        }
        this.seriesColorMap = new Map()

        this.ySlugs = grapherState.ySlugs
        this.xSlug = grapherState.xSlug
        this.colorSlug = grapherState.colorSlug
        this.sizeSlug = grapherState.sizeSlug

        this.dataTableSort = undefined
        this.dataTableColumnFilters = []
        this.dataTableExtraColumns = undefined
        this.selection.clearSelection()
        this.focusArray.clear()
    }

    @computed.struct private get allParams(): GrapherQueryParams {
        return grapherObjectToQueryParams(this)
    }

    @computed get overlayParam(): string | undefined {
        if (!this.activeModal) return undefined
        return match(this.activeModal)
            .with(GrapherModal.Download, () => {
                return match(this.activeDownloadModalTab)
                    .with(DownloadModalTabName.Data, () => "download-data")
                    .with(DownloadModalTabName.Vis, () => "download-vis")
                    .exhaustive()
            })
            .with(GrapherModal.Embed, () => {
                // We could include the embed modal in the `overlay=` params,
                // but there has been an issue in the past where we accidentally
                // included that in the Embed dialog's URL, and then embeds would
                // always show the modal. Linking directly to the modal doesn't
                // have much of a use case, anyway.
                return undefined
            })
            .with(GrapherModal.Sources, () => "sources")
            .exhaustive()
    }

    @computed get areSelectedEntitiesDifferentThanAuthors(): boolean {
        const authoredConfig = this.legacyConfigAsAuthored
        const currentSelectedEntityNames = this.selection.selectedEntityNames
        const originalSelectedEntityNames =
            authoredConfig.selectedEntityNames ?? []

        return isArrayDifferentFromReference(
            currentSelectedEntityNames,
            originalSelectedEntityNames
        )
    }

    @computed get areFocusedSeriesNamesDifferentThanAuthors(): boolean {
        const authoredConfig = this.legacyConfigAsAuthored
        const currentFocusedSeriesNames = this.focusArray.seriesNames
        const originalFocusedSeriesNames =
            authoredConfig.focusedSeriesNames ?? []

        return isArrayDifferentFromReference(
            currentFocusedSeriesNames,
            originalFocusedSeriesNames
        )
    }

    /**
     * Autocomputed url params to reflect difference between current grapher state
     * and original config state
     */
    @computed.struct get changedParams(): Partial<GrapherQueryParams> {
        return differenceObj(this.allParams, this.authorsVersion.allParams)
    }

    /** Useful to compare current state against the published grapher */
    @computed get authorsVersion(): GrapherState {
        return new GrapherState({
            ...this.legacyConfigAsAuthored,
            manager: undefined,
            queryStr: "",
        })
    }

    @computed get queryStr(): string {
        if (this.manager?.queryStr !== undefined) return this.manager.queryStr

        return queryParamsToStr({
            ...this.changedParams,
            ...this.externalQueryParams,
        })
    }

    @computed get chartPageUrl(): string | undefined {
        if (this.narrativeChartContext) return undefined
        if (this.isOnArchivalPage) return this.archiveContext?.archiveUrl
        return this._chartPageUrl
    }

    set chartPageUrl(url: string | undefined) {
        this._chartPageUrl = url
    }

    @computed private get canonicalQueryStr(): string {
        if (!this.narrativeChartContext) return this.queryStr

        return queryParamsToStr({
            ...this.narrativeChartContext.parentChartQueryParams,
            ...this.changedParams,
        })
    }

    /**
     * Full URL representing the canonical location of this grapher state,
     * e.g. https://ourworldindata.org/grapher/life-expectancy?tab=map
     */
    @computed get canonicalUrl(): string | undefined {
        const pageUrl =
            this.narrativeChartContext?.parentChartPageUrl ?? this.chartPageUrl
        if (!pageUrl) return undefined
        return pageUrl + this.canonicalQueryStr
    }

    private makeEmbedUrl(baseUrl: string): string {
        let url = Url.fromURL(baseUrl)
        // We want to preserve the tab in the embed URL so that if we change the
        // default view of the chart, it won't change existing embeds.
        // See https://github.com/owid/owid-grapher/issues/2805
        const { tab } = this.allParams
        if (tab && !url.queryParams.tab) {
            url = url.updateQueryParams({ tab })
        }
        if (this.canHideExternalControlsInEmbed) {
            url = url.updateQueryParams({
                hideControls: this.hideExternalControlsInEmbedUrl.toString(),
            })
        }
        return url.fullUrl
    }

    @computed get embedUrl(): string | undefined {
        const baseUrl = this.canonicalUrl
        if (!baseUrl) return undefined
        return this.makeEmbedUrl(baseUrl)
    }

    @computed get embedArchivedUrl(): string | undefined {
        if (!this.archiveContext) return undefined
        const baseUrl = this.archiveContext.archiveUrl + this.queryStr
        return this.makeEmbedUrl(baseUrl)
    }

    @computed get hasUserChangedTimeHandles(): boolean {
        const authorsVersion = this.authorsVersion
        return (
            this.minTime !== authorsVersion.minTime ||
            this.maxTime !== authorsVersion.maxTime
        )
    }

    @computed private get hasUserChangedMapTimeHandle(): boolean {
        const authorsVersion = this.authorsVersion
        return (
            this.map.startTime !== authorsVersion.map.startTime ||
            this.map.time !== authorsVersion.map.time
        )
    }

    @computed get timeParam(): string | undefined {
        const { timeColumn } = this.table
        const formatTime = (time: Time): string =>
            timeBoundToTimeBoundString(
                time,
                timeColumn instanceof ColumnTypeMap.Day
            )

        if (this.isOnMapTab) {
            if (!this.hasUserChangedMapTimeHandle) return undefined
            if (this.map.time === undefined) return undefined

            if (this.map.startTime === undefined)
                return formatTime(this.map.time)

            const startTime = formatTime(this.map.startTime)
            const endTime = formatTime(this.map.time)

            return startTime === endTime
                ? startTime
                : `${startTime}..${endTime}`
        }

        if (!this.hasUserChangedTimeHandles) return undefined

        const [startTime, endTime] =
            this.timelineHandleTimeBounds.map(formatTime)
        return startTime === endTime ? startTime : `${startTime}..${endTime}`
    }

    private dismissTooltip(): void {
        const tooltip = this.tooltip?.get()
        if (tooltip) tooltip.dismiss?.()
    }

    @action.bound onTimelineClick(): void {
        this.dismissTooltip()
    }

    // Called when an entity is selected in the entity selector
    @action.bound onSelectEntity(entityName: EntityName): void {
        const { selectedCountryNamesInForeground } = this.mapConfig.selection

        if (!this.isOnMapTab || !this.isMapSelectionEnabled) return

        const region = getRegionByName(entityName)
        if (!region) return

        if (this.mapConfig.globe.isActive) {
            if (
                checkIsCountry(region) &&
                region.isMappable &&
                selectedCountryNamesInForeground.includes(region.name)
            ) {
                // Rotate to the selected country
                this.globeController.rotateToCountry(region.name)
                this.mapConfig.region = MapRegionName.World
            } else if (checkIsOwidContinent(region)) {
                // Rotate to the selected owid continent
                const regionName = MAP_REGION_NAMES[
                    region.name
                ] as GlobeRegionName
                this.globeController.rotateToOwidContinent(regionName)
                this.mapConfig.region = regionName
            } else if (checkIsIncomeGroup(region)) {
                // Switch back to the 2d map if an income group is selected
                this.globeController.hideGlobe()
                this.globeController.resetGlobe()
                this.mapConfig.region = MapRegionName.World
            } else if (checkHasMembers(region)) {
                // Rotate to the selected region
                this.globeController.rotateToRegion(region.name)
                this.mapConfig.region = MapRegionName.World
            }
        }
    }

    // Called when an entity is deselected in the entity selector
    @action.bound onDeselectEntity(entityName: EntityName): void {
        // Remove focus from an entity that has been removed from the selection
        this.focusArray.remove(entityName)

        // Remove focus from the deselected country
        this.globeController.dismissCountryFocus()
    }

    // Called when all entities are cleared in the entity selector
    @action.bound onClearEntities(): void {
        // Remove focus from all entities if all entities have been deselected
        this.focusArray.clear()

        // Switch back to the 2d map if all entities were deselected
        if (this.isOnMapTab) {
            this.globeController.hideGlobe()
            this.globeController.resetGlobe()
        }
    }

    isEntityMutedInSelector(entityName: EntityName): boolean {
        // For now, muted entities are only relevant on the map tab
        if (!this.isOnMapTab) return false

        // Entities disabled on the map are muted
        if (
            this.mapConfig.selection.selectedCountryNamesInBackground.includes(
                entityName
            )
        )
            return true

        // If a 2d continent is active, then all countries outside of the continent
        // are not shown on the map, so they're muted in the entity selector as well
        if (this.mapConfig.is2dContinentActive()) {
            const region = getRegionByName(entityName)
            if (!region) return false

            // Don't mute the selected continent
            if (checkIsOwidContinent(region))
                return region.name !== MAP_REGION_LABELS[this.mapConfig.region]

            const countriesInRegion = getCountriesByRegion(
                MAP_REGION_LABELS[this.mapConfig.region]
            )
            if (!countriesInRegion) return false

            return !countriesInRegion.has(entityName)
        }

        return false
    }

    @computed get disablePlay(): boolean {
        return (
            this.isOnTableTab ||
            this.isOnSlopeChartTab ||
            this.isOnMarimekkoTab ||
            (this.times.length > 0 && this.times.length <= 2)
        )
    }

    @computed get animationEndTime(): Time {
        const { timeColumn } = this.table
        if (this.timelineMaxTime) {
            const timesAsc = sortNumeric(timeColumn.uniqValues.slice())
            return (
                findClosestTime(timesAsc, this.timelineMaxTime) ??
                timeColumn.maxTime
            )
        }
        return timeColumn.maxTime
    }

    @computed get canSelectMultipleEntities(): boolean {
        if (this.isOnMapTab) return true

        if (this.numSelectableEntityNames < 2) return false
        if (
            this.addCountryMode === EntitySelectionMode.MultipleEntities ||
            ((this.isOnDumbbellTab || this.isOnSwimlaneTab) &&
                this.addCountryMode === EntitySelectionMode.SingleEntity)
        )
            return true

        // If the chart is currently faceted by entity, then use multi-entity
        // selection, even if the author specified single-entity selection
        if (
            this.addCountryMode === EntitySelectionMode.SingleEntity &&
            this.facetStrategy === FacetStrategy.entity
        )
            return true

        return false
    }

    @computed get canChangeEntity(): boolean {
        return (
            this.hasChartTab &&
            !this.isOnScatterTab &&
            !this.isOnDumbbellTab &&
            !this.canSelectMultipleEntities &&
            this.addCountryMode === EntitySelectionMode.SingleEntity &&
            this.numSelectableEntityNames > 1
        )
    }

    @computed get canAddEntities(): boolean {
        return (
            this.hasChartTab &&
            this.canSelectMultipleEntities &&
            (this.isOnLineChartTab ||
                this.isOnSlopeChartTab ||
                this.isOnStackedAreaTab ||
                this.isOnStackedBarTab ||
                this.isOnDiscreteBarTab ||
                this.isOnStackedDiscreteBarTab ||
                this.isOnDumbbellTab ||
                this.isOnSwimlaneTab)
        )
    }

    @computed get canHighlightEntities(): boolean {
        return (
            this.hasChartTab &&
            this.addCountryMode !== EntitySelectionMode.Disabled &&
            this.numSelectableEntityNames > 1 &&
            !this.canAddEntities &&
            !this.canChangeEntity
        )
    }

    @computed get canChangeAddOrHighlightEntities(): boolean {
        return (
            this.canChangeEntity ||
            this.canAddEntities ||
            this.canHighlightEntities
        )
    }

    @computed get shouldShowEntitySelectorAs(): GrapherWindowType {
        if (this.frameBounds.width > 940) return GrapherWindowType.panel

        return this.isSemiNarrow
            ? GrapherWindowType.modal
            : GrapherWindowType.drawer
    }

    /** Whether the entity selector can be shown on the current tab */
    @computed get canShowEntitySelector(): boolean {
        if (this.hideEntityControls) return false

        if (this.isOnMapTab && this.isMapSelectionEnabled) return true

        return this.isOnChartTab && this.canChangeAddOrHighlightEntities
    }

    @computed private get isEntitySelectorPanelActive(): boolean {
        if (this.shouldShowEntitySelectorAs !== GrapherWindowType.panel)
            return false

        return !!this.sidePanelRenderer || this.canShowEntitySelector
    }

    @computed get isEntitySelectorModalOpen(): boolean {
        return (
            this.isEntitySelectorModalOrDrawerOpen &&
            this.shouldShowEntitySelectorAs === GrapherWindowType.modal
        )
    }

    @computed get isEntitySelectorDrawerOpen(): boolean {
        return (
            this.isEntitySelectorModalOrDrawerOpen &&
            this.shouldShowEntitySelectorAs === GrapherWindowType.drawer
        )
    }

    @computed get isMapSelectionEnabled(): boolean {
        if (this.enableMapSelection) return true

        return (
            // If the entity controls are hidden, then selecting entities from
            // the map should also be disabled
            !this.hideEntityControls &&
            // Only show the entity selector on the map tab if it's rendered
            // into the side panel or into the slide-in drawer
            this.shouldShowEntitySelectorAs !== GrapherWindowType.modal
        )
    }

    @computed private get numSelectableEntityNames(): number {
        return this.availableEntityNames.length
    }

    mapGrapherTabToQueryParam(tabName: GrapherTabName): string {
        return this.mapTabNameToTabConfigOption(tabName)
    }

    private mapTabNameToTabConfigOption(
        tabName: GrapherTabName
    ): GrapherTabConfigOption {
        switch (tabName) {
            case GRAPHER_TAB_NAMES.Table:
                return GRAPHER_TAB_CONFIG_OPTIONS.table
            case GRAPHER_TAB_NAMES.WorldMap:
                return GRAPHER_TAB_CONFIG_OPTIONS.map
            case GRAPHER_CHART_TYPES.LineChart:
            case GRAPHER_CHART_TYPES.ScatterPlot:
            case GRAPHER_CHART_TYPES.StackedArea:
            case GRAPHER_CHART_TYPES.DiscreteBar:
            case GRAPHER_CHART_TYPES.StackedDiscreteBar:
            case GRAPHER_CHART_TYPES.SlopeChart:
            case GRAPHER_CHART_TYPES.StackedBar:
            case GRAPHER_CHART_TYPES.Marimekko:
            case GRAPHER_CHART_TYPES.Dumbbell:
            case GRAPHER_CHART_TYPES.Swimlane:
                return this.hasMultipleChartTypes
                    ? mapChartTypeNameToTabConfigOption(tabName)
                    : GRAPHER_TAB_CONFIG_OPTIONS.chart
        }
    }

    private mapTabConfigOptionToTabName(
        tabOption: GrapherTabConfigOption
    ): GrapherTabName {
        if (tabOption === GRAPHER_TAB_CONFIG_OPTIONS.table)
            return GRAPHER_TAB_NAMES.Table

        if (tabOption === GRAPHER_TAB_CONFIG_OPTIONS.map)
            return this.hasMapTab ? GRAPHER_TAB_NAMES.WorldMap : this.defaultTab

        if (tabOption === GRAPHER_TAB_CONFIG_OPTIONS.chart) {
            return this.defaultTab
        }

        const chartTypeName = mapTabConfigOptionToChartTypeName(tabOption)
        return this.validChartTypeSet.has(chartTypeName)
            ? chartTypeName
            : this.defaultTab
    }
}

export const defaultObject: GrapherInterface = objectWithPersistablesToObject(
    new GrapherState({}),
    grapherKeysToSerialize
)
