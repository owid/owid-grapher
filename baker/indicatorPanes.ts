import * as _ from "lodash-es"
import {
    DATAPAGE_PAGE_LEVEL_FIELDS,
    DataPageDataV2,
    DataPageV2ContentFields,
    DimensionProperty,
    FaqEntryData,
    GRAPHER_CHART_TYPES,
    GrapherInterface,
    IndicatorDimensionInterface,
    IndicatorPaneData,
    IndicatorSwitcherOption,
    isIndicatorDimension,
} from "@ourworldindata/types"
import { getDistinctProducers } from "@ourworldindata/utils"
import {
    appendTitleVariant,
    stitchIndicatorPanes,
} from "./stitchIndicatorPanes.js"

/**
 * What a scatter plot uses an indicator for besides its axes, in the words
 * the indicator switcher shows: "Population (size)"
 */
type AuxiliaryIndicatorRole = "size" | "color"

/** An indicator that gets a pane in the metadata box, as its chart uses it */
export interface PlannedIndicatorPane {
    variableId: number
    /**
     * The chart author's name for the indicator's dimension, which is what
     * the chart's legend shows
     */
    chartDimensionName?: string
    /** The chart author's unit for the indicator's values, if they gave one */
    chartUnit?: string
    /** What the chart multiplies the indicator's values by, if it does */
    chartConversionFactor?: number
    auxiliaryRole?: AuxiliaryIndicatorRole
}

/** A planned pane with its indicator's metadata and FAQs loaded */
export interface LoadedIndicatorPane {
    plan: PlannedIndicatorPane
    datapageData: DataPageDataV2
    faqEntries: FaqEntryData
}

const AUXILIARY_ROLE_BY_PROPERTY: Partial<
    Record<DimensionProperty, AuxiliaryIndicatorRole>
> = {
    [DimensionProperty.size]: "size",
    [DimensionProperty.color]: "color",
}

const SCATTER_PLOT_PANE_PROPERTIES = [
    DimensionProperty.y,
    DimensionProperty.x,
    DimensionProperty.size,
    DimensionProperty.color,
]

/**
 * The indicators of a chart that get a pane in the data page's metadata box,
 * in display order, each once:
 * - Every Y-indicator.
 * - On a scatter plot, the X-indicator, which is as much its subject as the
 *   Y: titles that name both put the Y first ("Access to electricity vs. GDP
 *   per capita").
 * - On a scatter plot, the indicators that only set the bubbles' size and
 *   colour, in that order.
 *
 * Another chart type's X-indicator (a Marimekko's width) gets no pane.
 */
export function planIndicatorPanes(
    grapher: GrapherInterface
): PlannedIndicatorPane[] {
    const properties =
        grapher.chartTypes?.[0] === GRAPHER_CHART_TYPES.ScatterPlot
            ? SCATTER_PLOT_PANE_PROPERTIES
            : [DimensionProperty.y]
    // A stored config can hold a dimension whose variableId is null
    const dimensions = (grapher.dimensions ?? []).filter(
        (dimension): dimension is IndicatorDimensionInterface =>
            isIndicatorDimension(dimension) && !!dimension.variableId
    )
    const panes = properties
        .flatMap((paneProperty) =>
            dimensions.filter(({ property }) => property === paneProperty)
        )
        .map(({ variableId, display, property }): PlannedIndicatorPane => ({
            variableId,
            // The chart editor saves "" when the name or the unit is cleared
            chartDimensionName: display?.name?.trim() || undefined,
            chartUnit: display?.unit?.trim() || undefined,
            chartConversionFactor: display?.conversionFactor ?? undefined,
            auxiliaryRole: AUXILIARY_ROLE_BY_PROPERTY[property],
        }))
    return _.uniqBy(panes, (pane) => pane.variableId)
}

/**
 * A unit without the parentheses some are written in, "(1970 = 100)", which
 * are there to set it off from the value it follows on a chart
 */
const withoutEnclosingParentheses = (
    unit: string | undefined
): string | undefined => {
    const trimmed = unit?.trim()
    const enclosed = trimmed?.match(/^\(([^()]*)\)$/)?.[1].trim()
    return enclosed || trimmed || undefined
}

/**
 * The unit the box gives for an indicator: the one its chart shows, so that
 * the two never disagree.
 *
 * A chart's author can give an indicator's values a unit of their own, to
 * reword the indicator's, to supply one it lacks or to correct it. Nothing
 * tells these apart, so the chart's unit always wins. A chart that leaves
 * the unit blank only keeps it off the chart, and the indicator's stands.
 *
 * Where the chart also multiplies the values, the unit says so:
 * "kWh (converted from kg of oil equivalent, ×11.63)".
 */
export function getUnitAsCharted(
    /** The indicator's own unit, and the factor it is already shown by */
    indicator: Pick<DataPageDataV2, "unit" | "unitConversionFactor">,
    { chartUnit, chartConversionFactor }: PlannedIndicatorPane
): string | undefined {
    const indicatorUnit = withoutEnclosingParentheses(indicator.unit)
    const unit = withoutEnclosingParentheses(chartUnit) ?? indicatorUnit
    if (!unit) return undefined

    const indicatorFactor = indicator.unitConversionFactor ?? 1
    const factor = (chartConversionFactor ?? indicatorFactor) / indicatorFactor
    if (factor === 1 || !Number.isFinite(factor)) return unit

    const timesFactor = `×${factor.toLocaleString("en-US", {
        maximumSignificantDigits: 6,
    })}`
    return indicatorUnit && indicatorUnit !== unit
        ? `${unit} (converted from ${indicatorUnit}, ${timesFactor})`
        : `${unit} (original data ${timesFactor})`
}

/**
 * The page's primary indicator gives the page its title and topic, so its
 * pane comes first. It gets a pane even if the chart wouldn't give it one.
 */
export function putPrimaryIndicatorFirst(
    plannedPanes: PlannedIndicatorPane[],
    primaryVariableId: number
): PlannedIndicatorPane[] {
    const [primaryPanes, otherPanes] = _.partition(
        plannedPanes,
        (pane) => pane.variableId === primaryVariableId
    )
    return [primaryPanes[0] ?? { variableId: primaryVariableId }, ...otherPanes]
}

/**
 * The menu's entry for each pane. It names an indicator as the chart does
 * where the chart has a name for it, so that the menu matches the chart's
 * legend, and says what a scatter plot uses it for: "Population (size)". A
 * title variant is added only to tell apart indicators that would otherwise
 * share a label, such as estimates next to projections.
 */
export function getIndicatorSwitcherOptions(
    panes: LoadedIndicatorPane[]
): IndicatorSwitcherOption[] {
    const withRole = (name: string, { plan }: LoadedIndicatorPane): string =>
        plan.auxiliaryRole ? `${name} (${plan.auxiliaryRole})` : name
    const names = panes.map(
        ({ plan, datapageData }) =>
            plan.chartDimensionName ?? datapageData.title.title
    )
    const labels = panes.map((pane, i) => withRole(names[i], pane))
    const labelCounts = _.countBy(labels)
    return panes.map((pane, i) => ({
        label:
            labelCounts[labels[i]] > 1
                ? withRole(
                      appendTitleVariant(
                          names[i],
                          pane.datapageData.titleVariant
                      ),
                      pane
                  )
                : labels[i],
        isAuxiliary: pane.plan.auxiliaryRole !== undefined,
    }))
}

const toPaneData = ({
    datapageData,
    faqEntries,
}: LoadedIndicatorPane): IndicatorPaneData => ({
    metadata: _.omit(datapageData, DATAPAGE_PAGE_LEVEL_FIELDS),
    faqEntries,
})

/**
 * What the page's metadata box shows for the chart's indicators, the primary
 * indicator's first: its one pane, or for a chart with several indicators,
 * their panes stitched into one where they agree and one each behind a
 * switcher where they don't.
 */
export function arrangeIndicatorPanes(
    panes: LoadedIndicatorPane[],
    { chartTitle }: { chartTitle: string | undefined }
): Pick<
    DataPageV2ContentFields,
    "datapageData" | "faqEntries" | "multiIndicatorMetadata"
> {
    const [primaryPane, ...additionalPanes] = panes
    const { datapageData, faqEntries } = primaryPane
    if (additionalPanes.length === 0) return { datapageData, faqEntries }

    const citedPage = {
        title: chartTitle ?? datapageData.title.title,
        producers: getDistinctProducers(
            panes.flatMap((pane) => pane.datapageData.origins)
        ),
    }
    const stitchedPane = stitchIndicatorPanes(
        panes.map((pane) => ({
            ...toPaneData(pane),
            chartDimensionName: pane.plan.chartDimensionName,
        }))
    )
    if (!stitchedPane)
        return {
            datapageData,
            faqEntries,
            multiIndicatorMetadata: {
                type: "switcher",
                citedPage,
                options: getIndicatorSwitcherOptions(panes),
                additionalPanes: additionalPanes.map(toPaneData),
            },
        }

    const { metadata, ...indicatorDifferences } = stitchedPane
    return {
        datapageData: { ...datapageData, ...metadata },
        // The same for every indicator, or the panes wouldn't have stitched
        faqEntries,
        multiIndicatorMetadata: {
            type: "stitched",
            citedPage,
            ...indicatorDifferences,
        },
    }
}
