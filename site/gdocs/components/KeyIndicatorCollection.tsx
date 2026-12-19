import { useContext } from "react"
import * as React from "react"
import cx from "clsx"
import {
    Button as AriaButton,
    Disclosure,
    DisclosureGroup,
    DisclosurePanel,
} from "react-aria-components"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faArrowRight,
    faPlus,
    faEarthAmericas,
    faChartLine,
    faTable,
    IconDefinition,
} from "@fortawesome/free-solid-svg-icons"

import {
    BlockSize,
    EnrichedBlockKeyIndicatorCollection,
    EnrichedKeyIndicator,
    LinkedIndicator,
} from "@ourworldindata/types"
import { Url, commafyNumber } from "@ourworldindata/utils"
import { isValidTabQueryParam } from "@ourworldindata/grapher"

import { useLinkedChart, useLinkedIndicator } from "../utils.js"
import Chart from "./Chart.js"
import Paragraph from "./Paragraph.js"
import { AttachmentsContext } from "../AttachmentsContext.js"
import { Button } from "@ourworldindata/components"
import { SEARCH_BASE_PATH } from "../../search/searchUtils.js"

const tabIconMap: Record<"chart" | "map" | "table", IconDefinition> = {
    chart: faChartLine,
    map: faEarthAmericas,
    table: faTable,
}

export default function KeyIndicatorCollection({
    d,
    className,
}: {
    d: EnrichedBlockKeyIndicatorCollection
    className?: string
}) {
    const disclosureIds = d.blocks.map(
        (block, index) =>
            `key-indicator-collection_${Url.fromURL(block.datapageUrl).slug ?? ""}_${index}`
    )

    const { homepageMetadata } = useContext(AttachmentsContext)

    const { blocks } = d
    return (
        <section className={cx("key-indicator-collection", className)}>
            <header className="key-indicator-collection__header span-cols-8 span-sm-cols-12">
                <h2 className="h2-bold">Explore our data</h2>
                {homepageMetadata?.chartCount ? (
                    <p className="body-2-regular">
                        Featured data from our collection of{" "}
                        {commafyNumber(homepageMetadata.chartCount)} interactive
                        charts.
                    </p>
                ) : (
                    <p className="body-2-regular">
                        Featured data from our collection
                    </p>
                )}
            </header>
            <Button
                href={SEARCH_BASE_PATH}
                className="key-indicator-collection__all-charts-button body-3-medium span-cols-4 col-start-9 col-sm-start-1 span-sm-cols-12"
                text="See all our data"
                theme="outline-vermillion"
            />
            <DisclosureGroup
                className="span-cols-12"
                defaultExpandedKeys={disclosureIds.slice(0, 1)}
            >
                {blocks.map((block, index) => (
                    <AccordionItem
                        id={disclosureIds[index]}
                        key={disclosureIds[index]}
                        block={block}
                    />
                ))}
            </DisclosureGroup>
        </section>
    )
}

function AccordionItem({
    id,
    block,
}: {
    id: string
    block: EnrichedKeyIndicator
}): React.ReactElement | null {
    const { linkedChart } = useLinkedChart(block.datapageUrl)
    const { linkedIndicator } = useLinkedIndicator(block.datapageUrl)
    if (!linkedChart || !linkedIndicator) return null

    const { resolvedUrl } = linkedChart
    const headerProps = {
        linkedIndicator,
        resolvedUrl,
        source: block.source || linkedIndicator.attributionShort,
    }
    return (
        <Disclosure
            id={id}
            className={({ isExpanded }) =>
                cx("accordion-item", {
                    "accordion-item--open": isExpanded,
                    "accordion-item--closed": !isExpanded,
                })
            }
        >
            {({ isExpanded }) => (
                <>
                    {/* desktop */}
                    <h3 className="accordion-item__heading">
                        <AriaButton
                            slot="trigger"
                            className="accordion-item__button"
                        >
                            <KeyIndicatorHeader
                                {...headerProps}
                                isContentVisible={isExpanded}
                            />
                        </AriaButton>
                    </h3>
                    {/* mobile */}
                    {!isExpanded && (
                        <a
                            className="accordion-item__link-mobile"
                            href={resolvedUrl}
                        >
                            <KeyIndicatorHeader {...headerProps} />
                        </a>
                    )}
                    <DisclosurePanel
                        className="accordion-item__content"
                        role="region"
                    >
                        <KeyIndicatorPanel
                            block={block}
                            resolvedUrl={resolvedUrl}
                        />
                    </DisclosurePanel>
                </>
            )}
        </Disclosure>
    )
}

function KeyIndicatorHeader({
    linkedIndicator,
    resolvedUrl,
    source,
    isContentVisible,
}: {
    linkedIndicator: LinkedIndicator
    resolvedUrl: string
    source?: string
    isContentVisible?: boolean
}) {
    const { queryParams } = Url.fromURL(resolvedUrl)
    const tabFromQueryParams =
        queryParams.tab && isValidTabQueryParam(queryParams.tab)
            ? queryParams.tab
            : undefined
    const activeTab = tabFromQueryParams || linkedIndicator.tab
    const activeTabType =
        activeTab === "table" || activeTab === "map" ? activeTab : "chart"

    return (
        <div className="key-indicator-header">
            <div className="key-indicator-header__left">
                <FontAwesomeIcon
                    icon={tabIconMap[activeTabType]}
                    className="key-indicator-header__tab-icon"
                />
                <div>
                    <span className="key-indicator-header__title">
                        {linkedIndicator.title}
                    </span>
                    {source && (
                        <>
                            {" "}
                            <span className="key-indicator-header__source">
                                {source}
                            </span>
                        </>
                    )}
                </div>
            </div>
            {!isContentVisible && (
                <div>
                    {/* desktop */}
                    <FontAwesomeIcon
                        icon={faPlus}
                        className="key-indicator-header__icon"
                    />
                    {/* mobile */}
                    <FontAwesomeIcon
                        icon={faArrowRight}
                        className="key-indicator-header__icon"
                    />
                </div>
            )}
        </div>
    )
}

function KeyIndicatorPanel({
    block,
    resolvedUrl,
}: {
    block: EnrichedKeyIndicator
    resolvedUrl: string
}) {
    return (
        <div className="key-indicator grid grid-cols-12">
            <div className="left col-start-1 span-cols-4 span-md-cols-12">
                <h4 className="narrative-title">{block.title}</h4>
                <div className="text">
                    {block.text.map((textBlock, i) => (
                        <Paragraph d={textBlock} key={i} />
                    ))}
                </div>
                <Button
                    className="datapage-link datapage-link-desktop"
                    href={resolvedUrl}
                    text="Explore the data"
                    theme="solid-blue"
                />
            </div>
            <Chart
                className="key-indicator-chart col-start-5 span-cols-8 span-md-cols-12 margin-0"
                d={{
                    url: block.datapageUrl,
                    type: "chart",
                    size: BlockSize.Wide,
                    parseErrors: [],
                }}
                hideControls
            />
            <Button
                className="datapage-link datapage-link-mobile col-start-1 span-cols-12"
                href={resolvedUrl}
                text="Explore the data"
                theme="solid-blue"
            />
        </div>
    )
}
