import {
    JsonError,
    FlatTagGraph,
    PublicTagGraphArea,
} from "@ourworldindata/types"
import * as db from "../../db/db.js"
import { loadTagGraph } from "../../db/model/TagGraph.js"
import * as R from "remeda"
import { Request } from "../authentication.js"
import { HandlerResponse } from "../FunctionalRouter.js"
import { TOPIC_AREA_CHANGE_MESSAGE } from "./tags.js"

export async function handleGetFlatTagGraph(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
) {
    const flatTagGraph = await db.getFlatTagGraph(trx)
    return flatTagGraph
}

export async function handleGetTopicTagGraph(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadonlyTransaction
): Promise<PublicTagGraphArea[]> {
    const tagGraph = await loadTagGraph(trx)
    return tagGraph.toPublicAreas()
}

export async function handlePostTagGraph(
    req: Request,
    res: HandlerResponse,
    trx: db.KnexReadWriteTransaction
) {
    const tagGraph = req.body?.tagGraph as unknown
    if (!tagGraph) {
        throw new JsonError("No tagGraph provided", 400)
    }

    function validateFlatTagGraph(
        tagGraph: Record<any, any>
    ): tagGraph is FlatTagGraph {
        if (R.isObjectType(tagGraph)) {
            for (const [key, value] of Object.entries(tagGraph)) {
                if (!R.isString(key) && isNaN(Number(key))) {
                    return false
                }
                if (!Array.isArray(value)) {
                    return false
                }
                for (const tag of value) {
                    if (
                        !(
                            R.isPlainObject(tag) &&
                            R.isNumber(tag.weight) &&
                            R.isNumber(tag.parentId) &&
                            R.isNumber(tag.childId)
                        )
                    ) {
                        return false
                    }
                }
            }
        }

        return true
    }

    const isValid = validateFlatTagGraph(tagGraph)
    if (!isValid) {
        throw new JsonError("Invalid tag graph provided", 400)
    }

    // Reordering areas is fine; adding or removing one is not.
    const { rootId, areaTagIds } = await db.getTopicAreaTagIds(trx)
    const newAreaTagIds = new Set(
        (tagGraph[rootId] ?? []).map(({ childId }) => childId)
    )
    if (newAreaTagIds.symmetricDifference(areaTagIds).size > 0) {
        throw new JsonError(
            `This change adds or removes a top-level topic area. ${TOPIC_AREA_CHANGE_MESSAGE}`,
            400
        )
    }

    await db.updateTagGraph(trx, tagGraph)
    return { success: true }
}
