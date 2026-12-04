import cx from "clsx"

import { ColorBy } from "../core/constants.js"
import { COLOR_SCHEMES } from "../core/colorSchemes.js"

/**
 * The color key for the current "Color by". Clicking a group brings its
 * dots forward and fades the rest; clicking it again clears that.
 */
export function Legend({
    colorBy,
    groupsInView,
    focusedGroup,
    onFocusChange,
}: {
    colorBy: ColorBy
    /** Groups with a model in view; the others are left out */
    groupsInView: ReadonlySet<string>
    focusedGroup?: string
    onFocusChange: (group: string | undefined) => void
}) {
    return (
        <ul className="compute-legend">
            {COLOR_SCHEMES[colorBy].groups
                .filter(({ name }) => groupsInView.has(name))
                .map(({ name, color }) => {
                    const isFocused = name === focusedGroup
                    return (
                        <li key={name}>
                            <button
                                type="button"
                                className={cx("compute-legend__item", {
                                    "compute-legend__item--faded":
                                        focusedGroup !== undefined &&
                                        !isFocused,
                                })}
                                aria-pressed={isFocused}
                                data-focus-toggle
                                onClick={() =>
                                    onFocusChange(isFocused ? undefined : name)
                                }
                            >
                                <span
                                    className="compute-legend__swatch"
                                    style={{ backgroundColor: color }}
                                />
                                {name}
                            </button>
                        </li>
                    )
                })}
        </ul>
    )
}
