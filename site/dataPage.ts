import {
    DataPageDataV2,
    DataPageRelatedResearch,
    getAttributionFragmentsFromVariable,
    getAttributionShortFromVariable,
    getLastUpdatedFromVariable,
    getNextUpdateFromVariable,
    GrapherInterface,
    intersection,
    omitUndefinedValues,
    OwidVariableWithSource,
} from "@ourworldindata/utils"

export const DEFAULT_PAGE_DESCRIPTION =
    "An interactive visualization from Our World in Data."

export function processRelatedResearch(
    candidates: DataPageRelatedResearch[],
    topicTags: string[]
) {
    let relatedResearch
    if (candidates.length > 3 && topicTags.length > 0) {
        relatedResearch = candidates.filter((research) => {
            const shared = intersection(research.tags, topicTags)
            return shared.length > 0
        })
    } else relatedResearch = [...candidates]

    return relatedResearch
}
export function getDatapageDataV2(
    variableMetadata: OwidVariableWithSource,
    partialGrapherConfig: GrapherInterface,
    /** Given for each pane of a chart with several indicators */
    pane?: Pick<DataPageDataV2, "chartDimensionName" | "auxiliaryRole">
): DataPageDataV2 {
    const lastUpdated = getLastUpdatedFromVariable(variableMetadata) ?? ""
    const nextUpdate = getNextUpdateFromVariable(variableMetadata)
    // The chart's title describes all of its indicators, so a pane that is
    // one of several is titled by its own indicator first
    const indicatorName =
        variableMetadata.display?.name?.trim() || variableMetadata.name
    const fallbackTitle = pane
        ? (pane.chartDimensionName ??
          indicatorName ??
          partialGrapherConfig.title)
        : (partialGrapherConfig.title ??
          variableMetadata.display?.name ??
          variableMetadata.name)
    const attributionShort = getAttributionShortFromVariable(variableMetadata)
    return {
        status: "draft",
        title: variableMetadata.presentation?.titlePublic
            ? omitUndefinedValues({
                  title: variableMetadata.presentation?.titlePublic,
                  attributionShort,
                  titleVariant: variableMetadata.presentation?.titleVariant,
              })
            : { title: fallbackTitle ?? "" },
        chartDimensionName: pane?.chartDimensionName,
        auxiliaryRole: pane?.auxiliaryRole,
        description: variableMetadata.description,
        descriptionShort: variableMetadata.descriptionShort,
        descriptionFromProducer: variableMetadata.descriptionFromProducer,
        attributionShort,
        titleVariant: variableMetadata.presentation?.titleVariant,
        topicTagsLinks: variableMetadata.presentation?.topicTagsLinks ?? [],
        attributions: getAttributionFragmentsFromVariable(variableMetadata),
        descriptionKey: variableMetadata.descriptionKey,
        descriptionProcessing: variableMetadata.descriptionProcessing,
        owidProcessingLevel: variableMetadata.processingLevel,
        dateRange: variableMetadata.timespan ?? "",
        lastUpdated: lastUpdated,
        nextUpdate: nextUpdate,
        relatedCharts: [],
        relatedResearch: [],
        source: variableMetadata.source,
        origins: variableMetadata.origins ?? [],
        chartConfig: partialGrapherConfig as Record<string, unknown>,
        license: partialGrapherConfig.license,
        unit: variableMetadata.display?.unit ?? variableMetadata.unit,
        unitConversionFactor: variableMetadata.display?.conversionFactor,
    }
}
