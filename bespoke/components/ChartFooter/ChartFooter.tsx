import cx from "clsx"
import {
    CHART_LICENSES,
    DEFAULT_CHART_LICENSE,
    LicenseOption,
    Tippy,
} from "@ourworldindata/utils"
import { useTippyContainer } from "../../hooks/useTippyContainer.js"
import { useBespokeMetadataContext } from "../MetadataModal/BespokeMetadataContext.js"
import { getBespokeSourceLine } from "../MetadataModal/bespokeMetadata.js"

const CC_BY_TOOLTIP =
    "Our World in Data charts are licensed under Creative Commons; you are free to use, share, and adapt this material. Click through to the CC BY page for more information. Please bear in mind that the underlying source data for all our charts might be subject to different license terms from third-party authors."

export function ChartFooter({
    source,
    note,
    license: licenseOverride,
    showLicense = true,
    className,
}: {
    /** Overrides the line built from the viz's metadata */
    source?: React.ReactNode
    note?: React.ReactNode
    /** Overrides the license from the viz's metadata */
    license?: LicenseOption
    showLicense?: boolean
    className?: string
}) {
    const { ref: footerRef, getTippyContainer } =
        useTippyContainer<HTMLElement>()
    const metadataContext = useBespokeMetadataContext()
    const sourceLine =
        source ||
        (metadataContext?.metadata
            ? getBespokeSourceLine(metadataContext.metadata)
            : undefined)
    const license =
        licenseOverride ??
        metadataContext?.metadata?.license ??
        DEFAULT_CHART_LICENSE

    const learnMore = metadataContext?.hasModal ? (
        <>
            {" – "}
            <button
                type="button"
                className="chart-footer__learn-more"
                onClick={metadataContext.openModal}
            >
                Learn more about this data
            </button>
        </>
    ) : null

    const licenseAnchor = (
        <a
            className="chart-footer__cc"
            href={CHART_LICENSES[license].url}
            target="_blank"
            rel="noopener noreferrer"
        >
            {CHART_LICENSES[license].name}
        </a>
    )

    const licenseLink =
        license === DEFAULT_CHART_LICENSE ? (
            <Tippy
                content={CC_BY_TOOLTIP}
                appendTo={getTippyContainer}
                arrow={false}
            >
                {licenseAnchor}
            </Tippy>
        ) : (
            licenseAnchor
        )

    const licenseSlot = (
        <>
            <span className="chart-footer__cc-space" aria-hidden="true">
                {CHART_LICENSES[license].name}
            </span>
            {licenseLink}
        </>
    )

    return (
        <footer ref={footerRef} className={cx("chart-footer", className)}>
            <div className="chart-footer__source">
                <strong>Data source:</strong> {sourceLine}
                {learnMore}
                {!note && showLicense && licenseSlot}
            </div>
            {note && (
                <div className="chart-footer__note">
                    <strong>Note:</strong> {note}
                    {showLicense && licenseSlot}
                </div>
            )}
        </footer>
    )
}
