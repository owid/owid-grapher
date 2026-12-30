import crypto from "crypto"
import * as z from "zod"
import { DodsTableName, JsonError } from "@ourworldindata/types"
import * as db from "../../../db/db.js"
import * as dodDb from "../../../db/model/Dod.js"
import { createDod, updateDod } from "../dods.js"
import {
    AgentTool,
    asRequest,
    defineTool,
    expectSuccess,
    id,
    limit,
    matches,
    offset,
    search,
} from "./defineTool.js"

const dodId = id("Numeric DoD id")
const content = z.string().min(1).describe("Markdown")

// Not `updatedAt`, which only has a resolution of one second
function hashContent(content: string): string {
    return crypto
        .createHash("sha256")
        .update(content)
        .digest("hex")
        .slice(0, 12)
}

async function expectDod(trx: db.KnexReadonlyTransaction, dodId: number) {
    const dod = (await dodDb.getDods(trx)).find((dod) => dod.id === dodId)
    if (!dod) throw new JsonError(`No DoD with id ${dodId}`, 404)
    return dod
}

export const dodTools: AgentTool[] = [
    defineTool({
        name: "list_dods",
        description:
            "Find details on demand (DoDs): the definitions that text links to as [term](#dod:name).",
        method: "GET",
        path: "/agent/dods",
        input: z.strictObject({ search, limit, offset }),
        run: async ({ search, limit, offset }, { trx }) => {
            const found = (await dodDb.getDods(trx)).filter((dod) =>
                matches(search, dod.name, dod.content)
            )
            return {
                total: found.length,
                dods: found.slice(offset, offset + limit).map((dod) => ({
                    ...dod,
                    contentHash: hashContent(dod.content),
                })),
            }
        },
    }),
    defineTool({
        name: "get_dod_usage",
        description: "List where a DoD is linked from.",
        method: "GET",
        path: "/agent/dods/:dodId/usage",
        input: z.strictObject({ dodId }),
        run: async ({ dodId }, { trx }) => {
            const { name } = await expectDod(trx, dodId)
            const usage = await dodDb.getDodsUsage(trx)
            return { usage: usage[name] ?? [] }
        },
    }),
    defineTool({
        name: "create_dod",
        description: "Create a DoD. It goes live with the next deploy.",
        method: "POST",
        path: "/agent/dods",
        input: z.strictObject({
            name: z
                .string()
                .regex(/^[^\s()[\]#]+$/)
                .describe("Used in links as #dod:name"),
            content,
        }),
        run: async (body, { res, trx }) => {
            const dods = await dodDb.getDods(trx)
            if (dods.some((dod) => dod.name === body.name))
                throw new JsonError(`A DoD named ${body.name} exists`, 400)
            return expectSuccess(await createDod(asRequest({ body }), res, trx))
        },
    }),
    defineTool({
        name: "edit_dod",
        description:
            "Replace a DoD's content. It changes everywhere the DoD is linked from, after the next deploy.",
        method: "PATCH",
        path: "/agent/dods/:dodId",
        input: z.strictObject({
            dodId,
            expectedContentHash: z
                .string()
                .describe("The `contentHash` of the DoD you are editing"),
            content,
        }),
        run: async ({ dodId, expectedContentHash, content }, { res, trx }) => {
            await db.knexRaw(
                trx,
                `SELECT id FROM ${DodsTableName} WHERE id = ? FOR UPDATE`,
                [dodId]
            )
            const dod = await expectDod(trx, dodId)
            if (hashContent(dod.content) !== expectedContentHash)
                throw new JsonError(
                    `DoD ${dodId} has changed. Get it again and redo your edit.`,
                    409
                )
            return expectSuccess(
                await updateDod(
                    asRequest({
                        params: { id: String(dodId) },
                        body: { content },
                    }),
                    res,
                    trx
                )
            )
        },
    }),
]
