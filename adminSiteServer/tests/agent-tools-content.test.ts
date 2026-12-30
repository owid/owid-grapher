import { describe, it, expect } from "vitest"
import sharp from "sharp"
import {
    ChartsTableName,
    DodsTableName,
    ImagesTableName,
    PostsGdocsTableName,
    PostsGdocsXTagsTableName,
    RedirectsTableName,
    TagsTableName,
} from "@ourworldindata/types"
import { latestGrapherConfigSchema } from "@ourworldindata/grapher"
import { getAdminTestEnv } from "./testEnv.js"

const env = getAdminTestEnv()

const post = (path: string, body: object, expectStatus?: number) =>
    env.request({
        method: "POST",
        path,
        body: JSON.stringify(body),
        expectStatus,
    })

const patch = (path: string, body: object, expectStatus?: number) =>
    env.request({
        method: "PATCH",
        path,
        body: JSON.stringify(body),
        expectStatus,
    })

async function insertImage(filename = "agent.png"): Promise<number> {
    const [imageId] = await env.testKnex(ImagesTableName).insert({
        filename,
        defaultAlt: "A cat",
        originalWidth: 10,
        originalHeight: 10,
        cloudflareId: "abc",
        updatedAt: Date.now(),
        userId: env.userId,
        hash: filename,
    })
    return imageId
}

describe("Agent content tools", { timeout: 10000 }, () => {
    it("publishes only requests the agents server accepts", async () => {
        const { tools } = await env.fetchJson("/agent/tools.json")
        const names = tools.map((tool: any) => tool.name)
        expect(new Set(names).size).toBe(names.length)
        for (const tool of tools) {
            expect(["GET", "POST", "PATCH"]).toContain(tool.method)
            expect(tool.path).toMatch(/^\/agent(\/(:?[A-Za-z][A-Za-z_-]*))+$/)
        }
        const upload = tools.find((tool: any) => tool.name === "upload_image")
        expect(upload.fileInputs).toEqual(["file"])
        expect(upload.inputSchema.properties.file.type).toBe("string")
    })

    it("creates a draft chart and a narrative chart of it", async () => {
        const { chartId, config } = await post("/agent/charts", {
            config: {
                title: "Draft",
                slug: "agent-draft",
                chartTypes: ["LineChart"],
            },
        })
        expect(config).toMatchObject({ title: "Draft", version: 1 })
        const chart = await env.testKnex(ChartsTableName).first()
        expect(chart.published).toBeFalsy()
        await post(
            "/agent/charts",
            { config: { $schema: latestGrapherConfigSchema } },
            400
        )

        const { narrativeChartId } = await post("/agent/narrative-charts", {
            name: "agent-narrative",
            parentChartId: chartId,
            patch: { title: "Narrative" },
        })
        const path = `/agent/narrative-charts/${narrativeChartId}`
        const before = await env.fetchJson(path)
        expect(before.configFull.title).toBe("Narrative")

        const edit = {
            expectedConfigHash: before.configHash,
            patch: { subtitle: "Added" },
        }
        await patch(path, edit)
        const after = await env.fetchJson(path)
        expect(after.configFull).toMatchObject({
            title: "Narrative",
            subtitle: "Added",
        })
        await patch(path, edit, 409)
    })

    it("creates and edits a DoD", async () => {
        const name = "agent-dod"
        await post("/agent/dods", { name, content: "Old" })
        await post("/agent/dods", { name, content: "Again" }, 400)
        const { dods } = await env.fetchJson(`/agent/dods?search=${name}`)
        const [dod] = dods
        const edit = { expectedContentHash: dod.contentHash, content: "New" }
        await patch(`/agent/dods/${dod.id}`, edit)
        await patch(`/agent/dods/${dod.id}`, edit, 409)
        const row = await env.testKnex(DodsTableName).where({ name }).first()
        expect(row.content).toBe("New")
        expect(await env.fetchJson(`/agent/dods/${dod.id}/usage`)).toEqual({
            usage: [],
        })
        // The test database reset leaves this table alone
        await env.testKnex(DodsTableName).where({ name }).delete()
    })

    it("adds a site redirect, without chains", async () => {
        const [a, b, c] = ["/agent-a", "/agent-b", "/agent-c"]
        const before = await env.getCount(RedirectsTableName)
        await post("/agent/site-redirects", { source: a, target: b })
        await post("/agent/site-redirects", { source: b, target: c }, 400)
        for (const [source, target] of [
            ["/", c],
            ["/agent x", c],
            [c, "//example.com/x"],
        ])
            await post("/agent/site-redirects", { source, target }, 400)
        expect(await env.getCount(RedirectsTableName)).toBe(before + 1)
        const { total } = await env.fetchJson(
            "/agent/site-redirects?search=agent-a"
        )
        expect(total).toBe(1)
        await env.testKnex(RedirectsTableName).where({ source: a }).delete()
    })

    it("finds docs and adds tags to them", async () => {
        await env.testKnex(PostsGdocsTableName).insert({
            id: "agent-doc",
            slug: "agent-doc",
            content: JSON.stringify({ type: "article", title: "Agent doc" }),
            published: 0,
            createdAt: new Date(),
            publicationContext: "unlisted",
        })
        const { gdocs } = await env.fetchJson(
            "/agent/gdocs?search=agent%20d&published=false&type=article"
        )
        expect(gdocs.map((gdoc: any) => gdoc.id)).toEqual(["agent-doc"])
        await env.testKnex(TagsTableName).insert([
            { id: 9001, name: "Agent tag one" },
            { id: 9002, name: "Agent tag two" },
        ])
        for (const tagId of [9001, 9002])
            await post("/agent/gdocs/agent-doc/tags", { tagIds: [tagId] })
        expect(await env.getCount(PostsGdocsXTagsTableName)).toBe(2)
    })

    it("finds images and sets their alt text", async () => {
        const imageId = await insertImage()
        const { images } = await env.fetchJson("/agent/images?search=CAT")
        expect(images.map((image: any) => image.id)).toEqual([imageId])
        await patch(`/agent/images/${imageId}`, { altText: "A dog" })
        const row = await env.testKnex(ImagesTableName).first()
        expect(row.defaultAlt).toBe("A dog")
        expect(await env.fetchJson(`/agent/images/${imageId}/usage`)).toEqual({
            docsAndSlideshows: [],
            staticViz: [],
        })
    })

    it("rejects uploads that aren't the image they claim to be", async () => {
        const png = await sharp({
            create: {
                width: 2,
                height: 2,
                channels: 3,
                background: "#fff",
            },
        })
            .png()
            .toBuffer()
        const file = png.toString("base64")
        await post("/agent/images", { filename: "a.jpg", file }, 400)
        await post(
            "/agent/images",
            { filename: "a.png", file: "aGVsbG8=" },
            400
        )
        await post("/agent/images", { filename: "a.png", file: "/x.png" }, 400)
        expect(await env.getCount(ImagesTableName)).toBe(0)
    })

    it("registers and updates a static viz", async () => {
        const imageId = await insertImage()
        const { staticViz } = await post("/agent/static-viz", {
            name: "agent-viz",
            sourceUrl: "https://example.com",
            imageId,
        })
        await patch(`/agent/static-viz/${staticViz.id}`, {
            description: "Updated",
        })
        await patch(
            `/agent/static-viz/${staticViz.id}`,
            { grapherSlug: "no-such-chart" },
            400
        )
        const found = await env.fetchJson("/agent/static-viz?search=updated")
        expect(found.total).toBe(1)
    })

    it("searches indicators", async () => {
        const result = await env.fetchJson("/agent/indicators?search=nothing")
        expect(result.variables).toEqual([])
    })
})
