import { useCallback, useMemo, useState } from "react"
import * as R from "remeda"

import {
    REGION_COLORS,
    WORLD_COLOR,
    WORLD_ENTITY_NAME,
} from "../core/constants.js"
import { assignCountryColors } from "../core/chartModel.js"
import type { IncomeDistributionMetadata } from "../core/data.js"
import type {
    ChartState,
    ChartStateSetters,
} from "../core/useIncomeDistributionState.js"
import {
    resolveSlideText,
    WALKTHROUGHS,
    type Walkthrough,
    type WalkthroughSlide,
} from "../core/walkthroughs.js"
import type { IncomeDistributionYear } from "../core/types.js"
import type { ChartAnnotation } from "../core/presentation.js"
import { welfareTypeLookup } from "../core/welfareType.js"
import {
    MeasuredInControl,
    PovertyLineControl,
    ViewControl,
    type IncomeDistributionControlsProps,
} from "./IncomeDistributionControls.js"
import { IncomeDistributionFrame } from "./IncomeDistributionFrame.js"
import { EntityHoverContext, RichText } from "./RichText.js"
import {
    SlideFooter,
    SlideHeader,
    SlideSideNav,
    type SlideHeaderPage,
} from "./Walkthrough.js"
import { CountryMultiSelect } from "./CountryMultiSelect.js"

/** The chart frame while a slide is showing */
export function SlideFrame({
    walkthrough,
    slide,
    slideNumber,
    metadata,
    yearData,
    chartState,
    setters,
    controlsProps,
    isNarrow,
    isNudging,
    onPrevious,
    onNext,
    onClose,
}: {
    walkthrough: Walkthrough
    slide: WalkthroughSlide
    slideNumber: number
    metadata: IncomeDistributionMetadata
    yearData: IncomeDistributionYear
    chartState: ChartState
    setters: ChartStateSetters
    controlsProps: IncomeDistributionControlsProps
    isNarrow: boolean
    isNudging: boolean
    onPrevious: () => void
    onNext: () => void
    onClose: () => void
}): React.ReactElement {
    // Shared by the chart, its legend and the names in the slide's text;
    // scoped to the current slide so advancing never leaves an old hover stuck
    const currentSlideKey = `${walkthrough.id}:${slideNumber}`
    const [hoverState, setHoverState] = useState<{
        slideKey: string
        entity: string | null
    }>({ slideKey: currentSlideKey, entity: null })
    const hoveredEntity =
        hoverState.slideKey === currentSlideKey ? hoverState.entity : null
    const setHoveredEntity = useCallback(
        (entity: string | null) =>
            setHoverState({ slideKey: currentSlideKey, entity }),
        [currentSlideKey]
    )

    const welfareTypeOf = useMemo(() => welfareTypeLookup(yearData), [yearData])

    // Names in the text take the colour of their curve or band
    const entityColors = useMemo(
        (): ReadonlyMap<string, string> =>
            chartState.view === "countries"
                ? assignCountryColors(chartState.selectedCountries)
                : new Map([
                      ...Object.entries(REGION_COLORS),
                      [WORLD_ENTITY_NAME, WORLD_COLOR],
                  ]),
        [chartState.view, chartState.selectedCountries]
    )

    const aside = slide.aside
        ? resolveSlideText(slide.aside, yearData)
        : undefined

    // Narrow charts have no room for text over the plot: annotations join
    // the aside under the header, and hints are left out
    const annotations = useMemo(
        (): ChartAnnotation[] =>
            (slide.annotations ?? []).map(({ text, ...placement }, i) => ({
                ...placement,
                key: String(i),
                content: (
                    <RichText
                        text={resolveSlideText(text, yearData)}
                        entityColors={entityColors}
                    />
                ),
            })),
        [slide.annotations, yearData, entityColors]
    )

    const controlFor = (someSlide: WalkthroughSlide): React.ReactNode => {
        if (someSlide.control === "measuredIn")
            return <MeasuredInControl {...controlsProps} hideLabel />
        if (someSlide.control === "view") {
            const viewControl = (
                <ViewControl {...controlsProps} hideLabel={isNarrow} />
            )
            // Narrow charts have no legend to pick countries from, so once
            // the reader switches to them, "Edit countries" joins the switch
            if (!isNarrow || chartState.view !== "countries") return viewControl
            return (
                <div className="income-distribution-tutorial-view-controls">
                    {viewControl}
                    <CountryMultiSelect
                        availableCountries={yearData.selectableNames}
                        selectedCountries={chartState.selectedCountries}
                        onChange={setters.setSelectedCountries}
                        welfareTypeOf={welfareTypeOf}
                        isNarrow
                    />
                </div>
            )
        }
        if (someSlide.control === "povertyLine")
            return (
                <PovertyLineControl {...controlsProps} hideLabel={isNarrow} />
            )
        // Narrow charts have no legend to put the link in
        if (someSlide.control === "editCountries" && isNarrow)
            return (
                <CountryMultiSelect
                    availableCountries={yearData.selectableNames}
                    selectedCountries={chartState.selectedCountries}
                    onChange={setters.setSelectedCountries}
                    welfareTypeOf={welfareTypeOf}
                    isNarrow
                />
            )
        return undefined
    }
    const control = controlFor(slide)

    // Wide charts stack every slide's header so the header keeps the height of
    // the tallest. Narrow charts fix the header's height in CSS (Walkthrough.scss),
    // so only the current slide is rendered (avoiding hidden interactive controls)
    const wideHeaderPages = useMemo(
        () =>
            WALKTHROUGHS.flatMap((someWalkthrough) =>
                someWalkthrough.slides.map((someSlide, i): SlideHeaderPage => ({
                    key: `${someWalkthrough.id}:${i + 1}`,
                    walkthroughTitle: someWalkthrough.title,
                    text: resolveSlideText(someSlide.text, yearData),
                    secondLine: someSlide.secondLine
                        ? resolveSlideText(someSlide.secondLine, yearData)
                        : undefined,
                }))
            ),
        [yearData]
    )
    const headerPages: SlideHeaderPage[] = isNarrow
        ? [
              {
                  key: currentSlideKey,
                  walkthroughTitle: walkthrough.title,
                  text: resolveSlideText(slide.text, yearData),
                  secondLine: slide.secondLine
                      ? resolveSlideText(slide.secondLine, yearData)
                      : undefined,
                  aside: narrowAside(slide, yearData),
                  controls: control,
              },
          ]
        : wideHeaderPages

    const navProps = {
        slide: slideNumber,
        slideCount: walkthrough.slides.length,
        onPrevious,
        onNext,
        onClose,
        isNudging,
    }

    return (
        <EntityHoverContext.Provider value={setHoveredEntity}>
            <IncomeDistributionFrame
                className="income-distribution-tutorial-frame"
                hoveredEntity={hoveredEntity}
                onHoverEntity={setHoveredEntity}
                metadata={metadata}
                yearData={yearData}
                chartState={chartState}
                onSetPovertyLine={setters.setPovertyLine}
                onSelectedCountriesChange={setters.setSelectedCountries}
                canClearPovertyLine={false}
                // Narrow charts have the control in the slide's header instead
                editCountries={
                    slide.control === "editCountries" && !isNarrow
                        ? "legend"
                        : "hidden"
                }
                // Narrow charts show no legend on the slides: it would sit above
                // the plot and push it down
                legend={isNarrow ? "hidden" : slide.legend}
                isNarrow={isNarrow}
                presentation={{
                    ...slide.emphasis,
                    // Without the legend, narrow charts name the curves
                    ...(isNarrow && slide.legend === "swatches"
                        ? { showSeriesLabels: true }
                        : {}),
                    annotations: isNarrow ? undefined : annotations,
                    isPovertyLineFixed: walkthrough.fixedPovertyLine,
                    isInteractive: false,
                }}
                header={
                    <SlideHeader
                        pages={headerPages}
                        currentKey={`${walkthrough.id}:${slideNumber}`}
                        entityColors={entityColors}
                        closeLabel={`Close “${walkthrough.title}”`}
                        onClose={onClose}
                    />
                }
                // Narrow charts keep the aside and the control in the header
                plotOverlay={
                    !isNarrow && (aside || control) ? (
                        <div className="income-distribution-tutorial-aside">
                            {aside && (
                                <p className="income-distribution-tutorial-aside__text">
                                    <RichText
                                        text={aside}
                                        entityColors={entityColors}
                                    />
                                </p>
                            )}
                            {control}
                        </div>
                    ) : undefined
                }
                chartAreaOverlay={
                    isNarrow ? <SlideSideNav {...navProps} /> : undefined
                }
                footer={<SlideFooter {...navProps} isNarrow={isNarrow} />}
            />
        </EntityHoverContext.Provider>
    )
}

/**
 * Narrow charts: what goes under a slide's header in place of the text over
 * the plot, its aside and its annotations
 */
function narrowAside(
    slide: WalkthroughSlide,
    data: IncomeDistributionYear
): string | undefined {
    const texts = [
        slide.aside,
        ...(slide.annotations ?? []).map((annotation) => annotation.text),
    ]
        .filter(R.isDefined)
        .map((text) => resolveSlideText(text, data))
    return texts.length > 0 ? texts.join(" ") : undefined
}
