export interface HoveredRow {
    speciesIndex: number
    populationIndex: number | null
}

export function areHoveredRowsEqual(
    a: HoveredRow | null,
    b: HoveredRow | null
): boolean {
    if (a === null || b === null) return a === b
    return (
        a.speciesIndex === b.speciesIndex &&
        a.populationIndex === b.populationIndex
    )
}
