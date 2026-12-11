import { useMemo } from "react"

import { LabeledDropdown } from "../../../../components/LabeledDropdown/LabeledDropdown.js"
import type { BasicDropdownOption } from "../../../../components/LabeledDropdown/LabeledDropdown.js"

import { X_VARS } from "../core/constants.js"
import { INDEX_KEYS, IndexKey } from "../core/types.js"

/** The democracy index on the x axis */
export function IndexDropdown({
    value,
    onChange,
}: {
    value: IndexKey
    onChange: (key: IndexKey) => void
}): React.ReactElement {
    const options: BasicDropdownOption[] = useMemo(
        () =>
            INDEX_KEYS.map((key) => ({
                value: key,
                label: X_VARS[key].label,
            })),
        []
    )
    return (
        <LabeledDropdown
            className="democracy-development-index-dropdown"
            label="Measure of democracy"
            options={options}
            selectedValue={value}
            onChange={(v) => onChange(v as IndexKey)}
            isSearchable={false}
            aria-label="Measure of democracy"
        />
    )
}
