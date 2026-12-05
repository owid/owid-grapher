import { useRef } from "react"
import cx from "clsx"
import { faArrowRightFromBracket } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import type { BespokeVariantProps } from "owid-bespoke-types"

import { useContainerWidth } from "../../../../hooks/useContainerWidth.js"
import { useMediaQuery } from "../../../../hooks/useMediaQuery.js"

import type { IncomeDistributionConfig } from "../index.js"
import { NARROW_BREAKPOINT } from "../core/constants.js"
import { WALKTHROUGHS } from "../core/walkthroughs.js"
import { useWalkthroughPlayback } from "../core/useWalkthroughPlayback.js"
import { useIncomeDistributionControlsProps } from "../components/IncomeDistributionControls.js"
import {
    FetchingIncomeDistributionVariant,
    hidesControls,
    ReaderFrame,
    useConfigureDrawerState,
    VariantControls,
    type CaptionedVariantProps,
} from "../components/VariantScaffold.js"
import {
    WalkthroughPills,
    WalkthroughRail,
} from "../components/WalkthroughRail.js"
import { SlideFrame } from "../components/SlideFrame.js"
import { useWalkthroughNavigation } from "../components/walkthroughInteractions.js"

/**
 * Above the site's md breakpoint ($md, 960px), the walkthroughs sit in a rail
 * left of the chart, as the page's grid switches its layout there too (the
 * "About this data" box below follows the chart's columns, see
 * bespokeComponentRegistry.ts)
 */
const SITE_MD_OR_SMALLER = "(max-width: 960px)"
/**
 * ...as long as the component is that wide: it is when it spans the page's
 * twelve columns (from ~900px, less a classic scrollbar), not when it's
 * placed narrower (eight columns are at most 845px)
 */
const RAIL_MIN_WIDTH = 880
/** The site's grid gap, also the gap after the rail (TutorialVariant.scss) */
const RAIL_GAP = 24

/**
 * The rail spans two of the twelve site-grid columns the component fills, so
 * the chart lines up with the page's col-start-4 blocks (TutorialVariant.scss)
 */
function railWidth(width: number): number {
    return (width - 11 * RAIL_GAP) / 6 + RAIL_GAP
}

export function TutorialVariant(
    props: BespokeVariantProps<IncomeDistributionConfig>
): React.ReactElement {
    return (
        <FetchingIncomeDistributionVariant
            {...props}
            captioned={CaptionedTutorialVariant}
        />
    )
}

function CaptionedTutorialVariant(
    props: CaptionedVariantProps
): React.ReactElement {
    const { config, state, metadata, yearData } = props
    const { width, node, ref } = useContainerWidth()
    const isSiteMdOrSmaller = useMediaQuery(SITE_MD_OR_SMALLER)
    const hasRail = !isSiteMdOrSmaller && width >= RAIL_MIN_WIDTH
    const columnWidth = hasRail ? width - railWidth(width) - RAIL_GAP : width
    const isNarrow = width > 0 && columnWidth < NARROW_BREAKPOINT
    const { chartState: readerState, setters } = state

    const chartRef = useRef<HTMLDivElement>(null)
    const {
        walkthrough,
        slide,
        slideNumber,
        progress,
        open,
        close,
        toggle,
        previous,
        next,
        swipeHandlers,
        isNudging,
    } = useWalkthroughNavigation({
        defaultWalkthroughId: config.walkthrough ?? "",
        node,
        chartRef,
    })
    const { chartState, slideSetters } = useWalkthroughPlayback({
        readerState,
        setters,
        walkthrough,
        slide,
        slideNumber,
        yearData,
    })

    const drawerState = useConfigureDrawerState()
    const controlsProps = useIncomeDistributionControlsProps({
        chartState: readerState,
        setters,
        currencies: state.currencies,
        suggestedCurrency: state.suggestedCurrency,
        isNarrow,
    })
    const slideControlsProps = useIncomeDistributionControlsProps({
        chartState,
        setters: slideSetters,
        currencies: state.currencies,
        suggestedCurrency: state.suggestedCurrency,
        isNarrow,
    })

    const hideControls = hidesControls(config)

    // Narrow charts: while a walkthrough plays, the way out of it, in front
    // of the pills (otherwise the controls are behind the chart's cog)
    const leadingButton = walkthrough && (
        <button
            type="button"
            className="income-distribution-exit-tutorial"
            onClick={close}
        >
            <FontAwesomeIcon
                icon={faArrowRightFromBracket}
                className="income-distribution-exit-tutorial__icon"
            />
            Exit tutorial &amp; explore
        </button>
    )

    return (
        <div
            ref={ref}
            className={cx(
                "income-distribution",
                "income-distribution-tutorial",
                {
                    "income-distribution--narrow": isNarrow,
                    "income-distribution-tutorial--with-rail": hasRail,
                    "income-distribution-tutorial--playing": !!walkthrough,
                }
            )}
        >
            {/* Nothing until the width is measured (here and in the chart
                below): whether there's a rail depends on it, and laying out
                without one first would draw the chart at the wrong size for
                a moment */}
            {width === 0 ? null : hasRail ? (
                <>
                    {!hideControls && (
                        // Kept in place while a walkthrough plays, so the
                        // chart doesn't jump up
                        <div
                            className="income-distribution-tutorial__controls"
                            inert={!!walkthrough}
                        >
                            <VariantControls
                                layout="card"
                                container={node}
                                controlsProps={controlsProps}
                            />
                        </div>
                    )}
                    <WalkthroughRail
                        walkthroughs={WALKTHROUGHS}
                        progress={progress}
                        yearData={yearData}
                        onToggle={toggle}
                    />
                </>
            ) : (
                <WalkthroughPills
                    walkthroughs={WALKTHROUGHS}
                    yearData={yearData}
                    progress={progress}
                    // Tapping the playing one leaves it playing: the "Exit
                    // tutorial" button in front of the pills is the way out
                    onSelect={open}
                    leading={leadingButton}
                />
            )}
            <div
                ref={chartRef}
                className="income-distribution-tutorial__chart"
                {...swipeHandlers}
            >
                {width === 0 ? null : walkthrough && slide ? (
                    <SlideFrame
                        walkthrough={walkthrough}
                        slide={slide}
                        slideNumber={slideNumber}
                        isNudging={isNudging}
                        metadata={metadata}
                        yearData={yearData}
                        chartState={chartState}
                        setters={slideSetters}
                        controlsProps={slideControlsProps}
                        isLoading={state.isLoading}
                        isNarrow={isNarrow}
                        onPrevious={previous}
                        onNext={next}
                        onClose={close}
                    />
                ) : (
                    <ReaderFrame
                        {...props}
                        isNarrow={isNarrow}
                        settingsControl={
                            !hasRail && !hideControls ? (
                                <VariantControls
                                    layout="drawer"
                                    container={node}
                                    controlsProps={controlsProps}
                                    drawerState={drawerState}
                                />
                            ) : undefined
                        }
                    />
                )}
            </div>
        </div>
    )
}
