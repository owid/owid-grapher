import { useCallback, useRef } from "react"
import { UNSAFE_PortalProvider } from "react-aria"
import {
    Button,
    Key,
    ListBox,
    ListBoxItem,
    Popover,
    Select,
    SelectValue,
} from "react-aria-components"

import { COLOR_BY_OPTIONS, ColorBy } from "../core/constants.js"
import { COLOR_SCHEMES } from "../core/colorSchemes.js"

const LABEL = "Color by"

/** Menu border plus list padding plus option padding, in px */
const MENU_TEXT_INSET = 1 + 4 + 10

/**
 * "Color by: Reported or estimated ⌄" on one line and without a box. Its menu
 * opens inside the chart's frame rather than the page's body, so it's in the
 * Shadow DOM with the chart's styles, and its options line up with the
 * selected value above them
 */
export function ColorByDropdown({
    colorBy,
    onChange,
}: {
    colorBy: ColorBy
    onChange: (colorBy: ColorBy) => void
}) {
    const anchorRef = useRef<HTMLSpanElement>(null)
    const valueRef = useRef<HTMLSpanElement>(null)
    const getMenuContainer = useCallback(
        (): HTMLElement | null =>
            anchorRef.current?.closest<HTMLElement>(".frame") ?? null,
        []
    )

    const onSelectionChange = (key: Key | null): void => {
        const selected = COLOR_BY_OPTIONS.find((option) => option === key)
        if (selected) onChange(selected)
    }

    return (
        <span ref={anchorRef} className="color-by-dropdown">
            <UNSAFE_PortalProvider getContainer={getMenuContainer}>
                <Select
                    className="grapher-dropdown color-by-dropdown__select"
                    aria-label={LABEL}
                    value={colorBy}
                    onChange={onSelectionChange}
                >
                    <Button className="control">
                        <span className="label">{LABEL}: </span>
                        <SelectValue ref={valueRef} className="select-value" />
                    </Button>
                    <Popover
                        className="grapher-dropdown-menu color-by-dropdown__menu"
                        triggerRef={valueRef}
                        placement="bottom start"
                        crossOffset={-MENU_TEXT_INSET}
                        offset={4}
                    >
                        <ListBox className="grapher-dropdown-listbox">
                            {COLOR_BY_OPTIONS.map((option) => (
                                <ListBoxItem
                                    key={option}
                                    id={option}
                                    className="option"
                                >
                                    {COLOR_SCHEMES[option].label}
                                </ListBoxItem>
                            ))}
                        </ListBox>
                    </Popover>
                </Select>
            </UNSAFE_PortalProvider>
        </span>
    )
}
