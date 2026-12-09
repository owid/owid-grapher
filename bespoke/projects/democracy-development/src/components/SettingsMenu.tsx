import { useCallback, useRef, useState } from "react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faGear, faXmark } from "@fortawesome/free-solid-svg-icons"
import { LabeledSwitch } from "@ourworldindata/components"

import { LabeledControl } from "../../../../components/Controls/Controls.js"

import { SMALL_COUNTRY_POP } from "../core/constants.js"
import { useDismiss } from "./Popover.js"

interface SettingsMenuProps {
    sizeByPopulation: boolean
    showSmallCountries: boolean
    onSizeByPopulation: (value: boolean) => void
    onShowSmallCountries: (value: boolean) => void
}

/** Grapher's settings menu, with the two switches this chart has */
export function SettingsMenu({
    sizeByPopulation,
    showSmallCountries,
    onSizeByPopulation,
    onShowSmallCountries,
}: SettingsMenuProps): React.ReactElement {
    const [isOpen, setIsOpen] = useState(false)
    const containerRef = useRef<HTMLDivElement>(null)
    const close = useCallback(() => setIsOpen(false), [])
    useDismiss(containerRef, isOpen, close)
    const threshold = SMALL_COUNTRY_POP.toLocaleString("en-US")

    return (
        <LabeledControl
            label={" "}
            className="democracy-development-settings-menu"
        >
            <div
                ref={containerRef}
                className="democracy-development-popover-anchor democracy-development-popover-anchor--right"
            >
                <button
                    type="button"
                    className={cx("democracy-development-menu-toggle", {
                        active: isOpen,
                    })}
                    aria-haspopup="dialog"
                    aria-expanded={isOpen}
                    onClick={() => setIsOpen((open) => !open)}
                >
                    <FontAwesomeIcon icon={faGear} />
                    <span>Settings</span>
                </button>
                {isOpen && (
                    <div
                        className="democracy-development-settings-popover"
                        role="dialog"
                        aria-label="Chart settings"
                    >
                        <div className="democracy-development-settings-popover__header">
                            <span className="democracy-development-settings-popover__title">
                                Chart settings
                            </span>
                            <button
                                type="button"
                                className="democracy-development-settings-popover__close"
                                aria-label="Close"
                                onClick={close}
                            >
                                <FontAwesomeIcon icon={faXmark} />
                            </button>
                        </div>
                        <div className="democracy-development-settings-popover__content">
                            <section>
                                <div className="democracy-development-settings-popover__name">
                                    Bubble size
                                </div>
                                <LabeledSwitch
                                    label="Size bubbles by population"
                                    value={sizeByPopulation}
                                    onToggle={() =>
                                        onSizeByPopulation(!sizeByPopulation)
                                    }
                                />
                            </section>
                            <section>
                                <div className="democracy-development-settings-popover__name">
                                    Small countries
                                </div>
                                <div className="democracy-development-settings-popover__subtitle">
                                    Countries with fewer than {threshold} people
                                    are hidden by default because their
                                    estimates are noisier without changing the
                                    picture much.
                                </div>
                                <LabeledSwitch
                                    label="Show small countries"
                                    value={showSmallCountries}
                                    onToggle={() =>
                                        onShowSmallCountries(
                                            !showSmallCountries
                                        )
                                    }
                                />
                            </section>
                        </div>
                    </div>
                )}
            </div>
        </LabeledControl>
    )
}
