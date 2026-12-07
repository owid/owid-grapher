import { useCallback, useMemo, useRef, useState } from "react"
import cx from "clsx"
import * as R from "remeda"
import {
    Autocomplete,
    Button,
    DialogTrigger,
    Input,
    ListBox,
    ListBoxItem,
    Popover,
    SearchField,
    Selection,
    useFilter,
} from "react-aria-components"
import {
    faCheck,
    faPen,
    faTimesCircle,
} from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"

import {
    GRAPHER_BACKGROUND,
    GRAY_10,
    GRAY_30,
    GRAY_70,
    GRAY_90,
    GRAY_100,
} from "@ourworldindata/grapher/src/color/ColorConstants.js"
import { isTouchDevice, Tippy } from "@ourworldindata/utils"

import { useUserCountryInformation } from "../../../../hooks/useUserCountryInformation.js"
import { MAX_SELECTED_COUNTRIES } from "../core/constants.js"
import type { WelfareType } from "../core/types.js"
import { WELFARE_TYPE_DETAILS } from "../core/welfareType.js"
import { DodCard, WELFARE_DOD_TIPPY_PROPS } from "./WelfareDetails.js"
// The popover is in the light DOM, out of reach of the shadow root's styles,
// so it brings the label cards' own (see the file's header)
import popoverCss from "./CountryMultiSelectPopover.scss?inline"

// The popover portals into the light DOM, where none of this bundle's styles
// reach, so everything inside it is either a global grapher-dropdown class or
// inline. The checkbox mirrors the colours of Grapher's Checkbox.scss.
const CHECKBOX_SIZE = 16
const CHECKBOX_STROKE = GRAY_30
const CHECKBOX_CHECKED_FILL = "#a4b6ca" // $blue-30, no TS constant exists
const OPTION_HOVER_FILL = GRAY_10
const FOCUS_RING = "#a4b6ca" // $blue-30, as the checkbox

export interface CountryMultiSelectProps {
    availableCountries: string[]
    selectedCountries: string[]
    onChange: (names: string[]) => void
    /** When set, each option says after the name whether the country's data measures income or consumption */
    welfareTypeOf?: (name: string) => WelfareType
    isNarrow: boolean
    /** A bordered button (as Grapher's), or a blue text link, e.g. inside a legend */
    appearance?: "button" | "link"
    /**
     * Whether the list is open, for a caller that swaps one trigger for
     * another as the selection changes and wants the list to stay open
     * across the swap; uncontrolled when left out
     */
    isOpen?: boolean
    onOpenChange?: (open: boolean) => void
}

export function CountryMultiSelect({
    availableCountries,
    selectedCountries,
    onChange,
    welfareTypeOf,
    isNarrow,
    appearance = "button",
    isOpen: controlledIsOpen,
    onOpenChange,
}: CountryMultiSelectProps): React.ReactElement {
    const [uncontrolledIsOpen, setUncontrolledIsOpen] = useState(false)
    const isOpen = controlledIsOpen ?? uncontrolledIsOpen
    // The selection as it was when the menu opened, pinned to the top so the
    // reader sees what's selected without options jumping while they toggle
    const [pinnedCountries, setPinnedCountries] =
        useState<string[]>(selectedCountries)

    const handleOpenChange = useCallback(
        (open: boolean) => {
            if (open) setPinnedCountries(selectedCountries)
            setUncontrolledIsOpen(open)
            onOpenChange?.(open)
        },
        [selectedCountries, onOpenChange]
    )

    return (
        <DialogTrigger isOpen={isOpen} onOpenChange={handleOpenChange}>
            {/* Mirrors Grapher's "Edit countries and regions" toggle
                (button.menu-toggle in EntitySelectionToggle) */}
            <Button
                className={({ isPressed }) =>
                    cx("income-distribution-edit-countries", {
                        "income-distribution-edit-countries--link":
                            appearance === "link",
                        "income-distribution-edit-countries--active":
                            appearance === "button" && (isOpen || isPressed),
                    })
                }
                aria-label={
                    selectedCountries.length > 0
                        ? `Edit countries. Selected: ${selectedCountries.join(", ")}`
                        : "Edit countries"
                }
            >
                <FontAwesomeIcon icon={faPen} aria-hidden />
                Edit countries
            </Button>
            <Popover
                className="grapher-dropdown-menu"
                placement="bottom end"
                // Wider with the welfare type, so long names keep to one line.
                // Narrow charts (phones): the screen's full width, less
                // react-aria's 12px margin from its edges
                style={
                    isNarrow
                        ? { width: "calc(100vw - 24px)" }
                        : { minWidth: welfareTypeOf ? 320 : 240 }
                }
            >
                {welfareTypeOf && <style>{popoverCss}</style>}
                <CountryListBox
                    availableCountries={availableCountries}
                    selectedCountries={selectedCountries}
                    pinnedCountries={pinnedCountries}
                    onChange={onChange}
                    welfareTypeOf={welfareTypeOf}
                    maxHeight={isNarrow ? 280 : 400}
                />
            </Popover>
        </DialogTrigger>
    )
}

function CountryListBox({
    availableCountries,
    selectedCountries,
    pinnedCountries,
    onChange,
    welfareTypeOf,
    maxHeight,
}: {
    availableCountries: string[]
    selectedCountries: string[]
    pinnedCountries: string[]
    onChange: (names: string[]) => void
    welfareTypeOf?: (name: string) => WelfareType
    maxHeight: number
}): React.ReactElement {
    const { data: userCountryInfo } = useUserCountryInformation()
    const { contains } = useFilter({ sensitivity: "base" })

    const orderedCountries = useMemo(() => {
        const available = new Set(availableCountries)
        const top = R.pipe(
            [
                userCountryInfo?.name,
                ...pinnedCountries.toSorted((a, b) => a.localeCompare(b, "en")),
            ],
            R.filter(R.isDefined),
            R.filter((name) => available.has(name)),
            R.unique()
        )
        const topSet = new Set(top)
        return [
            ...top,
            ...availableCountries.filter((name) => !topSet.has(name)),
        ]
    }, [availableCountries, pinnedCountries, userCountryInfo?.name])

    const selectedKeys = useMemo(
        () => new Set(selectedCountries),
        [selectedCountries]
    )
    // At the cap, the rest can't be picked until one is removed
    const isFull = selectedCountries.length >= MAX_SELECTED_COUNTRIES
    const disabledKeys = useMemo(
        () =>
            isFull
                ? new Set(
                      availableCountries.filter(
                          (name) => !selectedKeys.has(name)
                      )
                  )
                : undefined,
        [isFull, availableCountries, selectedKeys]
    )

    const handleSelectionChange = useCallback(
        (keys: Selection) => {
            if (keys === "all") {
                onChange(availableCountries.slice(0, MAX_SELECTED_COUNTRIES))
                return
            }
            const next = new Set(
                [...keys].filter((key) => typeof key === "string")
            )
            // Keep the existing order and append new picks at the end
            const kept = selectedCountries.filter((name) => next.has(name))
            const keptSet = new Set(kept)
            const added = [...next].filter((name) => !keptSet.has(name))
            onChange([...kept, ...added].slice(0, MAX_SELECTED_COUNTRIES))
        },
        [availableCountries, selectedCountries, onChange]
    )

    return (
        <Autocomplete filter={contains}>
            <SearchField
                className="grapher-dropdown-search"
                aria-label="Search countries"
                // Not on touch screens, where focusing the field would open
                // the on-screen keyboard over the list
                autoFocus={!isTouchDevice()}
            >
                <span className="grapher-dropdown-search-icon" />
                <Input
                    className="grapher-dropdown-search-input"
                    placeholder="Search..."
                />
                <Button className="grapher-dropdown-search-reset">
                    <FontAwesomeIcon icon={faTimesCircle} aria-hidden />
                </Button>
            </SearchField>
            {selectedCountries.length > 0 && (
                // As Grapher's entity selector (.entity-section__header):
                // "Selection (n)" on the left, "Clear" on the right
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "8px 16px",
                        borderBottom: `1px solid ${GRAY_10}`,
                        fontSize: 13,
                        letterSpacing: "0.01em",
                    }}
                >
                    <span style={{ color: GRAY_70, fontStyle: "italic" }}>
                        Selection ({selectedCountries.length})
                    </span>
                    <Button
                        onPress={() => onChange([])}
                        style={({ isHovered, isFocusVisible }) => ({
                            padding: 0,
                            border: "none",
                            background: "none",
                            color: isHovered ? GRAY_100 : GRAY_90,
                            font: "inherit",
                            fontWeight: 500,
                            textDecorationLine: "underline",
                            textUnderlineOffset: 3,
                            cursor: "pointer",
                            outline: isFocusVisible
                                ? `2px solid ${FOCUS_RING}`
                                : "none",
                            outlineOffset: 2,
                        })}
                    >
                        Clear
                    </Button>
                </div>
            )}
            {isFull && (
                <div
                    role="status"
                    style={{
                        padding: "8px 16px",
                        borderBottom: `1px solid ${GRAY_10}`,
                        color: GRAY_70,
                        fontSize: 12,
                    }}
                >
                    You can select up to {MAX_SELECTED_COUNTRIES} countries.
                    Remove one to add another.
                </div>
            )}
            <ListBox
                className="grapher-dropdown-listbox"
                aria-label="Countries"
                selectionMode="multiple"
                // Escape closes the popover; by default it would also
                // clear every selected country
                escapeKeyBehavior="none"
                selectedKeys={selectedKeys}
                disabledKeys={disabledKeys}
                onSelectionChange={handleSelectionChange}
                style={{ maxHeight }}
            >
                {orderedCountries.map((name) => (
                    <ListBoxItem
                        key={name}
                        id={name}
                        textValue={name}
                        style={({ isHovered, isFocused, isDisabled }) => ({
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "8px 16px",
                            cursor: isDisabled ? "default" : "pointer",
                            opacity: isDisabled ? 0.45 : undefined,
                            outline: "none",
                            background:
                                (isHovered || isFocused) && !isDisabled
                                    ? OPTION_HOVER_FILL
                                    : undefined,
                        })}
                    >
                        {({ isSelected }) => (
                            <>
                                <CheckboxIndicator isSelected={isSelected} />
                                <span style={{ flex: "1 1 auto" }}>{name}</span>
                                {/* Only on the selected countries, so the
                                    list doesn't repeat it on every row */}
                                {welfareTypeOf && isSelected && (
                                    <WelfareTypeLabel
                                        welfareType={welfareTypeOf(name)}
                                    />
                                )}
                            </>
                        )}
                    </ListBoxItem>
                ))}
            </ListBox>
        </Autocomplete>
    )
}

/**
 * "Income data" or "Consumption data" after a country's name, with its
 * details-on-demand card on hover. Not focusable, as the option is; a click
 * on it toggles the option like the rest of the row, and hovering it doesn't.
 * A tap on it only shows the card: touch screens have no hover, so toggling
 * the row would leave no way to read it
 */
function WelfareTypeLabel({
    welfareType,
}: {
    welfareType: WelfareType
}): React.ReactElement {
    // The option's press handling (react-aria) listens on the row, so events
    // stopped here don't reach it; the card's own listeners are on the span
    const isTouchPressRef = useRef(false)
    const keepTouchFromRow = (event: React.SyntheticEvent): void => {
        if (isTouchPressRef.current) event.stopPropagation()
    }
    return (
        <Tippy
            {...WELFARE_DOD_TIPPY_PROPS}
            // A card the pointer could enter would linger over the options
            interactive={false}
            delay={[150, 0]}
            // Beside the popover, which would clip a card inside it. The
            // card's styles still apply: the popover's <style> is in the
            // light DOM, so it covers the whole document
            placement="left"
            // On phones the popover takes the screen's width, leaving no room
            // beside it: the card goes above or below the row instead, kept
            // on screen and no wider than it
            maxWidth="min(320px, calc(100vw - 16px))"
            popperOptions={{
                modifiers: [
                    {
                        name: "flip",
                        options: { fallbackPlacements: ["top", "bottom"] },
                    },
                    {
                        name: "preventOverflow",
                        options: { altAxis: true, padding: 8 },
                    },
                ],
            }}
            // Above react-aria's popover, which sits at z-index 100000
            zIndex={100001}
            content={<DodCard dod={welfareType} />}
            appendTo={() => document.body}
        >
            <span
                onPointerDown={(event) => {
                    isTouchPressRef.current = event.pointerType !== "mouse"
                    keepTouchFromRow(event)
                }}
                onPointerUp={keepTouchFromRow}
                onMouseDown={keepTouchFromRow}
                onMouseUp={keepTouchFromRow}
                onTouchStart={keepTouchFromRow}
                onTouchEnd={keepTouchFromRow}
                onClick={keepTouchFromRow}
                style={{
                    flex: "0 0 auto",
                    marginLeft: 8,
                    color: GRAY_70,
                    fontSize: 12,
                    // As .dod-span (see WelfareDetails.scss)
                    textDecoration: "underline dotted",
                    textUnderlineOffset: 2,
                    cursor: "help",
                }}
            >
                {WELFARE_TYPE_DETAILS[welfareType].title}
            </span>
        </Tippy>
    )
}

function CheckboxIndicator({
    isSelected,
}: {
    isSelected: boolean
}): React.ReactElement {
    return (
        <span
            aria-hidden
            style={{
                flex: "0 0 auto",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                boxSizing: "border-box",
                width: CHECKBOX_SIZE,
                height: CHECKBOX_SIZE,
                borderRadius: 2,
                border: `1px solid ${isSelected ? CHECKBOX_CHECKED_FILL : CHECKBOX_STROKE}`,
                background: isSelected
                    ? CHECKBOX_CHECKED_FILL
                    : GRAPHER_BACKGROUND,
                color: GRAPHER_BACKGROUND,
                fontSize: 10,
            }}
        >
            {isSelected && <FontAwesomeIcon icon={faCheck} />}
        </span>
    )
}
