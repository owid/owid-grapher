import * as _ from "lodash-es"
import { RefObject, useEffect, useMemo, useRef, useState } from "react"

import {
    DEFAULT_GRAPHER_HEIGHT,
    GrapherAnalytics,
    GrapherProgrammaticInterface,
} from "@ourworldindata/grapher"
import { MultiDimDimensionChoices } from "@ourworldindata/types"
import { MultiDimDataPageConfig } from "@ourworldindata/utils"
import { useQuery } from "@tanstack/react-query"
import { DATA_API_URL } from "../../settings/clientSettings.mjs"
import { getMultiDimConfigBySlug } from "./api.js"

export const analytics = new GrapherAnalytics()

/**
 * Used to create a base grapher config for an mdim shared among all views.
 * @param additionalConfig - Additional config to merge with the base config.
 */
export const useBaseGrapherConfig = (
    additionalConfig?: Partial<GrapherProgrammaticInterface>
) => {
    return useMemo(() => {
        return {
            dataApiUrl: DATA_API_URL,
            canHideExternalControlsInEmbed: true,
            // Add one row of controls ($multi-dim-controls-height, rounded up)
            // to the default iframe height used by EmbedModal.
            recommendedIframeEmbedHeight: DEFAULT_GRAPHER_HEIGHT + 95,
            ...additionalConfig,
        }
    }, [additionalConfig])
}

export function useMultiDimConfig({
    slug,
    isPreviewing,
    enabled = true,
}: {
    slug?: string
    isPreviewing?: boolean
    enabled?: boolean
}) {
    return useQuery({
        queryKey: ["multi-dim-config", slug, Boolean(isPreviewing)],
        queryFn: () => {
            if (!slug) {
                throw new Error("Slug is required")
            }
            return getMultiDimConfigBySlug(slug, Boolean(isPreviewing))
        },
        enabled: Boolean(slug) && enabled,
        staleTime: Infinity,
    })
}

export function useMultiDimAnalytics(
    slug: string | null,
    config: MultiDimDataPageConfig,
    settings: MultiDimDimensionChoices,
    containerRef?: RefObject<HTMLElement | null>
) {
    // Settings might be a different object with the same properties, so we
    // can't rely on React's equality check.
    const oldSettingsRef = useRef<MultiDimDimensionChoices | null>(null)
    const [hasBeenVisible, setHasBeenVisible] = useState(false)

    useEffect(() => {
        const container = containerRef?.current
        if (!container || !("IntersectionObserver" in window)) return undefined

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    setHasBeenVisible(true)
                    observer.disconnect()
                }
            })
        })
        observer.observe(container)
        return () => observer.disconnect()
    }, [containerRef])

    useEffect(() => {
        // Log analytics event on page load and when the settings change, but
        // only once the multi-dim has become visible. Without a container to
        // observe, treat it as visible right away.
        const isVisible =
            hasBeenVisible ||
            !containerRef ||
            !("IntersectionObserver" in window)
        if (slug && isVisible && !_.isEqual(settings, oldSettingsRef.current)) {
            const newView = config.findViewByDimensions(settings)
            if (newView) {
                analytics.logGrapherView(slug, {
                    viewConfigId: newView.fullConfigId,
                })
            }
            oldSettingsRef.current = { ...settings }
        }
    }, [config, containerRef, hasBeenVisible, slug, settings])
}
