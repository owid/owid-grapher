import { useEffect, useMemo, useState } from "react"
import cx from "clsx"
import * as R from "remeda"
import { QueryClientProvider } from "@tanstack/react-query"
import { NuqsAdapter } from "nuqs/adapters/react"
import { parseAsInteger, parseAsStringEnum } from "nuqs"

import type { BespokeVariantProps } from "owid-bespoke-types"

import { Frame } from "../../../../components/Frame/Frame.js"
import { ChartHeader } from "../../../../components/ChartHeader/ChartHeader.js"
import { ChartFooter } from "../../../../components/ChartFooter/ChartFooter.js"
import { ChartSkeleton } from "../../../../components/ChartSkeleton/ChartSkeleton.js"
import { ChartError } from "../../../../components/ChartError/ChartError.js"
import { ResponsiveContainer } from "../../../../components/ResponsiveContainer/ResponsiveContainer.js"
import { BespokeMetadataProvider } from "../../../../components/MetadataModal/BespokeMetadataContext.js"
import { useUrlState } from "../../../../hooks/useUrlState.js"
import { useContainerWidth } from "../../../../hooks/useContainerWidth.js"

import { ColorByDropdown } from "../components/ColorByDropdown.js"
import { ComputeChart } from "../components/ComputeChart.js"
import { getAxisTitleWidth } from "../core/plotLayout.js"
import { Legend } from "../components/Legend.js"
import {
    canSubtitleKeyColors,
    ColorKeySubtitle,
} from "../components/ColorKeySubtitle.js"
import { TimeRangeSlider } from "../../../../components/TimeSlider/TimeRangeSlider.js"
import {
    getYScaleSwitchWidth,
    YScaleSwitch,
} from "../components/YScaleSwitch.js"
import {
    AiModel,
    COLOR_BY_OPTIONS,
    ColorBy,
    Y_SCALE_TYPES,
} from "../core/constants.js"
import { COLOR_SCHEMES } from "../core/colorSchemes.js"
import { ChartData, queryClient, useChartData } from "../core/data.js"
import { DEFAULT_SUBTITLES } from "../core/text.js"
import {
    getInitialYearRange,
    getTimeDomain,
    getYearExtent,
} from "../core/timeDomain.js"
import type { AiTrainingComputeConfig } from "../index.js"

/** The buttons that focus a color group, which toggle it themselves */
const FOCUS_TOGGLE_SELECTOR = ".compute-legend__item, .color-key-phrase--button"

/** Least space between the axis title and the scale switch on its line */
const Y_SCALE_SWITCH_MIN_GAP = 16

export function ScatterVariant({
    config,
    urls,
}: BespokeVariantProps<AiTrainingComputeConfig>): React.ReactElement {
    return (
        <NuqsAdapter>
            <QueryClientProvider client={queryClient}>
                <FetchingScatterVariant
                    config={config}
                    feedUrl={urls.metadataUrl}
                />
            </QueryClientProvider>
        </NuqsAdapter>
    )
}

function FetchingScatterVariant({
    config,
    feedUrl,
}: {
    config: AiTrainingComputeConfig
    feedUrl: string
}): React.ReactElement {
    const { data, status } = useChartData(feedUrl)
    if (status === "pending")
        return <ChartSkeleton className="ai-training-compute-box" />
    if (status === "error" || !data)
        return <ChartError className="ai-training-compute-box" />
    return <CaptionedScatterVariant config={config} data={data} />
}

function CaptionedScatterVariant({
    config,
    data,
}: {
    config: AiTrainingComputeConfig
    data: ChartData
}): React.ReactElement {
    // Shared in the URL on pages that sync it, such as featured viz pages
    const [colorBy, setColorBy] = useUrlState({
        key: "color",
        parser: parseAsStringEnum([...COLOR_BY_OPTIONS]),
        defaultValue: config.colorBy,
    })
    const [yScaleType, setYScaleType] = useUrlState({
        key: "yScale",
        parser: parseAsStringEnum([...Y_SCALE_TYPES]),
        defaultValue: config.yScale,
    })
    // A focused legend group belongs to one color
    const [focus, setFocus] = useState<{ colorBy: ColorBy; group: string }>()
    const focusedGroup = focus?.colorBy === colorBy ? focus.group : undefined

    // A click anywhere else on the page clears the focus
    useEffect(() => {
        if (!focus) return
        const onDocumentClick = (event: MouseEvent): void => {
            // The target is retargeted to the Shadow DOM host by the time the
            // event reaches the document, so look along its path instead
            const isOnToggle = event
                .composedPath()
                .some(
                    (node) =>
                        node instanceof Element &&
                        node.matches(FOCUS_TOGGLE_SELECTOR)
                )
            if (!isOnToggle) setFocus(undefined)
        }
        document.addEventListener("click", onDocumentClick)
        return () => document.removeEventListener("click", onDocumentClick)
    }, [focus])

    const labeledModels = useMemo(() => {
        const names =
            yScaleType === "linear"
                ? `${config.labeledModels},${config.linearLabeledModels}`
                : config.labeledModels
        return R.unique(
            names
                .split(",")
                .map((name) => name.trim())
                .filter(Boolean)
        )
    }, [config.labeledModels, config.linearLabeledModels, yScaleType])
    // The timeline runs over the data's years; the configured start and
    // end years only set where it starts
    const yearExtent = useMemo(() => getYearExtent(data.models), [data.models])
    const years = useMemo(
        () => R.range(yearExtent[0], yearExtent[1] + 1),
        [yearExtent]
    )
    const initialRange = getInitialYearRange(yearExtent, {
        startYear: config.startYear,
        endYear: config.endYear,
    })
    const [startYear, setStartYear] = useUrlState({
        key: "start",
        parser: parseAsInteger,
        defaultValue: initialRange[0],
    })
    const [endYear, setEndYear] = useUrlState({
        key: "end",
        parser: parseAsInteger,
        defaultValue: initialRange[1],
    })
    const yearRange = getInitialYearRange(yearExtent, { startYear, endYear })
    const xDomain = useMemo(
        () => getTimeDomain(yearRange),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [yearRange[0], yearRange[1]]
    )
    const counts = useMemo(
        () => countGroups(data.models, colorBy, xDomain),
        [data.models, colorBy, xDomain]
    )

    const { ref: chartAreaRef, width: chartAreaWidth } = useContainerWidth()

    // Without the dropdown, the scale switch sits on the axis title's line,
    // as long as it keeps clear of the title. Measured against the longer log
    // title, so switching the scale doesn't move the switch
    const isYScaleSwitchInline =
        config.hideColorBy &&
        !config.hideYScaleToggle &&
        chartAreaWidth > 0 &&
        getAxisTitleWidth(true) +
            Y_SCALE_SWITCH_MIN_GAP +
            getYScaleSwitchWidth() <=
            chartAreaWidth
    const showControls =
        (!config.hideColorBy || !config.hideYScaleToggle) &&
        !isYScaleSwitchInline
    const yScaleSwitch = (
        <YScaleSwitch yScaleType={yScaleType} onChange={setYScaleType} />
    )

    // A subtitle that names each color has those words in their colors.
    // Without the dropdown it also stands in for the legend, its words
    // focusing their dots as the legend's entries do
    const subtitle = config.subtitle ?? DEFAULT_SUBTITLES[colorBy]
    const subtitleKeysColors = canSubtitleKeyColors(subtitle, colorBy)
    const isSubtitleTheLegend = subtitleKeysColors && config.hideColorBy
    const onFocusChange = (group: string | undefined): void =>
        setFocus(group ? { colorBy, group } : undefined)

    return (
        <BespokeMetadataProvider metadata={data.metadata}>
            <Frame className="ai-training-compute">
                <ChartHeader
                    title={config.title}
                    subtitle={
                        subtitleKeysColors ? (
                            <ColorKeySubtitle
                                subtitle={subtitle}
                                colorBy={colorBy}
                                focusedGroup={focusedGroup}
                                onFocusChange={
                                    isSubtitleTheLegend
                                        ? onFocusChange
                                        : undefined
                                }
                            />
                        ) : (
                            subtitle
                        )
                    }
                />
                {showControls && (
                    <div
                        className={cx("ai-training-compute__controls", {
                            "ai-training-compute__controls--y-scale-only":
                                config.hideColorBy,
                        })}
                    >
                        {!config.hideColorBy && (
                            <ColorByDropdown
                                colorBy={colorBy}
                                onChange={setColorBy}
                            />
                        )}
                        {!config.hideYScaleToggle && yScaleSwitch}
                    </div>
                )}
                {!isSubtitleTheLegend && (
                    <Legend
                        colorBy={colorBy}
                        counts={counts}
                        focusedGroup={focusedGroup}
                        onFocusChange={onFocusChange}
                    />
                )}
                <div
                    ref={chartAreaRef}
                    className={cx("ai-training-compute__chart-area", {
                        "ai-training-compute__chart-area--aspect-ratio":
                            config.aspectRatio,
                    })}
                    style={
                        config.aspectRatio
                            ? { aspectRatio: config.aspectRatio }
                            : undefined
                    }
                >
                    {isYScaleSwitchInline && (
                        <div className="ai-training-compute__inline-y-scale">
                            {yScaleSwitch}
                        </div>
                    )}
                    <ResponsiveContainer>
                        {({ width, height }) => (
                            <ComputeChart
                                width={width}
                                height={height}
                                models={data.models}
                                colorBy={colorBy}
                                yScaleType={yScaleType}
                                xDomain={xDomain}
                                yBounds={{
                                    min: config.yAxisMin,
                                    max: config.yAxisMax,
                                }}
                                showUncertainty={config.showUncertainty}
                                labeledModels={labeledModels}
                                focusedGroup={focusedGroup}
                            />
                        )}
                    </ResponsiveContainer>
                </div>
                {!config.hideTimeline && (
                    <TimeRangeSlider
                        className="compute-timeline"
                        times={years}
                        selectedTimeRange={yearRange}
                        onChange={([start, end]) => {
                            setStartYear(start)
                            setEndYear(end)
                        }}
                    />
                )}
                <ChartFooter note={config.note} />
            </Frame>
        </BespokeMetadataProvider>
    )
}

/** Models per color group within the time axis, for the legend */
function countGroups(
    models: AiModel[],
    colorBy: ColorBy,
    [start, end]: [number, number]
): ReadonlyMap<string, number> {
    const groupOf = COLOR_SCHEMES[colorBy].groupOf
    const inView = models.filter((m) => m.year >= start && m.year <= end)
    return new Map(
        Object.entries(
            R.countBy(
                inView.filter((m) => groupOf(m)),
                (m) => groupOf(m) ?? ""
            )
        )
    )
}
