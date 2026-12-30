import * as z from "zod"
import { JsonError } from "@ourworldindata/types"
import * as db from "../../../db/db.js"
import { Request } from "../../authentication.js"
import { HandlerResponse } from "../../FunctionalRouter.js"

export interface Context {
    req: Request
    res: HandlerResponse
    trx: db.KnexReadWriteTransaction
}

export interface AgentTool {
    name: string
    description: string
    method: "GET" | "POST" | "PATCH"
    /** Express path below the admin API; its params are part of the input */
    path: string
    input: z.ZodType
    /** Overrides the JSON Schema derived from `input` */
    inputSchema?: Record<string, unknown>
    /**
     * Inputs for which the agent names a file in its working directory. The
     * agents server sends the file's content instead, as base64.
     */
    fileInputs?: string[]
    /** The tool opens its own transactions, so `context.trx` is not set */
    ownsTransactions?: boolean
    run(rawInput: unknown, context: Context): Promise<unknown>
}

export function defineTool<Input extends z.ZodType>(
    tool: Omit<AgentTool, "input" | "run"> & {
        input: Input
        run(input: z.output<Input>, context: Context): Promise<unknown>
    }
): AgentTool {
    return {
        ...tool,
        run: (rawInput, context) => {
            const parsed = tool.input.safeParse(rawInput)
            if (!parsed.success)
                throw new JsonError(
                    `Invalid input:\n${z.prettifyError(parsed.error)}`,
                    400
                )
            return tool.run(parsed.data, context)
        },
    }
}

export function toInputSchema(input: z.ZodType): Record<string, unknown> {
    return z.toJSONSchema(input, { io: "input", target: "draft-7" })
}

/** The input schema of a tool whose `fileInputs` the agent fills with paths */
export function fileInputSchema(
    input: z.ZodType,
    fileInputs: Record<string, string>
): Record<string, unknown> {
    const schema = toInputSchema(input) as {
        properties: Record<string, unknown>
    }
    for (const [name, description] of Object.entries(fileInputs))
        schema.properties[name] = { type: "string", description }
    return schema
}

// Path and query params arrive as strings
export const id = (description: string) =>
    z.coerce.number().int().positive().describe(description)

export const limit = z.coerce.number().int().min(1).max(100).default(20)
export const offset = z.coerce.number().int().min(0).default(0)
export const search = z.string().optional()

/** A `LIKE` pattern matching any text that contains `search` */
export function likePattern(search: string | undefined): string {
    return `%${(search ?? "").replace(/[\\%_]/g, "\\$&")}%`
}

/** Whether one of `values` contains `search`, ignoring case */
export function matches(
    search: string | undefined,
    ...values: (string | null | undefined)[]
): boolean {
    if (!search) return true
    const needle = search.toLowerCase()
    return values.some((value) => value?.toLowerCase().includes(needle))
}

/** For calling an admin route handler with the given parts of a request */
export function asRequest(parts: {
    params?: Record<string, string>
    body?: unknown
    query?: Record<string, string>
}): Request {
    return { params: {}, body: {}, query: {}, ...parts } as unknown as Request
}

/**
 * Some admin handlers report a failure in a successful response. Throwing
 * instead rolls back the transaction and tells the agent it didn't work.
 */
export function expectSuccess<T>(result: T): T {
    const failed = result as {
        success?: boolean
        errorMessage?: string
        errorMsg?: string
        error?: { message?: string }
    }
    if (failed.success === false || failed.error)
        throw new JsonError(
            failed.errorMessage ??
                failed.errorMsg ??
                failed.error?.message ??
                "The operation failed",
            400
        )
    return result
}

/** Where the agent sends a link to the conversation that led to an edit */
const CONVERSATION_URL_HEADER = "x-agent-conversation"

/** The link ends up in the admin UI, so only the agents server's are accepted */
export function getConversationUrl(req: Request): string | undefined {
    const url = req.get(CONVERSATION_URL_HEADER)
    if (!url) return undefined
    const parsed = z
        .url({ protocol: /^https$/, hostname: /^agents\.owid\.io$/ })
        .max(512)
        .safeParse(url)
    if (!parsed.success)
        throw new JsonError(`Invalid ${CONVERSATION_URL_HEADER} header`, 400)
    return parsed.data
}
