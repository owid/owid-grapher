import { useMemo } from "react"
import cx from "clsx"
import { QueryClientProvider } from "@tanstack/react-query"
import { NuqsAdapter } from "nuqs/adapters/react"

import { Frame } from "../../../../components/Frame/Frame.js"
import { BespokeMetadataProvider } from "../../../../components/MetadataModal/BespokeMetadataContext.js"
import { ChartHeader } from "../../../../components/ChartHeader/ChartHeader.js"
import { ChartFooter } from "../../../../components/ChartFooter/ChartFooter.js"
import { ChartSkeleton } from "../../../../components/ChartSkeleton/ChartSkeleton.js"
import { ChartError } from "../../../../components/ChartError/ChartError.js"
import { useContainerWidth } from "../../../../hooks/useContainerWidth.js"

import type {
    BespokeComponentDataUrls,
    BespokeVariantProps,
} from "owid-bespoke-types"

import type { LivingPlanetIndexConfig } from "../index.js"
import { LivingPlanetChart } from "../components/LivingPlanetChart.js"
import { TREND_COLORS } from "../core/constants.js"
import type {
    DescriptionsByScientificName,
    ValuesByYearOffset,
} from "../core/livingPlanetDataHelpers.js"
import { STACKING_BREAKPOINT_PX } from "../core/chartLayoutHelpers.js"
import {
    queryClient,
    useLivingPlanetData,
    type LivingPlanetData,
} from "../core/data.js"
import {
    computeTrendShares,
    formatIntroShare,
    type TrendShares,
} from "../core/populationHelpers.js"

const TITLE =
    "Scientists have tracked more than 30,000 wildlife populations around the world. How have they changed?"

export function LivingPlanetVariant({
    urls,
}: BespokeVariantProps<LivingPlanetIndexConfig>): React.ReactElement {
    const { width, ref } = useContainerWidth()
    const isStacked = width > 0 && width < STACKING_BREAKPOINT_PX

    return (
        <NuqsAdapter>
            <QueryClientProvider client={queryClient}>
                <div
                    ref={ref}
                    className={cx("living-planet-index", {
                        "living-planet-index--stacked": isStacked,
                    })}
                >
                    <FetchingLivingPlanetVariant
                        urls={urls}
                        isStacked={isStacked}
                    />
                </div>
            </QueryClientProvider>
        </NuqsAdapter>
    )
}

function FetchingLivingPlanetVariant({
    urls,
    isStacked,
}: {
    urls: BespokeComponentDataUrls
    isStacked: boolean
}): React.ReactElement {
    const state = useLivingPlanetData(urls)

    if (state.status === "pending") {
        return <ChartSkeleton className="living-planet-index-chart-box" />
    }
    if (state.status === "error") {
        return <ChartError className="living-planet-index-chart-box" />
    }
    return (
        <CaptionedLivingPlanetVariant
            data={state.data}
            descriptions={state.descriptions}
            values={state.values}
            citations={state.citations}
            hasLoadError={state.hasLoadError}
            isStacked={isStacked}
        />
    )
}

function CaptionedLivingPlanetVariant({
    data,
    descriptions,
    values,
    citations,
    hasLoadError,
    isStacked,
}: {
    data: LivingPlanetData
    descriptions: DescriptionsByScientificName | undefined
    values: ValuesByYearOffset[] | undefined
    citations: string[] | undefined
    hasLoadError: boolean
    isStacked: boolean
}): React.ReactElement {
    const shares = useMemo(
        () => computeTrendShares(data.metadata.populations),
        [data.metadata.populations]
    )

    return (
        <BespokeMetadataProvider metadata={data.provenance}>
            <Frame className="living-planet-index-captioned-chart">
                <ChartHeader
                    title={TITLE}
                    subtitle={<Intro shares={shares} />}
                />
                <LivingPlanetChart
                    data={data}
                    descriptions={descriptions}
                    values={values}
                    citations={citations}
                    hasLoadError={hasLoadError}
                    isStacked={isStacked}
                />
                <ChartFooter note={<FooterNote />} showLicense={false} />
            </Frame>
        </BespokeMetadataProvider>
    )
}

function Intro({ shares }: { shares: TrendShares }): React.ReactElement {
    return (
        <>
            Each dot is one record: a single species counted repeatedly at one
            location. Together, these studies make up the Living Planet Index.{" "}
            {capitalizeFirst(formatIntroShare(shares.declinedPercent))} of these
            studied populations had{" "}
            <span style={{ color: TREND_COLORS.declining }}>declined</span>;{" "}
            {formatIntroShare(shares.increasedOrConstantPercent)} had{" "}
            <span style={{ color: TREND_COLORS.increasing }}>increased</span> or
            stayed constant. Click a dot or search to see each one.
        </>
    )
}

function FooterNote(): React.ReactElement {
    return (
        <>
            Change per year is the average annual change, calculated the same
            way as the Living Planet Index: from the first to the last count for
            short series, and along a smoothed trend for longer ones.
            Populations that changed by more than 1% a year are shown as
            declining or increasing. Data Visualization by Our World in Data (
            <LicenseLink href="https://creativecommons.org/licenses/by/4.0/">
                CC BY
            </LicenseLink>
            ). Photos are licensed individually, as credited. Species
            descriptions are adapted from Wikipedia (
            <LicenseLink href="https://creativecommons.org/licenses/by-sa/4.0/">
                CC BY-SA 4.0
            </LicenseLink>
            ). Conservation status is from the IUCN Red List, via Wikipedia and
            Wikidata.
        </>
    )
}

function LicenseLink({
    href,
    children,
}: {
    href: string
    children: React.ReactNode
}): React.ReactElement {
    return (
        <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
        </a>
    )
}

function capitalizeFirst(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1)
}
