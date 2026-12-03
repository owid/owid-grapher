import { makeLatestEditionUrl } from "../newsletter.js"

/** A short "Read the latest →" link to a newsletter's newest edition. */
export const LatestEditionLink = ({
    path,
    className,
}: {
    path: string
    className: string
}): React.ReactElement => (
    <>
        {" "}
        <span className={className}>
            <a
                href={makeLatestEditionUrl(path)}
                data-track-note="newsletter_latest_edition"
            >
                Read the latest
            </a>{" "}
            →
        </span>
    </>
)
