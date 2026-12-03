export interface Box {
    x: number
    y: number
    width: number
    height: number
}

export interface LabelCandidate<T> {
    item: T
    /** Positions to try, best first */
    options: Box[]
}

function overlaps(a: Box, b: Box, padding: number): boolean {
    return (
        a.x < b.x + b.width + padding &&
        b.x < a.x + a.width + padding &&
        a.y < b.y + b.height + padding &&
        b.y < a.y + a.height + padding
    )
}

function fits(box: Box, bounds: Box): boolean {
    return (
        box.x >= bounds.x &&
        box.y >= bounds.y &&
        box.x + box.width <= bounds.x + bounds.width &&
        box.y + box.height <= bounds.y + bounds.height
    )
}

export interface PlacedLabel<T> {
    item: T
    box: Box
    optionIndex: number
}

/**
 * Greedy label placement: candidates are placed in order, each at the
 * option with the lowest `cost` among those that stay inside `bounds` and
 * clear of `obstacles` and of every label already placed, the earliest on a
 * tie. Without a cost, that's the first free option. An infinite cost rules an
 * option out. Candidates with no free option are dropped.
 */
export function placeLabels<T>(
    candidates: LabelCandidate<T>[],
    bounds: Box,
    {
        obstacles = [],
        padding = 2,
        cost,
    }: {
        obstacles?: Box[]
        padding?: number
        cost?: (option: PlacedLabel<T>, placed: PlacedLabel<T>[]) => number
    } = {}
): PlacedLabel<T>[] {
    const placed: PlacedLabel<T>[] = []
    for (const { item, options } of candidates) {
        let best: { optionIndex: number; cost: number } | undefined
        for (const [optionIndex, box] of options.entries()) {
            const isFree =
                fits(box, bounds) &&
                !obstacles.some((other) => overlaps(box, other, padding)) &&
                !placed.some(({ box: other }) => overlaps(box, other, padding))
            if (!isFree) continue
            if (!cost) {
                best = { optionIndex, cost: 0 }
                break
            }
            const optionCost = cost({ item, box, optionIndex }, placed)
            if (optionCost === Infinity) continue
            if (best === undefined || optionCost < best.cost)
                best = { optionIndex, cost: optionCost }
        }
        if (best)
            placed.push({
                item,
                box: options[best.optionIndex],
                optionIndex: best.optionIndex,
            })
    }
    return placed
}
