import * as _ from "lodash-es"
import cx from "clsx"

import {
    BlockSize,
    EnrichedBlockKeyIndicator,
    EnrichedBlockText,
} from "@ourworldindata/types"
import { Button } from "@ourworldindata/components"

import Chart from "./Chart.js"
import Paragraph from "./Paragraph.js"
import { useLinkedChart, useLinkedIndicator } from "../utils.js"

export default function KeyIndicator({
    d,
    className,
}: {
    d: EnrichedBlockKeyIndicator
    className?: string
}) {
    const { linkedChart } = useLinkedChart(d.datapageUrl)
    const { linkedIndicator } = useLinkedIndicator(
        linkedChart?.indicatorId ?? 0
    )

    if (!linkedChart) return null
    if (!linkedIndicator) return null

    const source = _.capitalize(d.source || linkedIndicator.attributionShort)

    return (
        <div className={cx("key-indicator grid grid-cols-12", className)}>
            <div className="left col-start-1 span-cols-4 span-md-cols-12">
                <div className="indicator-metadata">
                    <span className="indicator-title">
                        {linkedIndicator.title}
                    </span>{" "}
                    <span className="indicator-source">{source}</span>
                </div>
                <h4 className="narrative-title">{d.title}</h4>
                <div className="text">
                    {d.text.map((textBlock: EnrichedBlockText, i: number) => (
                        <Paragraph d={textBlock} key={i} />
                    ))}
                </div>
                <Button
                    className="datapage-link datapage-link-desktop"
                    href={linkedChart.resolvedUrl}
                    text="Explore the data"
                    theme="solid-blue"
                />
            </div>
            <Chart
                className="key-indicator-chart col-start-5 span-cols-8 span-md-cols-12 margin-0"
                d={{
                    url: d.datapageUrl, // The URL is resolved in the component.
                    type: "chart",
                    size: BlockSize.Wide,
                    parseErrors: [],
                }}
                // A multi-dim's controls don't fit in the fixed chart height
                hideControls
            />
            <Button
                className="datapage-link datapage-link-mobile col-start-1 span-cols-12"
                href={linkedChart.resolvedUrl}
                text="Explore the data"
                theme="solid-blue"
            />
        </div>
    )
}
