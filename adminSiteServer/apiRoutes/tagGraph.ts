import {
    JsonError,
    NormalizedTagGraph,
    PublicTagGraphArea,
} from "@ourworldindata/types"
import * as db from "../../db/db.js"
import {
    loadTagGraph,
    loadTopicTagGraph,
    saveTagGraphEdges,
} from "../../db/model/TagGraph.js"
import { Request } from "../authentication.js"
import { HandlerResponse } from "../FunctionalRouter.js"
import { TOPIC_AREA_CHANGE_MESSAGE } from "./tags.js"

export async function handleGetTagGraph(
    _req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
): Promise<NormalizedTagGraph> {
    const tagGraph = await loadTagGraph(trx)
    return tagGraph.toNormalized()
}

export async function handleGetTopicTagGraph(
    _req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
): Promise<PublicTagGraphArea[]> {
    return loadTopicTagGraph(trx)
}

async function loadAreaTagIds(
    trx: db.KnexReadonlyTransaction
): Promise<Set<number>> {
    const tagGraph = await loadTagGraph(trx)
    return new Set(tagGraph.getAreas().map((area) => area.id))
}

export async function handlePostTagGraph(
    req: Request,
    _res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
): Promise<{ success: true }> {
    const edges = req.body?.edges as unknown
    if (edges === undefined) {
        throw new JsonError("No edges provided", 400)
    }

    const areaTagIds = await loadAreaTagIds(trx)
    await saveTagGraphEdges(trx, edges)
    const newAreaTagIds = await loadAreaTagIds(trx)

    // Reordering areas is fine; adding or removing one is not. Throwing here
    // rolls back the save.
    if (newAreaTagIds.symmetricDifference(areaTagIds).size > 0) {
        throw new JsonError(
            `This change adds or removes a top-level topic area. ${TOPIC_AREA_CHANGE_MESSAGE}`,
            400
        )
    }

    return { success: true }
}
