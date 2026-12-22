import { useEffect, useState } from "react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faCheck,
    faCircleExclamation,
    faCopy,
    faQuoteRight,
} from "@fortawesome/free-solid-svg-icons"
import { copyToClipboard } from "@ourworldindata/utils"

export type CitationFormat = "short" | "full" | "bibtex"

const FORMAT_LABELS: Record<CitationFormat, string> = {
    short: "Short",
    full: "Full",
    bibtex: "BibTeX",
}

type CopyState = "idle" | "copied" | "error"

const COPY_LABELS: Record<CopyState, string> = {
    idle: "Copy",
    copied: "Copied",
    error: "Couldn't copy",
}

const COPY_ICONS = {
    idle: faCopy,
    copied: faCheck,
    error: faCircleExclamation,
}

/** One citation in several formats, with a copy button */
export function CitationOptions({
    citations,
    label = "Cite",
    defaultFormat = "short",
    onCopy,
}: {
    citations: Partial<Record<CitationFormat, string>>
    /** null leaves the label out, where a heading already says "Cite" */
    label?: string | null
    defaultFormat?: CitationFormat
    onCopy?: (format: CitationFormat) => void
}): React.ReactElement | null {
    const formats = (Object.keys(FORMAT_LABELS) as CitationFormat[]).filter(
        (format) => citations[format]
    )
    const [selected, setSelected] = useState<CitationFormat>(
        formats.includes(defaultFormat) ? defaultFormat : formats[0]
    )
    const [copyState, setCopyState] = useState<CopyState>("idle")

    useEffect(() => {
        if (copyState === "idle") return
        const timeout = setTimeout(() => setCopyState("idle"), 2000)
        return () => clearTimeout(timeout)
    }, [copyState])

    const citation = citations[selected]
    if (!citation) return null

    const copy = (): void => {
        copyToClipboard(citation)
            .then((success) => {
                setCopyState(success ? "copied" : "error")
                if (success) onCopy?.(selected)
            })
            .catch(() => setCopyState("error"))
    }

    return (
        <div className="citation-options">
            <div className="citation-options__bar">
                {label && (
                    <span className="citation-options__label">
                        <FontAwesomeIcon icon={faQuoteRight} />
                        {label}
                    </span>
                )}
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
                            onClick={() => {
                                setSelected(format)
                                setCopyState("idle")
                            }}
                        >
                            {FORMAT_LABELS[format]}
                        </button>
                    ))}
                </div>
                <button
                    type="button"
                    className="citation-options__copy"
                    onClick={copy}
                >
                    <FontAwesomeIcon icon={COPY_ICONS[copyState]} />
                    {COPY_LABELS[copyState]}
                </button>
            </div>
            <pre className="citation-options__text">{citation}</pre>
            <span className="sr-only" aria-live="polite">
                {copyState === "copied" ? "Citation copied to clipboard" : ""}
            </span>
        </div>
    )
}
