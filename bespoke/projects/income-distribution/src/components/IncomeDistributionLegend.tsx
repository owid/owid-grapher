import { Fragment, useMemo } from "react"
import cx from "clsx"
import * as R from "remeda"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faXmark } from "@fortawesome/free-solid-svg-icons"

import { formatPeople, formatShare } from "../core/format.js"
import { livingOnLessThanPhrase } from "../core/chartText.js"
import { SHORT_REGION_NAMES, WORLD_ENTITY_NAME } from "../core/constants.js"
import {
    LEGEND_MEASURES,
    type Currency,
    type LegendMeasure,
    type TimeInterval,
} from "../core/types.js"
import { formatLegendLabel, legendLabelLines } from "../core/entityLabels.js"

/** Length in px of a 100% bar in the overlay legend */
const OVERLAY_BAR_MAX_WIDTH = 100
/**
 * Length in px of the longest bar in the overlay legend's number-of-people
 * mode: shorter than a 100% share's, so with a wider value like "820 million"
 * the box keeps about the same width when the measure switches
 */
const OVERLAY_PEOPLE_BAR_MAX_WIDTH = 72
/** The shortest bar, so a share near zero still shows its colour */
const OVERLAY_BAR_MIN_WIDTH = 2

/** CSS `order` of the leading World row and the note after it */
const LEAD_ORDER = -2
const LEAD_NOTE_ORDER = -1

const MEASURE_LABELS: Record<LegendMeasure, string> = {
    share: "Share of population",
    people: "Number of people",
}

export interface LegendEntry {
    /** Entity name, which is also what the row shows */
    key: string
    color: string
}

export interface IncomeDistributionLegendProps {
    entries: LegendEntry[]
    hoveredEntity: string | null
    /**
     * Entries to highlight together, e.g. every country under the pointer
     * in the chart; takes precedence over `hoveredEntity`
     */
    highlightedKeys?: ReadonlySet<string>
    onHoverEntity: (key: string | null) => void
    /**
     * When set, each entry shows its share of population below the line, and
     * entries sort by it descending; World is appended by the caller
     */
    sharesBelowLine?: Map<string, number>
    /**
     * What the bars show when a poverty line is set: the share of each
     * entry's population below it, or the number of people (from
     * `peopleBelowLine`, falling back to the shares while that's missing).
     * The heading starts with a switch between the two.
     */
    measure: LegendMeasure
    onMeasureChange: (measure: LegendMeasure) => void
    /** Set while `measure` is "people" */
    peopleBelowLine?: Map<string, number>
    povertyLine: number | null
    currency: Currency
    timeInterval: TimeInterval
    onClearPovertyLine?: () => void
    /**
     * "inline" sits above the plot and turns into a list of share bars when
     * a poverty line is set. "overlay" floats over the plot's top-right
     * corner, where each colour square grows into a bar of the share below
     * the line, and an × replaces the "Clear" link. "sheet" is the overlay's
     * bars on a card across the bottom of a narrow plot, as wide as the plot
     * and with the bars scaled to the largest value; the frame shows it only
     * while a poverty line is set
     */
    layout?: "inline" | "overlay" | "sheet"
    /** Inline layout only: the share bars stack their label and bar */
    isNarrow?: boolean
    /**
     * The squares' and bars' opacity, matching the chart's areas (a
     * highlighted entry's are at full strength, as its area is)
     */
    swatchOpacity?: number
    /** Overlay layout only: below the rows, e.g. a link to edit the entries */
    footer?: React.ReactNode
    /**
     * Overlay layout only: each entry but World gets a small × after its
     * name, shown on hover, that removes it (e.g. a selected country)
     */
    onRemoveEntry?: (key: string) => void
    /**
     * Whether the chart draws World as a line (along the top of the global
     * stack): World's square is then hollow
     */
    hasWorldLine?: boolean
}

export function IncomeDistributionLegend({
    entries,
    hoveredEntity,
    highlightedKeys,
    onHoverEntity,
    sharesBelowLine,
    measure,
    onMeasureChange,
    peopleBelowLine,
    povertyLine,
    currency,
    timeInterval,
    onClearPovertyLine,
    layout = "inline",
    isNarrow = false,
    footer,
    onRemoveEntry,
    swatchOpacity = 1,
    hasWorldLine = false,
}: IncomeDistributionLegendProps): React.ReactElement {
    // World, drawn as a line along the top of the stack, gets a hollow
    // square: the outline of everything
    const isOutlined = (entry: LegendEntry): boolean =>
        hasWorldLine && entry.key === WORLD_ENTITY_NAME

    const shares = povertyLine !== null ? sharesBelowLine : undefined
    const showPeople =
        shares !== undefined &&
        measure === "people" &&
        peopleBelowLine !== undefined
    // What the bars show, and what the rows are ranked by
    const values = showPeople ? peopleBelowLine : shares

    // Rows render in the stable `entries` order and are ranked with CSS
    // `order`: re-sorting the DOM would move nodes, which cancels a bar's
    // running width transition and makes it snap
    const rankOf = useMemo(() => {
        if (!values) return undefined
        const ranked = R.sortBy(entries, [
            (entry) => values.get(entry.key) ?? -1,
            "desc",
        ])
        return new Map(ranked.map((entry, rank) => [entry.key, rank]))
    }, [entries, values])

    // Counts are scaled to the largest one shown, usually the World's
    const maxPeople = useMemo(
        () =>
            showPeople
                ? Math.max(
                      ...entries.map(
                          (entry) => peopleBelowLine.get(entry.key) ?? 0
                      ),
                      1
                  )
                : 1,
        [showPeople, entries, peopleBelowLine]
    )
    // The sheet's bars fill its width, so they're scaled to the largest
    // value shown rather than to 100%
    const maxShare = useMemo(
        () =>
            Math.max(
                ...entries.map((entry) => shares?.get(entry.key) ?? 0),
                Number.EPSILON
            ),
        [entries, shares]
    )
    const sheetBarFraction = (key: string): number =>
        showPeople
            ? barFraction(key)
            : R.clamp((shares?.get(key) ?? 0) / maxShare, { min: 0, max: 1 })
    /** An entry's bar length as a fraction (0–1) of the longest possible one */
    const barFraction = (key: string): number =>
        R.clamp(
            showPeople
                ? (peopleBelowLine.get(key) ?? 0) / maxPeople
                : (shares?.get(key) ?? 0),
            { min: 0, max: 1 }
        )
    const formatValue = (key: string): string => {
        const value = values?.get(key)
        if (value === undefined) return "–"
        return showPeople ? formatPeople(value) : formatShare(value)
    }

    // Only dim when the hovered entity is one of ours; a hovered country in
    // the region legend leaves the legend as it is
    const isHighlighted = (key: string): boolean =>
        highlightedKeys && highlightedKeys.size > 0
            ? highlightedKeys.has(key)
            : key === hoveredEntity
    const hasHoveredEntry = entries.some((entry) => isHighlighted(entry.key))
    const opacityOf = (entry: LegendEntry): number | undefined =>
        isOutlined(entry) ||
        (hasHoveredEntry && isHighlighted(entry.key)) ||
        swatchOpacity === 1
            ? undefined
            : swatchOpacity

    // A mouse highlights an entry while over it; a tap (touch screens have
    // no hover) highlights it until it's tapped again or another one is.
    // A swipe that scrolls ends in pointercancel, not pointerup. The tap's
    // touchend is cancelled, so Chrome on Android doesn't also take it for a
    // tap on nearby text and open its search panel ("Touch to Search") on
    // some word outside the legend; a button in the entry (the ×) keeps its
    // tap
    const pointerHandlers = (
        key: string
    ): Pick<
        React.HTMLAttributes<HTMLElement>,
        "onPointerEnter" | "onPointerLeave" | "onPointerUp" | "onTouchEnd"
    > => ({
        onTouchEnd: (event) => {
            if (
                event.target instanceof Element &&
                event.target.closest("button")
            )
                return
            if (event.cancelable) event.preventDefault()
        },
        onPointerEnter: (event) => {
            if (event.pointerType === "mouse") onHoverEntity(key)
        },
        onPointerLeave: (event) => {
            if (event.pointerType === "mouse") onHoverEntity(null)
        },
        onPointerUp: (event) => {
            if (event.pointerType !== "mouse")
                onHoverEntity(hoveredEntity === key ? null : key)
        },
    })

    // Without the bars, World leads, followed by the regions it's broken
    // down into (with the bars, the rows are ranked by value instead)
    const hasLeadingWorld =
        (shares === undefined || povertyLine === null) &&
        entries.some(isOutlined)
    const isLead = (entry: LegendEntry): boolean =>
        hasLeadingWorld && isOutlined(entry)
    // Rows keep their DOM order and move with CSS `order` (see rankOf)
    const orderOf = (entry: LegendEntry): number | undefined =>
        rankOf?.get(entry.key) ?? (isLead(entry) ? LEAD_ORDER : undefined)

    const entryClassName = (entry: LegendEntry): string =>
        cx("income-distribution-legend__entry", {
            "income-distribution-legend__entry--world":
                entry.key === WORLD_ENTITY_NAME,
            "income-distribution-legend__entry--dimmed":
                hasHoveredEntry && !isHighlighted(entry.key),
            "income-distribution-legend__entry--lead": isLead(entry),
        })

    const lineText =
        povertyLine !== null
            ? livingOnLessThanPhrase(povertyLine, currency, timeInterval, {
                  short: true,
              })
            : null
    // The heading's start is the control: "Share of population | Number of
    // people", then "living on less than…" on the next line
    const shareHeading = (
        <>
            <span
                className="income-distribution-legend__measure"
                role="group"
                aria-label="Show in the bars"
            >
                {LEGEND_MEASURES.map((key, i) => (
                    <Fragment key={key}>
                        {i > 0 && (
                            <span
                                className="income-distribution-legend__measure-divider"
                                aria-hidden
                            />
                        )}
                        <button
                            type="button"
                            className="income-distribution-legend__measure-option"
                            aria-pressed={measure === key}
                            onClick={() => onMeasureChange(key)}
                        >
                            {MEASURE_LABELS[key]}
                        </button>
                    </Fragment>
                ))}
            </span>
            {lineText}
        </>
    )

    if (layout === "overlay" || layout === "sheet") {
        const isSheet = layout === "sheet"
        const showShares = shares !== undefined && povertyLine !== null
        return (
            <div
                className={cx(
                    "income-distribution-legend",
                    "income-distribution-legend--overlay",
                    {
                        "income-distribution-legend--overlay-shares":
                            showShares,
                        "income-distribution-legend--sheet": isSheet,
                        "income-distribution-legend--removable":
                            !isSheet && !!onRemoveEntry,
                        "income-distribution-legend--people": showPeople,
                    }
                )}
            >
                {showShares && (
                    <div className="income-distribution-legend__header">
                        {shareHeading}
                    </div>
                )}
                {showShares && onClearPovertyLine && (
                    <button
                        type="button"
                        className="income-distribution-legend__close"
                        onClick={onClearPovertyLine}
                        aria-label="Close & remove poverty line"
                        data-hint="Close & remove poverty line"
                    >
                        <FontAwesomeIcon icon={faXmark} aria-hidden />
                    </button>
                )}
                <ul className="income-distribution-legend__rows">
                    {hasLeadingWorld && (
                        <li
                            className="income-distribution-legend__lead-note"
                            style={{ order: LEAD_NOTE_ORDER }}
                        >
                            Broken down by region:
                        </li>
                    )}
                    {entries.map((entry) => {
                        // With the bars, names keep to one line, so long
                        // ones are shortened
                        const shortName = showShares
                            ? SHORT_REGION_NAMES.get(entry.key)
                            : undefined
                        const labelLines = shortName
                            ? [shortName]
                            : legendLabelLines(entry.key)
                        return (
                            <li
                                key={entry.key}
                                className={entryClassName(entry)}
                                style={{ order: orderOf(entry) }}
                                {...pointerHandlers(entry.key)}
                            >
                                <span className="income-distribution-legend__mark">
                                    {showShares && (
                                        <span className="income-distribution-legend__value">
                                            {formatValue(entry.key)}
                                        </span>
                                    )}
                                    {/* The swatch is the bar: it grows from a square to the value's length */}
                                    <span
                                        className={cx(
                                            "income-distribution-legend__swatch",
                                            {
                                                "income-distribution-legend__swatch--outline":
                                                    !showShares &&
                                                    isOutlined(entry),
                                            }
                                        )}
                                        style={{
                                            backgroundColor:
                                                !showShares && isOutlined(entry)
                                                    ? undefined
                                                    : entry.color,
                                            borderColor: entry.color,
                                            opacity: opacityOf(entry),
                                            // The sheet sizes its bars in CSS,
                                            // as a part of the row's width
                                            ["--bar-fraction" as string]:
                                                isSheet
                                                    ? sheetBarFraction(
                                                          entry.key
                                                      )
                                                    : undefined,
                                            width: isSheet
                                                ? undefined
                                                : showShares
                                                  ? Math.max(
                                                        barFraction(entry.key) *
                                                            (showPeople
                                                                ? OVERLAY_PEOPLE_BAR_MAX_WIDTH
                                                                : OVERLAY_BAR_MAX_WIDTH),
                                                        OVERLAY_BAR_MIN_WIDTH
                                                    )
                                                  : undefined,
                                        }}
                                    />
                                </span>
                                <span
                                    className="income-distribution-legend__label"
                                    title={shortName ? entry.key : undefined}
                                >
                                    {/* One block per preferred line, so a
                                        broken label is only as wide as its
                                        longest line and the rows, which set
                                        the box's width, stay narrow */}
                                    {labelLines.map((line) => (
                                        <span
                                            key={line}
                                            className="income-distribution-legend__label-line"
                                        >
                                            {line}
                                        </span>
                                    ))}
                                </span>
                                {!isSheet &&
                                    onRemoveEntry &&
                                    entry.key !== WORLD_ENTITY_NAME && (
                                        <button
                                            type="button"
                                            className="income-distribution-legend__remove"
                                            aria-label={`Remove ${entry.key}`}
                                            onClick={() =>
                                                onRemoveEntry(entry.key)
                                            }
                                        >
                                            <FontAwesomeIcon
                                                icon={faXmark}
                                                aria-hidden
                                            />
                                        </button>
                                    )}
                            </li>
                        )
                    })}
                </ul>
                {footer && (
                    <div className="income-distribution-legend__footer">
                        {footer}
                    </div>
                )}
            </div>
        )
    }

    if (shares === undefined || povertyLine === null) {
        return (
            <ul
                className={cx(
                    "income-distribution-legend",
                    "income-distribution-legend--swatches",
                    { "income-distribution-legend--narrow": isNarrow }
                )}
            >
                {entries.map((entry) => (
                    <li
                        key={entry.key}
                        className={entryClassName(entry)}
                        style={{ order: orderOf(entry) }}
                        {...pointerHandlers(entry.key)}
                    >
                        <span
                            className={cx(
                                "income-distribution-legend__swatch",
                                {
                                    "income-distribution-legend__swatch--outline":
                                        isOutlined(entry),
                                }
                            )}
                            style={{
                                backgroundColor: isOutlined(entry)
                                    ? undefined
                                    : entry.color,
                                borderColor: entry.color,
                                opacity: opacityOf(entry),
                            }}
                        />
                        <span className="income-distribution-legend__label">
                            {formatLegendLabel(entry.key)}
                        </span>
                    </li>
                ))}
            </ul>
        )
    }

    return (
        <div
            className={cx(
                "income-distribution-legend",
                "income-distribution-legend--shares",
                {
                    "income-distribution-legend--narrow": isNarrow,
                    "income-distribution-legend--people": showPeople,
                }
            )}
        >
            <div className="income-distribution-legend__header">
                <span>{shareHeading}</span>
                {onClearPovertyLine && (
                    <button
                        type="button"
                        className="income-distribution-legend__clear"
                        onClick={onClearPovertyLine}
                    >
                        Clear
                    </button>
                )}
            </div>
            <ul className="income-distribution-legend__bars">
                {entries.map((entry) => {
                    return (
                        <li
                            key={entry.key}
                            className={entryClassName(entry)}
                            style={{ order: rankOf?.get(entry.key) }}
                            {...pointerHandlers(entry.key)}
                        >
                            <span className="income-distribution-legend__label">
                                {formatLegendLabel(entry.key)}
                            </span>
                            <span className="income-distribution-legend__bar-cell">
                                <span className="income-distribution-legend__bar-track">
                                    <span
                                        className="income-distribution-legend__bar"
                                        style={{
                                            backgroundColor: entry.color,
                                            opacity: opacityOf(entry),
                                            width: `${barFraction(entry.key) * 100}%`,
                                        }}
                                    />
                                </span>
                                <span className="income-distribution-legend__value">
                                    {formatValue(entry.key)}
                                </span>
                            </span>
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}
