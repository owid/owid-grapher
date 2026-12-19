import cx from "clsx"
import * as _ from "lodash-es"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faCaretDown,
    faCheck,
    faRightLeft,
} from "@fortawesome/free-solid-svg-icons"
import {
    Select,
    Button,
    Popover,
    ListBox,
    ListBoxItem,
    ListBoxSection,
    Header,
    SelectValue,
} from "react-aria-components"
import { useEffect, useRef } from "react"
import { IndicatorSwitcherOption } from "@ourworldindata/types"
import { SiteAnalytics } from "./SiteAnalytics.js"

const analytics = new SiteAnalytics()

interface MenuItem extends IndicatorSwitcherOption {
    /** The index of the option's pane */
    index: number
}

/**
 * A "Switch indicator" button for beside a pane's title, which opens a menu
 * of the chart's indicators. A scatter plot's size and colour indicators get
 * a group of their own in the menu.
 */
export function IndicatorSwitcher({
    options,
    activeIndex,
    onChange,
    focusOnMount = false,
}: {
    /** An option for each pane, in the panes' order */
    options: IndicatorSwitcherOption[]
    activeIndex: number
    onChange: (index: number) => void
    /** For the button of the pane that a switch has just shown */
    focusOnMount?: boolean
}): React.ReactElement {
    const buttonRef = useRef<HTMLButtonElement>(null)
    useEffect(() => {
        if (!focusOnMount) return
        // Once the click or key press that chose the indicator is over.
        // Focusing during it would open this button's menu.
        const frame = requestAnimationFrame(() => buttonRef.current?.focus())
        return () => cancelAnimationFrame(frame)
    }, [focusOnMount])

    const [auxiliaryItems, mainItems] = _.partition(
        options.map((option, index): MenuItem => ({ ...option, index })),
        (item) => item.isAuxiliary
    )
    const isGrouped = auxiliaryItems.length > 0 && mainItems.length > 0

    const renderItem = ({ index, label }: MenuItem): React.ReactElement => (
        <ListBoxItem
            key={index}
            id={index}
            className="indicator-switcher__option"
            textValue={label}
        >
            {({ isSelected }) => (
                <>
                    {label}
                    {isSelected && (
                        <FontAwesomeIcon
                            className="indicator-switcher__option-check"
                            icon={faCheck}
                        />
                    )}
                </>
            )}
        </ListBoxItem>
    )

    return (
        <Select
            // Repeats the button's visible words, as the button is named by
            // this label and not by its content
            aria-label="Switch indicator"
            value={activeIndex}
            onChange={(index) => {
                if (typeof index !== "number" || index === activeIndex) return
                // The menu renders in a portal, where the click tracking on
                // data-track-note doesn't reach
                analytics.logSiteClick(
                    "metadata_box_indicator_switch",
                    options[index].label
                )
                onChange(index)
            }}
        >
            <Button className="indicator-switcher__trigger" ref={buttonRef}>
                <FontAwesomeIcon
                    icon={faRightLeft}
                    className="indicator-switcher__icon"
                />
                Switch indicator
                {/* Adds the current indicator to the button's name */}
                <SelectValue className="sr-only">
                    {({ selectedText }) => selectedText}
                </SelectValue>
                <FontAwesomeIcon
                    icon={faCaretDown}
                    className="indicator-switcher__caret"
                />
            </Button>
            <Popover
                className="indicator-switcher__popover"
                maxHeight={360}
                placement="bottom start"
                offset={4}
            >
                <ListBox
                    className={cx("indicator-switcher__menu", {
                        "indicator-switcher__menu--grouped": isGrouped,
                    })}
                >
                    {isGrouped ? (
                        <>
                            <ListBoxSection>
                                <Header className="indicator-switcher__menu-group-label">
                                    Main indicators
                                </Header>
                                {mainItems.map(renderItem)}
                            </ListBoxSection>
                            <ListBoxSection>
                                <Header className="indicator-switcher__menu-group-label">
                                    Auxiliary indicators
                                </Header>
                                {auxiliaryItems.map(renderItem)}
                            </ListBoxSection>
                        </>
                    ) : (
                        // One of the groups is empty
                        [...mainItems, ...auxiliaryItems].map(renderItem)
                    )}
                </ListBox>
            </Popover>
        </Select>
    )
}
