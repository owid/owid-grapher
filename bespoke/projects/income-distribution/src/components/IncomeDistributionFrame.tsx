import { useCallback, useMemo, useState } from "react"
import cx from "clsx"
import * as R from "remeda"

import { Frame } from "../../../../components/Frame/Frame.js"
import { ChartFooter } from "../../../../components/ChartFooter/ChartFooter.js"
import { Spinner } from "../../../../components/Spinner/Spinner.js"
import { BespokeMetadataProvider } from "../../../../components/MetadataModal/BespokeMetadataContext.js"
import { useBoxWithin } from "../../../../hooks/useBoxWithin.js"

import {
    INT_POVERTY_LINE,
    WORLD_COLOR,
    WORLD_ENTITY_NAME,
} from "../core/constants.js"
import { chartNoteSegments } from "../core/chartText.js"
import { resolveFrameLayout } from "../core/frameLayout.js"
import type { IncomeDistributionMetadata } from "../core/data.js"
import { buildChartModel } from "../core/chartModel.js"
import {
    peopleBelowDisplayedLine,
    sharesBelowDisplayedLine,
} from "../core/density.js"
import { welfareTypeLookup } from "../core/welfareType.js"
import { welfareTypeSentence } from "../core/welfareSentence.js"
import type { ChartState } from "../core/useIncomeDistributionState.js"
import type { IncomeDistributionYear, LegendMeasure } from "../core/types.js"
import { CountryMultiSelect } from "./CountryMultiSelect.js"
import type {
    ChartPresentation,
    FrameEditCountriesMode,
    FrameLegendMode,
} from "../core/presentation.js"
import { GRAPHER_AREA_OPACITY_DEFAULT } from "@ourworldindata/grapher/src/core/GrapherConstants.js"
import { IncomeDistributionChart } from "./IncomeDistributionChart.js"
import { useToolbarBesideSubtitle } from "./useToolbarBesideSubtitle.js"
import { NoteWithDods } from "./WelfareDetails.js"
import {
    IncomeDistributionLegend,
    LegendEntry,
} from "./IncomeDistributionLegend.js"

export interface IncomeDistributionFrameProps {
    metadata: IncomeDistributionMetadata
    yearData: IncomeDistributionYear
    /** What the chart draws */
    chartState: ChartState
    onSetPovertyLine: (line: number | null) => void
    onSelectedCountriesChange: (names: string[]) => void
    /** Whether the poverty line has a × (and the legend a way) to remove it */
    canClearPovertyLine: boolean
    isLoading: boolean
    isNarrow: boolean
    /** Above the plot: a ChartHeader, or a walkthrough's slide header */
    header: React.ReactNode
    /** Replaces the default footer (data source and note) */
    footer?: React.ReactNode
    legend?: FrameLegendMode
    editCountries?: FrameEditCountriesMode
    /** How the chart presents itself beyond the data; see ChartPresentation */
    presentation?: ChartPresentation
    /**
     * Over the plot's top-left corner, e.g. a sentence or a control. The
     * chart's labels keep clear of it.
     */
    plotOverlay?: React.ReactNode
    /**
     * Narrow charts: a "Configure" button (opening the controls), at the end of
     * the row above the plot in every view
     */
    settingsControl?: React.ReactNode
    /** Anything else positioned absolutely over the chart area, unmeasured */
    chartAreaOverlay?: React.ReactNode
    className?: string
    /**
     * The entity hovered in the chart or the legend, for a caller that
     * shares it, e.g. with names in a slide's text; kept here when left out
     */
    hoveredEntity?: string | null
    onHoverEntity?: (entity: string | null) => void
}

const WORLD_LEGEND_ENTRY: LegendEntry = {
    key: WORLD_ENTITY_NAME,
    color: WORLD_COLOR,
}

/**
 * The chart card: a Frame holding the header, the legend and "Edit
 * countries" where the chart's width puts them, the chart itself and the
 * footer. Every variant draws its chart with this; they differ in what they
 * put around and into it.
 */

/**
 * A click on the chart's title scrolls the chart's frame into view: centred
 * on the screen when it fits, else with its top at the screen's top
 */
function scrollFrameIntoViewOnTitleClick(
    event: React.MouseEvent<HTMLElement>
): void {
    if (!(event.target instanceof Element)) return
    if (!event.target.closest(".chart-header__title")) return
    const frame = event.currentTarget.closest(".frame")
    if (!frame) return
    const rect = frame.getBoundingClientRect()
    const viewportHeight = window.innerHeight
    const offset =
        rect.height <= viewportHeight ? (viewportHeight - rect.height) / 2 : 0
    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches
    window.scrollTo({
        top: window.scrollY + rect.top - offset,
        behavior: reduceMotion ? "auto" : "smooth",
    })
}

export function IncomeDistributionFrame({
    metadata,
    yearData,
    chartState,
    onSetPovertyLine,
    onSelectedCountriesChange,
    canClearPovertyLine,
    isLoading,
    isNarrow,
    header,
    footer,
    legend = "auto",
    editCountries = "auto",
    presentation,
    plotOverlay,
    chartAreaOverlay,
    settingsControl,
    className,
    hoveredEntity: controlledHoveredEntity,
    onHoverEntity,
}: IncomeDistributionFrameProps): React.ReactElement {
    const { view, selectedCountries, povertyLine, timeInterval, currency } =
        chartState

    const [ownHoveredEntity, setOwnHoveredEntity] = useState<string | null>(
        null
    )
    const hoveredEntity =
        controlledHoveredEntity !== undefined
            ? controlledHoveredEntity
            : ownHoveredEntity
    const setHoveredEntity = onHoverEntity ?? setOwnHoveredEntity
    // Compare-countries view: every country under the chart's pointer, all
    // highlighted in the legend as in the chart
    const [countriesAtPointer, setCountriesAtPointer] = useState<string[]>([])
    // The legend's squares at the strength of Grapher's areas, in both views
    // (the countries' areas are lighter, but their outlines are at full
    // strength, so the squares sit between the two)
    const legendSwatchOpacity = GRAPHER_AREA_OPACITY_DEFAULT
    const legendHighlightedKeys = useMemo(
        () =>
            countriesAtPointer.length > 0
                ? new Set(countriesAtPointer)
                : undefined,
        [countriesAtPointer]
    )
    // Kept here, as "Edit countries" moves between the legend and a button
    // over the plot when the selection empties or fills; the list stays open
    // across the move (e.g. after "Clear selection")
    const [isEditCountriesOpen, setIsEditCountriesOpen] = useState(false)

    // What floats over the plot, measured so the chart's labels keep clear
    const [chartArea, setChartArea] = useState<HTMLDivElement | null>(null)
    const [editCountriesNode, setEditCountriesNode] =
        useState<HTMLDivElement | null>(null)
    const [overlayLegendNode, setOverlayLegendNode] =
        useState<HTMLDivElement | null>(null)
    const [plotOverlayNode, setPlotOverlayNode] =
        useState<HTMLDivElement | null>(null)
    // Narrow charts: the buttons move up beside the subtitle's last line when
    // they fit there
    const [headerNode, setHeaderNode] = useState<HTMLDivElement | null>(null)
    const [toolbarNode, setToolbarNode] = useState<HTMLDivElement | null>(null)
    const toolbarPull = useToolbarBesideSubtitle(headerNode, toolbarNode)
    const editCountriesBox = useBoxWithin(chartArea, editCountriesNode)
    const overlayLegendBox = useBoxWithin(chartArea, overlayLegendNode)
    const plotOverlayBox = useBoxWithin(chartArea, plotOverlayNode)
    const chartObstacles = useMemo(() => {
        const boxes = [editCountriesBox, plotOverlayBox].filter(R.isDefined)
        return boxes.length > 0 ? boxes : undefined
    }, [editCountriesBox, plotOverlayBox])

    const year = yearData.year

    const model = useMemo(
        () =>
            buildChartModel({
                year: yearData,
                view,
                selectedCountries,
            }),
        [yearData, view, selectedCountries]
    )

    // The global view always draws the World line along the top of the
    // stack (unless a walkthrough outlines it in its own colour), so it gets
    // a legend entry; with a poverty line, every view lists World's share
    const drawsWorldLine = view === "global" && !presentation?.outlineTotal
    const legendEntries = useMemo<LegendEntry[]>(
        () =>
            povertyLine !== null || drawsWorldLine
                ? [...model.legend, WORLD_LEGEND_ENTRY]
                : model.legend,
        [model.legend, povertyLine, drawsWorldLine]
    )

    // Shares and counts are taken against the amount the reader sees, not
    // the exact drag position (see sharesBelowDisplayedLine)
    const sharesBelowLine = useMemo(
        () =>
            povertyLine !== null
                ? sharesBelowDisplayedLine(
                      yearData,
                      povertyLine,
                      currency,
                      timeInterval,
                      legendEntries.map((entry) => entry.key)
                  )
                : undefined,
        [yearData, povertyLine, currency, timeInterval, legendEntries]
    )
    // With a line set, the legend's heading switches its bars between the
    // share of population below the line and the number of people. Only the
    // bars change, not the plot, so it isn't kept in the URL
    const [legendMeasure, setLegendMeasure] = useState<LegendMeasure>("share")
    const peopleBelowLine = useMemo(
        () =>
            povertyLine !== null && legendMeasure === "people"
                ? peopleBelowDisplayedLine(
                      yearData,
                      povertyLine,
                      currency,
                      timeInterval,
                      legendEntries.map((entry) => entry.key)
                  )
                : undefined,
        [
            yearData,
            povertyLine,
            currency,
            timeInterval,
            legendMeasure,
            legendEntries,
        ]
    )

    // Only the exact international line, as picked from the control, counts
    // as International; a line dragged or clicked to about $3 stays Custom
    const isInternationalPovertyLine = povertyLine === INT_POVERTY_LINE
    const clearPovertyLine = useCallback(
        () => onSetPovertyLine(null),
        [onSetPovertyLine]
    )

    const hasNoCountries = view === "countries" && model.series.length === 0
    const onClearPovertyLine = canClearPovertyLine
        ? clearPovertyLine
        : undefined

    // The swatch legend leaves the line out of the legend altogether
    const legendPovertyLine = legend === "swatches" ? null : povertyLine
    // The swatch legend lists what's drawn: World only for its line
    const drawnLegendEntries = drawsWorldLine
        ? [...model.legend, WORLD_LEGEND_ENTRY]
        : model.legend
    const shownLegendEntries =
        legend === "swatches" ? drawnLegendEntries : legendEntries
    const {
        showOverlayLegend,
        showInlineLegend,
        showSheetLegend,
        showEditCountries,
        showOverlayEditCountries,
        showLegendEditCountries,
        showToolbar: showLayoutToolbar,
    } = resolveFrameLayout({
        legend,
        editCountries,
        view,
        isNarrow,
        hasNoCountries,
        hasPovertyLine: povertyLine !== null,
    })
    // The settings button (narrow charts) always sits in the row above the
    // plot, in every view, so it doesn't move as the view changes
    const showToolbar = showLayoutToolbar || !!settingsControl
    // Leaving the countries view takes "Edit countries" away; coming back
    // shouldn't reopen its list
    if (!showEditCountries && isEditCountriesOpen) setIsEditCountriesOpen(false)

    const removeCountry = (name: string): void =>
        onSelectedCountriesChange(
            selectedCountries.filter((country) => country !== name)
        )

    const welfareTypeOf = welfareTypeLookup(yearData)
    const editCountriesControl = (
        appearance: "button" | "link"
    ): React.ReactElement => (
        <CountryMultiSelect
            availableCountries={yearData.selectableNames}
            selectedCountries={selectedCountries}
            onChange={onSelectedCountriesChange}
            welfareTypeOf={welfareTypeOf}
            isNarrow={isNarrow}
            appearance={appearance}
            isOpen={isEditCountriesOpen}
            onOpenChange={setIsEditCountriesOpen}
        />
    )

    // Countries view: which of the countries drawn report income and which
    // consumption, in place of the note's general sentence on the two
    const welfareSentence =
        view === "countries"
            ? welfareTypeSentence(
                  model.series.map((series) => series.key),
                  welfareTypeOf
              )
            : undefined
    const hasFadedTails =
        view === "countries" &&
        model.series.some((series) => series.fades?.left || series.fades?.right)
    const noteSegments = chartNoteSegments(
        currency,
        year,
        isInternationalPovertyLine,
        welfareSentence,
        hasFadedTails
    )
    // A plain string unless a term needs its details-on-demand span
    const note = noteSegments.every(
        (segment) => typeof segment === "string"
    ) ? (
        noteSegments.join("")
    ) : (
        <NoteWithDods segments={noteSegments} />
    )

    const inlineLegend = (
        <IncomeDistributionLegend
            // Swatches while the card shows the shares
            entries={showSheetLegend ? drawnLegendEntries : shownLegendEntries}
            hasWorldLine={drawsWorldLine}
            hoveredEntity={hoveredEntity}
            highlightedKeys={legendHighlightedKeys}
            swatchOpacity={legendSwatchOpacity}
            onHoverEntity={setHoveredEntity}
            sharesBelowLine={sharesBelowLine}
            measure={legendMeasure}
            onMeasureChange={setLegendMeasure}
            peopleBelowLine={peopleBelowLine}
            povertyLine={showSheetLegend ? null : legendPovertyLine}
            currency={currency}
            timeInterval={timeInterval}
            onClearPovertyLine={onClearPovertyLine}
            isNarrow={isNarrow}
        />
    )

    return (
        <BespokeMetadataProvider metadata={metadata.bespokeMetadata}>
            <Frame
                className={cx("income-distribution-captioned-chart", className)}
            >
                {/* Clicking the title brings the whole chart into view */}
                <div
                    ref={setHeaderNode}
                    className={cx(
                        "income-distribution-captioned-chart__header",
                        {
                            "income-distribution-captioned-chart__header--with-toolbar":
                                showToolbar,
                        }
                    )}
                    onClick={scrollFrameIntoViewOnTitleClick}
                >
                    {header}
                </div>
                {showToolbar && (
                    <div
                        ref={setToolbarNode}
                        className="income-distribution-captioned-chart__toolbar"
                        style={
                            toolbarPull > 0
                                ? { marginTop: -toolbarPull }
                                : undefined
                        }
                    >
                        {/* "Edit countries" only where the layout puts it in
                            this row (narrow charts); wider ones have it in
                            the legend, with only the settings button here */}
                        {(showLayoutToolbar || settingsControl) && (
                            <div className="income-distribution-captioned-chart__toolbar-actions">
                                {showLayoutToolbar &&
                                    editCountriesControl("button")}
                                {settingsControl}
                            </div>
                        )}
                    </div>
                )}
                <div
                    ref={setChartArea}
                    className="income-distribution-captioned-chart__chart-area"
                >
                    {isLoading && <Spinner />}
                    {plotOverlay && (
                        <div
                            ref={setPlotOverlayNode}
                            className="income-distribution-captioned-chart__plot-overlay"
                        >
                            {plotOverlay}
                        </div>
                    )}
                    {(showOverlayEditCountries || showOverlayLegend) && (
                        <div
                            className={cx(
                                "income-distribution-captioned-chart__overlays",
                                {
                                    "income-distribution-captioned-chart__overlays--with-button":
                                        showOverlayEditCountries,
                                }
                            )}
                        >
                            {showOverlayEditCountries && (
                                <div ref={setEditCountriesNode}>
                                    {editCountriesControl("button")}
                                </div>
                            )}
                            {showOverlayLegend && (
                                <div ref={setOverlayLegendNode}>
                                    <IncomeDistributionLegend
                                        layout="overlay"
                                        entries={shownLegendEntries}
                                        onRemoveEntry={
                                            showLegendEditCountries
                                                ? removeCountry
                                                : undefined
                                        }
                                        hasWorldLine={drawsWorldLine}
                                        hoveredEntity={hoveredEntity}
                                        highlightedKeys={legendHighlightedKeys}
                                        swatchOpacity={legendSwatchOpacity}
                                        onHoverEntity={setHoveredEntity}
                                        sharesBelowLine={sharesBelowLine}
                                        measure={legendMeasure}
                                        onMeasureChange={setLegendMeasure}
                                        peopleBelowLine={peopleBelowLine}
                                        povertyLine={legendPovertyLine}
                                        currency={currency}
                                        timeInterval={timeInterval}
                                        onClearPovertyLine={onClearPovertyLine}
                                        footer={
                                            showLegendEditCountries
                                                ? editCountriesControl("link")
                                                : undefined
                                        }
                                    />
                                </div>
                            )}
                        </div>
                    )}
                    {hasNoCountries ? (
                        <div className="income-distribution__no-data">
                            {editCountries === "hidden"
                                ? "No data for the selected countries."
                                : "Use “Edit countries” to pick a country and see its income distribution."}
                        </div>
                    ) : (
                        <IncomeDistributionChart
                            model={model}
                            yearData={yearData}
                            year={year}
                            currency={currency}
                            timeInterval={timeInterval}
                            povertyLine={povertyLine}
                            isInternationalPovertyLine={
                                isInternationalPovertyLine
                            }
                            onSetPovertyLine={onSetPovertyLine}
                            onClearPovertyLine={onClearPovertyLine}
                            hoveredEntity={hoveredEntity}
                            onHoverEntity={setHoveredEntity}
                            onCountriesAtPointerChange={setCountriesAtPointer}
                            isNarrow={isNarrow}
                            obstacles={chartObstacles}
                            legendBox={overlayLegendBox}
                            {...presentation}
                        />
                    )}
                    {chartAreaOverlay}
                </div>
                {showInlineLegend && (
                    <div className="income-distribution-captioned-chart__legend-below">
                        {inlineLegend}
                    </div>
                )}
                {/* After the chart area, so it can stick to the bottom of
                    the screen while the chart is in view */}
                {showSheetLegend && (
                    <div className="income-distribution-captioned-chart__sheet">
                        <IncomeDistributionLegend
                            layout="sheet"
                            entries={legendEntries}
                            hoveredEntity={hoveredEntity}
                            highlightedKeys={legendHighlightedKeys}
                            swatchOpacity={legendSwatchOpacity}
                            onHoverEntity={setHoveredEntity}
                            sharesBelowLine={sharesBelowLine}
                            measure={legendMeasure}
                            onMeasureChange={setLegendMeasure}
                            peopleBelowLine={peopleBelowLine}
                            povertyLine={povertyLine}
                            currency={currency}
                            timeInterval={timeInterval}
                            onClearPovertyLine={onClearPovertyLine}
                        />
                    </div>
                )}
                {footer ?? <ChartFooter source={metadata.source} note={note} />}
            </Frame>
        </BespokeMetadataProvider>
    )
}
