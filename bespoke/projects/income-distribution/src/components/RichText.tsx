import { createContext, Fragment, useContext } from "react"
import { darkenColorForText } from "@ourworldindata/grapher/src/color/ColorUtils.js"

import { parseRichText } from "../core/richText.js"

/**
 * Where hovering a name in a slide's text goes: it highlights that entity on
 * the chart, as hovering it in the legend does
 */
export const EntityHoverContext = createContext<
    ((entity: string | null) => void) | undefined
>(undefined)

/**
 * A walkthrough sentence with its emphasis: bold, italic, and the entities
 * it names, in bold and their series colour (when the chart draws them)
 */
export function RichText({
    text,
    entityColors,
}: {
    /** With the markers parseRichText reads */
    text: string
    entityColors?: ReadonlyMap<string, string>
}): React.ReactElement {
    const onHoverEntity = useContext(EntityHoverContext)
    return (
        <>
            {parseRichText(text).map((segment, i) => {
                const color = segment.entity
                    ? entityColors?.get(segment.entity)
                    : undefined
                if (!segment.bold && !segment.italic && !segment.entity)
                    return segment.text
                // Every name is bold and highlights its entity when hovered;
                // in its series colour when the chart draws it
                const content = segment.entity ? (
                    <span
                        className="income-distribution-tutorial__entity"
                        style={
                            color
                                ? { color: darkenColorForText(color) }
                                : undefined
                        }
                        onPointerEnter={(event) => {
                            if (event.pointerType === "mouse")
                                onHoverEntity?.(segment.entity ?? null)
                        }}
                        onPointerLeave={(event) => {
                            if (event.pointerType === "mouse")
                                onHoverEntity?.(null)
                        }}
                    >
                        {segment.text}
                    </span>
                ) : (
                    segment.text
                )
                const emphasised = segment.italic ? <em>{content}</em> : content
                return segment.bold ? (
                    <strong key={i}>{emphasised}</strong>
                ) : (
                    <Fragment key={i}>{emphasised}</Fragment>
                )
            })}
        </>
    )
}
