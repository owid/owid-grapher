import { OwidGdocType, TagGraphNode, TagGraphRoot } from "@ourworldindata/types"

// Which topic pages a search recommends, independent of the search engine.

export const TOPIC_PAGE_TYPES: readonly OwidGdocType[] = [
    OwidGdocType.TopicPage,
    OwidGdocType.LinearTopicPage,
]

/**
 * How many of the best-ranked chart hits vote for the topics to recommend:
 * roughly the first few pages of chart results, i.e. the charts a searcher
 * would actually look at.
 */
export const TOPIC_VOTING_CHART_HITS = 50

/**
 * Ranks the topics behind a list of chart hits, best first. Each hit votes
 * for its topic tags with a weight that decays with its rank (reciprocal
 * rank), so the topics of the charts a searcher sees first win; a topic with
 * hundreds of poorly-ranked matches does not. Facet counts over every match
 * would do exactly that: "population" matches thousands of explorer views
 * about migration and natural disasters, which would outvote the Population
 * Growth charts ranked at the top.
 *
 * Only tags that are topics with a topic page count; areas are skipped even
 * though every chart carries one (they have no page of their own), and so
 * are searchable tags without a page.
 *
 * This is how search picks the topic pages to show for a query: charts
 * describe their subject in their titles ("GDP per capita"), while topic
 * pages are mostly charts and key indicators whose text isn't indexed, so a
 * full-text search over topic pages misses the very page a query is about
 * and surfaces pages that mention the term in passing instead.
 */
export function rankTopicsOfChartHits(
    hits: { tags?: string[] }[],
    tagGraph: TagGraphRoot
): { name: string; slug: string }[] {
    const areaNames = new Set(tagGraph.children.map((area) => area.name))
    const slugByTopicName = new Map<string, string>()
    const collectTopics = (node: TagGraphNode): void => {
        for (const child of node.children) {
            if (child.isTopic && child.slug && !areaNames.has(child.name))
                slugByTopicName.set(child.name, child.slug)
            collectTopics(child)
        }
    }
    collectTopics(tagGraph)

    // Map insertion order is first appearance, which breaks ties in favour
    // of the topic seen higher up.
    const scores = new Map<string, number>()
    hits.forEach((hit, rank) => {
        for (const tag of hit.tags ?? []) {
            if (!slugByTopicName.has(tag)) continue
            scores.set(tag, (scores.get(tag) ?? 0) + 1 / (rank + 1))
        }
    })

    return [...scores.entries()]
        .sort(([, a], [, b]) => b - a)
        .map(([name]) => ({ name, slug: slugByTopicName.get(name)! }))
}

