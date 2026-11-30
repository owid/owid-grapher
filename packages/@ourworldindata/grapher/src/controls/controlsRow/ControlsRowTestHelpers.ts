import { ControlsRowLayout, findControlsRowLayout } from "./ControlsRowHelpers"

export interface CompactionStep {
    changedFields: string
    before: ControlsRowLayout
    after: ControlsRowLayout
}

interface CandidateLayoutOptions {
    tabCount: number
    canPromoteSetting?: boolean
}

export function listCompactionSteps(
    options: CandidateLayoutOptions
): CompactionStep[] {
    const layouts = listLayoutsInStepOrder(options)
    return layouts.slice(1).map((after, i) => {
        const before = layouts[i]
        const changes = Object.entries(flattenLayout(after))
            .filter(([field, value]) => flattenLayout(before)[field] !== value)
            .map(([field, value]) => `${field}: ${value}`)
        return { changedFields: changes.join(", "), before, after }
    })
}

function listLayoutsInStepOrder({
    tabCount,
    canPromoteSetting = false,
}: CandidateLayoutOptions): ControlsRowLayout[] {
    const layouts: ControlsRowLayout[] = []
    findControlsRowLayout({
        measureWidth: (layout) => {
            layouts.push(layout)
            return 1
        },
        maxWidth: 0,
        tabCount,
        canPromoteSetting,
    })
    return layouts
}

function flattenLayout(
    layout: ControlsRowLayout
): Record<string, string | number | boolean> {
    return {
        "tabs.labelMode": layout.tabs.labelMode,
        "tabs.visibleTabCount": layout.tabs.visibleTabCount,
        entityLabel: layout.entityLabel,
        settingsDisplay: layout.settingsDisplay,
        showTableFilter: layout.showTableFilter,
        fieldWidth: layout.fieldWidth,
    }
}
