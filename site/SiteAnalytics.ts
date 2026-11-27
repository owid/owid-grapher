import * as _ from "lodash-es"
import { tinykeys, type KeybindingsMap } from "tinykeys"
import { setSentryTagsAndAttributes } from "./SentryUtils.js"
import { GrapherAnalytics, splitPathForGA4 } from "@ourworldindata/grapher"
import {
    EventCategory,
    type SearchChartHit,
    type SearchState,
    type FlatArticleHit,
    type ProfileHit,
    type TopicPageHit,
    type DataInsightHit,
    type StackedArticleHit,
    type FeaturedVizHit,
    FilterType,
    type LatestState,
    type LatestPageChronologicalRecord,
    type UserSurveyExperimentArm,
    type UserSurveyRoleAnswer,
} from "@ourworldindata/types"
import { getFilterNamesOfType } from "./search/searchUtils.js"
import {
    EXPERIMENT_PREFIX,
    LATEST_STICKY_FILTERS_EXPERIMENT_ID,
    findDOMParent,
    getExperimentState,
} from "@ourworldindata/utils"

/** The visitor's arm in the /latest sticky filters experiment, attached to
 * the /latest events so they can be split by arm, and read by the feed for
 * the one arm that needs JS. Undefined outside the experiment. */
export function getLatestExperimentArm(): string | undefined {
    return getExperimentState()[
        `${EXPERIMENT_PREFIX}-${LATEST_STICKY_FILTERS_EXPERIMENT_ID}`
    ]?.arm
}

export class SiteAnalytics extends GrapherAnalytics {
    logPageNotFoundError(url: string) {
        this.logToGA({
            event: EventCategory.SiteError,
            eventAction: "not_found",
            eventContext: url,
        })
    }

    /**
     * A subscribe request the API rejected, including the 4xx responses that
     * are kept out of Sentry (an expired captcha token, for instance), so that
     * real people failing to subscribe show up somewhere. The message is the
     * API's reader-facing text and carries no address.
     */
    logNewsletterSubscribeError(context: string, message: string) {
        this.logToGA({
            event: EventCategory.SiteError,
            eventAction: "newsletter_subscribe_failed",
            eventTarget: `Subscribe [${context}]`,
            eventContext: message,
        })
    }

    logInstantSearchClick({
        query,
        url,
        position,
        source,
    }: {
        query: string
        url: string
        position: string
        /** Where the autocomplete was rendered, e.g. "topnav", "homepage",
         * "datapage". Lets us distinguish which search bar was used. */
        source?: string
    }) {
        this.logToGA({
            event: EventCategory.SiteInstantSearchClick,
            eventAction: "click",
            eventContext: JSON.stringify({ query, position, source }),
            eventTarget: url,
        })
    }

    /** Expand/collapse of a data page metadata toggle. `target` is a codified
     * id, not the rendered label, so events survive page translation. */
    logExpandableToggle(target: string, isOpen: boolean): void {
        this.logSiteClick(
            isOpen ? "expand_expandable_toggle" : "collapse_expandable_toggle",
            target
        )
    }

    /**
     * Data perspectives beta (site/dataPerspectives). Every event is a site
     * click, whose action and target already reach GA4. What the analysis
     * needs is in `eventTarget`, kept well under GA4's 100 characters. The
     * visitor's arm also rides on every event through the experiment params.
     *
     * `eventAction` is `data_perspectives_<name>`:
     * - `eligible`: once per page view, in EVERY arm including control, when
     *   the screen is wide enough for the beta. The target is the arm. This
     *   is the population to compare arms on.
     * - `shown`: once per page view, when the panel comes on screen. The
     *   target lists its first batch of entries in order, e.g.
     *   `china:q|map:c` (id, then `q` for a question title or `c` for a
     *   claim).
     * - `more`: the reader reveals the next batch. The target lists the
     *   revealed entries, in the same form as `shown`.
     * - `click`: a perspective is chosen. `<id>:<q|c>:<position, from 1>`.
     * - `undo`: the reader goes back to the view they had before.
     *   `<id>:<toggle|button>` (pressed the chosen entry again, or the
     *   back button).
     * - `article_click`: the next-step link is followed.
     *   `<id, or - if none is chosen>:<next-step design>`.
     * - `related_click`: the link to the page's related charts is followed.
     *   The target is the number of entries on show.
     * - `collapse`, `expand`: the reader hides or brings back the panel.
     *   The target is `panel`.
     */
    logDataPerspectives(
        name:
            | "eligible"
            | "shown"
            | "more"
            | "click"
            | "undo"
            | "article_click"
            | "related_click"
            | "collapse"
            | "expand",
        target: string
    ) {
        this.logToGA({
            event: EventCategory.SiteClick,
            eventAction: `data_perspectives_${name}`,
            eventTarget: target,
        })
    }

    logDodShown(id: string, location?: string) {
        this.logToGA({
            event: EventCategory.DetailOnDemand,
            eventAction: "show",
            eventTarget: id,
            ...(location !== undefined && { eventContext: location }),
        })
    }

    logLatest(state: LatestState) {
        this.logToGA({
            event: EventCategory.SiteLatest,
            eventAction: "filter",
            latestTopics: state.topics.join("~") || undefined,
            latestType: state.latestType ?? undefined,
            experimentArm: getLatestExperimentArm(),
        })
    }

    /** Tracks opening a feed preview's own content, not following links within it. */
    logLatestResultClick(hit: LatestPageChronologicalRecord, position: number) {
        this.logToGA({
            event: EventCategory.SiteLatestResultClick,
            eventAction: "click",
            eventTarget: hit.slug,
            latestPosition: position,
            latestType: hit.latestType,
            experimentArm: getLatestExperimentArm(),
        })
    }

    logLatestAnnouncementExpand(
        hit: LatestPageChronologicalRecord,
        position: number
    ) {
        this.logToGA({
            event: EventCategory.SiteLatestAnnouncementExpand,
            eventAction: "expand",
            eventTarget: hit.slug,
            latestPosition: position,
            latestType: hit.latestType,
            experimentArm: getLatestExperimentArm(),
        })
    }

    logSearch(state: SearchState) {
        const topics = Array.from(
            getFilterNamesOfType(state.filters, FilterType.TOPIC)
        )
        const selectedCountryNames = Array.from(
            getFilterNamesOfType(state.filters, FilterType.COUNTRY)
        )

        this.logToGA({
            event: EventCategory.SiteSearch,
            eventAction: "search",
            searchQuery: state.query || "",
            searchRequireAllCountries: state.requireAllCountries,
            searchResultType: state.resultType || "",
            searchTopics: topics.join("~"),
            searchSelectedCountries: selectedCountryNames.join("~"),
        })
    }

    logSearchResultClick(
        hit:
            | SearchChartHit
            | FlatArticleHit
            | ProfileHit
            | TopicPageHit
            | DataInsightHit
            | StackedArticleHit
            | FeaturedVizHit,
        context: {
            position: number
            source: "ribbon" | "search" // "ribbons" are the per-area overview components present on the unparameterized browse pages for writing and data.
            ribbonTag?: string
            vizType?: string | null
        }
    ) {
        const eventContext = {
            ...context,
            type: hit.type,
        }

        this.logToGA({
            event: EventCategory.SiteSearchResultClick,
            eventAction: "click",
            eventContext: JSON.stringify(eventContext),
            eventTarget: hit.slug,
        })
    }

    logExpanderToggle(id: string, isOpen: boolean) {
        this.logToGA({
            event: EventCategory.Expander,
            eventAction: isOpen ? "open" : "close",
            eventTarget: id,
        })
    }

    logSearchAutocompleteClick({
        query,
        position,
        filterType,
        filterName,
        suggestions,
        suggestionsTypes,
        suggestionsCount,
    }: {
        query: string
        position: number
        filterType: FilterType
        filterName: string
        suggestions: string[]
        suggestionsTypes: FilterType[]
        suggestionsCount: number
    }) {
        this.logToGA({
            event: EventCategory.SiteSearchAutocompleteClick,
            eventAction: "click",
            autocompleteQuery: query,
            autocompletePosition: position,
            autocompleteFilterType: filterType,
            autocompleteFilterName: filterName,
            autocompleteSuggestions: suggestions.join("~"), // not JSON.stringify to avoid broken JSON above 100 character limit
            autocompleteSuggestionsTypes: suggestionsTypes.join("~"),
            autocompleteSuggestionsCount: suggestionsCount,
        })
    }

    logGuidedChartLinkClick(url: string) {
        const { path: target, pathNext: targetNext } = splitPathForGA4(url)
        this.logToGA({
            event: EventCategory.SiteGuidedChartLinkClick,
            eventAction: "click",
            eventTarget: target,
            eventTargetNext: targetNext,
        })
    }

    logChartPreviewMouseover(chartUrl: string) {
        const { path: target, pathNext: targetNext } = splitPathForGA4(chartUrl)
        this.logToGA({
            event: EventCategory.SiteChartPreviewMouseover,
            eventAction: "mouseover",
            eventTarget: target,
            eventTargetNext: targetNext,
        })
    }

    /**
     * Logs analytics events for static visualization downloads.
     * @param staticVizName - The unique name identifier of the static viz
     * @param action - The type of download: 'image_download' for PNG exports,
     *                 'data_download' for CSV downloads, or 'source_link_click' for external source links
     * @param context - Optional context such as 'desktop'/'mobile' for images, or the URL for data/source links
     */
    logStaticVizDownload(
        staticVizName: string,
        action: "image_download" | "data_download" | "source_link_click",
        context?: string
    ) {
        this.logToGA({
            event: EventCategory.SiteStaticVizDownload,
            eventAction: action,
            eventTarget: staticVizName,
            eventContext: context,
        })
    }

    logUserSurveyRoleSubmit(
        params: UserSurveyRoleAnswer & {
            surveyName: string
            responseId: string
        }
    ): void {
        if (params.experimentArm === "free-form") {
            this.logToGA({
                event: EventCategory.SiteUserSurvey,
                eventAction: "user_role_submit",
                surveyName: params.surveyName,
                responseId: params.responseId,
                experimentArm: "free-form",
                freeFormInput: params.freeFormInput,
            })
            return
        }

        this.logToGA({
            event: EventCategory.SiteUserSurvey,
            eventAction: "user_role_submit",
            surveyName: params.surveyName,
            responseId: params.responseId,
            experimentArm: params.experimentArm,
            optionId: params.optionId,
            optionLabel: params.optionLabel,
            optionIndex: params.optionIndex,
            ...(params.freeFormInput !== undefined
                ? { freeFormInput: params.freeFormInput }
                : {}),
        })
    }

    logUserSurveyRoleShow({
        surveyName,
        responseId,
        experimentArm,
    }: {
        surveyName: string
        responseId: string
        experimentArm: UserSurveyExperimentArm
    }): void {
        this.logToGA({
            event: EventCategory.SiteUserSurvey,
            eventAction: "user_role_show",
            surveyName,
            responseId,
            experimentArm,
        })
    }

    logUserSurveyThankYouShow({
        surveyName,
        responseId,
        experimentArm,
    }: {
        surveyName: string
        responseId: string
        experimentArm: UserSurveyExperimentArm
    }): void {
        this.logToGA({
            event: EventCategory.SiteUserSurvey,
            eventAction: "thank_you_show",
            surveyName,
            responseId,
            experimentArm,
        })
    }

    logUserSurveyFeedbackSubmit({
        surveyName,
        responseId,
        experimentArm,
    }: {
        surveyName: string
        responseId: string
        experimentArm: UserSurveyExperimentArm
    }): void {
        this.logToGA({
            event: EventCategory.SiteUserSurvey,
            eventAction: "feedback_submit",
            surveyName,
            responseId,
            experimentArm,
        })
    }

    logUserSurveyRoleDismiss({
        surveyName,
        responseId,
        experimentArm,
    }: {
        surveyName: string
        responseId: string
        experimentArm: UserSurveyExperimentArm
    }): void {
        this.logToGA({
            event: EventCategory.SiteUserSurvey,
            eventAction: "user_role_dismiss",
            surveyName,
            responseId,
            experimentArm,
        })
    }

    logUserSurveyThankYouDismiss({
        surveyName,
        responseId,
        experimentArm,
    }: {
        surveyName: string
        responseId: string
        experimentArm: UserSurveyExperimentArm
    }): void {
        this.logToGA({
            event: EventCategory.SiteUserSurvey,
            eventAction: "thank_you_dismiss",
            surveyName,
            responseId,
            experimentArm,
        })
    }

    startClickTracking(): void {
        // we use a data-track-note attr on elements to indicate that clicks on them should be tracked, and what to send
        const dataTrackAttr = "data-track-note"
        // we set a data-grapher-url attr on grapher charts to indicate the URL of the chart.
        // this is helpful for tracking clicks on charts that are embedded in articles, where we would like to know
        // which chart the user is interacting with
        const dataGrapherUrlAttr = "data-grapher-url"
        document.addEventListener(
            "click",
            async (ev) => {
                const targetElement = ev.target as HTMLElement
                const trackedElement = findDOMParent(
                    targetElement,
                    (el: HTMLElement) => el.getAttribute(dataTrackAttr) !== null
                )
                if (!trackedElement) return
                const grapherUrlRaw = trackedElement
                    .closest(`[${dataGrapherUrlAttr}]`)
                    ?.getAttribute(dataGrapherUrlAttr)
                if (grapherUrlRaw) {
                    let grapherUrlObj:
                        | {
                              grapherUrl: string
                              narrativeChartName: string
                              viewConfigId?: string
                          }
                        | undefined
                    try {
                        grapherUrlObj = JSON.parse(grapherUrlRaw)
                    } catch (e) {
                        console.warn("failed to parse grapherUrl", e)
                    }
                    this.logGrapherClick(
                        trackedElement.getAttribute(dataTrackAttr) || undefined,
                        {
                            label: trackedElement.innerText,
                            grapherUrl: grapherUrlObj?.grapherUrl,
                            narrativeChartName:
                                grapherUrlObj?.narrativeChartName,
                            viewConfigId: grapherUrlObj?.viewConfigId,
                        }
                    )
                } else
                    this.logSiteClick(
                        trackedElement.getAttribute(dataTrackAttr) || undefined,
                        trackedElement.innerText
                    )
            },
            { capture: true, passive: true }
        )
    }

    startPrintTracking(): void {
        window.addEventListener(
            "beforeprint",
            () =>
                this.logToGA({
                    event: EventCategory.SitePrint,
                    eventAction: "beforeprint",
                }),
            { passive: true }
        )
    }

    /**
     * Track use of the browser's own find-in-page (Cmd/Ctrl+F or F3). The
     * find bar itself is invisible to page scripts, so we log the shortcut
     * reaching the page, at most once per page view. Misses find opened from
     * the browser menu, which is how mobile users open it, so treat this as a
     * desktop signal.
     *
     * Returns a function that removes the listener.
     */
    startFindInPageTracking(): () => void {
        const logOpen = (eventContext: "mod+f" | "f3"): void => {
            unsubscribe()
            this.logToGA({
                event: EventCategory.SiteFindInPage,
                eventAction: "open",
                eventContext,
            })
        }

        // `$mod` is Cmd on Apple platforms and Ctrl elsewhere (on a Mac,
        // Ctrl+F moves the cursor instead). Handlers must never call
        // `preventDefault`, so that the find bar opens as usual.
        const keybindings: KeybindingsMap = {
            // Latin layouts: the shortcut follows the produced key (on
            // Dvorak, the physical F key types "u", and Cmd+U isn't find)
            "$mod+f": () => logOpen("mod+f"),
            // Non-Latin layouts (e.g. Cyrillic) produce no Latin letter, and
            // browsers fall back to the physical key there
            "$mod+KeyF": (ev) => {
                if (!/^[a-z]$/i.test(ev.key)) logOpen("mod+f")
            },
            // F3 is "find next"
            "[Shift]+F3": () => logOpen("f3"),
        }

        const unsubscribe = tinykeys(document, keybindings, {
            capture: true,
            // Unlike the default, also count presses inside text fields: the
            // find bar opens from there too
            ignore: (ev) => ev.repeat || ev.isComposing,
        })
        return unsubscribe
    }

    private logBrowserTranslationEvent(ctx: {
        from: string | null
        to: string | null
    }) {
        const browserLanguages =
            navigator.languages || [navigator.language] || []

        this.logToGA({
            event: EventCategory.TranslatePage,
            eventTarget: JSON.stringify(ctx),
            eventContext: browserLanguages.join(","),
        })
    }

    // Add a listener to detect browser translation events
    startDetectingBrowserTranslation() {
        const htmlElement = document.documentElement
        const initialLang = htmlElement.getAttribute("lang")

        const sendTranslationAnalyticsEvent = (
            prevLang: string | null,
            newLang: string | null
        ) => {
            const ctx = { from: prevLang, to: newLang }

            // eslint-disable-next-line no-console
            console.info("Browser translation detected", ctx)

            // Deliberately sticky for the rest of the pageview: readers toggle
            // translation back off again, but a page that was translated once
            // keeps hitting reconciliation errors afterwards.
            setSentryTagsAndAttributes({ page_translated: "true" })
            if (newLang && newLang !== initialLang) {
                setSentryTagsAndAttributes({ page_translated_to: newLang })
            }

            this.logBrowserTranslationEvent(ctx)
        }

        // Create a MutationObserver to watch for changes to the HTML which are signposts
        // of a translation service / browser translation.
        const observer = new MutationObserver((mutations) => {
            // Chrome sometimes fires two of the same mutations in a row, so we deduplicate here:
            const mutationsUniq = _.uniqBy(mutations, (m) =>
                [m.attributeName, m.oldValue].join("-")
            )

            mutationsUniq.forEach((mutation) => {
                if (!mutation.attributeName) return

                const target = mutation.target as HTMLElement
                const newValue = target.getAttribute(mutation.attributeName)

                let prevLang: string | null = null,
                    newLang: string | null = null

                if (
                    mutation.type === "attributes" &&
                    mutation.attributeName === "lang"
                ) {
                    newLang = newValue
                    prevLang = mutation.oldValue

                    if (prevLang === newLang) {
                        // In Safari, it sometimes happens that we receive mutations that don't change the lang attribute
                        return
                    }

                    sendTranslationAnalyticsEvent(prevLang, newLang)
                } else if (
                    mutation.type === "attributes" &&
                    mutation.attributeName === "_msthash"
                ) {
                    if (mutation.oldValue === null) {
                        prevLang = initialLang
                    } else if (newValue === null) {
                        newLang = initialLang
                    } else {
                        // Don't handle events where both old and new values are non-null - this might mean that the title changed and was re-translated
                        return
                    }

                    sendTranslationAnalyticsEvent(prevLang, newLang)
                }
            })
        })

        // Observe <html lang="...">, which is changed by most browser translation services
        observer.observe(htmlElement, {
            attributes: true,
            attributeFilter: ["lang"],
            attributeOldValue: true,
        })

        // Observe <title _msthash="...">, which is changed by Microsoft Edge translation
        const titleElement = document.head.querySelector("title")
        if (titleElement) {
            observer.observe(titleElement, {
                attributes: true,
                attributeFilter: ["_msthash"],
                attributeOldValue: true,
            })
        }
    }
}
