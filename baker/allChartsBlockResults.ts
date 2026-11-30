import type { BakedAllChartsBlockResults } from "@ourworldindata/types"
import type { GdocPost } from "../db/model/Gdoc/GdocPost.js"
import { logErrorAndMaybeCaptureInSentry } from "../serverUtils/errorLog.js"
import { queryAllChartsBlock } from "../site/search/queries.js"

export async function fetchAllChartsBlockResults(
    gdoc: Pick<GdocPost, "hasAllChartsBlock" | "tags" | "slug">
): Promise<BakedAllChartsBlockResults | undefined> {
    if (!gdoc.hasAllChartsBlock || !gdoc.tags?.length) return undefined

    try {
        const page = await queryAllChartsBlock(
            gdoc.tags.map((tag) => tag.name),
            { textQuery: "", countries: [] },
            0
        )
        return { page, fetchedAtMs: Date.now() }
    } catch (error) {
        await logErrorAndMaybeCaptureInSentry(
            new Error(
                `Failed to fetch the all-charts block results for "${gdoc.slug}": ${error}`
            )
        )
        return undefined
    }
}
