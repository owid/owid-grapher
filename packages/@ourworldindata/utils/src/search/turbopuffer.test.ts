import { describe, expect, it } from "vitest"
import { rerankQuery } from "./turbopuffer.js"

describe(rerankQuery, () => {
    it("spells out the abbreviations the rerank model can't read", () => {
        expect(rerankQuery("tfr")).toBe("tfr (total fertility rate)")
        expect(rerankQuery("imr by sex")).toBe("imr by sex (infant mortality)")
    })

    it("leaves other queries as they are", () => {
        expect(rerankQuery("income")).toBe("income")
        expect(rerankQuery("death rate")).toBe("death rate")
    })
})
