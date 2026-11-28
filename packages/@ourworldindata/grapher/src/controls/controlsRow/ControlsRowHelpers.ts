import { GrapherTabName } from "@ourworldindata/types"
import { Bounds } from "@ourworldindata/utils"

export type EntityLabelMode =
    | "full" // "Edit countries and regions"
    | "short" // "Edit countries", or "Edit" for a label without a suffix unless it keeps its entity
    | "actionOnly" // "Edit"

export interface EntityLabelParts {
    action: string
    entity: string
    entitySuffix?: string
    shouldKeepEntity?: boolean
}

export type FieldWidth = "full" | "compact"

export interface ControlsRowLayout {
    tabs: {
        labelMode: "label" | "icon"
        visibleTabCount: number
    }
    entityLabel: EntityLabelMode
    settingsLabel: "label" | "icon"
    showTableFilter: boolean
    fieldWidth: FieldWidth
}

export interface TabPartition {
    visible: GrapherTabName[]
    hidden: GrapherTabName[]
}

export type ControlsRowStep = (layout: ControlsRowLayout) => ControlsRowLayout

// Keep in sync with Controls.scss
const MENU_TOGGLE_FONT_SIZE_PX = 13
const MENU_TOGGLE_PADDING_PX = 7
const MENU_TOGGLE_BORDER_PX = 1
const MENU_TOGGLE_ICON_PX = 12
const MENU_TOGGLE_ICON_MARGIN_PX = 5
const MENU_TOGGLE_ICON_ONLY_MARGIN_PX = 2

const MAX_VISIBLE_TABS = 5

export function findControlsRowLayout(
    measureWidth: (layout: ControlsRowLayout) => number,
    maxWidth: number,
    tabCount: number
): ControlsRowLayout {
    const maxVisibleTabCount = Math.min(tabCount, MAX_VISIBLE_TABS)
    let layout = makeFullLayout(maxVisibleTabCount)
    for (const step of listCompactionSteps(maxVisibleTabCount)) {
        if (measureWidth(layout) <= maxWidth) return layout
        layout = step(layout)
    }
    return layout
}

export function pickVisibleTabs(
    tabs: GrapherTabName[],
    activeTab: GrapherTabName,
    count: number
): TabPartition {
    if (count >= tabs.length) return { visible: tabs, hidden: [] }

    const visible = tabs.slice(0, count)
    if (!visible.includes(activeTab)) visible[count - 1] = activeTab

    const hidden = tabs.filter((tab) => !visible.includes(tab))
    return { visible, hidden }
}

export function measureMenuToggleWidth(
    label: string,
    iconPx: number = MENU_TOGGLE_ICON_PX
): number {
    return (
        2 * (MENU_TOGGLE_PADDING_PX + MENU_TOGGLE_BORDER_PX) +
        iconPx +
        MENU_TOGGLE_ICON_MARGIN_PX +
        Bounds.forText(label, { fontSize: MENU_TOGGLE_FONT_SIZE_PX }).width
    )
}

export function measureIconOnlyMenuToggleWidth(): number {
    return (
        2 * (MENU_TOGGLE_PADDING_PX + MENU_TOGGLE_BORDER_PX) +
        MENU_TOGGLE_ICON_PX +
        2 * MENU_TOGGLE_ICON_ONLY_MARGIN_PX
    )
}

export function resolveEntityLabel(
    mode: EntityLabelMode,
    { action, entity, entitySuffix, shouldKeepEntity }: EntityLabelParts
): string {
    const actionAndEntity = `${action} ${entity}`
    switch (mode) {
        case "full":
            return `${actionAndEntity}${entitySuffix ?? ""}`
        case "short":
            return entitySuffix || shouldKeepEntity ? actionAndEntity : action
        case "actionOnly":
            return shouldKeepEntity ? actionAndEntity : action
    }
}

function makeFullLayout(maxVisibleTabCount: number): ControlsRowLayout {
    return {
        tabs: {
            labelMode: "label",
            visibleTabCount: maxVisibleTabCount,
        },
        entityLabel: "full",
        settingsLabel: "label",
        showTableFilter: true,
        fieldWidth: "full",
    }
}

function listCompactionSteps(maxVisibleTabCount: number): ControlsRowStep[] {
    return [
        setEntityLabel("short"),
        showSettingsAsIcon,
        compactFields,
        ...collapseTabs(maxVisibleTabCount),
        hideTableFilter(maxVisibleTabCount),
        ...collapseTabs(maxVisibleTabCount),
        setEntityLabel("actionOnly"),
    ]
}

function setEntityLabel(entityLabel: EntityLabelMode): ControlsRowStep {
    return (layout) => ({ ...layout, entityLabel })
}

function showSettingsAsIcon(layout: ControlsRowLayout): ControlsRowLayout {
    return { ...layout, settingsLabel: "icon" }
}

function collapseTabs(maxVisibleTabCount: number): ControlsRowStep[] {
    return [
        ...hideTabsOneByOne({ from: maxVisibleTabCount, downTo: 3 }),
        switchTabsToIcons(maxVisibleTabCount),
        ...hideTabsOneByOne({ from: maxVisibleTabCount, downTo: 3 }),
    ]
}

function hideTableFilter(visibleTabCount: number): ControlsRowStep {
    return (layout) => ({
        ...withTabs(layout, { labelMode: "label", visibleTabCount }),
        showTableFilter: false,
    })
}

function compactFields(layout: ControlsRowLayout): ControlsRowLayout {
    return { ...layout, fieldWidth: "compact" }
}

function hideTabsOneByOne({
    from,
    downTo,
}: {
    from: number
    downTo: number
}): ControlsRowStep[] {
    return Array.from({ length: Math.max(0, from - downTo) }, () => hideOneTab)
}

function hideOneTab(layout: ControlsRowLayout): ControlsRowLayout {
    return withTabs(layout, {
        visibleTabCount: layout.tabs.visibleTabCount - 1,
    })
}

function switchTabsToIcons(visibleTabCount: number): ControlsRowStep {
    return (layout) => withTabs(layout, { labelMode: "icon", visibleTabCount })
}

function withTabs(
    layout: ControlsRowLayout,
    tabs: Partial<ControlsRowLayout["tabs"]>
): ControlsRowLayout {
    return { ...layout, tabs: { ...layout.tabs, ...tabs } }
}
