import { describe, it, expect } from "vitest"
import Ajv from "ajv"
import addFormats from "ajv-formats"
import {
    ChartRevisionsTableName,
    ChartSlugRedirectsTableName,
    ChartTagsTableName,
    ChartsTableName,
    TagsTableName,
} from "@ourworldindata/types"
import { latestGrapherConfigSchema } from "@ourworldindata/grapher"
import { getAdminTestEnv } from "./testEnv.js"

const env = getAdminTestEnv()

const config = {
    $schema: latestGrapherConfigSchema,
    slug: "agent-chart",
    title: "Agent chart",
    subtitle: "Original subtitle",
    chartTypes: ["LineChart"],
    map: { time: 2000, hideTimeline: true },
}

async function createChart(): Promise<number> {
    const { chartId } = await env.request({
        method: "POST",
        path: "/charts",
        body: JSON.stringify(config),
    })
    return chartId
}

describe("Agent tools", { timeout: 10000 }, () => {
    it("publishes input schemas that compile", async () => {
        const { tools } = await env.fetchJson("/agent/tools.json")
        const ajv = new Ajv({ strict: false })
        addFormats(ajv)
        const validators = Object.fromEntries(
            tools.map((tool: any) => [tool.name, ajv.compile(tool.inputSchema)])
        )
        const edit = { chartId: 1, expectedVersion: 1 }
        expect(validators.edit_chart({ ...edit, patch: { note: "a" } })).toBe(
            true
        )
        expect(validators.edit_chart({ ...edit, patch: { nope: "a" } })).toBe(
            false
        )
    })

    it("serves the schema of single config properties", async () => {
        const one = await env.fetchJson("/agent/config-schema?properties=yAxis")
        expect(Object.keys(one.properties)).toEqual(["yAxis"])
        expect(Object.keys(one.$defs)).toEqual(["axis"])
        const two = await env.fetchJson(
            "/agent/config-schema?properties=title&properties=note"
        )
        expect(Object.keys(two.properties)).toEqual(["title", "note"])
        expect(two.$defs).toEqual({})
    })

    it("finds and reads a chart", async () => {
        const chartId = await createChart()
        const { charts } = await env.fetchJson(
            "/agent/charts?search=agent%20ch"
        )
        expect(charts.map((chart: any) => chart.id)).toEqual([chartId])
        const chart = await env.fetchJson(`/agent/charts/${chartId}`)
        expect(chart.config.title).toBe("Agent chart")
    })

    it("merges an edit into the config", async () => {
        const chartId = await createChart()
        const { config: edited } = await env.request({
            method: "PATCH",
            path: `/agent/charts/${chartId}`,
            body: JSON.stringify({
                expectedVersion: 1,
                patch: { title: "New", subtitle: null, map: { time: 2010 } },
            }),
        })
        expect(edited).toMatchObject({
            title: "New",
            version: 2,
            map: { time: 2010, hideTimeline: true },
        })
        expect(edited.subtitle).toBeUndefined()
    })

    it("records that an agent made an edit, and in which conversation", async () => {
        const chartId = await createChart()
        const conversationUrl = "https://agents.owid.io/c/abc"
        const edit = (url: string) =>
            fetch(`${env.baseUrl}/agent/charts/${chartId}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${env.apiKey}`,
                    "x-agent-conversation": url,
                },
                body: JSON.stringify({
                    expectedVersion: 1,
                    patch: { note: "a" },
                }),
            })
        expect((await edit("https://example.com/")).status).toBe(400)
        expect((await edit(conversationUrl)).status).toBe(200)

        const revisions = await env
            .testKnex(ChartRevisionsTableName)
            .where({ chartId })
            .orderBy("id")
        expect(revisions).toMatchObject([
            { isAgentEdit: 0, agentConversationUrl: null },
            { isAgentEdit: 1, agentConversationUrl: conversationUrl },
        ])
    })

    it.each([
        ["a stale version", { expectedVersion: 7, patch: { note: "a" } }, 409],
        ["an unknown key", { expectedVersion: 1, patch: { nope: "a" } }, 400],
        [
            "publishing",
            { expectedVersion: 1, patch: { isPublished: true } },
            400,
        ],
        [
            "an unknown field",
            { expectedVersion: 1, patch: { note: "a" }, force: true },
            400,
        ],
    ])("rejects an edit with %s", async (_name, body, expectStatus) => {
        const chartId = await createChart()
        await env.request({
            method: "PATCH",
            path: `/agent/charts/${chartId}`,
            body: JSON.stringify(body),
            expectStatus,
        })
        const chart = await env.testKnex(ChartsTableName).first()
        expect(chart.published).toBeFalsy()
        const { config: stored } = await env.fetchJson(
            `/agent/charts/${chartId}`
        )
        expect(stored.version).toBe(1)
    })

    it("adds tags without removing any", async () => {
        const chartId = await createChart()
        await env.testKnex(TagsTableName).insert([
            { id: 9001, name: "Agent tag one" },
            { id: 9002, name: "Agent tag two" },
        ])
        for (const tagId of [9001, 9002]) {
            await env.request({
                method: "POST",
                path: `/agent/charts/${chartId}/tags`,
                body: JSON.stringify({ tagIds: [tagId] }),
            })
        }
        const rows = await env.testKnex(ChartTagsTableName).where({ chartId })
        expect(rows.map((row) => row.tagId).sort()).toEqual([9001, 9002])
    })

    it("adds a redirect", async () => {
        const chartId = await createChart()
        await env.request({
            method: "POST",
            path: `/agent/charts/${chartId}/redirects`,
            body: JSON.stringify({ slug: "old-agent-chart" }),
        })
        expect(await env.getCount(ChartSlugRedirectsTableName)).toBe(1)
    })
})
