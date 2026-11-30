import { ControlsRowLayout, findControlsRowLayout } from "./ControlsRowHelpers"

export interface CompactionStep {
    changedFields: string
    before: ControlsRowLayout
    after: ControlsRowLayout
}

export function listCompactionSteps(
    tabCount: number,
    canPromoteSetting = false
): CompactionStep[] {
    const layouts = listLayoutsInStepOrder(tabCount, canPromoteSetting)
    return layouts.slice(1).map((after, i) => {
        const before = layouts[i]
        const changes = Object.entries(flattenLayout(after))
            .filter(([field, value]) => flattenLayout(before)[field] !== value)
            .map(([field, value]) => `${field}: ${value}`)
        return { changedFields: changes.join(", "), before, after }
    })
}

function listLayoutsInStepOrder(
    tabCount: number,
    canPromoteSetting: boolean
): ControlsRowLayout[] {
    const layouts: ControlsRowLayout[] = []
    findControlsRowLayout(
        (layout) => {
            layouts.push(layout)
            return 1
        },
        0,
        tabCount,
        canPromoteSetting
    )
    return layouts
}

function flattenLayout(
    layout: ControlsRowLayout
): Record<string, string | number | boolean> {
    return {
        "tabs.labelMode": layout.tabs.labelMode,
        "tabs.visibleTabCount": layout.tabs.visibleTabCount,
        entityLabel: layout.entityLabel,
        settingsLabel: layout.settingsLabel,
        showTableFilter: layout.showTableFilter,
        fieldWidth: layout.fieldWidth,
        showPromotedSetting: layout.showPromotedSetting,
    }
}
