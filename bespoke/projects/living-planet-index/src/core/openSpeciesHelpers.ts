import { TextWrap } from "@ourworldindata/components/src/TextWrap/TextWrap.js"

import { SPECIES_PHOTOS_URL } from "./constants.js"
import type {
    DescriptionsByScientificName,
    Photo,
    SpeciesDescription,
} from "./livingPlanetDataHelpers.js"

export const WIKIPEDIA_LINK_TEXT = "Wikipedia"

const MAX_DESCRIPTION_LINES = 6

const DESCRIPTION_FONT_SIZE = 13
const CREDIT_FONT_SIZE = 12
const TEXT_FONT_WEIGHT = 500
const LINE_HEIGHT_PX = 16
const DESCRIPTION_MARGIN_PX = 16

const PHOTO_WIDTH_PX = 127
const PHOTO_HEIGHT_PX = 128
const PHOTO_GAP_PX = 16
const BLOCK_PADDING_TOP_PX = 8
const BLOCK_PADDING_RIGHT_PX = 8
const BLOCK_PADDING_BOTTOM_PX = 16
const BLOCK_PADDING_LEFT_PX = 25
const BLOCK_BORDER_PX = 1

export const OPEN_SPECIES_BLOCK_HEIGHT_PX =
    BLOCK_PADDING_TOP_PX +
    PHOTO_HEIGHT_PX +
    BLOCK_PADDING_BOTTOM_PX +
    BLOCK_BORDER_PX

const CREDIT_WIDTH_MARGIN_PX = 4

const FULL_WIDTH_CHARACTER_PATTERN =
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu

export type DescriptionState =
    | { status: "loading" }
    | {
          status: "found"
          description: SpeciesDescription
          wikipediaUrl: string
      }
    | { status: "missing" }

export interface FittedDescription {
    fullLines: readonly string[]
    lastLineTextBeforeLink: string
}

export interface CreditLink {
    text: string
    url: string
}

export interface PhotoCredit {
    author: CreditLink | null
    source: CreditLink
    licence: { text: string; url: string | null }
}

export function getDescriptionState(
    descriptions: DescriptionsByScientificName | undefined,
    scientificName: string
): DescriptionState {
    if (!descriptions) return { status: "loading" }
    const description = descriptions.get(scientificName)
    if (!description) return { status: "missing" }
    return {
        status: "found",
        description,
        wikipediaUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(
            description.articleTitle.replace(/ /g, "_")
        )}`,
    }
}

export function getTextColumnWidthPx(blockWidthPx: number): number {
    return (
        blockWidthPx -
        BLOCK_PADDING_LEFT_PX -
        PHOTO_WIDTH_PX -
        PHOTO_GAP_PX -
        BLOCK_PADDING_RIGHT_PX
    )
}

export function getSpeciesPhotoUrl(photo: Photo): string {
    return `${SPECIES_PHOTOS_URL}/${photo.id}.webp`
}

export function getPhotoCredit(photo: Photo): PhotoCredit {
    const licence = getLicence(photo.licence)
    if (photo.source === "inaturalist") {
        const url = `https://www.inaturalist.org/photos/${photo.id}`
        return {
            author: { text: photo.photographer, url },
            source: { text: "iNaturalist", url },
            licence,
        }
    }
    const url = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(
        photo.fileName
    )}`
    return {
        author: photo.photographer ? { text: photo.photographer, url } : null,
        source: { text: "Wikimedia Commons", url },
        licence,
    }
}

export function countDescriptionLines(creditLineCount: number): number {
    const fittingLines = Math.floor(
        (PHOTO_HEIGHT_PX -
            DESCRIPTION_MARGIN_PX -
            creditLineCount * LINE_HEIGHT_PX) /
            LINE_HEIGHT_PX
    )
    return Math.max(1, Math.min(MAX_DESCRIPTION_LINES, fittingLines))
}

export function countCreditLines(
    credit: PhotoCredit,
    maxWidthPx: number
): number {
    const { author, source, licence } = credit
    const authorText = author ? `${author.text} / ` : ""
    const text = `Photo: ${authorText}${source.text}, ${licence.text}`
    const fullWidthCharacterCount =
        text.match(FULL_WIDTH_CHARACTER_PATTERN)?.length ?? 0
    return new TextWrap({
        text,
        maxWidth:
            maxWidthPx -
            CREDIT_WIDTH_MARGIN_PX -
            (fullWidthCharacterCount * CREDIT_FONT_SIZE) / 2,
        fontSize: CREDIT_FONT_SIZE,
        fontWeight: TEXT_FONT_WEIGHT,
    }).lineCount
}

export function fitDescription({
    text,
    maxWidthPx,
    maxLineCount,
}: {
    text: string
    maxWidthPx: number
    maxLineCount: number
}): FittedDescription {
    const words = text.split(" ")
    const wrapWords = (wordCount: number): TextWrap => {
        const ellipsis = wordCount < words.length ? "…" : ""
        return new TextWrap({
            text: `${words.slice(0, wordCount).join(" ")}${ellipsis} ${WIKIPEDIA_LINK_TEXT}`,
            maxWidth: maxWidthPx,
            fontSize: DESCRIPTION_FONT_SIZE,
            fontWeight: TEXT_FONT_WEIGHT,
        })
    }

    let wrap = wrapWords(words.length)
    if (wrap.lineCount > maxLineCount) {
        let fittingCount = 0
        let tooLongCount = words.length
        while (tooLongCount - fittingCount > 1) {
            const middle = Math.floor((fittingCount + tooLongCount) / 2)
            if (wrapWords(middle).lineCount <= maxLineCount)
                fittingCount = middle
            else tooLongCount = middle
        }
        wrap = wrapWords(fittingCount)
    }

    const lines = wrap.lines.map((line) => line.text)
    const lastLine = lines[lines.length - 1]
    return {
        fullLines: lines.slice(0, -1),
        lastLineTextBeforeLink: lastLine.slice(0, -WIKIPEDIA_LINK_TEXT.length),
    }
}

const CREATIVE_COMMONS_URL = "https://creativecommons.org"

const LICENCES_BY_CODE: ReadonlyMap<string, PhotoCredit["licence"]> = new Map([
    [
        "cc0",
        { text: "CC0", url: `${CREATIVE_COMMONS_URL}/publicdomain/zero/1.0/` },
    ],
    [
        "pd",
        {
            text: "public domain",
            url: `${CREATIVE_COMMONS_URL}/publicdomain/mark/1.0/`,
        },
    ],
    ["cc-by", getCreativeCommonsLicence("by", "4.0", "CC BY")],
    ["cc-by-sa", getCreativeCommonsLicence("by-sa", "4.0", "CC BY-SA")],
    ["cc-by-nc", getCreativeCommonsLicence("by-nc", "4.0", "CC BY-NC")],
    [
        "cc-by-nc-sa",
        getCreativeCommonsLicence("by-nc-sa", "4.0", "CC BY-NC-SA"),
    ],
])

const VERSIONED_LICENCE_PATTERN = /^cc-(by|by-sa)-(\d+\.\d+)$/

function getLicence(code: string): PhotoCredit["licence"] {
    const known = LICENCES_BY_CODE.get(code)
    if (known) return known
    const versioned = VERSIONED_LICENCE_PATTERN.exec(code)
    if (versioned) {
        const [, kind, version] = versioned
        return getCreativeCommonsLicence(
            kind,
            version,
            `CC ${kind.toUpperCase()} ${version}`
        )
    }
    return { text: code, url: null }
}

function getCreativeCommonsLicence(
    kind: string,
    version: string,
    text: string
): { text: string; url: string } {
    return {
        text,
        url: `${CREATIVE_COMMONS_URL}/licenses/${kind}/${version}/`,
    }
}
