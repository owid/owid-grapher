import { GrapherTabName } from "@ourworldindata/types"
import { Bounds } from "@ourworldindata/utils"
import * as R from "remeda"

export type EntityLabelMode =
    | "full" // "Edit countries and regions"
    | "short" // "Edit countries", or "Edit" for a label without a suffix unless it keeps its entity
    | "actionOnly" // "Edit"

export type SettingsLabelMode = "label" | "icon"

export type SettingsDisplay =
    | SettingsLabelMode // the Settings button
    | "promoted" // the drawer's lone setting as a switch in the row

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
    settingsDisplay: SettingsDisplay
    showTableFilter: boolean
    fieldWidth: FieldWidth
}

export interface TabPartition {
    visible: GrapherTabName[]
    hidden: GrapherTabName[]
}

// Keep in sync with Controls.scss
const MENU_TOGGLE_FONT_SIZE_PX = 13
const MENU_TOGGLE_PADDING_PX = 7
const MENU_TOGGLE_BORDER_PX = 1
const MENU_TOGGLE_ICON_PX = 12
const MENU_TOGGLE_ICON_MARGIN_PX = 5
const MENU_TOGGLE_ICON_ONLY_MARGIN_PX = 2

const MIN_VISIBLE_TABS = 3

export function findControlsRowLayout({
    measureWidth,
    maxWidth,
    tabCount,
    canPromoteSetting,
}: {
    measureWidth: (layout: ControlsRowLayout) => number
    maxWidth: number
    tabCount: number
    canPromoteSetting: boolean
}): ControlsRowLayout {
    const layouts = listCandidateLayouts(tabCount, canPromoteSetting)
    return (
        layouts.find((layout) => measureWidth(layout) <= maxWidth) ??
        layouts[layouts.length - 1]
    )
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

function listCandidateLayouts(
    maxVisibleTabCount: number,
    canPromoteSetting: boolean
): ControlsRowLayout[] {
    const tabStates = listTabStates(maxVisibleTabCount)
    const full: ControlsRowLayout = {
        tabs: tabStates[0],
        entityLabel: "full",
        settingsDisplay: "label",
        showTableFilter: true,
        fieldWidth: "full",
    }
    const promotedSettings: ControlsRowLayout = {
        ...full,
        settingsDisplay: "promoted",
    }
    const shortEntity: ControlsRowLayout = { ...full, entityLabel: "short" }
    const iconSettings: ControlsRowLayout = {
        ...shortEntity,
        settingsDisplay: "icon",
    }
    const compactFields: ControlsRowLayout = {
        ...iconSettings,
        fieldWidth: "compact",
    }
    const noTableFilter: ControlsRowLayout = {
        ...compactFields,
        showTableFilter: false,
    }
    const collapsingTabs: ControlsRowLayout[] = tabStates.map((tabs) => ({
        ...compactFields,
        tabs,
    }))
    const collapsingTabsWithoutTableFilter: ControlsRowLayout[] = tabStates.map(
        (tabs) => ({ ...noTableFilter, tabs })
    )
    const actionOnlyEntity: ControlsRowLayout = {
        ...collapsingTabsWithoutTableFilter[
            collapsingTabsWithoutTableFilter.length - 1
        ],
        entityLabel: "actionOnly",
    }
    const layouts = [
        full,
        shortEntity,
        iconSettings,
        ...collapsingTabs,
        ...collapsingTabsWithoutTableFilter,
        actionOnlyEntity,
    ]
    if (!canPromoteSetting) return layouts
    return [promotedSettings, ...layouts]
}

/** Labelled tabs from the most to the fewest, then icon tabs the same way */
function listTabStates(
    maxVisibleTabCount: number
): ControlsRowLayout["tabs"][] {
    const minVisibleTabCount = Math.min(maxVisibleTabCount, MIN_VISIBLE_TABS)
    const counts = R.range(minVisibleTabCount, maxVisibleTabCount + 1).reverse()
    return [
        ...counts.map((visibleTabCount) => ({
            labelMode: "label" as const,
            visibleTabCount,
        })),
        ...counts.map((visibleTabCount) => ({
            labelMode: "icon" as const,
            visibleTabCount,
        })),
    ]
}
