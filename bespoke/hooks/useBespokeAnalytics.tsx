import { createContext, useContext } from "react"

import type { BespokeAnalyticsHandler } from "../shared/bespokeComponentTypes.js"

const NOOP: BespokeAnalyticsHandler = () => undefined

const BespokeAnalyticsContext = createContext<BespokeAnalyticsHandler>(NOOP)

export function BespokeAnalyticsProvider({
    onEvent = NOOP,
    children,
}: {
    onEvent: BespokeAnalyticsHandler | undefined
    children: React.ReactNode
}): React.ReactElement {
    return (
        <BespokeAnalyticsContext.Provider value={onEvent}>
            {children}
        </BespokeAnalyticsContext.Provider>
    )
}

/**
 * Track an interaction event from inside a bespoke component. No-ops when the
 * host page didn't pass an analytics handler (e.g. unit tests or standalone
 * embeds).
 */
export function useBespokeAnalytics(): BespokeAnalyticsHandler {
    return useContext(BespokeAnalyticsContext)
}
