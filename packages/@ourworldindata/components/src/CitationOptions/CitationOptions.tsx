import { useState } from "react"
import cx from "clsx"
import { CodeSnippet } from "../CodeSnippet/CodeSnippet.js"

export type CitationFormat = "short" | "full" | "bibtex"

const FORMAT_LABELS: Record<CitationFormat, string> = {
    short: "Short",
    full: "Full",
    bibtex: "BibTeX",
}

/** One citation in several formats, each with a copy button */
export function CitationOptions({
    citations,
    defaultFormat = "full",
    onCopy,
}: {
    citations: Partial<Record<CitationFormat, string>>
    defaultFormat?: CitationFormat
    onCopy?: (format: CitationFormat) => void
}): React.ReactElement | null {
    const formats = (Object.keys(FORMAT_LABELS) as CitationFormat[]).filter(
        (format) => citations[format]
    )
    const [selected, setSelected] = useState<CitationFormat>(
        formats.includes(defaultFormat) ? defaultFormat : formats[0]
    )
    const citation = citations[selected]
    if (!citation) return null

    return (
        <div className="citation-options">
            <div
                className="citation-options__formats"
                role="group"
                aria-label="Citation format"
            >
                {formats.map((format) => (
                    <button
                        key={format}
                        type="button"
                        className={cx("citation-options__format", {
                            "citation-options__format--active":
                                format === selected,
                        })}
                        aria-pressed={format === selected}
                        onClick={() => setSelected(format)}
                    >
                        {FORMAT_LABELS[format]}
                    </button>
                ))}
            </div>
            <CodeSnippet
                code={citation}
                theme="light"
                onCopy={() => onCopy?.(selected)}
            />
        </div>
    )
}
