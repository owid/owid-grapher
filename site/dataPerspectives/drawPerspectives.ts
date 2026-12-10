import { type Perspective, type PerspectivePage } from "./perspectivePages.js"

export type TitleStyle = "question" | "claim"

/** A perspective as one visitor sees it: which title, and (by its index) where. */
export interface ShownPerspective {
    perspective: Perspective
    titleStyle: TitleStyle
    title: string
}

/** The panel opens with this many entries; "Show more" reveals as many again. */
export const PERSPECTIVES_PER_BATCH = 5

/**
 * A page may have more perspectives than this; each visitor then sees a
 * draw. While the perspectives are being written and reviewed, the limit is
 * high enough that "Show more" reaches every perspective of every page.
 */
export const MAX_PERSPECTIVES_SHOWN = 20

const SEED_STORAGE_KEY = "owid-data-perspectives-seed"

let fallbackSeed: number | undefined

function randomSeed(): number {
    return Math.floor(Math.random() * 2 ** 32)
}

/**
 * A random number kept in this browser, so a visitor's draw (which
 * perspectives, in what order, with which titles) stays the same on refresh
 * and on later visits. It identifies nobody and is never sent anywhere: only
 * the resulting order and title styles are logged.
 *
 * Without storage (private mode, blocked cookies) the seed lasts for this
 * page load only.
 */
export function getVisitorSeed(): number {
    try {
        const stored = window.localStorage.getItem(SEED_STORAGE_KEY)
        const parsed = stored === null ? NaN : Number(stored)
        if (Number.isInteger(parsed) && parsed >= 0) return parsed
        const seed = randomSeed()
        window.localStorage.setItem(SEED_STORAGE_KEY, String(seed))
        return seed
    } catch {
        fallbackSeed ??= randomSeed()
        return fallbackSeed
    }
}

/** FNV-1a: mixes the page slug into the seed, so pages draw independently. */
function hashString(text: string): number {
    let hash = 0x811c9dc5
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i)
        hash = Math.imul(hash, 0x01000193)
    }
    return hash >>> 0
}

/** mulberry32: a small seeded generator of numbers in [0, 1). */
function makeRandom(seed: number): () => number {
    let state = seed >>> 0
    return () => {
        state = (state + 0x6d2b79f5) >>> 0
        let t = state
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
    }
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
    const shuffled = [...items]
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    return shuffled
}

/**
 * Picks the perspectives one visitor sees on a page, their order and each
 * one's title style. The same seed always gives the same draw.
 *
 * - Order is shuffled, so a perspective's pull can be told apart from its
 *   position. With `pinLead` the page's lead perspective comes first.
 * - If the page has more than `maxShown` perspectives, the shown set is the
 *   first `maxShown` of that shuffle (the lead is always in it when pinned).
 * - The panel reveals the draw in batches of `batchSize`. Each title is a
 *   question or a claim at random, but a batch of two or more always has at
 *   least one of each.
 */
export function drawPerspectives({
    page,
    seed,
    pinLead,
    maxShown = MAX_PERSPECTIVES_SHOWN,
    batchSize = PERSPECTIVES_PER_BATCH,
}: {
    page: PerspectivePage
    seed: number
    pinLead: boolean
    maxShown?: number
    batchSize?: number
}): ShownPerspective[] {
    const random = makeRandom(seed ^ hashString(page.slug))

    let ordered = shuffle(page.perspectives, random)
    if (pinLead) {
        const lead = ordered.find(
            (perspective) => perspective.id === page.leadPerspectiveId
        )
        if (lead)
            ordered = [
                lead,
                ...ordered.filter((perspective) => perspective !== lead),
            ]
    }
    const shown = ordered.slice(0, maxShown)

    const styles: TitleStyle[] = []
    for (let start = 0; start < shown.length; start += batchSize) {
        const batch: TitleStyle[] = shown
            .slice(start, start + batchSize)
            .map(() => (random() < 0.5 ? "question" : "claim"))
        if (batch.length >= 2 && batch.every((style) => style === batch[0])) {
            const flipped = Math.floor(random() * batch.length)
            batch[flipped] = batch[0] === "question" ? "claim" : "question"
        }
        styles.push(...batch)
    }

    return shown.map((perspective, index) => ({
        perspective,
        titleStyle: styles[index],
        title:
            styles[index] === "question"
                ? perspective.questionTitle
                : perspective.claimTitle,
    }))
}
