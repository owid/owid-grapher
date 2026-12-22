import { useLayoutEffect, useRef, useState } from "react"
import { useParentSize } from "@visx/responsive"

interface ResponsiveContainerProps {
    style?: React.CSSProperties
    /**
     * Pass on every size at once, measured before the browser paints,
     * rather than visx's debounced updates (300ms after the first). For a
     * chart whose surroundings settle their layout just after it mounts, so
     * it's never drawn at a size it no longer has.
     */
    immediate?: boolean
    children: (dimensions: { width: number; height: number }) => React.ReactNode
}

/**
 * Fills its parent and hands the measured dimensions to its children, which
 * only render once there are some.
 */
export function ResponsiveContainer(
    props: ResponsiveContainerProps
): React.ReactElement {
    return props.immediate ? (
        <ImmediateResponsiveContainer {...props} />
    ) : (
        <DebouncedResponsiveContainer {...props} />
    )
}

function DebouncedResponsiveContainer({
    style,
    children,
}: ResponsiveContainerProps): React.ReactElement {
    const { parentRef, width, height } = useParentSize()
    return (
        <div ref={parentRef} className="responsive-container" style={style}>
            {width > 0 && height > 0 && children({ width, height })}
        </div>
    )
}

function ImmediateResponsiveContainer({
    style,
    children,
}: ResponsiveContainerProps): React.ReactElement {
    const ref = useRef<HTMLDivElement>(null)
    const [size, setSize] = useState({ width: 0, height: 0 })
    useLayoutEffect(() => {
        const node = ref.current
        if (!node) return
        const measure = (): void => {
            const { width, height } = node.getBoundingClientRect()
            setSize((current) =>
                current.width === width && current.height === height
                    ? current
                    : { width, height }
            )
        }
        measure()
        if (typeof ResizeObserver === "undefined") return
        const observer = new ResizeObserver(measure)
        observer.observe(node)
        return () => observer.disconnect()
    }, [])
    const { width, height } = size
    return (
        <div ref={ref} className="responsive-container" style={style}>
            {width > 0 && height > 0 && children({ width, height })}
        </div>
    )
}
