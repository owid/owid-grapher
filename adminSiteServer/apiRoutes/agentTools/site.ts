// Site redirects, deploys and the indicator search
import * as z from "zod"
import { BuildkiteTrigger } from "../../../baker/BuildkiteTrigger.js"
import { searchVariables } from "../../../db/model/Variable.js"
import { BUILDKITE_API_ACCESS_TOKEN } from "../../../settings/serverSettings.js"
import {
    handleGetSiteRedirects,
    handlePostNewSiteRedirect,
} from "../redirects.js"
import {
    AgentTool,
    asRequest,
    defineTool,
    limit,
    matches,
    offset,
    search,
} from "./defineTool.js"

// The rules of the admin's site redirects form (no trailing slash), and no
// whitespace, which would break the line in the baked `_redirects` file, or
// protocol-relative "//host" paths
const SOURCE_PATTERN = /^\/(?!\/)\S*[^/\s]$/
const TARGET_PATTERN = /^(\/|\/(?!\/)\S*[^/\s]|https?:\/\/\S*[^/\s])$/

export const siteTools: AgentTool[] = [
    defineTool({
        name: "list_site_redirects",
        description: "Find site redirects by source or target.",
        method: "GET",
        path: "/agent/site-redirects",
        input: z.strictObject({ search, limit, offset }),
        run: async ({ search, limit, offset }, { req, res, trx }) => {
            const { redirects } = await handleGetSiteRedirects(req, res, trx)
            const found = redirects.filter((redirect) =>
                matches(search, redirect.source, redirect.target)
            )
            return {
                total: found.length,
                redirects: found.slice(offset, offset + limit),
            }
        },
    }),
    defineTool({
        name: "add_site_redirect",
        description:
            "Redirect a path on ourworldindata.org elsewhere. It goes live with the next deploy and hides any page at that path. For a chart's old slug, use add_chart_redirect.",
        method: "POST",
        path: "/agent/site-redirects",
        input: z
            .strictObject({
                source: z
                    .string()
                    .regex(SOURCE_PATTERN)
                    .describe("Path starting with /, without a trailing slash"),
                target: z
                    .string()
                    .regex(TARGET_PATTERN)
                    .describe("Path starting with /, or a full URL"),
            })
            .refine(
                ({ source, target }) => source !== target,
                "source and target must differ"
            ),
        run: (body, { res, trx }) =>
            handlePostNewSiteRedirect(asRequest({ body }), res, trx),
    }),
    defineTool({
        name: "get_deploys",
        description:
            "List recent site builds and their state, to check whether a change is live yet.",
        method: "GET",
        path: "/agent/deploys",
        input: z.strictObject({
            limit: z.coerce.number().int().min(1).max(30).default(5),
        }),
        // Holds no database connection while waiting for Buildkite
        ownsTransactions: true,
        run: async ({ limit }) => ({
            // Local dev has no token, and so no deploys to list
            builds: BUILDKITE_API_ACCESS_TOKEN
                ? await new BuildkiteTrigger().listRecentBuilds(limit)
                : [],
        }),
    }),
    defineTool({
        name: "search_indicators",
        description:
            "Find indicators by name, most used first. The ids go into a chart's `dimensions`.",
        method: "GET",
        path: "/agent/indicators",
        input: z.strictObject({
            search: z.string().min(1),
            limit,
            offset,
        }),
        run: ({ search, limit, offset }, { trx }) =>
            searchVariables(search, limit, offset, trx),
    }),
]
