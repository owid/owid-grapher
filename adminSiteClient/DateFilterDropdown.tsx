import { useState } from "react"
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
 * A date column's filter: a preset applies on picking it, a number of days,
 * months or years of one's own or a range of days on pressing OK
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
    const [amount, setAmount] = useState<number | null>(
        value?.kind === "last" ? value.amount : 4
    )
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
    const chosenFilter = (): DateFilter | undefined => {
        if (choice === "last")
            return amount ? { kind: "last", amount, unit } : undefined
        if (choice === "between") {
            const [from, to] = (range ?? [null, null]).map((day) =>
                day?.format("YYYY-MM-DD")
            )
            return from || to ? { kind: "between", from, to } : undefined
        }
        return parseDateFilter(choice)
    }

    return (
        <div className="date-filter">
            <Radio.Group
                vertical
                value={choice}
                onChange={(event) => {
                    const next: string = event.target.value
                    setChoice(next)
                    if (next !== "last" && next !== "between")
                        apply(parseDateFilter(next))
                }}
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
                        value={amount}
                        onFocus={() => setChoice("last")}
                        onChange={(next) => {
                            setAmount(next)
                            setChoice("last")
                        }}
                        onPressEnter={() =>
                            apply(
                                amount
                                    ? { kind: "last", amount, unit }
                                    : undefined
                            )
                        }
                    />
                    <Select
                        className="date-filter__unit"
                        size="small"
                        value={unit}
                        options={UNIT_OPTIONS}
                        onFocus={() => setChoice("last")}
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
                onFocus={() => setChoice("between")}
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
                    onClick={() => apply(chosenFilter())}
                >
                    OK
                </Button>
            </div>
        </div>
    )
}
