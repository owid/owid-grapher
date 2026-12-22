import { useRef, useState } from "react"
import { Button, DatePicker, InputNumber, Radio, Select } from "antd"
import { Dayjs } from "dayjs"
import { dayjs } from "@ourworldindata/utils"

import {
    DateFilter,
    DateUnit,
    formatDateFilter,
    parseDateFilter,
} from "./dateFilter.js"

const DATE_PRESETS = [
    { value: "7d", label: "Last 7 days" },
    { value: "30d", label: "Last 30 days" },
    { value: "3m", label: "Last 3 months" },
    { value: "6m", label: "Last 6 months" },
    { value: "12m", label: "Last 12 months" },
]

const UNIT_OPTIONS: { value: DateUnit; label: string }[] = [
    { value: "d", label: "days" },
    { value: "m", label: "months" },
    { value: "y", label: "years" },
]

/**
 * A date column's filter: a preset, a number of days, months or years of one's
 * own, or a range of days. The choice applies on pressing OK rather than on
 * picking it, so arrow keys can move through the presets. Only changing a
 * control picks its option; focus alone may be someone tabbing past.
 */
export function DateFilterDropdown({
    value,
    onChange,
    close,
}: {
    value: DateFilter | undefined
    onChange: (filter: DateFilter | undefined) => void
    close: () => void
}) {
    const preset =
        value &&
        DATE_PRESETS.find((p) => p.value === formatDateFilter(value))?.value
    const [choice, setChoice] = useState(preset ?? value?.kind ?? "any")
    const initialAmount = value?.kind === "last" ? value.amount : 4
    // InputNumber reports the clamped value immediately before onPressEnter,
    // in the same event. Keep it available without waiting for a render.
    const amount = useRef<number | null>(initialAmount)
    const [isAmountEmpty, setIsAmountEmpty] = useState(false)
    const [unit, setUnit] = useState<DateUnit>(
        value?.kind === "last" ? value.unit : "m"
    )
    const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(
        value?.kind === "between"
            ? [
                  value.from ? dayjs(value.from) : null,
                  value.to ? dayjs(value.to) : null,
              ]
            : null
    )

    const apply = (filter: DateFilter | undefined) => {
        onChange(filter)
        close()
    }
    const applyAmount = () => {
        if (amount.current !== null)
            apply({ kind: "last", amount: amount.current, unit })
    }
    // Not the same as "Any time", which clears the filter
    const isIncomplete =
        (choice === "last" && isAmountEmpty) ||
        (choice === "between" && !range?.some((day) => day !== null))
    const applyChoice = () => {
        if (isIncomplete) return
        if (choice === "last") applyAmount()
        else if (choice === "between") {
            const [from, to] = (range ?? []).map((day) =>
                day?.format("YYYY-MM-DD")
            )
            apply({ kind: "between", from, to })
        } else apply(parseDateFilter(choice))
    }

    return (
        <div
            className="date-filter"
            onKeyDown={(event) => {
                // antd's dropdown closes on Tab, before it could reach OK
                if (event.key === "Tab") event.stopPropagation()
            }}
        >
            <Radio.Group
                vertical
                value={choice}
                onChange={(event) => setChoice(event.target.value)}
            >
                <Radio value="any">Any time</Radio>
                {DATE_PRESETS.map((p) => (
                    <Radio key={p.value} value={p.value}>
                        {p.label}
                    </Radio>
                ))}
                <div className="date-filter__row">
                    <Radio value="last">Last</Radio>
                    <InputNumber
                        className="date-filter__amount"
                        size="small"
                        min={1}
                        precision={0}
                        defaultValue={initialAmount}
                        onChange={(next) => {
                            amount.current = next
                            setIsAmountEmpty(next === null)
                            setChoice("last")
                        }}
                        onPressEnter={applyAmount}
                    />
                    <Select
                        className="date-filter__unit"
                        size="small"
                        value={unit}
                        options={UNIT_OPTIONS}
                        onChange={(next) => {
                            setUnit(next)
                            setChoice("last")
                        }}
                        // Within the dropdown, so picking one doesn't close it
                        getPopupContainer={(trigger) =>
                            trigger.parentElement ?? document.body
                        }
                    />
                </div>
                <Radio value="between">Between</Radio>
            </Radio.Group>
            <DatePicker.RangePicker
                className="date-filter__range"
                size="small"
                value={range}
                allowEmpty={[true, true]}
                onChange={(next) => {
                    setRange(next)
                    setChoice("between")
                }}
                getPopupContainer={(trigger) =>
                    trigger.parentElement ?? document.body
                }
            />
            <div className="date-filter__buttons">
                <Button
                    type="link"
                    size="small"
                    disabled={!value}
                    onClick={() => apply(undefined)}
                >
                    Reset
                </Button>
                <Button
                    type="primary"
                    size="small"
                    disabled={isIncomplete}
                    onClick={applyChoice}
                >
                    OK
                </Button>
            </div>
        </div>
    )
}
