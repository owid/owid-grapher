import * as React from "react"
import { computed, makeObservable } from "mobx"
import { observer } from "mobx-react"
import cx from "clsx"
import a from "indefinite"
import {
    DataTableConfig,
    DataTableFilter,
} from "../dataTable/DataTableConstants"
import { SearchField } from "./SearchField"
import { DEFAULT_GRAPHER_ENTITY_TYPE } from "../core/GrapherConstants"
import { isAnyRegionPublisher } from "../core/RegionGroups"
import { match } from "ts-pattern"
import { FieldWidth } from "./controlsRow/ControlsRowHelpers"

// Keep in sync with DataTableSearchField.scss
const SEARCH_FIELD_WIDTH_PX = 208
const COMPACT_SEARCH_FIELD_WIDTH_PX = 120

export interface DataTableSearchFieldManager {
    dataTableConfig: DataTableConfig
    dataTableFilter: DataTableFilter
    isOnTableTab?: boolean
    entityType?: string
}

interface DataTableSearchFieldProps {
    manager: DataTableSearchFieldManager
    fieldWidth?: FieldWidth
}

@observer
export class DataTableSearchField extends React.Component<DataTableSearchFieldProps> {
    constructor(props: DataTableSearchFieldProps) {
        super(props)
        makeObservable(this)
    }

    static shouldShow(manager: DataTableSearchFieldManager): boolean {
        const menu = new DataTableSearchField({ manager })
        return menu.shouldShow
    }

    static measureWidth(
        manager: DataTableSearchFieldManager,
        fieldWidth: FieldWidth = "full"
    ): number | undefined {
        if (!DataTableSearchField.shouldShow(manager)) return undefined
        return fieldWidth === "compact"
            ? COMPACT_SEARCH_FIELD_WIDTH_PX
            : SEARCH_FIELD_WIDTH_PX
    }

    @computed private get manager(): DataTableSearchFieldManager {
        return this.props.manager
    }

    @computed private get shouldShow(): boolean {
        return !!this.manager.isOnTableTab
    }

    @computed private get entityType(): string {
        return this.manager.entityType ?? DEFAULT_GRAPHER_ENTITY_TYPE
    }

    @computed private get placeholderEntityType(): string {
        const filter = this.manager.dataTableFilter
        if (isAnyRegionPublisher(filter)) return "region"

        return match(filter)
            .with("all", () => this.entityType)
            .with("selection", () => this.entityType)
            .with("countries", () => "country")
            .with("continents", () => "continent")
            .with("incomeGroups", () => "income group")
            .with("historicalCountries", () => "country or region")
            .exhaustive()
    }

    override render(): React.ReactElement | null {
        if (!this.shouldShow) return null

        return (
            <SearchField
                className={cx("data-table-search-field", {
                    "data-table-search-field--compact":
                        this.props.fieldWidth === "compact",
                })}
                value={this.manager.dataTableConfig.search}
                onChange={(value) => {
                    // Reset filter to "all" when user starts typing
                    // to allow searching across all entities
                    if (value && this.manager.dataTableFilter !== "all") {
                        this.manager.dataTableConfig.filter = "all"
                    }
                    this.manager.dataTableConfig.search = value
                }}
                onClear={() => (this.manager.dataTableConfig.search = "")}
                trackNote="data_table_search"
                placeholder={
                    this.props.fieldWidth === "compact"
                        ? "Search…"
                        : `Search for ${a(this.placeholderEntityType)}`
                }
            />
        )
    }
}
