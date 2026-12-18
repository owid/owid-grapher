import { Tippy } from "@ourworldindata/utils"
import type { EnrichedDetail } from "@ourworldindata/utils"
import { DOD_TIPPY_PROPS } from "@ourworldindata/components/src/detailsOnDemand.js"

import { useTippyContainer } from "../../../../hooks/useTippyContainer.js"

import { parseDods, useDods } from "../core/dods.js"

// tippy.js types `content` and `render` more widely than the React wrapper does; the DoD props set neither
const { content: _content, render: _render, ...dodTippyProps } = DOD_TIPPY_PROPS

/** OWID's details-on-demand tooltips, mounted in the shadow root so this project's styles reach them */
const TIPPY_PROPS: Partial<React.ComponentProps<typeof Tippy>> = {
    ...dodTippyProps,
    theme: "light democracy-development-dod",
    maxWidth: 360,
}

const MARKDOWN_LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g

/** A paragraph of the dictionary's markdown, with its links */
function Paragraph({ text }: { text: string }): React.ReactElement {
    const parts: React.ReactNode[] = []
    let last = 0
    for (const match of text.matchAll(MARKDOWN_LINK)) {
        if (match.index > last) parts.push(text.slice(last, match.index))
        parts.push(
            <a key={match.index} href={match[2]} target="_blank" rel="noopener">
                {match[1]}
            </a>
        )
        last = match.index + match[0].length
    }
    if (last < text.length) parts.push(text.slice(last))
    return <p className="democracy-development-dod-card__body">{parts}</p>
}

/** A detail's card, laid out like the site's .dod-container: the first line as its title */
function DodCard({ detail }: { detail: EnrichedDetail }): React.ReactElement {
    const [title, ...paragraphs] = detail.text.split(/\n\s*\n/)
    return (
        <div className="democracy-development-dod-card">
            <div className="democracy-development-dod-card__title">{title}</div>
            {paragraphs.map((paragraph, i) => (
                <Paragraph key={i} text={paragraph} />
            ))}
        </div>
    )
}

/**
 * Text with Grapher-style `[term](#dod:id)` markup, its terms dotted-underlined with their detail on
 * hover or focus, as on the standalone charts. A term whose detail isn't available reads as plain text.
 */
export function DodText({ text }: { text: string }): React.ReactElement {
    const dods = useDods()
    const { ref, getTippyContainer } = useTippyContainer<HTMLSpanElement>()
    return (
        <span ref={ref}>
            {parseDods(text).map((segment, i) => {
                if (typeof segment === "string") return segment
                const detail = dods?.[segment.dod]
                if (!detail) return segment.term
                return (
                    <Tippy
                        key={i}
                        {...TIPPY_PROPS}
                        content={<DodCard detail={detail} />}
                        appendTo={getTippyContainer}
                    >
                        <span
                            className="democracy-development-dod-span"
                            tabIndex={0}
                        >
                            {segment.term}
                        </span>
                    </Tippy>
                )
            })}
        </span>
    )
}
