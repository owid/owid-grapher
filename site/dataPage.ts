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

// Fewer articles than this are shown as they are; more are narrowed to the
// ones that share a topic tag with the page, topped up to this many if too few
// do
const MIN_RELATED_RESEARCH = 3

/**
 * The articles a data page lists under Research & Writing, from candidates
 * ordered by page views. Past three candidates, only those that share a topic
 * tag with the page are kept, but never fewer than three: if too few share
 * one, the most viewed of the rest fill the gap, in their original order.
 */
export function processRelatedResearch(
    candidates: DataPageRelatedResearch[],
    topicTags: string[]
): DataPageRelatedResearch[] {
    if (candidates.length <= MIN_RELATED_RESEARCH || topicTags.length === 0)
        return [...candidates]

    const onTopic = candidates.filter(
        (research) => intersection(research.tags, topicTags).length > 0
    )
    if (onTopic.length >= MIN_RELATED_RESEARCH) return onTopic

    const topUp = new Set(
        candidates
            .filter((research) => !onTopic.includes(research))
            .slice(0, MIN_RELATED_RESEARCH - onTopic.length)
    )
    return candidates.filter(
        (research) => onTopic.includes(research) || topUp.has(research)
    )
}
export function getDatapageDataV2(
    variableMetadata: OwidVariableWithSource,
    partialGrapherConfig: GrapherInterface,
    /**
     * Titles an indicator that has no public title in place of the chart's
     * title. Given for a chart with several indicators, whose title
     * describes all of them.
     */
    titleFallback?: string
): DataPageDataV2 {
    const lastUpdated = getLastUpdatedFromVariable(variableMetadata) ?? ""
    const nextUpdate = getNextUpdateFromVariable(variableMetadata)
    const attributionShort = getAttributionShortFromVariable(variableMetadata)
    return {
        status: "draft",
        title: variableMetadata.presentation?.titlePublic
            ? omitUndefinedValues({
                  title: variableMetadata.presentation?.titlePublic,
                  attributionShort,
                  titleVariant: variableMetadata.presentation?.titleVariant,
              })
            : {
                  title:
                      titleFallback ??
                      partialGrapherConfig.title ??
                      variableMetadata.display?.name ??
                      variableMetadata.name ??
                      "",
              },
        description: variableMetadata.description,
        // An indicator that is described only the old way is described by
        // that, as in the chart's Sources tab
        descriptionShort:
            variableMetadata.descriptionShort || variableMetadata.description,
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
