import { ReactNode } from "react"
import cx from "clsx"

export function DatasetPageSectionWithSideHeading({
    heading,
    headingLevel = 3,
    id,
    isWide = false,
    children,
}: {
    heading: string
    headingLevel?: 2 | 3
    id?: string
    /** Lets the body take up two more columns, e.g. for a list of cards */
    isWide?: boolean
    children: ReactNode
}) {
    const Heading = headingLevel === 2 ? "h2" : "h3"
    return (
        <div
            className="dataset-page-section-with-side-heading grid span-cols-12"
            id={id}
        >
            <Heading
                className={cx(
                    "dataset-page-section-with-side-heading__heading span-cols-3 span-md-cols-12",
                    {
                        "dataset-page-section-with-side-heading__heading--large":
                            headingLevel === 2,
                    }
                )}
            >
                {heading}
            </Heading>
            <div
                className={cx(
                    "dataset-page-section-with-side-heading__body col-start-4 col-md-start-1 span-md-cols-12",
                    isWide ? "span-cols-8" : "span-cols-6"
                )}
            >
                {children}
            </div>
        </div>
    )
}
