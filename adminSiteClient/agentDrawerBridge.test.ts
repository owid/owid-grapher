import { describe, expect, it } from "vitest"
import {
    agentsServerOrigin,
    parseEmbedMessage,
    workItemFromAdminPath,
} from "./agentDrawerBridge.js"

describe(workItemFromAdminPath, () => {
    it("finds charts, multi-dims and gdocs", () => {
        expect(workItemFromAdminPath("/admin/charts/1234/edit")).toEqual({
            kind: "chart",
            externalId: "1234",
        })
        expect(workItemFromAdminPath("/multi-dims/energy-mix")).toEqual({
            kind: "multi-dim",
            externalId: "energy-mix",
        })
        expect(workItemFromAdminPath("/admin/gdocs/1AbC_d/preview")).toEqual({
            kind: "gdoc",
            externalId: "1AbC_d",
        })
        expect(workItemFromAdminPath("/admin/charts")).toBeNull()
        expect(workItemFromAdminPath("/admin/charts/create")).toBeNull()
    })
})

describe(parseEmbedMessage, () => {
    const source = {} as MessageEventSource
    const expected = { origin: "https://agents.owid.io", source }

    it("accepts the embed's messages from its own iframe only", () => {
        const data = { type: "owid-agents:ready" }
        expect(
            parseEmbedMessage(
                { origin: "https://agents.owid.io", source, data },
                expected
            )
        ).toEqual(data)
        expect(
            parseEmbedMessage(
                { origin: "https://evil.example", source, data },
                expected
            )
        ).toBeUndefined()
        expect(
            parseEmbedMessage(
                {
                    origin: "https://agents.owid.io",
                    source: {} as MessageEventSource,
                    data,
                },
                expected
            )
        ).toBeUndefined()
        expect(
            parseEmbedMessage(
                {
                    origin: "https://agents.owid.io",
                    source,
                    data: { type: "owid-agents:client-tool-call" },
                },
                expected
            )
        ).toBeUndefined()
    })
})

describe(agentsServerOrigin, () => {
    it("takes http(s) origins only", () => {
        expect(agentsServerOrigin("https://agents.owid.io/")).toBe(
            "https://agents.owid.io"
        )
        expect(agentsServerOrigin("javascript:alert(1)")).toBeUndefined()
        expect(agentsServerOrigin("not a url")).toBeUndefined()
    })
})
