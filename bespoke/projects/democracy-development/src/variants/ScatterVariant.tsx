import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { QueryClientProvider } from "@tanstack/react-query"
import { NuqsAdapter } from "nuqs/adapters/react"
import {
    parseAsArrayOf,
    parseAsBoolean,
    parseAsInteger,
    parseAsString,
    parseAsStringEnum,
} from "nuqs"

import type { BespokeVariantProps } from "owid-bespoke-types"

import { Frame } from "../../../../components/Frame/Frame.js"
import {
    Controls,
    ControlsRow,
} from "../../../../components/Controls/Controls.js"
import { ChartHeader } from "../../../../components/ChartHeader/ChartHeader.js"
import { ChartFooter } from "../../../../components/ChartFooter/ChartFooter.js"
import { ChartSkeleton } from "../../../../components/ChartSkeleton/ChartSkeleton.js"
import { ChartError } from "../../../../components/ChartError/ChartError.js"
import { BespokeMetadataProvider } from "../../../../components/MetadataModal/BespokeMetadataContext.js"
import { useUrlState } from "../../../../hooks/useUrlState.js"
import { useContainerWidth } from "../../../../hooks/useContainerWidth.js"

import type { DemocracyDevelopmentConfig } from "../index.js"
import { Feed, queryClient, useFeed } from "../core/feed.js"
import { sourceLine } from "../core/sources.js"
import { facetLayout } from "../core/layout.js"
import { maxPopulation, selectedIds } from "../core/points.js"
import { EntityId, INDEX_KEYS, IndexKey, OUTCOME_KEYS } from "../core/types.js"
import {
    chartTitle,
    SMALL_COUNTRIES_NOTE,
    TOLERANCE_NOTE,
    X_VARS,
} from "../core/constants.js"
import { IndexDropdown } from "../components/IndexDropdown.js"
import { DodText } from "../components/DodText.js"
import { CountryPicker } from "../components/CountryPicker.js"
import { SettingsMenu } from "../components/SettingsMenu.js"
import { Legend } from "../components/Legend.js"
import { Timeline } from "../components/Timeline.js"
import { Tooltip } from "../components/Tooltip.js"
import {
    AnimationRange,
    HoverContext,
    ScatterPanel,
} from "../components/ScatterPanel.js"

export function ScatterVariant({
    config,
    urls,
}: BespokeVariantProps<DemocracyDevelopmentConfig>): React.ReactElement {
    return (
        <NuqsAdapter>
            <QueryClientProvider client={queryClient}>
                <FetchingScatterVariant config={config} urls={urls} />
            </QueryClientProvider>
        </NuqsAdapter>
    )
}

function FetchingScatterVariant({
    config,
    urls,
}: BespokeVariantProps<DemocracyDevelopmentConfig>): React.ReactElement {
    const { data: feed, status } = useFeed(urls)
    if (status === "pending")
        return <ChartSkeleton className="democracy-development-chart-box" />
    if (status === "error" || !feed)
        return <ChartError className="democracy-development-chart-box" />
    return <CaptionedScatterVariant feed={feed} config={config} />
}

/** Grapher's adaptive play speed: 4000 ms in total, clamped to 100-200 ms per year */
function msPerTick(nYears: number): number {
    return Math.min(200, Math.max(100, 4000 / Math.max(1, nYears)))
}

/** The comma-separated `countries` config as a list of names */
function parseCountries(value: string | undefined): string[] {
    return (value ?? "")
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean)
}

function CaptionedScatterVariant({
    feed,
    config,
}: {
    feed: Feed
    config: DemocracyDevelopmentConfig
}): React.ReactElement {
    // ---- Shareable state: the index, the year, the selection and the two settings ----
    const [xKey, setXKey] = useUrlState({
        key: "democracyIndex",
        parser: parseAsStringEnum<IndexKey>([...INDEX_KEYS]),
        defaultValue: config.index,
    })
    const [yearParam, setYearParam] = useUrlState({
        key: "democracyYear",
        parser: parseAsInteger,
        defaultValue: config.year ?? 0, // 0 = the latest well-covered year
    })
    const [countries, setCountries] = useUrlState<string[]>({
        key: "democracyCountries",
        parser: parseAsArrayOf(parseAsString),
        defaultValue: parseCountries(config.countries),
    })
    const [sizeByPopulation, setSizeByPopulation] = useUrlState({
        key: "democracyBubbles",
        parser: parseAsBoolean,
        defaultValue: config.sizeByPopulation ?? false,
    })
    const [showSmallCountries, setShowSmallCountries] = useUrlState({
        key: "democracySmallCountries",
        parser: parseAsBoolean,
        defaultValue: config.showSmallCountries ?? false,
    })

    // ---- Transient state ----
    const [hovered, setHovered] = useState<{
        eid: EntityId
        context: HoverContext
    } | null>(null)
    const [hoverContinent, setHoverContinent] = useState<string | null>(null)
    const [mutedContinents, setMutedContinents] = useState<ReadonlySet<string>>(
        () => new Set()
    )
    const [animation, setAnimation] = useState<AnimationRange | null>(null)

    // ---- Derived ----
    const years = useMemo(() => feed.yearsWithData(xKey), [feed, xKey])
    const year = useMemo(() => {
        if (yearParam && years.includes(yearParam)) return yearParam
        // A year the new index doesn't cover (Freedom House starts in 2002): the nearest one it does
        if (yearParam)
            return years.reduce((a, b) =>
                Math.abs(b - yearParam) < Math.abs(a - yearParam) ? b : a
            )
        return feed.defaultYear(xKey)
    }, [feed, xKey, yearParam, years])
    const selected = useMemo(
        () => selectedIds(feed, countries),
        [feed, countries]
    )
    const filters = useMemo(
        () => ({ mutedContinents, showSmallCountries }),
        [mutedContinents, showSmallCountries]
    )
    const maxPop = useMemo(
        () =>
            sizeByPopulation
                ? maxPopulation(feed, year, showSmallCountries)
                : 0,
        [feed, year, sizeByPopulation, showSmallCountries]
    )
    const x = X_VARS[xKey]

    const setYear = useCallback(
        (y: number) => {
            if (years.includes(y)) setYearParam(y)
        },
        [years, setYearParam]
    )
    const setSelected = useCallback(
        (ids: Set<EntityId>) =>
            setCountries([...ids].map((eid) => feed.entities[eid]).sort()),
        [feed, setCountries]
    )
    const toggleEntity = useCallback(
        (eid: EntityId) => {
            const next = new Set(selected)
            if (next.has(eid)) next.delete(eid)
            else next.add(eid)
            setSelected(next)
        },
        [selected, setSelected]
    )
    const onHover = useCallback(
        (eid: EntityId | null, context?: HoverContext) => {
            setHovered(eid === null || !context ? null : { eid, context })
        },
        []
    )

    // ---- Play: step through the years; the axes hold the whole range until play stops ----
    // The interval reads the year through a ref, so it isn't restarted on every tick
    const yearRef = useRef(year)
    useEffect(() => {
        yearRef.current = year
    }, [year])
    const stopPlaying = useCallback(() => setAnimation(null), [])
    const togglePlay = useCallback(() => {
        if (animation) {
            stopPlaying()
            return
        }
        const last = years[years.length - 1]
        const start = year === last ? years[0] : year
        if (start !== year) setYearParam(start)
        setAnimation({ start, end: last })
    }, [animation, stopPlaying, years, year, setYearParam])
    useEffect(() => {
        if (!animation) return
        const id = setInterval(() => {
            const i = years.indexOf(yearRef.current)
            if (i < 0 || i >= years.length - 1) {
                setAnimation(null)
                return
            }
            setYearParam(years[i + 1])
        }, msPerTick(years.length))
        return () => clearInterval(id)
    }, [animation, years, setYearParam])

    // A tooltip pinned to the bottom on touch goes away with a tap anywhere outside a plot.
    useEffect(() => {
        if (!hovered?.context.fixed) return
        const onTouch = (e: TouchEvent): void => {
            if (!e.composedPath().some((el) => el instanceof SVGSVGElement))
                setHovered(null)
        }
        document.addEventListener("touchstart", onTouch, { passive: true })
        return () => document.removeEventListener("touchstart", onTouch)
    }, [hovered])

    // In state rather than a ref, so the tooltip gets the element once it is mounted
    const { width: gridWidth, ref: gridRef } = useContainerWidth()
    const layout = facetLayout(gridWidth)
    const [panelLefts, setPanelLefts] = useState<Record<string, number>>({})
    const onPanelLeft = useCallback(
        (yKey: string, left: number) =>
            setPanelLefts((prev) =>
                prev[yKey] === left ? prev : { ...prev, [yKey]: left }
            ),
        []
    )
    const sharedLeft = Math.max(0, ...Object.values(panelLefts))
    const [frameElement, setFrameElement] = useState<HTMLDivElement | null>(
        null
    )

    // ---- Text ----
    const title = config.title ?? chartTitle(year)
    const subtitle = config.subtitle ?? (
        <>
            {x.subtitle.pre}
            <strong>
                <DodText text={x.subtitle.name} />
            </strong>
            {x.subtitle.post}
        </>
    )
    const note = [
        TOLERANCE_NOTE,
        showSmallCountries ? "" : SMALL_COUNTRIES_NOTE,
    ]
        .filter(Boolean)
        .join(" ")

    const toggleContinent = (continent: string): void => {
        const next = new Set(mutedContinents)
        if (next.has(continent)) next.delete(continent)
        else {
            next.add(continent)
            // Muting the last continent would empty the chart; it clears the legend instead
            if (next.size === feed.continents.length) next.clear()
        }
        setMutedContinents(next)
    }

    return (
        <div className="democracy-development">
            {!config.hideControls && (
                <Controls className="democracy-development-controls">
                    <ControlsRow>
                        <IndexDropdown value={xKey} onChange={setXKey} />
                        <CountryPicker
                            feed={feed}
                            xKey={xKey}
                            year={year}
                            showSmallCountries={showSmallCountries}
                            selected={selected}
                            onChange={setSelected}
                        />
                        <SettingsMenu
                            sizeByPopulation={sizeByPopulation}
                            showSmallCountries={showSmallCountries}
                            onSizeByPopulation={setSizeByPopulation}
                            onShowSmallCountries={setShowSmallCountries}
                        />
                    </ControlsRow>
                    <Timeline
                        years={years}
                        year={year}
                        isPlaying={animation !== null}
                        onChange={(y) => {
                            stopPlaying()
                            setYear(y)
                        }}
                        onTogglePlay={togglePlay}
                    />
                </Controls>
            )}
            <BespokeMetadataProvider metadata={feed.metadata}>
                {/* The tooltip keeps inside this box */}
                <div
                    ref={setFrameElement}
                    className="democracy-development__chart"
                >
                    <Frame className="democracy-development__frame">
                        <ChartHeader title={title} subtitle={subtitle} />
                        <Legend
                            continents={feed.continents}
                            muted={mutedContinents}
                            onHover={setHoverContinent}
                            onToggle={toggleContinent}
                            sizeByPopulation={sizeByPopulation}
                            maxPop={maxPop}
                        />
                        <div
                            ref={gridRef}
                            className="democracy-development-grid"
                            style={{
                                gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
                                gap: Math.round(layout.fontSize),
                            }}
                        >
                            {OUTCOME_KEYS.map((yKey) => (
                                <ScatterPanel
                                    key={yKey}
                                    feed={feed}
                                    xKey={xKey}
                                    yKey={yKey}
                                    year={year}
                                    years={years}
                                    animation={animation}
                                    filters={filters}
                                    selected={selected}
                                    hovered={hovered?.eid ?? null}
                                    // A hidden continent has no dots to bring forward
                                    hoverContinent={
                                        hoverContinent &&
                                        !mutedContinents.has(hoverContinent)
                                            ? hoverContinent
                                            : null
                                    }
                                    sizeByPopulation={sizeByPopulation}
                                    layout={layout}
                                    sharedLeft={sharedLeft}
                                    onLeft={onPanelLeft}
                                    maxPop={maxPop}
                                    onHover={onHover}
                                    onToggle={toggleEntity}
                                />
                            ))}
                        </div>
                        {/* Unlike Grapher's axis labels: as large and bold as the panel titles, so the shared axis reads as one of the chart's headings */}
                        <div
                            className="democracy-development-x-axis-label"
                            style={{ fontSize: layout.fontSize }}
                        >
                            {x.axisLabel}
                        </div>
                        <ChartFooter
                            note={note}
                            source={sourceLine(feed, xKey, sizeByPopulation)}
                        />
                        {hovered && (
                            <Tooltip
                                feed={feed}
                                eid={hovered.eid}
                                xKey={xKey}
                                year={year}
                                context={hovered.context}
                                sizeByPopulation={sizeByPopulation}
                                frame={frameElement}
                            />
                        )}
                    </Frame>
                </div>
            </BespokeMetadataProvider>
        </div>
    )
}
