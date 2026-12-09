import { useCallback, useMemo, useRef } from "react"
import cx from "clsx"

import { useContainerWidth } from "../../../../hooks/useContainerWidth.js"

import type { Feed } from "../core/feed.js"
import { panelPoints, PointFilters } from "../core/points.js"
import type {
    EntityId,
    IndexKey,
    OutcomeKey,
    PanelPoint,
} from "../core/types.js"
import {
    continentColor,
    FAINT_TICK_COLOR,
    INACTIVE_POINT_COLOR,
    PANEL_MARGIN,
    POINT_MAX_RADIUS,
    POINT_MIN_RADIUS,
    POINT_RADIUS,
    POINT_STROKE,
    POINT_STROKE_HOVER,
    SOLID_TICK_COLOR,
    TICK_COLOR,
    TICK_LABEL_COLOR,
    WEDGE_FILL,
    WEDGE_FILL_OPACITY,
    WEDGE_STROKE_OPACITY,
    wedgeLabels,
    X_VARS,
    Y_VARS,
} from "../core/constants.js"
import {
    Domain,
    domainExtent,
    grapherTicks,
    mergeAuthorDomain,
} from "../core/axis.js"
import type { WrappedLabel } from "../core/wedge.js"
import {
    WEDGE_LABEL_PAD,
    WEDGE_LABEL_WEIGHT,
    wrapIntoWedge,
    wrapToWidth,
} from "../core/wedge.js"

/** Where the pointer is, for the tooltip; `fixed` pins it to the bottom on touch */
export interface HoverContext {
    panel: OutcomeKey
    clientX: number
    clientY: number
    fixed: boolean
}

export interface AnimationRange {
    start: number
    end: number
}

interface ScatterPanelProps {
    feed: Feed
    xKey: IndexKey
    yKey: OutcomeKey
    year: number
    years: number[]
    /** While playing, the years the axis has to hold still for */
    animation: AnimationRange | null
    filters: PointFilters
    selected: ReadonlySet<EntityId>
    hovered: EntityId | null
    hoverContinent: string | null
    sizeByPopulation: boolean
    /** Size the empty corner to this year's points instead of the index's fixed size */
    dynamicTriangle: boolean
    maxPop: number
    onHover: (eid: EntityId | null, context?: HoverContext) => void
    onToggle: (eid: EntityId) => void
}

/**
 * The legs, as a share of the plot's width and height, of the largest triangle in the bottom-right
 * corner that no bubble enters, less a small gap, and capped so that it never takes over the plot.
 * A point at (dx, dy) from the corner lies inside legs a·W × a·H when dx/W + dy/H < a.
 */
export function largestEmptyCorner(
    points: { dx: number; dy: number; r: number }[],
    W: number,
    H: number,
    { gap = 4, max = 0.7 }: { gap?: number; max?: number } = {}
): number {
    if (W <= 0 || H <= 0) return 0
    let a = max
    for (const { dx, dy, r } of points) {
        // The bubble's edge nearest the hypotenuse
        const reach = dx / W + dy / H - (r + gap) * Math.hypot(1 / W, 1 / H)
        if (reach < a) a = reach
    }
    return Math.max(0, a)
}

/**
 * A wedge label set above its triangle, right-aligned with the plot, with a line from the label down
 * to the middle of the hypotenuse. A white halo keeps it legible over the dots it may cross.
 */
function OutsideWedgeLabel({
    label,
    right,
    bottom,
    aW,
    aH,
}: {
    label: WrappedLabel
    right: number
    bottom: number
    aW: number
    aH: number
}): React.ReactElement {
    const gap = 14
    const lastBaseline = bottom - aH - gap
    const n = label.lines.length
    const lineTop = lastBaseline + 4
    const midX = right - aW / 2
    const midY = bottom - aH / 2
    return (
        <g className="democracy-development-panel__wedge-callout">
            <line
                x1={midX.toFixed(1)}
                y1={midY.toFixed(1)}
                x2={Math.min(midX + aW / 4, right - 8).toFixed(1)}
                y2={lineTop.toFixed(1)}
                stroke={WEDGE_FILL}
                strokeWidth={1}
            />
            {label.lines.map((line, i) => (
                <text
                    key={i}
                    className="democracy-development-panel__wedge-label democracy-development-panel__wedge-label--outside"
                    x={right - WEDGE_LABEL_PAD}
                    y={(lastBaseline - (n - 1 - i) * label.lh).toFixed(1)}
                    textAnchor="end"
                    fill={WEDGE_FILL}
                    style={{
                        fontSize: label.px,
                        fontWeight: WEDGE_LABEL_WEIGHT,
                    }}
                >
                    {line}
                </text>
            ))}
        </g>
    )
}

/** Bubble radius: a sqrt scale on [0, maxPop], so area is proportional to population */
export function radiusOf(
    point: { pop: number | null },
    sizeByPopulation: boolean,
    maxPop: number
): number {
    if (!sizeByPopulation || point.pop === null) return POINT_RADIUS
    return Math.max(
        POINT_MIN_RADIUS,
        1.5 + Math.sqrt(point.pop / (maxPop || 1)) * (POINT_MAX_RADIUS - 1.5)
    )
}

export function ScatterPanel({
    feed,
    xKey,
    yKey,
    year,
    years,
    animation,
    filters,
    selected,
    hovered,
    hoverContinent,
    sizeByPopulation,
    dynamicTriangle,
    maxPop,
    onHover,
    onToggle,
}: ScatterPanelProps): React.ReactElement {
    const { width, ref } = useContainerWidth()
    const svgRef = useRef<SVGSVGElement>(null)
    const x = X_VARS[xKey]
    const y = Y_VARS[yKey]

    const w = width
    const h = Math.max(180, Math.min(300, Math.round(w * 0.62)))

    const points = useMemo(
        () => panelPoints(feed, xKey, yKey, year, filters),
        [feed, xKey, yKey, year, filters]
    )

    // The y values behind the axis: this year's points, or every year's in the play range while playing.
    const domain: Domain = useMemo(() => {
        let values = points.map((d) => d.y)
        if (animation) {
            values = []
            for (const yr of years)
                if (yr >= animation.start && yr <= animation.end)
                    for (const d of panelPoints(feed, xKey, yKey, yr, filters))
                        values.push(d.y)
        }
        return mergeAuthorDomain(
            domainExtent(values, y.scale),
            y.authorMin,
            y.authorMax,
            y.scale
        )
    }, [points, animation, years, feed, xKey, yKey, filters, y])

    // Ticks first: the widest label sets the left margin, and the scales depend on it.
    const ticks = useMemo(
        () =>
            grapherTicks(
                domain,
                y.scale,
                h - PANEL_MARGIN.top - PANEL_MARGIN.bottom
            ),
        [domain, y.scale, h]
    )
    const left = Math.max(
        28,
        Math.round(
            Math.max(
                0,
                ...ticks
                    .filter((t) => !t.gridLineOnly)
                    .map((t) => y.fmtTick(t.value).length)
            ) * 6.6
        ) + 10
    )
    const right = w - PANEL_MARGIN.right
    const top = PANEL_MARGIN.top
    const bottom = h - PANEL_MARGIN.bottom

    const sx = useCallback(
        (v: number) =>
            left +
            ((v - x.domain[0]) / (x.domain[1] - x.domain[0])) * (right - left),
        [left, right, x.domain]
    )
    const sy = useCallback(
        (v: number) => {
            const [a, b] = domain
            const plotH = bottom - top
            if (y.scale === "log") {
                const la = Math.log10(a)
                const lb = Math.log10(b)
                return (
                    top +
                    plotH -
                    ((Math.log10(Math.max(v, a)) - la) / (lb - la)) * plotH
                )
            }
            return top + plotH - ((v - a) / (b - a)) * plotH
        },
        [domain, top, bottom, y.scale]
    )

    const positioned = useMemo(
        () => points.map((d) => ({ ...d, px: sx(d.x), py: sy(d.y) })),
        [points, sx, sy]
    )
    const byId = useMemo(
        () => new Map(positioned.map((d) => [d.eid, d])),
        [positioned]
    )

    // The empty corner, above the gridlines and below the dots.
    const wedge = useMemo(() => {
        if (w <= 0) return null
        const W = right - left
        const H = bottom - top
        // Dynamic: the largest corner triangle (legs in proportion to the plot) that no bubble enters.
        const a = dynamicTriangle
            ? largestEmptyCorner(
                  positioned.map((d) => ({
                      dx: right - d.px,
                      dy: bottom - d.py,
                      r: radiusOf(d, sizeByPopulation, maxPop),
                  })),
                  W,
                  H
              )
            : x.wedgeLeg[yKey]
        if (a <= 0) return null
        const pts: [number, number][] = [
            [right - a * W, bottom],
            [right, bottom],
            [right, bottom - a * H],
        ]
        // The full sentence, then the same without "There are"; never smaller than the legible sizes.
        const label = wedgeLabels(x, y)
        const wrapped =
            wrapIntoWedge(label.full, a * W, a * H) ||
            wrapIntoWedge(label.short, a * W, a * H)
        // Too small for either: the full sentence above the triangle, joined to it by a line.
        const outside = wrapped
            ? null
            : wrapToWidth(label.full, Math.min(220, 0.5 * W))
        return {
            points: pts,
            a,
            W,
            H,
            wrapped,
            outside,
            fits: wrapped !== null,
        }
    }, [
        w,
        x,
        yKey,
        y,
        left,
        right,
        top,
        bottom,
        dynamicTriangle,
        positioned,
        sizeByPopulation,
        maxPop,
    ])

    const layerMode =
        hovered !== null || selected.size > 0 || hoverContinent !== null
    const isForeground = (eid: EntityId): boolean => {
        if (hovered === eid) return true
        if (hoverContinent && feed.continentOf[eid] === hoverContinent)
            return true
        return selected.has(eid) && !hoverContinent
    }
    const rOf = (d: PanelPoint): number => radiusOf(d, sizeByPopulation, maxPop)

    // Background dots: larger bubbles behind smaller ones, as grapher draws them.
    const background = useMemo(() => {
        const order = sizeByPopulation
            ? positioned.slice().sort((a, b) => (b.pop || 0) - (a.pop || 0))
            : positioned
        return order
    }, [positioned, sizeByPopulation])

    // Foreground: hovered / selected entities, larger by 1px when hovered, with a label
    // (ScatterPointsWithLabels). The hovered dot is drawn last but its label is placed first, so
    // neighbours yield to it; lower-priority labels hide behind a neighbour, as grapher's do.
    const foreground = layerMode
        ? positioned.filter((d) => isForeground(d.eid))
        : []
    foreground.sort(
        (a, b) => Number(a.eid === hovered) - Number(b.eid === hovered)
    )
    const labels = new Map<
        EntityId,
        { lx: number; ly: number; anchor: "start" | "end" }
    >()
    {
        const placed: { x: number; y: number; w: number; h: number }[] = []
        for (const d of [...foreground].reverse()) {
            if (!(d.eid === hovered || selected.has(d.eid))) continue
            const text = feed.entities[d.eid]
            const est = text.length * 5.6
            const lh = 12
            const rr = rOf(d)
            let lx = d.px + rr + 3
            let anchor: "start" | "end" = "start"
            if (lx + est > w - 2) {
                lx = d.px - rr - 3
                anchor = "end"
            }
            const ly = d.py + 3.5
            const box = {
                x: anchor === "start" ? lx : lx - est,
                y: ly - 10,
                w: est,
                h: lh,
            }
            const collides = placed.some(
                (b) =>
                    !(
                        box.x + box.w < b.x ||
                        b.x + b.w < box.x ||
                        box.y + box.h < b.y ||
                        b.y + b.h < box.y
                    )
            )
            if (collides && d.eid !== hovered) continue
            placed.push(box)
            labels.set(d.eid, { lx, ly, anchor })
        }
    }

    // Selected countries without a dot this year (NoDataSection).
    const missing = [...selected]
        .filter(
            (eid) =>
                !byId.has(eid) &&
                !filters.mutedContinents.has(feed.continentOf[eid])
        )
        .map((eid) => feed.entities[eid])
        .sort()

    // Nearest dot within reach: distance to the bubble's edge, at most 9px (grapher's quadtree hit test).
    const nearest = (clientX: number, clientY: number): EntityId | null => {
        const svg = svgRef.current
        if (!svg) return null
        const rect = svg.getBoundingClientRect()
        const mx = clientX - rect.left
        const my = clientY - rect.top
        let best: EntityId | null = null
        let bd = Infinity
        for (const d of positioned) {
            const dx = d.px - mx
            const dy = d.py - my
            const dd = Math.sqrt(dx * dx + dy * dy) - rOf(d)
            if (dd < 9 && dd < bd) {
                bd = dd
                best = d.eid
            }
        }
        return best
    }

    return (
        <div
            ref={ref}
            className="democracy-development-panel"
            data-panel={yKey}
            data-wedge-label-fits={wedge?.fits}
        >
            <h3 className="democracy-development-panel__title">{y.title}</h3>
            <p className="democracy-development-panel__unit">{y.unit}</p>
            {w > 0 && (
                <svg
                    ref={svgRef}
                    className="democracy-development-panel__svg"
                    width={w}
                    height={h}
                    viewBox={`0 0 ${w} ${h}`}
                    role="img"
                    aria-label={`${y.title} against ${x.label}`}
                >
                    <g className="democracy-development-panel__grid">
                        {ticks.map((t) => {
                            const yy = sy(t.value)
                            // The zero line is solid; the baseline already draws it when 0 is the floor.
                            if (Math.abs(yy - bottom) <= 0.5) return null
                            const solid = t.value === 0 || t.faint
                            return (
                                <line
                                    key={`y${t.value}`}
                                    x1={left}
                                    x2={right}
                                    y1={yy}
                                    y2={yy}
                                    stroke={
                                        t.faint
                                            ? FAINT_TICK_COLOR
                                            : t.value === 0
                                              ? SOLID_TICK_COLOR
                                              : TICK_COLOR
                                    }
                                    strokeDasharray={solid ? undefined : "4,4"}
                                    strokeWidth={1}
                                />
                            )
                        })}
                        {x.ticks.map((t) =>
                            t === x.domain[0] ? null : (
                                <line
                                    key={`x${t}`}
                                    x1={sx(t)}
                                    x2={sx(t)}
                                    y1={top}
                                    y2={bottom}
                                    stroke={TICK_COLOR}
                                    strokeDasharray="4,4"
                                    strokeWidth={1}
                                />
                            )
                        )}
                    </g>
                    {wedge && (
                        <g className="democracy-development-panel__wedge">
                            <polygon
                                points={wedge.points
                                    .map((q) =>
                                        q.map((v) => v.toFixed(1)).join(",")
                                    )
                                    .join(" ")}
                                fill={WEDGE_FILL}
                                fillOpacity={WEDGE_FILL_OPACITY}
                                stroke={WEDGE_FILL}
                                strokeOpacity={WEDGE_STROKE_OPACITY}
                                strokeWidth={1}
                                strokeLinejoin="round"
                            />
                            {wedge.wrapped?.lines.map((line, i, lines) => (
                                <text
                                    key={i}
                                    className="democracy-development-panel__wedge-label"
                                    x={right - WEDGE_LABEL_PAD}
                                    // Baseline a fifth of a line above the box's bottom
                                    y={(
                                        bottom -
                                        WEDGE_LABEL_PAD -
                                        (lines.length - 1 - i) *
                                            wedge.wrapped!.lh -
                                        0.2 * wedge.wrapped!.lh
                                    ).toFixed(1)}
                                    textAnchor="end"
                                    fill={WEDGE_FILL}
                                    style={{
                                        fontSize: wedge.wrapped!.px,
                                        fontWeight: WEDGE_LABEL_WEIGHT,
                                    }}
                                >
                                    {line}
                                </text>
                            ))}
                        </g>
                    )}
                    <g className="democracy-development-panel__axes">
                        {ticks
                            .filter((t) => !t.gridLineOnly)
                            .map((t) => (
                                <text
                                    key={t.value}
                                    x={left - 6}
                                    y={sy(t.value)}
                                    dy="0.32em"
                                    textAnchor="end"
                                    fill={TICK_LABEL_COLOR}
                                >
                                    {y.fmtTick(t.value)}
                                </text>
                            ))}
                        {x.ticks.map((t) => {
                            const xx = sx(t)
                            // Hanging tick marks; the outermost labels are anchored inwards.
                            const anchor =
                                t === x.domain[0]
                                    ? "start"
                                    : t === x.domain[1]
                                      ? "end"
                                      : "middle"
                            return (
                                <g key={t}>
                                    <line
                                        x1={xx}
                                        x2={xx}
                                        y1={bottom}
                                        y2={bottom + 5}
                                        stroke={SOLID_TICK_COLOR}
                                        strokeWidth={1}
                                    />
                                    <text
                                        x={xx}
                                        y={bottom + 9}
                                        dy="0.9em"
                                        textAnchor={anchor}
                                        fill={TICK_LABEL_COLOR}
                                    >
                                        {x.fmtTick(t)}
                                    </text>
                                </g>
                            )
                        })}
                        {/* The baseline is the axis line */}
                        <line
                            x1={left}
                            x2={right}
                            y1={bottom}
                            y2={bottom}
                            stroke={SOLID_TICK_COLOR}
                            strokeWidth={1}
                        />
                    </g>
                    <g className="democracy-development-panel__points">
                        {background.map((d) => {
                            const fg = layerMode && isForeground(d.eid)
                            // Drawn in the foreground group instead, so it sits above every background dot
                            if (fg) return null
                            const muted = layerMode && !fg
                            return (
                                <circle
                                    key={d.eid}
                                    cx={d.px.toFixed(1)}
                                    cy={d.py.toFixed(1)}
                                    r={rOf(d).toFixed(2)}
                                    fill={
                                        muted
                                            ? INACTIVE_POINT_COLOR
                                            : continentColor(
                                                  feed.continentOf[d.eid]
                                              )
                                    }
                                    stroke={muted ? "#bbb" : POINT_STROKE}
                                    strokeWidth={0.5}
                                    opacity={0.8}
                                />
                            )
                        })}
                    </g>
                    <g className="democracy-development-panel__foreground">
                        {foreground.map((d) => {
                            const color = continentColor(
                                feed.continentOf[d.eid]
                            )
                            const hov = d.eid === hovered
                            const rr = rOf(d)
                            return (
                                <g key={d.eid}>
                                    {selected.has(d.eid) && (
                                        <circle
                                            cx={d.px}
                                            cy={d.py}
                                            r={rr + 3}
                                            fill="none"
                                            stroke={color}
                                            strokeWidth={1}
                                            opacity={0.6}
                                        />
                                    )}
                                    <circle
                                        cx={d.px}
                                        cy={d.py}
                                        r={hov ? rr + 1 : rr}
                                        fill={color}
                                        stroke={
                                            hov
                                                ? POINT_STROKE_HOVER
                                                : POINT_STROKE
                                        }
                                        strokeWidth={0.5}
                                    />
                                </g>
                            )
                        })}
                    </g>
                    <g className="democracy-development-panel__labels">
                        {foreground.map((d) => {
                            const lab = labels.get(d.eid)
                            if (!lab) return null
                            return (
                                <text
                                    key={d.eid}
                                    className="democracy-development-panel__point-label"
                                    x={lab.lx}
                                    y={lab.ly}
                                    textAnchor={lab.anchor}
                                    fill={continentColor(
                                        feed.continentOf[d.eid]
                                    )}
                                    fontWeight={d.eid === hovered ? 700 : 400}
                                >
                                    {feed.entities[d.eid]}
                                </text>
                            )
                        })}
                    </g>
                    {wedge?.outside && (
                        <OutsideWedgeLabel
                            label={wedge.outside}
                            right={right}
                            bottom={bottom}
                            aW={wedge.a * wedge.W}
                            aH={wedge.a * wedge.H}
                        />
                    )}
                    {/* A transparent rect catches the pointer over the whole plot for nearest-dot hovering */}
                    <rect
                        className="democracy-development-panel__hit"
                        x={left}
                        y={0}
                        width={Math.max(0, right - left)}
                        height={bottom + 8}
                        fill="rgba(255,255,255,0)"
                        onMouseMove={(e) => {
                            const eid = nearest(e.clientX, e.clientY)
                            if (eid === null) onHover(null)
                            else
                                onHover(eid, {
                                    panel: yKey,
                                    clientX: e.clientX,
                                    clientY: e.clientY,
                                    fixed: false,
                                })
                        }}
                        onMouseLeave={() => onHover(null)}
                        onClick={(e) => {
                            const eid = nearest(e.clientX, e.clientY)
                            if (eid !== null) onToggle(eid)
                        }}
                        onTouchStart={(e) => {
                            const t = e.touches[0]
                            const eid = nearest(t.clientX, t.clientY)
                            if (eid !== null) {
                                e.preventDefault()
                                onHover(eid, {
                                    panel: yKey,
                                    clientX: t.clientX,
                                    clientY: t.clientY,
                                    fixed: true,
                                })
                            }
                        }}
                    />
                </svg>
            )}
            {w > 0 && points.length === 0 && (
                <div className="democracy-development-panel__no-data">
                    No data for {year}
                </div>
            )}
            {missing.length > 0 && points.length > 0 && (
                <div
                    className={cx(
                        "democracy-development-panel__no-data-section"
                    )}
                >
                    <div className="democracy-development-panel__no-data-heading">
                        No data
                    </div>
                    <ul>
                        {missing.slice(0, 3).map((name) => (
                            <li key={name}>{name}</li>
                        ))}
                    </ul>
                    {missing.length > 3 && (
                        <div>
                            &amp;{" "}
                            {missing.length - 3 === 1
                                ? "one"
                                : missing.length - 3}{" "}
                            more
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
