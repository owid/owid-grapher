import { expect, it, describe } from "vitest"

import type { DataPageDataV2, IndicatorPaneData } from "@ourworldindata/types"
import {
    countDescriptionKeyBullets,
    getIndicatorLabels,
    getProducerDocsLabel,
    isDescriptionColumnShorter,
    splitDescriptionKey,
} from "./datapageUtils.js"

describe(splitDescriptionKey, () => {
    it("returns empty strings for empty input", () => {
        expect(splitDescriptionKey("")).toEqual({ preview: "", remainder: "" })
    })

    it("shows a short text in full", () => {
        const text = "A single paragraph."
        expect(splitDescriptionKey(text)).toEqual({
            preview: text,
            remainder: "",
        })
    })

    it("splits a bulleted list after the third bullet", () => {
        const text = ["- one", "- two", "- three", "- four", "- five"].join(
            "\n"
        )
        expect(splitDescriptionKey(text)).toEqual({
            preview: "- one\n- two\n- three",
            remainder: "- four\n- five",
        })
    })

    it("shows a list of three or fewer bullets in full", () => {
        const text = "- one\n- two\n- three"
        expect(splitDescriptionKey(text)).toEqual({
            preview: text,
            remainder: "",
        })
    })

    it("keeps nested bullets attached to their parent bullet", () => {
        const text = [
            "- one",
            "- two",
            "- three",
            "  - three a",
            "  - three b",
            "- four",
        ].join("\n")
        expect(splitDescriptionKey(text)).toEqual({
            preview: "- one\n- two\n- three\n  - three a\n  - three b",
            remainder: "- four",
        })
    })

    it("includes intro paragraphs before a list in the preview", () => {
        const text = [
            "Some intro.",
            "",
            "- one",
            "- two",
            "- three",
            "- four",
        ].join("\n")
        expect(splitDescriptionKey(text)).toEqual({
            preview: "Some intro.\n\n- one\n- two\n- three",
            remainder: "- four",
        })
    })

    it("splits plain paragraphs after the second one", () => {
        const text = ["First paragraph.", "", "Second one.", "", "Third."].join(
            "\n"
        )
        expect(splitDescriptionKey(text)).toEqual({
            preview: "First paragraph.\n\nSecond one.",
            remainder: "Third.",
        })
    })

    it("keeps multi-line paragraphs together", () => {
        const text = [
            "First line",
            "continues here.",
            "",
            "Second.",
            "",
            "Third.",
        ].join("\n")
        expect(splitDescriptionKey(text)).toEqual({
            preview: "First line\ncontinues here.\n\nSecond.",
            remainder: "Third.",
        })
    })

    it("shows the first heading's section when the text has headings", () => {
        const text = [
            "# What it measures",
            "Some explanation.",
            "",
            "More of it.",
            "",
            "# Caveats",
            "A caveat.",
        ].join("\n")
        expect(splitDescriptionKey(text)).toEqual({
            preview: "# What it measures\n\nSome explanation.\n\nMore of it.",
            remainder: "# Caveats\n\nA caveat.",
        })
    })

    it("shows a text with a single heading in full", () => {
        const text = "# Heading\nSome explanation."
        expect(splitDescriptionKey(text)).toEqual({
            preview: "# Heading\n\nSome explanation.",
            remainder: "",
        })
    })

    it("never splits inside a fenced code block", () => {
        const text = [
            "# Heading one",
            "body one",
            "",
            "```",
            "# fake heading in code",
            "more code",
            "```",
            "",
            "# Heading two",
            "body two",
        ].join("\n")
        const { preview, remainder } = splitDescriptionKey(text)
        expect(preview).toContain("# fake heading in code")
        expect(preview).toMatch(/```[\s\S]*```/)
        expect(remainder).toBe("# Heading two\n\nbody two")
    })

    it("cuts a preview of few but very long bullets down to the budget", () => {
        // three bullets à ~700 chars — block-count rules alone would show all
        const bullet = `- Rationale: ${"lorem ipsum ".repeat(60)}`
        const text = [bullet, bullet, bullet].join("\n")
        const { preview, remainder } = splitDescriptionKey(text)
        expect(preview).toBe(bullet)
        expect(remainder).toBe([bullet, bullet].join("\n"))
    })

    it("doesn't count link URLs toward the preview budget", () => {
        // three bullets of ~330 visible chars each, plus a long link URL in
        // every bullet — visible text fits the budget, raw markdown wouldn't
        const url = `https://example.org/${"very-long-path/".repeat(10)}`
        const bullet = `- ${"lorem ipsum ".repeat(26)}[read more](${url})`
        const text = [bullet, bullet, bullet].join("\n")
        expect(splitDescriptionKey(text)).toEqual({
            preview: text,
            remainder: "",
        })
    })

    it("keeps a single over-budget block intact in the preview", () => {
        const long = "word ".repeat(500).trim()
        expect(splitDescriptionKey(long)).toEqual({
            preview: long,
            remainder: "",
        })
    })
})

describe(getProducerDocsLabel, () => {
    it("uses the indicator's short attribution when it has one", () => {
        expect(
            getProducerDocsLabel({
                attributionShort: "V-Dem",
                origins: [{ producer: "Varieties of Democracy" }],
            })
        ).toEqual("V-Dem")
    })

    it("names the one producer, by its short name if it has one", () => {
        expect(
            getProducerDocsLabel({
                origins: [
                    {
                        producer: "World Health Organization",
                        attributionShort: "WHO",
                    },
                ],
            })
        ).toEqual("WHO")
        expect(
            getProducerDocsLabel({
                origins: [
                    { producer: "Transparency International" },
                    { producer: "Transparency International" },
                ],
            })
        ).toEqual("Transparency International")
    })

    it("uses the producer's name when its sources' short names differ", () => {
        expect(
            getProducerDocsLabel({
                origins: [
                    { producer: "United Nations", attributionShort: "UN WPP" },
                    { producer: "United Nations", attributionShort: "UN SDG" },
                ],
            })
        ).toEqual("United Nations")
    })

    it("stays generic with several producers, or none", () => {
        expect(
            getProducerDocsLabel({
                origins: [{ producer: "Geyer et al." }, { producer: "OECD" }],
            })
        ).toEqual("Principal data source")
        expect(getProducerDocsLabel({ origins: [] })).toEqual(
            "Principal data source"
        )
    })
})

describe(getIndicatorLabels, () => {
    const pane = (fields: Partial<DataPageDataV2>): IndicatorPaneData => ({
        datapageData: {
            title: { title: "Population" },
            ...fields,
        } as DataPageDataV2,
    })

    it("leaves out title variants when the names differ", () => {
        expect(
            getIndicatorLabels([
                pane({
                    title: { title: "Life expectancy" },
                    titleVariant: "Long-run data",
                }),
                pane({ titleVariant: "Long-run data", auxiliaryRole: "size" }),
            ])
        ).toEqual(["Life expectancy", "Population (size)"])
    })

    it("adds the title variant to names that would otherwise repeat", () => {
        expect(
            getIndicatorLabels([
                pane({}),
                pane({ titleVariant: "with medium scenario projections" }),
                pane({ title: { title: "Population peak status" } }),
            ])
        ).toEqual([
            "Population",
            "Population – with medium scenario projections",
            "Population peak status",
        ])
    })

    it("doesn't count a name as repeated when the roles tell it apart", () => {
        expect(
            getIndicatorLabels([
                pane({ titleVariant: "historical" }),
                pane({ titleVariant: "projected", auxiliaryRole: "size" }),
            ])
        ).toEqual(["Population", "Population (size)"])
    })

    it("prefers the chart's own name for an indicator", () => {
        expect(
            getIndicatorLabels([
                pane({ chartDimensionName: "Women" }),
                pane({ chartDimensionName: "Men" }),
            ])
        ).toEqual(["Women", "Men"])
    })
})

describe(countDescriptionKeyBullets, () => {
    it("counts nothing in prose", () => {
        expect(countDescriptionKeyBullets("A single paragraph.")).toEqual(0)
        expect(countDescriptionKeyBullets("")).toEqual(0)
    })

    it("counts the bullets of a list", () => {
        expect(countDescriptionKeyBullets("- one\n- two\n- three")).toEqual(3)
    })

    it("counts numbered and loose lists too", () => {
        expect(countDescriptionKeyBullets("1. one\n\n2. two")).toEqual(2)
    })

    it("doesn't count nested bullets or intro paragraphs", () => {
        const text = [
            "Some intro.",
            "",
            "- one",
            "  - one a",
            "  - one b",
            "- two",
        ].join("\n")
        expect(countDescriptionKeyBullets(text)).toEqual(2)
    })
})

describe(isDescriptionColumnShorter, () => {
    const bullets = (n: number): string =>
        Array.from({ length: n }, (_, i) => `- bullet ${i}`).join("\n")

    it("is shorter without a descriptionKey or below five bullets", () => {
        expect(isDescriptionColumnShorter(undefined)).toBe(true)
        expect(isDescriptionColumnShorter("Prose only.")).toBe(true)
        expect(isDescriptionColumnShorter(bullets(4))).toBe(true)
    })

    it("is taller from five bullets", () => {
        expect(isDescriptionColumnShorter(bullets(5))).toBe(false)
        expect(isDescriptionColumnShorter(bullets(12))).toBe(false)
    })
})
