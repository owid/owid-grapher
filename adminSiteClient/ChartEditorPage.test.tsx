/**
 * @vitest-environment happy-dom
 */
import { afterEach, describe, expect, it, vi } from "vitest"
import type { GrapherInterface } from "@ourworldindata/types"
import { ChartEditorPage } from "./ChartEditorPage.js"
import type { ConfigEditor } from "./ConfigEditor.js"

type Request = [path: string, body: unknown, method: string]

describe("ChartEditorPage renames through PATCH", () => {
    afterEach(() => {
        vi.unstubAllGlobals()
    })

    function makePage({
        savedSlug,
        published,
    }: {
        savedSlug: string | undefined
        published: boolean
    }): { page: ChartEditorPage; requests: Request[] } {
        const requests: Request[] = []
        const admin = {
            requestJSON: vi.fn(
                async (path: string, body: unknown, method: string) => {
                    requests.push([path, body, method])
                    return method === "PUT"
                        ? {
                              success: true,
                              savedPatch: { title: "Rents", slug: savedSlug },
                              newLog: {},
                          }
                        : { success: true }
                }
            ),
        }
        const page = new ChartEditorPage({ grapherId: 7 })
        page.context = { admin } as unknown as ChartEditorPage["context"]
        page.savedPatchConfig = { slug: savedSlug }
        page.published = published
        return { page, requests }
    }

    function makeEditor(slug: string | undefined): ConfigEditor {
        return {
            grapherState: {
                id: 7,
                slug,
                version: 3,
                displaySlug: "rents-by-city",
                effectiveTitle: "Rents",
            },
            isModified: false,
            markAsSaved: vi.fn(),
        } as unknown as ConfigEditor
    }

    async function save(
        page: ChartEditorPage,
        editedSlug: string | undefined
    ): Promise<GrapherInterface | void> {
        return page.onSave(
            { title: "Rents", slug: editedSlug },
            makeEditor(editedSlug)
        )
    }

    it.each([
        {
            name: "a published chart's edited slug",
            savedSlug: "rents",
            published: true,
            editedSlug: "rents-2",
            putSlug: "rents",
            patchSlug: "rents-2",
        },
        {
            name: "a draft's first slug",
            savedSlug: undefined,
            published: false,
            editedSlug: "rents-2",
            putSlug: undefined,
            patchSlug: "rents-2",
        },
        {
            name: "a published chart's cleared slug, as its display slug",
            savedSlug: "rents",
            published: true,
            editedSlug: undefined,
            putSlug: "rents",
            patchSlug: "rents-by-city",
        },
    ])(
        "saves $name with PUT on the saved slug, then PATCH",
        async ({ savedSlug, published, editedSlug, putSlug, patchSlug }) => {
            const { page, requests } = makePage({ savedSlug, published })

            const saved = await save(page, editedSlug)

            expect(requests.map(([, , method]) => method)).toEqual([
                "PUT",
                "PATCH",
            ])
            expect((requests[0][1] as GrapherInterface).slug).toBe(putSlug)
            expect(requests[1]).toEqual([
                "/api/charts/7",
                { slug: patchSlug },
                "PATCH",
            ])
            expect(saved).toMatchObject({ slug: patchSlug })
            expect(page.savedPatchConfig.slug).toBe(patchSlug)
        }
    )

    it("sends no PATCH when the slug is unchanged", async () => {
        const { page, requests } = makePage({
            savedSlug: "rents",
            published: true,
        })

        await save(page, "rents")

        expect(requests.map(([, , method]) => method)).toEqual(["PUT"])
        expect((requests[0][1] as GrapherInterface).slug).toBe("rents")
    })

    it("keeps a draft's saved slug when its slug field is cleared", async () => {
        const { page, requests } = makePage({
            savedSlug: "rents",
            published: false,
        })

        const saved = await save(page, undefined)

        expect(requests.map(([, , method]) => method)).toEqual(["PUT"])
        expect(saved).toMatchObject({ slug: "rents" })
    })

    it("publishes a draft with no slug under its display slug in one PATCH", async () => {
        vi.stubGlobal("confirm", () => true)
        const { page, requests } = makePage({
            savedSlug: undefined,
            published: false,
        })
        const editor = makeEditor(undefined)

        await page["saveActions"](editor).togglePublished()

        expect(requests).toEqual([
            [
                "/api/charts/7",
                { slug: "rents-by-city", published: true },
                "PATCH",
            ],
        ])
        expect(page.savedPatchConfig.slug).toBe("rents-by-city")
        expect(editor.grapherState.slug).toBe("rents-by-city")
        expect(editor.markAsSaved).toHaveBeenCalled()
    })

    it("publishes a draft that has a slug without renaming it", async () => {
        vi.stubGlobal("confirm", () => true)
        const { page, requests } = makePage({
            savedSlug: "rents",
            published: false,
        })

        await page["saveActions"](makeEditor("rents")).togglePublished()

        expect(requests).toEqual([
            ["/api/charts/7", { published: true }, "PATCH"],
        ])
    })
})
