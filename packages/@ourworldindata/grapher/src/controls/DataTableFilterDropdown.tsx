import * as React from "react"
import { computed, action, makeObservable } from "mobx"
import { observer } from "mobx-react"
import cx from "clsx"
import { Dropdown } from "./Dropdown"
import {
    DataTableConfig,
    DataTableFilter,
    DataTableFilterOption,
} from "../dataTable/DataTableConstants"
import { hasDataTableFilterChoice } from "../dataTable/DataTableHelpers"
import { regionGroupLabels } from "../core/RegionGroups"
import { FieldWidth } from "./controlsRow/ControlsRowHelpers"

// Keep in sync with DataTableFilterDropdown.scss
const TABLE_FILTER_WIDTH_PX = 194
const COMPACT_TABLE_FILTER_WIDTH_PX = 130

const FILTER_LABELS: Record<DataTableFilter, string> = {
    all: "All",
    selection: "Selection",
    ...regionGroupLabels,
}

export interface DataTableFilterDropdownManager {
    dataTableConfig: DataTableConfig
    dataTableFilter: DataTableFilter
    dataTableFilterOptions: DataTableFilterOption[]
    isOnTableTab?: boolean
}

interface DropdownOption extends DataTableFilterOption {
    label: string
    trackNote: "data_table_filter_by"
}

interface DataTableFilterDropdownProps {
    manager: DataTableFilterDropdownManager
    fieldWidth?: FieldWidth
}

@observer
export class DataTableFilterDropdown extends React.Component<DataTableFilterDropdownProps> {
    constructor(props: DataTableFilterDropdownProps) {
        super(props)
        makeObservable(this)
    }

    static shouldShow(manager: DataTableFilterDropdownManager): boolean {
        const menu = new DataTableFilterDropdown({ manager })
        return menu.shouldShow
    }

    static measureWidth(
        manager: DataTableFilterDropdownManager,
        showTableFilter: boolean,
        fieldWidth: FieldWidth = "full"
    ): number | undefined {
        if (!showTableFilter || !DataTableFilterDropdown.shouldShow(manager))
            return undefined
        return fieldWidth === "compact"
            ? COMPACT_TABLE_FILTER_WIDTH_PX
            : TABLE_FILTER_WIDTH_PX
    }

    @computed private get manager(): DataTableFilterDropdownManager {
        return this.props.manager
    }

    @computed private get shouldShow(): boolean {
        return (
            !!this.manager.isOnTableTab &&
            hasDataTableFilterChoice(this.manager.dataTableFilterOptions)
        )
    }

    @action.bound private onChange(selected: DropdownOption | null): void {
        if (selected?.value) {
            this.manager.dataTableConfig.filter = selected.value
            this.manager.dataTableConfig.search = ""
        }
    }

    @computed private get options(): DropdownOption[] {
        return this.manager.dataTableFilterOptions.map((option) => ({
            ...option,
            label: FILTER_LABELS[option.value],
            trackNote: "data_table_filter_by",
        }))
    }

    @computed private get value(): DropdownOption | null {
        const filter = this.props.manager.dataTableFilter
        return (
            this.options.find((option) => filter === option.value) ??
            this.options[0]
        )
    }

    override render(): React.ReactElement | null {
        if (!this.shouldShow) return null

        return (
            <Dropdown<DropdownOption>
                className={cx("data-table-filter-dropdown", {
                    "data-table-filter-dropdown--compact":
                        this.props.fieldWidth === "compact",
                })}
                menuClassName="data-table-filter-dropdown-menu"
                options={this.options}
                onChange={this.onChange}
                value={this.value}
                renderTriggerValue={renderFilterTriggerValue}
                renderMenuOption={renderFilterMenuOption}
                aria-label="Filter by"
            />
        )
    }
}

function renderFilterTriggerValue(
    option: DropdownOption | null
): React.ReactNode | undefined {
    if (!option) return undefined
    return (
        <>
            <span className="label">Filter by: </span>
            {option.label} <span className="detail">({option.count})</span>
        </>
    )
}

function renderFilterMenuOption(option: DropdownOption): React.ReactNode {
    return (
        <>
            {option.label} <span className="detail">({option.count})</span>
        </>
    )
}
