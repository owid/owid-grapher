import { useEffect, useRef } from "react"

/** Calls `onVisible` once it scrolls within reach of the viewport */
export function LoadMoreTrigger({ onVisible }: { onVisible: () => void }) {
    const ref = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) onVisible()
            },
            { rootMargin: "600px" }
        )
        if (ref.current) observer.observe(ref.current)
        return () => observer.disconnect()
    }, [onVisible])
    return <div ref={ref} />
}
