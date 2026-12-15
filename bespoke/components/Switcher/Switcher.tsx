import cx from "clsx"
import {
    RadioButton,
    RadioField,
    RadioGroup,
    Text,
} from "react-aria-components"

export interface SwitcherItem<Key extends string = string> {
    key: Key
    element: React.ReactNode
    ariaLabel?: string
    /** Shown straight away in a small dark tooltip above the item, on hover or keyboard focus */
    hint?: string
}

export function Switcher<Key extends string = string>({
    items,
    selectedKey,
    onChange,
    className,
    isDisabled,
    ariaLabel,
}: {
    items: SwitcherItem<Key>[]
    selectedKey: Key
    onChange: (key: Key) => void
    className?: string
    isDisabled?: boolean
    ariaLabel?: string
}): React.ReactElement {
    return (
        <RadioGroup
            className={cx("switcher", className)}
            aria-label={ariaLabel}
            value={selectedKey}
            onChange={(value) => {
                if (typeof value === "string") onChange(value as Key)
            }}
            orientation="horizontal"
            isDisabled={isDisabled}
        >
            {items.map((item) => (
                <RadioField
                    key={item.key}
                    value={item.key}
                    aria-label={item.ariaLabel}
                    className="switcher__item"
                >
                    <RadioButton className="switcher__button">
                        {item.element}
                    </RadioButton>
                    {item.hint && (
                        // The field's description slot, so screen readers
                        // announce it with the option too
                        <Text slot="description" className="switcher__hint">
                            {item.hint}
                        </Text>
                    )}
                </RadioField>
            ))}
        </RadioGroup>
    )
}
