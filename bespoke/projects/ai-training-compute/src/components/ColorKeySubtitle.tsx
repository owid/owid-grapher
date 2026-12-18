import cx from "clsx"

import { ColorBy } from "../core/constants.js"
import { COLOR_SCHEMES } from "../core/colorSchemes.js"
import { HIGHLIGHTED_PHRASES } from "../core/text.js"

/**
 * Whether the subtitle names every group of the current color, so it can
 * color those words and stand in for the legend
 */
export function canSubtitleKeyColors(
    subtitle: string,
    colorBy: ColorBy
): boolean {
    return COLOR_SCHEMES[colorBy].groups.every(
        ({ phrase }) => phrase && subtitle.includes(phrase)
    )
}

/**
 * The subtitle with each group's phrase in its color. With onFocusChange,
 * clicking a phrase brings its dots forward and fades the rest, like the
 * legend. Highlighted phrases are colored too, but have no dots to focus.
 */
export function ColorKeySubtitle({
    subtitle,
    colorBy,
    focusedGroup,
    onFocusChange,
}: {
    subtitle: string
    colorBy: ColorBy
    focusedGroup?: string
    onFocusChange?: (group: string | undefined) => void
}) {
    const groups = COLOR_SCHEMES[colorBy].groups
    const phrases = [
        ...groups.flatMap((g) => (g.phrase ? [g.phrase] : [])),
        ...HIGHLIGHTED_PHRASES.map((h) => h.phrase),
    ]
    const pattern = new RegExp(`(${phrases.map(escapeRegExp).join("|")})`)
    return (
        <>
            {subtitle.split(pattern).map((part, i) => {
                const highlight = HIGHLIGHTED_PHRASES.find(
                    (h) => h.phrase === part
                )
                if (highlight)
                    return (
                        <span
                            key={i}
                            className="color-key-highlight"
                            style={{ color: highlight.color }}
                        >
                            {part}
                        </span>
                    )
                const group = groups.find((g) => g.phrase === part)
                if (!group) return part
                if (!onFocusChange)
                    return (
                        <span
                            key={i}
                            className="color-key-phrase"
                            style={{ color: group.color }}
                        >
                            {part}
                        </span>
                    )
                const isFocused = group.name === focusedGroup
                return (
                    <button
                        key={i}
                        type="button"
                        className={cx(
                            "color-key-phrase",
                            "color-key-phrase--button",
                            {
                                "color-key-phrase--faded":
                                    focusedGroup !== undefined && !isFocused,
                            }
                        )}
                        style={{ color: group.color }}
                        aria-pressed={isFocused}
                        data-focus-toggle
                        onClick={() =>
                            onFocusChange(isFocused ? undefined : group.name)
                        }
                    >
                        {part}
                    </button>
                )
            })}
        </>
    )
}

function escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
