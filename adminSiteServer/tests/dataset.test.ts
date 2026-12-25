import { describe, expect, it } from "vitest"
import { DatasetsTableName, DbPlainDataset } from "@ourworldindata/types"
import { seedDataset } from "./fixtures.js"
import { getAdminTestEnv } from "./testEnv.js"

const env = getAdminTestEnv()

describe("Dataset page", { timeout: 20000 }, () => {
    async function addDataset(
        id: number,
        fields: Partial<DbPlainDataset>
    ): Promise<void> {
        await seedDataset(env, id, [id])
        await env.testKnex(DatasetsTableName).where({ id }).update(fields)
    }

    it("links to the latest active, dated version of the same dataset", async () => {
        await addDataset(1, { shortName: "energy", version: "2024-01-01" })
        await addDataset(2, { shortName: "energy", version: "2025-01-01" })
        await addDataset(3, { shortName: "energy", version: "2026-01-01" })
        await addDataset(4, {
            shortName: "energy",
            version: "2026-06-01",
            isArchived: true,
        })
        await addDataset(5, { shortName: "energy", version: "latest" })
        await addDataset(6, { shortName: "emissions", version: "2026-06-01" })

        const newerVersionOf = async (id: number) =>
            (await env.fetchJson(`/datasets/${id}.json`)).dataset.newerVersion
        expect(await newerVersionOf(1)).toEqual({
            id: 3,
            version: "2026-01-01",
        })
        expect(await newerVersionOf(3)).toBeNull()
        expect(await newerVersionOf(5)).toBeNull()
    })

    it("lists the owners, or none when the ETL set none", async () => {
        await addDataset(1, {
            owners: JSON.stringify(["Ada Lovelace", "", "Grace Hopper"]),
        })
        await addDataset(2, { owners: null })

        const ownersOf = async (id: number) =>
            (await env.fetchJson(`/datasets/${id}.json`)).dataset.owners
        expect(await ownersOf(1)).toEqual(["Ada Lovelace", "Grace Hopper"])
        expect(await ownersOf(2)).toEqual([])
    })
})
