import { CITATION_ID } from "@ourworldindata/utils"
import { CitationOptions } from "@ourworldindata/components"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faQuoteRight } from "@fortawesome/free-solid-svg-icons"

/** The "Cite this work" section at the foot of a gdoc page */
export function CitationSection({
    shortCitation,
    citationText,
    bibtex,
    description,
    isDeprecated,
}: {
    shortCitation: string
    citationText: string
    bibtex: string
    description: string
    isDeprecated?: boolean
}) {
    return (
        <section
            id={CITATION_ID}
            className="grid grid-cols-12-full-width col-start-1 col-end-limit no-dividers"
        >
            <div className="col-start-4 span-cols-8 col-md-start-3 span-md-cols-10 col-sm-start-2 span-sm-cols-12">
                <h3 className="citation-section__heading">
                    <FontAwesomeIcon icon={faQuoteRight} />
                    Cite this work
                </h3>
                {isDeprecated && (
                    <p className="citation-deprecated-notice">
                        <span className="citation-deprecated-notice__highlight">
                            This content is outdated
                        </span>
                        , but if you would still like to use it, here is how to
                        cite it:
                        <br />
                    </p>
                )}
                <p>{description}</p>
                <CitationOptions
                    label={null}
                    citations={{
                        short: shortCitation,
                        full: citationText,
                        bibtex,
                    }}
                />
            </div>
        </section>
    )
}
