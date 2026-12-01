import {
    JsonError,
    NormalizedTagGraph,
    PublicTagGraphArea,
} from "@ourworldindata/types"
import * as db from "../../db/db.js"
import { loadTagGraph, saveTagGraphEdges } from "../../db/model/TagGraph.js"
import { Request } from "../authentication.js"
import { HandlerResponse } from "../FunctionalRouter.js"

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
    const tagGraph = await loadTagGraph(trx)
    return tagGraph.toPublicAreas()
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

    await saveTagGraphEdges(trx, edges)
    return { success: true }
}
