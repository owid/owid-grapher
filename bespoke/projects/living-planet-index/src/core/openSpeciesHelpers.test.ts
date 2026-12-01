import { describe, it, expect } from "vitest"
import { Bounds } from "@ourworldindata/utils"
import type { Photo } from "./livingPlanetDataHelpers.js"
import {
    countCreditLines,
    countDescriptionLines,
    fitDescription,
    fitRedListLine,
    getDescriptionState,
    getPhotoCredit,
    type FittedDescription,
} from "./openSpeciesHelpers.js"

const INATURALIST_PHOTO: Photo = {
    source: "inaturalist",
    id: 1234,
    photographer: "Jane Doe",
    licence: "cc-by-nc",
}

const COMMONS_PHOTO: Photo = {
    source: "commons",
    id: "abc",
    photographer: "John Roe",
    licence: "cc-by-sa-4.0",
    fileName: "Lion & cub.jpg",
}

describe(getPhotoCredit, () => {
    it("links an iNaturalist credit's author and source to the photo page", () => {
        const url = "https://www.inaturalist.org/photos/1234"
        expect(getPhotoCredit(INATURALIST_PHOTO)).toEqual({
            author: { text: "Jane Doe", url },
            source: { text: "iNaturalist", url },
            licence: {
                text: "CC BY-NC",
                url: "https://creativecommons.org/licenses/by-nc/4.0/",
            },
        })
    })

    it("links a Commons credit to the file page, encoding the file name", () => {
        const url =
            "https://commons.wikimedia.org/wiki/File:Lion%20%26%20cub.jpg"
        const credit = getPhotoCredit(COMMONS_PHOTO)
        expect(credit.author).toEqual({ text: "John Roe", url })
        expect(credit.source).toEqual({ text: "Wikimedia Commons", url })
    })

    it("has no author for a Commons photo without a photographer", () => {
        expect(
            getPhotoCredit({ ...COMMONS_PHOTO, photographer: "" }).author
        ).toBeNull()
    })

    it("reads a versioned licence code as its version", () => {
        expect(getPhotoCredit(COMMONS_PHOTO).licence).toEqual({
            text: "CC BY-SA 4.0",
            url: "https://creativecommons.org/licenses/by-sa/4.0/",
        })
        expect(
            getPhotoCredit({ ...COMMONS_PHOTO, licence: "cc-by-sa-2.5" })
                .licence
        ).toEqual({
            text: "CC BY-SA 2.5",
            url: "https://creativecommons.org/licenses/by-sa/2.5/",
        })
    })

    it("shows an unknown licence code as text without a link", () => {
        expect(
            getPhotoCredit({ ...INATURALIST_PHOTO, licence: "all-rights" })
                .licence
        ).toEqual({ text: "all-rights", url: null })
    })
})

describe(getDescriptionState, () => {
    const descriptions = new Map([
        [
            "Panthera leo",
            {
                firstParagraph: "A big cat.",
                articleTitle: "Lion of the savanna",
            },
        ],
    ])

    it("is loading until the descriptions have loaded", () => {
        expect(getDescriptionState(undefined, "Panthera leo")).toEqual({
            status: "loading",
        })
    })

    it("finds the description and links its Wikipedia article", () => {
        expect(getDescriptionState(descriptions, "Panthera leo")).toEqual({
            status: "found",
            description: descriptions.get("Panthera leo"),
            wikipediaUrl: "https://en.wikipedia.org/wiki/Lion_of_the_savanna",
        })
    })

    it("is missing for a species without a description", () => {
        expect(getDescriptionState(descriptions, "Unknown species")).toEqual({
            status: "missing",
        })
    })
})

describe(countDescriptionLines, () => {
    it("gives the description 6 lines beside a one-line credit or none", () => {
        expect(countDescriptionLines(0)).toBe(6)
        expect(countDescriptionLines(1)).toBe(6)
    })

    it("gives up a line for each extra credit line", () => {
        expect(countDescriptionLines(2)).toBe(5)
        expect(countDescriptionLines(3)).toBe(4)
    })

    it("keeps at least one line", () => {
        expect(countDescriptionLines(20)).toBe(1)
    })
})

describe(fitDescription, () => {
    const LONG_TEXT =
        "The common greenshank is a wader in the large family Scolopacidae, the typical waders. The genus name Tringa is the Neo-Latin name given to the green sandpiper by Aldrovandus in 1599 based on Ancient Greek trungas, a thrush-sized, white-rumped, tail-bobbing wading bird mentioned by Aristotle."

    function joinLines({
        fullLines,
        lastLineTextBeforeLink,
    }: FittedDescription): {
        lineCount: number
        text: string
    } {
        return {
            lineCount: fullLines.length + 1,
            text: [...fullLines, lastLineTextBeforeLink].join(" ").trim(),
        }
    }

    it("keeps every word of a description that fits", () => {
        const fitted = fitDescription({
            text: "A big cat.",
            maxWidthPx: 320,
            maxLineCount: 6,
        })
        expect(fitted).toEqual({
            fullLines: [],
            lastLineTextBeforeLink: "A big cat. ",
        })
    })

    it("cuts a long description at a word to exactly the line limit", () => {
        const { lineCount, text } = joinLines(
            fitDescription({
                text: LONG_TEXT,
                maxWidthPx: 320,
                maxLineCount: 3,
            })
        )
        expect(lineCount).toBe(3)
        expect(text.endsWith("…")).toBe(true)
        expect(LONG_TEXT.startsWith(text.slice(0, -1))).toBe(true)
        expect(LONG_TEXT.split(" ")).toContain(
            text.slice(0, -1).split(" ").at(-1)
        )
    })

    it("keeps every word of a description that fills the line limit exactly", () => {
        const uncut = joinLines(
            fitDescription({
                text: LONG_TEXT,
                maxWidthPx: 320,
                maxLineCount: 99,
            })
        )
        expect(
            joinLines(
                fitDescription({
                    text: LONG_TEXT,
                    maxWidthPx: 320,
                    maxLineCount: uncut.lineCount,
                })
            )
        ).toEqual(uncut)
    })

    it("fits more words into more lines", () => {
        const cutAt = (maxLineCount: number): number =>
            joinLines(
                fitDescription({
                    text: LONG_TEXT,
                    maxWidthPx: 320,
                    maxLineCount,
                })
            ).text.length
        expect(cutAt(2)).toBeLessThan(cutAt(3))
    })
})

describe(countCreditLines, () => {
    it("fits a short credit on one line", () => {
        expect(countCreditLines(getPhotoCredit(INATURALIST_PHOTO), 320)).toBe(1)
    })

    it("wraps a credit wider than the column", () => {
        expect(
            countCreditLines(
                getPhotoCredit({
                    ...COMMONS_PHOTO,
                    photographer:
                        "Clinton & Charles Robertson from Del Rio, Texas & San Marcos",
                }),
                320
            )
        ).toBe(2)
    })

    it("wraps a credit estimated within a few pixels of the column width", () => {
        const credit = getPhotoCredit(INATURALIST_PHOTO)
        const estimatedWidthPx = Bounds.forText(
            "Photo: Jane Doe / iNaturalist, CC BY-NC",
            { fontSize: 12, fontWeight: 500 }
        ).width
        expect(countCreditLines(credit, Math.ceil(estimatedWidthPx) + 2)).toBe(
            2
        )
    })

    it("counts full-width characters as wide enough to wrap a borderline credit", () => {
        const credit = getPhotoCredit({
            ...INATURALIST_PHOTO,
            photographer: "張智偉(Chang, Jack, Chih-Wei)",
        })
        expect(countCreditLines(credit, 320)).toBe(2)
    })
})

describe(fitRedListLine, () => {
    const status = { category: "CR", assessmentYear: 2010 } as const

    it("shows the prefix and the year when the line fits", () => {
        expect(fitRedListLine(status, 400)).toEqual({
            showPrefix: true,
            showYear: true,
        })
    })

    it("drops the year first", () => {
        expect(fitRedListLine(status, 290)).toEqual({
            showPrefix: true,
            showYear: false,
        })
    })

    it("drops the prefix when even prefix and badge do not fit", () => {
        expect(fitRedListLine(status, 200)).toEqual({
            showPrefix: false,
            showYear: false,
        })
    })

    it("never shows a year that is missing", () => {
        expect(
            fitRedListLine({ ...status, assessmentYear: null }, 400)
        ).toEqual({ showPrefix: true, showYear: false })
    })
})
