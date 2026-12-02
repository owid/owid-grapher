// The analytics events the site sends, one params type per event.
// Read docs/analytics.md before adding, changing or interpreting an event.

import { JsonString } from "../domainTypes/Various.js"
import { FacetStrategy, GrapherTabName } from "../grapherTypes/GrapherTypes.js"

// =============================================================================
// EVENT CATEGORIES
// =============================================================================

export enum EventCategory {
    Filter = "owid.filter",
    GrapherView = "owid.grapher_view",
    GrapherClick = "owid.grapher_click",
    GrapherHover = "owid.grapher_hover",
    GrapherError = "owid.grapher_error",
    GrapherEntitySelector = "owid.grapher_entity_selector",
    ExplorerView = "owid.explorer_view",
    Expander = "owid.expander",
    ExplorerCountrySelector = "owid.explorer_country_selector",
    KeyboardShortcut = "owid.keyboard_shortcut",
    SiteClick = "owid.site_click",
    SiteError = "owid.site_error",
    SiteInstantSearchClick = "owid.site_instantsearch_click",
    SiteLatest = "owid.site_latest",
    SiteLatestAnnouncementExpand = "owid.site_latest_announcement_expand",
    SiteLatestResultClick = "owid.site_latest_result_click",
    SitePrint = "owid.site_print",
    SiteSearch = "owid.site_search",
    SiteSearchAutocompleteClick = "owid.site_search_autocomplete_click",
    SiteSearchResultClick = "owid.site_search_result_click",
    SiteFormSubmit = "owid.site_form_submit",
    SiteFindInPage = "owid.site_find_in_page",
    DetailOnDemand = "owid.detail_on_demand",
    SiteGuidedChartLinkClick = "owid.site_guided_chart_link_click",
    SiteChartPreviewMouseover = "owid.site_chart_preview_mouseover",
    SiteStaticVizDownload = "owid.site_static_viz_download",
    SiteUserSurvey = "owid.site_user_survey",
    TranslatePage = "owid.translate_page",
}

// =============================================================================
// EVENT-TO-PARAMETER MAPPING
// =============================================================================

export type EventParamsMap = {
    [EventCategory.SiteLatest]: SiteLatestParams
    [EventCategory.SiteLatestAnnouncementExpand]: SiteLatestAnnouncementExpandParams
    [EventCategory.SiteLatestResultClick]: SiteLatestResultClickParams
    [EventCategory.SiteSearch]: SiteSearchParams
    [EventCategory.SiteSearchAutocompleteClick]: SiteSearchAutocompleteClickParams
    [EventCategory.SiteSearchResultClick]: SiteSearchResultClickParams
    [EventCategory.GrapherView]: GrapherViewParams
    [EventCategory.GrapherClick]: GrapherClickParams
    [EventCategory.GrapherHover]: GrapherHoverParams
    [EventCategory.GrapherError]: GrapherErrorParams
    [EventCategory.GrapherEntitySelector]: GrapherEntitySelectorParams
    [EventCategory.ExplorerView]: ExplorerViewParams
    [EventCategory.ExplorerCountrySelector]: ExplorerCountrySelectorParams
    [EventCategory.DetailOnDemand]: DetailOnDemandParams
    [EventCategory.Expander]: ExpanderParams
    [EventCategory.KeyboardShortcut]: KeyboardShortcutParams
    [EventCategory.SiteGuidedChartLinkClick]: SiteGuidedChartLinkClickParams
    [EventCategory.SiteChartPreviewMouseover]: SiteChartPreviewMouseoverParams
    [EventCategory.SiteStaticVizDownload]: SiteStaticVizDownloadParams
    [EventCategory.SiteUserSurvey]: SiteUserSurveyParams
    [EventCategory.SiteClick]: SiteClickParams
    [EventCategory.SiteFormSubmit]: SiteFormSubmitParams
    [EventCategory.SiteFindInPage]: SiteFindInPageParams
    [EventCategory.SiteInstantSearchClick]: SiteInstantSearchClickParams
    [EventCategory.SiteError]: SiteErrorParams
    [EventCategory.SitePrint]: SitePrintParams
    [EventCategory.Filter]: FilterParams
    [EventCategory.TranslatePage]: TranslatePageParams
}

export type GAEvent = {
    [K in EventCategory]: { event: K } & EventParamsMap[K]
}[EventCategory]

// =============================================================================
// EVENT PARAMETER INTERFACES
// =============================================================================

// Site Events

/**
 * The state of the search page: the query and the filters.
 *
 * Fires when a visitor changes the query or a filter on the search page
 * (`/search`); the same state twice in a row is sent once. A state set by the
 * URL is sent on page load, but the empty default state is not, only when the
 * visitor comes back to it.
 * @since 2025-10
 */
export interface SiteSearchParams {
    /** Always 'search' for this event */
    eventAction: "search"
    /** Search query entered by user */
    searchQuery: string
    /** Whether 'all countries' filter is enabled */
    searchRequireAllCountries: boolean
    /** Type of results displayed ('all', 'data', 'articles', etc.) */
    searchResultType: string
    /** Tilde-separated list of selected topic names */
    searchTopics: string
    /** Tilde-separated list of selected country names */
    searchSelectedCountries: string
}

/**
 * The state of the filters on the "Latest" page (`/latest`).
 *
 * Fires when a visitor changes the topic or content type filter on that page;
 * the same state twice in a row is sent once. A state set by the URL is sent
 * on page load, but the unfiltered default state is not, only when the
 * visitor comes back to it.
 * @since 2026-05
 */
export interface SiteLatestParams {
    /** Always 'filter' for this event */
    eventAction: "filter"
    /** Tilde-separated list of selected topic names. Omitted when no topics
     * are selected. */
    latestTopics?: string
    /** Selected content type. Omitted when the user hasn't picked a type
     * (the "all" filter). */
    latestType?: string
    /** Arm of the /latest sticky filters experiment the visitor is in, if
     * assigned (`exp-latest-sticky-filters-v1` cookie). */
    experimentArm?: string
}

/**
 * Records opening the content represented by a feed preview. Excludes body,
 * author, and CTA links within content already displayed in the feed.
 *
 * Fires when a visitor opens an article, a data insight or a data update from
 * its card in the feed of the "Latest" page (`/latest`).
 * @since 2026-05
 */
export interface SiteLatestResultClickParams {
    /** Always 'click' for this event */
    eventAction: "click"
    /** Slug of the clicked result */
    eventTarget: string
    /** 1-indexed position of the clicked result in the /latest feed
     * (chronological order, includes all hit types). */
    latestPosition: number
    /** Content type of the clicked result. Always set in practice — only
     * topic/linear-topic pages lack `latestType`, and those never render
     * on /latest. */
    latestType?: string
    /** Arm of the /latest sticky filters experiment the visitor is in, if
     * assigned (`exp-latest-sticky-filters-v1` cookie). */
    experimentArm?: string
}

/**
 * A pick from the suggestions of the search page's own search field.
 *
 * Fires when a visitor chooses a suggested topic, country or query in the
 * autocomplete of the search page (`/search`). The search fields elsewhere on
 * the site send `owid.site_instantsearch_click` instead.
 * @since 2025-05
 */
export interface SiteSearchAutocompleteClickParams {
    /** Always 'click' for this event */
    eventAction: "click"
    /** Search query when autocomplete was clicked */
    autocompleteQuery: string
    /** Position of selected suggestion (0-indexed) */
    autocompletePosition: number
    /** Type of selected filter ('topic' | 'country' | 'query') */
    autocompleteFilterType: string
    /** Name of the selected filter (e.g., 'France', 'Health') */
    autocompleteFilterName: string
    /** Tilde-separated list of all suggestions shown */
    autocompleteSuggestions: string
    /** Tilde-separated list of suggestion types */
    autocompleteSuggestionsTypes: string
    /** Total number of suggestions displayed */
    autocompleteSuggestionsCount: number
}

/**
 * A click on a search result.
 *
 * Fires when a visitor clicks a result on the search page (`/search`): a
 * chart, an article, a topic page, a data insight, a country profile or a
 * featured visualization.
 * @since 2025-10
 */
export interface SiteSearchResultClickParams {
    /** Always 'click' for this event */
    eventAction: "click"
    /** JSON string with context about the clicked result */
    eventContext: string
    /** Target URL of the clicked result */
    eventTarget: string
}

/**
 * A click on a tracked element of the site that is not inside a chart.
 *
 * Fires when a visitor clicks an element that has a `data-track-note`
 * attribute (or anything inside it) and that is not inside a chart; clicks
 * inside a chart send `owid.grapher_click`. A few clicks are logged from code
 * instead, see {@link SiteClickAction}.
 * @since 2023-06
 */
export interface SiteClickParams {
    /** The clicked element's track note, or an action logged from code */
    eventAction: TrackNote | SiteClickAction
    /** Target element or label */
    eventTarget?: string
}

/**
 * A submitted newsletter or donation form.
 *
 * Fires when a visitor submits a newsletter subscription form
 * (`newsletter-subscribe`), or when the donation form was accepted and the
 * visitor is about to be sent to the payment page (`donate`).
 * @since 2024-07
 */
export interface SiteFormSubmitParams {
    /** Action type - form submission type */
    eventAction: "newsletter-subscribe" | "donate"
    /** Target element or label */
    eventTarget?: string
}

/**
 * Use of the browser's own find-in-page.
 *
 * Fires when a visitor presses Cmd/Ctrl+F or F3 on any page, at most once per
 * page view. Find opened from the browser menu (the usual way on mobile) is
 * not seen.
 * @since 2026-10
 */
export interface SiteFindInPageParams {
    /** Always 'open': the browser's find shortcut was pressed (logged at most
     * once per page view). The browser never exposes the searched text. */
    eventAction: "open"
    /** The shortcut pressed ('mod+f' or 'f3') */
    eventContext: "mod+f" | "f3"
}

/**
 * A pick from the suggestions of a site-wide search field.
 *
 * Fires when a visitor chooses a suggestion in the autocomplete of a search
 * field outside the search page, such as the one in the site header or on
 * the homepage.
 * @since 2024-04
 */
export interface SiteInstantSearchClickParams {
    /** Always 'click' for this event */
    eventAction: "click"
    /** JSON context with query and position */
    eventContext: string
    /** Target URL */
    eventTarget: string
}

/**
 * An error a visitor ran into on the site.
 *
 * `not_found` fires when a visitor lands on the site's 404 page;
 * `eventContext` is the address they tried to open.
 * `newsletter_subscribe_failed` fires when a newsletter sign-up is rejected;
 * `eventTarget` is `Subscribe [<form context>]` and `eventContext` is the
 * message the visitor was shown.
 * @since 2023-06
 */
export interface SiteErrorParams {
    eventAction: "not_found" | "newsletter_subscribe_failed"
    /** Which sign-up form failed, for `newsletter_subscribe_failed` */
    eventTarget?: string
    /** The missing address, or the message shown to the visitor */
    eventContext: string
}

/**
 * A page being printed.
 *
 * Fires when a visitor prints any page of the site or opens the browser's
 * print preview.
 * @since 2026-10
 */
export interface SitePrintParams {
    /** Always 'beforeprint' for this event; fired when the browser is about to
     * print the page or open its print preview */
    eventAction: "beforeprint"
}

/**
 * A click on a guided chart link: a link in an article's text that changes
 * the view of a chart on the same page instead of opening a new page.
 *
 * Fires when a visitor clicks such a link and the chart was updated.
 * @since 2025-08
 */
export interface SiteGuidedChartLinkClickParams {
    /** Always 'click' for this event */
    eventAction: "click"
    /** Target URL or chart path */
    eventTarget: string
    /** Continuation of eventTarget for URLs > 100 chars (characters 101-200) */
    eventTargetNext?: string
    /** Grapher path of the linked chart (optional - may use eventTarget instead) */
    grapherPath?: string
}

/**
 * A chart preview shown for a link in an article.
 *
 * Fires when a visitor hovers over or tabs onto a link to a chart or
 * explorer in an article's text and the preview of that chart appears.
 * @since 2025-09
 */
export interface SiteChartPreviewMouseoverParams {
    /** Always 'mouseover' for this event */
    eventAction: "mouseover"
    /** Target chart URL */
    eventTarget: string
    /** Continuation of eventTarget for URLs > 100 chars (characters 101-200) */
    eventTargetNext?: string
    /** Explorer path if in explorer */
    explorerPath?: string
    /** Grapher path being previewed */
    grapherPath?: string
}

/**
 * A download from a static visualization (an image-based chart in an
 * article).
 *
 * Fires when a visitor downloads the image or the data of a static
 * visualization, or clicks the link to its source.
 * @since 2026-01
 */
export interface SiteStaticVizDownloadParams {
    /** Type of download action */
    eventAction: "image_download" | "data_download" | "source_link_click"
    /** Name of the static viz */
    eventTarget: string
    /** Additional context (e.g., 'desktop' or 'mobile' for images, URL for data/source) */
    eventContext?: string
}

export type UserSurveyExperimentArm = "long-list" | "short-list" | "free-form"

export type UserSurveyRoleAnswer =
    | {
          experimentArm: "free-form"
          freeFormInput: string
      }
    | {
          experimentArm: "long-list" | "short-list"
          optionId: string
          optionLabel: string
          optionIndex: number
          freeFormInput?: string
      }

/**
 * A step in the user survey widget, which asks visitors about their role.
 *
 * Fires when the survey's question or its thank-you screen is shown to a
 * visitor, and when the visitor answers, sends feedback or dismisses the
 * widget. `responseId` links the events of one survey instance.
 * @since 2026-02
 */
export type SiteUserSurveyParams =
    | {
          /** Always 'user_role_show' for this event */
          eventAction: "user_role_show"
          /** Survey name identifier */
          surveyName: string
          /** Survey instance identifier generated with uuidv7 */
          responseId: string
          /** First-screen arm for this survey */
          experimentArm: UserSurveyExperimentArm
      }
    | {
          /** Always 'thank_you_show' for this event */
          eventAction: "thank_you_show"
          /** Survey name identifier */
          surveyName: string
          /** Survey instance identifier generated with uuidv7 */
          responseId: string
          /** First-screen arm for this survey */
          experimentArm: UserSurveyExperimentArm
      }
    | {
          /** Always 'user_role_submit' for this event */
          eventAction: "user_role_submit"
          /** Survey name identifier */
          surveyName: string
          /** Survey instance identifier generated with uuidv7 */
          responseId: string
          /** Free-form arm name */
          experimentArm: "free-form"
          /** Text field input from the first screen */
          freeFormInput: string
      }
    | {
          /** Always 'user_role_submit' for this event */
          eventAction: "user_role_submit"
          /** Survey name identifier */
          surveyName: string
          /** Survey instance identifier generated with uuidv7 */
          responseId: string
          /** Choice-based arm names */
          experimentArm: "long-list" | "short-list"
          /** Option id from predefined options */
          optionId: string
          /** Option label from predefined options */
          optionLabel: string
          /** 0-based index of selected option in randomized list */
          optionIndex: number
          /** Optional text field input from the "other" option */
          freeFormInput?: string
      }
    | {
          /** Always 'feedback_submit' for this event */
          eventAction: "feedback_submit"
          /** Survey name identifier */
          surveyName: string
          /** Survey instance identifier generated with uuidv7 */
          responseId: string
          /** First-screen arm for this survey */
          experimentArm: UserSurveyExperimentArm
      }
    | {
          /** Always 'user_role_dismiss' for this event */
          eventAction: "user_role_dismiss"
          /** Survey name identifier */
          surveyName: string
          /** Survey instance identifier generated with uuidv7 */
          responseId: string
          /** First-screen arm for this survey */
          experimentArm: UserSurveyExperimentArm
      }
    | {
          /** Always 'thank_you_dismiss' for this event */
          eventAction: "thank_you_dismiss"
          /** Survey name identifier */
          surveyName: string
          /** Survey instance identifier generated with uuidv7 */
          responseId: string
          /** First-screen arm for this survey */
          experimentArm: UserSurveyExperimentArm
      }

// Grapher Events

/**
 * A chart seen by a visitor.
 *
 * Fires when a chart scrolls into view, once per chart on the page. Applies
 * to charts on their own page and to charts embedded in articles and other
 * pages. A narrative chart is logged under its parent chart's path, with
 * `narrativeChartName` set. A multi-dimensional chart fires when it first
 * comes into view, and again each time the visitor switches to another view
 * (`viewConfigId` says which). Depending on timing, its first view can
 * also send a second row without `viewConfigId`, so count only the rows
 * that have it. On the chart's own page, the row with `viewConfigId` is sent
 * as soon as the page loads, even before the chart is in view. Charts inside
 * explorers send `owid.explorer_view` instead.
 * @since 2024-11
 */
export interface GrapherViewParams {
    /** Grapher chart path (e.g., '/grapher/life-expectancy') */
    grapherPath?: string
    /** Continuation of grapherPath for URLs > 100 chars (characters 101-200) */
    grapherPathNext?: string
    /** View configuration ID for multi-dimensional data pages */
    viewConfigId?: string
    /** Name of the narrative chart if embedded */
    narrativeChartName?: string
}

/**
 * A click on a tracked element inside a chart.
 *
 * Fires when a visitor clicks an element that has a `data-track-note`
 * attribute (or anything inside it) inside a chart: tabs, action buttons,
 * settings, download and share options, and so on, listed in
 * {@link TrackNote}. Also fires when a visitor downloads the chart as an
 * image from the download modal (`chart_download_png`, `chart_download_svg`).
 * Before 2023-06, clicks inside a chart were not told apart from other site
 * clicks.
 * @since 2023-06
 */
export interface GrapherClickParams {
    /** The clicked element's track note, or an image download */
    eventAction: TrackNote | GrapherImageDownloadEvent
    /** Grapher chart path */
    grapherPath?: string
    /** Continuation of grapherPath for URLs > 100 chars (characters 101-200) */
    grapherPathNext?: string
    /** View configuration ID */
    viewConfigId?: string
    /** Name of narrative chart */
    narrativeChartName?: string
    /** Target element label */
    eventTarget?: string
    /** Additional context as JSON */
    eventContext?: string
}

/**
 * A hover over a map.
 *
 * Fires when a visitor hovers over a country on a chart's map or globe, or
 * over an item of the map's legend.
 * @since 2025-05
 */
export interface GrapherHoverParams {
    /** Type of hover interaction */
    eventAction: GrapherInteractionEvent
    /** Grapher chart path */
    grapherPath?: string
    /** Continuation of grapherPath for URLs > 100 chars (characters 101-200) */
    grapherPathNext?: string
    /** View configuration ID */
    viewConfigId?: string
    /** Name of narrative chart */
    narrativeChartName?: string
    /** Target element (e.g., country name) */
    eventTarget?: string
}

/**
 * A chart that failed to display.
 *
 * Fires when a chart crashes while rendering in a visitor's browser.
 * `eventContext` is the error message. No code sends the
 * `entities_not_found` action.
 * @since 2023-06
 */
export interface GrapherErrorParams {
    /** Type of error */
    eventAction: "grapher_view_error" | "entities_not_found"
    /** Error message or details */
    eventContext: string
    /** Grapher chart path */
    grapherPath?: string
    /** Continuation of grapherPath for URLs > 100 chars (characters 101-200) */
    grapherPathNext?: string
    /** View configuration ID */
    viewConfigId?: string
    /** Name of narrative chart */
    narrativeChartName?: string
}

/**
 * Use of the entity selector inside a chart: the panel where a visitor picks
 * which countries or other entities the chart shows.
 *
 * Fires when a visitor selects or deselects an entity, clears the selection,
 * or changes how the list is sorted or filtered.
 * @since 2025-05
 */
export interface GrapherEntitySelectorParams {
    /** Entity selector action */
    eventAction: EntitySelectorEvent
    /** Grapher chart path */
    grapherPath?: string
    /** Continuation of grapherPath for URLs > 100 chars (characters 101-200) */
    grapherPathNext?: string
    /** View configuration ID */
    viewConfigId?: string
    /** Name of narrative chart */
    narrativeChartName?: string
    /** Target entity or note */
    eventTarget?: string
}

// Explorer Events

/**
 * An explorer view seen by a visitor.
 *
 * Fires when an explorer scrolls into view, and again each time the visitor
 * changes the explorer's controls to show another view.
 * @since 2024-11
 */
export interface ExplorerViewParams {
    /** Explorer path (e.g., '/explorers/migration') */
    explorerPath: string
    /** JSON string of the explorer view state */
    explorerView: string
    /** Chart config ID of the explorer view */
    viewConfigId?: string
}

/**
 * Use of the entity picker in an explorer's sidebar.
 *
 * Fires when a visitor selects or deselects an entity there, picks one by
 * pressing Enter in its search field, or changes how the list is sorted.
 * @since 2023-06
 */
export interface ExplorerCountrySelectorParams {
    /** Entity selector action */
    eventAction: EntitySelectorEvent
    /** Additional context */
    eventContext?: string
    /** Explorer path */
    explorerPath?: string
    /** Chart config ID of the explorer view */
    viewConfigId?: string
}

// Shared Events

/**
 * A detail on demand shown: the tooltip that explains a term.
 *
 * Fires when a visitor brings up the tooltip of an underlined term, in a chart
 * or in a page's text. `eventTarget` is the id of the term.
 * @since 2024-06
 */
export interface DetailOnDemandParams {
    /** Always 'show' for this event */
    eventAction: "show"
    /** Target element ID */
    eventTarget: string
    /** Page region of the DoD span (data pages only, e.g. "wysk", "faqs") */
    eventContext?: string
    /** Explorer path if triggered from explorer */
    explorerPath?: string
    /** Grapher path if triggered from grapher */
    grapherPath?: string
}

/**
 * An expandable section of an article being opened or closed.
 *
 * Fires when a visitor opens or closes an expander block in an article.
 * `eventTarget` is the block's title.
 * @since 2025-06
 */
export interface ExpanderParams {
    /** Action type - 'open' or 'close' */
    eventAction: "open" | "close"
    /** Target element ID */
    eventTarget: string
    /** Explorer path if in explorer */
    explorerPath?: string
    /** Grapher path if in grapher */
    grapherPath?: string
}

/**
 * An announcement expanded in the feed of the "Latest" page (`/latest`).
 *
 * Fires when a visitor clicks "Read more" on an announcement card there.
 * @since 2026-05
 */
export interface SiteLatestAnnouncementExpandParams {
    /** Always 'expand' for this event — the announcement card's Read more
     * toggle is one-way (no collapse), so there's no 'open'/'close'
     * distinction the way Expander has. */
    eventAction: "expand"
    /** Slug of the announcement that was expanded */
    eventTarget: string
    /** 1-indexed position of the announcement in the /latest feed at the
     * time of expansion (chronological order, includes all hit types). */
    latestPosition: number
    /** Content type of the announcement. One of the announcement
     * `LatestType` subtypes (announcement / data-update / website-upgrade)
     * since only announcement hits render the Read more toggle. */
    latestType?: string
    /** Arm of the /latest sticky filters experiment the visitor is in, if
     * assigned (`exp-latest-sticky-filters-v1` cookie). */
    experimentArm?: string
}

/**
 * A chart keyboard shortcut.
 *
 * Fires when a visitor presses one of a chart's keyboard shortcuts.
 * @since 2023-06
 */
export interface KeyboardShortcutParams {
    /** The keyboard shortcut name */
    eventAction: KeyboardShortcutAction
    /** The key combination (e.g., 'Ctrl+K') */
    eventContext: string
    /** Explorer path if in explorer */
    explorerPath?: string
    /** Grapher path if in grapher */
    grapherPath?: string
}

/**
 * A search in the chart filter of a country page.
 *
 * Fired when a visitor typed in the field that filters the list of charts on
 * a country page. No code sends this event any more: those pages were
 * removed.
 * @since 2023-06
 */
export interface FilterParams {
    /** Always 'country_page_search' for this event */
    eventAction: "country_page_search"
    /** Search query or filter context */
    eventContext: string
}

/**
 * A page translated by the visitor's browser.
 *
 * Fires when a visitor's browser translates a page into another language, or
 * switches the translation off again.
 * @since 2025-11
 */
export interface TranslatePageParams {
    /** Information about the translation event, in the form { from: string | null, to: string | null } */
    eventTarget: JsonString
    /** Comma-separated list of browser languages, e.g.: `es-ES,de-DE,en` */
    eventContext: string
}

// =============================================================================
// EVENT ACTION TYPES & HELPERS
// =============================================================================

/**
 * Every value of the `data-track-note` HTML attribute. When someone clicks an
 * element that has one, or anything inside it, we send `owid.grapher_click` if
 * the element is inside a chart and `owid.site_click` otherwise.
 */
export type TrackNote =
    // Chart: header, footer and tabs
    | "chart_click_title"
    | "chart_click_sources"
    | "chart_click_related"
    | `chart_click_${GrapherTabName}`
    // Chart: action buttons
    | "chart_click_download"
    | "chart_click_share"
    | "chart_click_fullscreen"
    | "chart_click_donate"
    | "chart_click_exploredata"
    // Chart: share menu
    | "chart_share_embed"
    | "chart_share_navigator"
    | "chart_share_copy_png"
    | "chart_share_copylink"
    // Chart: download modal
    | "chart_download_modal_tab_visualization"
    | "chart_download_modal_tab_data"
    | "chart_download_modal_vis_png"
    | "chart_download_modal_vis_svg"
    | "chart_download_click_interactive_embed"
    | "chart_download_modal_api_docs"
    | `chart_download_${"full" | "filtered"}_data--${"server" | "client"}`
    // Chart: settings
    | "chart_settings_menu_toggle"
    | ChartSettingTrackNote
    | `${ChartSettingTrackNote}_controls_row`
    | `chart_facet_${FacetStrategy}`
    // Chart: entities
    | "chart_add_entity"
    | "entity_selector_search"
    | "entity_picker_search_input"
    | "entity_picker_clear_selection"
    // Chart: map
    | "map_zoom_to_region"
    | "map_zoom_to_selection"
    | "map_zoom_mobile"
    | "map_reset_view"
    | "map_reset_zoom"
    // Chart: table
    | "data_table_filter_by"
    | "data_table_search"
    // Chart: timeline
    | "timeline_play"
    | "timeline_pause"
    // Explorer
    | "explorer_customize_chart_mobile"
    // (explorer controls also send ExplorerControlTrackNote, see below)
    // Multi-dimensional data page
    | "multi-dim-choice-dropdown"
    | "multi-dim-choice-toggle"
    | "multi-dim-embed-explorer-title"
    // Data page: metadata
    | "wysk_link"
    | "wysk_learn_more_in_faqs"
    | "producer_link"
    | "processing_link"
    | "data_processing_level"
    | "retrieved_from"
    | "source_link"
    // Data page: downloads
    | "datapage_download_api_docs"
    | "datapage_download_vis_link"
    | "datapage_download_data_link"
    | "datapage_download_full_data--server"
    | "datapage_download_filtered_data--server"
    // Site header, footer and floating tools
    | "header_navigation"
    | "breadcrumb"
    | "footer_navigation"
    | "footer_social"
    | "footer_social_email"
    | "donate_footer"
    | "cookie_notice"
    | "cookie_preferences"
    | "page_open_feedback"
    | "page_open_feedback_mobile_menu"
    | "page_open_jobs"
    | "dialog_open_newsletter"
    // Newsletter
    | "newsletter_latest_edition"
    | "subscribe_page_update_preferences"
    | "preferences_resubscribe"
    | "homepage_intro_subscribe"
    | "subscribe_banner_subscribe"
    | `topic_newsletter_subscribe_${TopicNewsletterCardPlacement}`
    // Table of contents
    | "toc_expand"
    | "toc_collapse"
    | "toc_toggle"
    | "toc_link"
    | "toc_back_to_top"
    | "toc_see_all_charts"
    // "Follow us" links: the newsletter context they are shown in
    | "homepage"
    | "header"
    | "floating"
    | "homepageDataInsights"
    | "floatingDataInsights"
    | "latest"
    | "subscribePage"
    | "dataInsightsIndex"
    // Homepage
    | "featured-data-insights-see-all"
    | "featured-metrics-see-all"
    // Latest data insights, on the homepage and on data insight pages
    | LatestDataInsightsTrackNote
    | `${LatestDataInsightsTrackNote}_see_all`
    // Copy link buttons
    | "announcement_copy_link"
    | "data_insight_copy_link"
    | "latest_data_insight_copy_link"
    | "latest_data_update_copy_link"
    // Article versions
    | "gdoc-header-date-versions"
    | "gdoc-past-versions-section-open"
    // Archive
    | "archive-header-go-to-previous"
    | "archive-header-go-to-next"
    | "archive-header-go-to-live"
    | "archive-header-browse-versions"
    | "archive-timeline-version-link"
    // Search
    | "search-sources-modal"
    | "search-download-options"

/**
 * Explorer controls send `<explorer slug>_click_<control title, lowercased>`.
 * Both parts come from content, so they can't be listed in `TrackNote`:
 * `ExplorerControls.tsx` checks its value against this pattern, then casts it.
 * Sent as `owid.site_click`, because the controls sit outside the chart's
 * root element. Explorers are being retired: when they go, remove this, its
 * pointer in `TrackNote` and the cast.
 */
export type ExplorerControlTrackNote = `${string}_click_${string}`

/**
 * A chart setting. When the setting is shown in the controls row above the
 * chart instead of the settings drawer, it sends `<setting>_controls_row`.
 */
export type ChartSettingTrackNote =
    | "chart_toggle_scale"
    | "chart_abs_rel_toggle"
    | "chart_no_data_area_toggle"
    | "chart_zoom_to_selection"
    | "chart_facet_ydomain_toggle"

/** `<page>_<experiment arm>`, so clicks can be split by page and by arm. */
export type LatestDataInsightsTrackNote =
    `${LatestDataInsightsTrackNotePrefix}_${"carousel" | "grid"}`

export type LatestDataInsightsTrackNotePrefix =
    | "homepage_data_insights"
    | "data_insight_latest"

/** Where a topic newsletter card sits on the page. */
export type TopicNewsletterCardPlacement =
    | "topic_page"
    | "latest"
    | "grapher_page"
    | "datapage_metadata"
    | "about_this_data"

/** Site clicks logged from code instead of a `data-track-note` attribute. */
export type SiteClickAction =
    | "donate-now"
    | "newsletter-subscribe"
    | "newsletter-follow-topics-handoff"
    | "header_open_newsletter"
    | "related-data-charts"
    | "copy_citation"
    | "expand_metadata_box"
    | "collapse_metadata_box"
    | "expand_expandable_toggle"
    | "collapse_expandable_toggle"

/** The title of the keyboard shortcut, empty for the ones that have none. */
export type KeyboardShortcutAction =
    | ""
    | "Toggle tab"
    | "Toggle Help"
    | "Select All"
    | "Select None"
    | "Toggle Faceting"
    | "Play"
    | "Pause"
    | "Toggle Y log/linear"
    | "Toggle full-screen mode"
    | "Toggle sources modal"
    | "Toggle download modal"
    | "Latest/Earliest/All period"
    | "Reset to original"
    | "Toggle globe view"
    | "Next chart"
    | "Previous chart"

export type EntitySelectorEvent =
    | "enter"
    | "select"
    | "deselect"
    | "sortBy"
    | "sortOrder"
    | "filterBy"
    | "clear"

export type GrapherImageDownloadEvent =
    | "chart_download_png"
    | "chart_download_svg"

export type GrapherInteractionEvent =
    | "map_country_hover" // hover over a country in the map or on the globe
    | "map_legend_hover" // hover over a legend item on the map tab

export enum GrapherErrorAction {
    GrapherViewError = "grapher_view_error",
    EntitiesNotFound = "entities_not_found",
}

export interface GrapherAnalyticsContext {
    slug?: string
    viewConfigId?: string
    narrativeChartName?: string
}
