import * as _ from "lodash-es"
import * as React from "react"
import { computed, action, observable, makeObservable } from "mobx"
import { observer } from "mobx-react"
import cx from "clsx"
import { MapConfig } from "../mapCharts/MapConfig"
import {
    EntityName,
    FuzzySearch,
    getRegionAlternativeNames,
    getUserNavigatorLanguagesNonEnglish,
    GlobeRegionName,
    mappableCountries,
    MapRegionName,
    checkIsOwidIncomeGroupCode,
    getUserCountryInformation,
    regions,
} from "@ourworldindata/utils"
import { GlobeController } from "../mapCharts/GlobeController"
import { FieldWidth } from "./controlsRow/ControlsRowHelpers"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faLocationArrow } from "@fortawesome/free-solid-svg-icons"
import {
    Dropdown,
    DropdownCollection,
    DropdownCollectionItem,
    DropdownOptionGroup,
} from "./Dropdown.js"
import { MAP_REGION_LABELS } from "../mapCharts/MapChartConstants"
import { match } from "ts-pattern"
import * as R from "remeda"

// Keep in sync with MapZoomDropdown.scss
const ZOOM_DROPDOWN_WIDTH_PX = 202
const COMPACT_ZOOM_DROPDOWN_WIDTH_PX = 120

export interface MapZoomDropdownManager {
    mapConfig?: MapConfig
    isOnMapTab?: boolean
    isMapSelectionEnabled?: boolean
    globeController?: GlobeController
}

interface DropdownOption {
    type: "country" | "continent"
    label: string
    value: string
    isLocal?: boolean
    alternativeNames?: string[]
    trackNote: "map_zoom_mobile"
}

type GroupedDropdownOption = DropdownOptionGroup<DropdownOption>

function isGroupedOption(
    item: DropdownCollectionItem<DropdownOption>
): item is GroupedDropdownOption {
    return (item as GroupedDropdownOption).options !== undefined
}

interface MapZoomDropdownProps {
    manager: MapZoomDropdownManager
    fieldWidth?: FieldWidth
}

@observer
export class MapZoomDropdown extends React.Component<MapZoomDropdownProps> {
    private searchInput = ""
    private localEntityNames: EntityName[] | undefined = undefined

    constructor(props: MapZoomDropdownProps) {
        super(props)

        makeObservable<MapZoomDropdown, "searchInput" | "localEntityNames">(
            this,
            { searchInput: observable, localEntityNames: observable }
        )
    }

    static shouldShow(manager: MapZoomDropdownManager): boolean {
        const menu = new MapZoomDropdown({ manager })
        return menu.showMenu
    }

    static measureWidth(
        manager: MapZoomDropdownManager,
        fieldWidth: FieldWidth = "full"
    ): number | undefined {
        if (!MapZoomDropdown.shouldShow(manager)) return undefined
        return fieldWidth === "compact"
            ? COMPACT_ZOOM_DROPDOWN_WIDTH_PX
            : ZOOM_DROPDOWN_WIDTH_PX
    }

    @computed private get showMenu(): boolean {
        const { isMapSelectionEnabled, isOnMapTab, mapConfig } =
            this.props.manager
        return !!(
            isOnMapTab &&
            !isMapSelectionEnabled &&
            !mapConfig?.globe.isActive
        )
    }

    @computed private get manager(): MapZoomDropdownManager {
        return this.props.manager
    }

    @computed private get mapConfig(): MapConfig {
        return this.manager.mapConfig ?? new MapConfig()
    }

    @computed get fuzzy(): FuzzySearch<DropdownOption> {
        return FuzzySearch.withKeyArray(
            this.flatOptions,
            (entity) => [entity.label, ...(entity.alternativeNames ?? [])],
            (entity) => entity.label
        )
    }

    @action.bound private onChange(selected: DropdownOption | null): void {
        if (!selected?.value) return

        match(selected.type)
            .with("country", () => {
                // reset the region if a non-world region is currently selected
                if (this.mapConfig.region !== MapRegionName.World) {
                    this.mapConfig.region = MapRegionName.World
                }

                // rotate to the country on the globe and show its tooltip
                this.manager.globeController?.setFocusCountry(selected.value)
                this.manager.globeController?.rotateToCountry(selected.value)
            })
            .with("continent", () => {
                this.manager.globeController?.rotateToOwidContinent(
                    selected.value as GlobeRegionName
                )
            })
            .exhaustive()

        this.searchInput = ""
    }

    @computed private get sortedCountries(): EntityName[] {
        return _.sortBy(mappableCountries.map((country) => country.name))
    }

    @computed private get options(): DropdownCollection<DropdownOption> {
        const { localEntityNames = [] } = this
        const langs = getUserNavigatorLanguagesNonEnglish()

        const countryOptions: DropdownOption[] = this.sortedCountries.map(
            (country) => ({
                type: "country",
                value: country,
                label: country,
                alternativeNames: getRegionAlternativeNames(country, langs),
                isLocal: this.localEntityNames?.includes(country),
                trackNote: "map_zoom_mobile",
            })
        )

        const continentOptions: DropdownOption[] = Object.values(MapRegionName)
            .filter((region) => region !== MapRegionName.World)
            .map((region) => {
                return {
                    type: "continent",
                    value: region,
                    label: MAP_REGION_LABELS[region as MapRegionName],
                    isLocal: this.localEntityNames?.includes(region),
                    trackNote: "map_zoom_mobile",
                }
            })

        const sortLocalEntitiesToTop = (
            options: DropdownOption[]
        ): DropdownOption[] => {
            if (localEntityNames.length === 0) return options
            const [local, nonLocal] = R.partition(
                options,
                (option) => !!option.isLocal
            )
            return [...local, ...nonLocal]
        }

        return [
            {
                label: "Continents",
                options: sortLocalEntitiesToTop(continentOptions),
            },
            {
                label: "Countries",
                options: sortLocalEntitiesToTop(countryOptions),
            },
        ]
    }

    @computed private get flatOptions(): DropdownOption[] {
        return this.options.flatMap((item) =>
            isGroupedOption(item) ? item.options : [item]
        )
    }

    @computed
    private get filteredOptions(): DropdownCollection<DropdownOption> {
        if (!this.searchInput) return this.options
        return this.fuzzy.search(this.searchInput)
    }

    @computed private get value(): DropdownOption | null {
        const { region } = this.mapConfig
        const { focusCountry } = this.manager.mapConfig?.globe ?? {}
        const currentValue = focusCountry ?? region
        return (
            this.flatOptions.find((opt) => currentValue === opt.value) ?? null
        )
    }

    @action.bound async populateLocalCountryName(): Promise<void> {
        try {
            const localCountryInfo = await getUserCountryInformation()
            if (!localCountryInfo) return

            const countryRegionsWithoutIncomeGroups = localCountryInfo.regions
                ? localCountryInfo.regions.filter(
                      (region) => !checkIsOwidIncomeGroupCode(region)
                  )
                : []

            const userEntityCodes = [
                localCountryInfo.code,
                ...countryRegionsWithoutIncomeGroups,
            ]

            const userRegions = regions.filter((region) =>
                userEntityCodes.includes(region.code)
            )

            const sortedUserRegions = _.sortBy(userRegions, (region) =>
                userEntityCodes.indexOf(region.code)
            )

            const localEntityNames = sortedUserRegions.map(
                (region) => region.name
            )

            this.localEntityNames = localEntityNames
        } catch {
            // ignore
        }
    }

    override componentDidMount(): void {
        void this.populateLocalCountryName()
    }

    override render(): React.ReactElement | null {
        return this.showMenu ? (
            <div
                className={cx("map-zoom-dropdown", {
                    "map-zoom-dropdown--compact":
                        this.props.fieldWidth === "compact",
                })}
            >
                <Dropdown
                    options={
                        this.searchInput ? this.filteredOptions : this.options
                    }
                    menuClassName="map-zoom-dropdown-menu"
                    onChange={this.onChange}
                    value={this.value}
                    inputValue={this.searchInput}
                    onInputChange={(inputValue) =>
                        (this.searchInput = inputValue)
                    }
                    isSearchable
                    placeholder="Zoom to..."
                    aria-label="Search for country or continent"
                    renderMenuOption={(option) => (
                        <>
                            {option.label}
                            {option.isLocal && (
                                <FontAwesomeIcon
                                    className="map-zoom-dropdown-local-icon"
                                    icon={faLocationArrow}
                                />
                            )}
                        </>
                    )}
                />
            </div>
        ) : null
    }
}
