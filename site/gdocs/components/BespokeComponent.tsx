import {
    EnrichedBlockBespokeComponent,
    HIDE_IF_JS_DISABLED_CLASSNAME,
    HIDE_IF_JS_ENABLED_CLASSNAME,
} from "@ourworldindata/types"
import { LoadingIndicator } from "@ourworldindata/components"
import cx from "clsx"
import { useEffect, useMemo, useRef, useState } from "react"
import { useIntersectionObserver } from "usehooks-ts"
import Image from "./Image.js"
import { useImage } from "../utils.js"
import { BESPOKE_COMPONENT_REGISTRY } from "../../../bespoke/shared/bespokeComponentRegistry.js"
import {
    isBespokeConfigError,
    type EmbedOptions,
} from "../../../bespoke/shared/bespokeComponentTypes.js"
import { mountBespokeComponentInShadow } from "../../../bespoke/shared/bespokeComponentShadowDom.js"
import { resolveBespokeComponentUrls } from "../../../bespoke/shared/bespokeComponentUrls.js"
import {
    BESPOKE_BASE_URL,
    BESPOKE_DATA_URL,
} from "../../../settings/clientSettings.mjs"
import { SiteAnalytics } from "../../SiteAnalytics.js"

const analytics = new SiteAnalytics()

/**
 * Renders a bespoke component inside a Shadow DOM container.
 *
 * This is not a normal React component - it renders client-only and mounts
 * an external ES module into a Shadow DOM. This allows embedding
 * independently-built components that bundle their own JS and CSS,
 * isolated from the rest of the page styles.
 *
 * Example ArchieML:
 * {.bespoke-component}
 *   bundle: poverty-plots
 *   variant: distribution # Variant is optional, but can be useful when the bundle contains multiple charts that should be connected in state, but rendered in different places.
 *   {.config}
 *     country: "USA"
 *     year: 2020
 *   {}
 * {}
 */
export function BespokeComponent({
    className,
    block,
    embedOptions,
}: {
    className?: string
    block: EnrichedBlockBespokeComponent
    embedOptions?: EmbedOptions
}) {
    const containerRef = useRef<HTMLDivElement>(null)
    const disposeRef = useRef<(() => void) | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)

    // Defer loading the component's JS until it approaches the viewport
    const { ref: intersectionRef, isIntersecting: hasBeenVisible } =
        useIntersectionObserver({
            rootMargin: "400px",
            freezeOnceVisible: true,
        })

    const definition = useMemo(
        () => BESPOKE_COMPONENT_REGISTRY[block.bundle],
        [block.bundle]
    )

    const fallbackImage = useImage(block.fallbackImageFilename)

    const urls = useMemo(() => {
        if (!definition || !BESPOKE_BASE_URL.trim()) return undefined
        return resolveBespokeComponentUrls(definition, {
            scriptBaseUrl: BESPOKE_BASE_URL,
            dataBaseUrl: BESPOKE_DATA_URL,
        })
    }, [definition])

    // Only surface config errors once the component approaches the viewport,
    // like load errors, so the server-rendered markup stays the same
    const configError = !hasBeenVisible
        ? null
        : !definition
          ? `Unknown bespoke bundle: "${block.bundle}"`
          : !urls
            ? "This custom component cannot be displayed on this page."
            : null
    const error = configError ?? loadError

    useEffect(() => {
        if (!configError) return
        analytics.logBespokeError(
            block.bundle,
            block.variant,
            "config_error",
            configError
        )
    }, [configError, block.bundle, block.variant])

    useEffect(() => {
        if (!hasBeenVisible || !definition || !urls) return

        const container = containerRef.current
        if (!container) return

        const abortController = new AbortController()

        // Reset in case we're remounting after the bundle or config changed
        setLoadError(null)
        setIsLoading(true)

        mountBespokeComponentInShadow({
            container,
            scriptUrl: urls.scriptUrl,
            variant: block.variant,
            config: block.config,
            embedOptions,
            dataUrl: urls.dataUrl,
            metadataUrl: urls.metadataUrl,
            onAnalyticsEvent: (event) =>
                analytics.logBespokeInteraction(
                    block.bundle,
                    block.variant,
                    event
                ),
            signal: abortController.signal,
        })
            .then(({ dispose }) => {
                if (abortController.signal.aborted) return
                if (dispose) disposeRef.current = dispose
                setIsLoading(false)
                analytics.logBespokeView(block.bundle, block.variant)
            })
            .catch((err) => {
                if (abortController.signal.aborted) return
                const message =
                    err instanceof Error ? err.message : "Unknown error"
                const isConfigErr = isBespokeConfigError(err)
                setLoadError(
                    isConfigErr
                        ? `Invalid config for bespoke bundle "${block.bundle}": ${message}`
                        : `Failed to load bespoke bundle "${block.bundle}": ${message}`
                )
                analytics.logBespokeError(
                    block.bundle,
                    block.variant,
                    isConfigErr ? "config_error" : "load_error",
                    message
                )
                console.error(
                    `Failed to hydrate bespoke bundle "${block.bundle}":`,
                    err
                )
            })

        return () => {
            abortController.abort()
            if (disposeRef.current) {
                disposeRef.current()
                disposeRef.current = null
            }
            container.shadowRoot?.replaceChildren()
        }
    }, [
        block.bundle,
        block.variant,
        block.config,
        embedOptions,
        definition,
        urls,
        hasBeenVisible,
    ])

    if (error) {
        return <BespokeError className={className} message={error} />
    }

    return (
        <div className={className} ref={intersectionRef}>
            {isLoading && (
                <div className={HIDE_IF_JS_DISABLED_CLASSNAME}>
                    <LoadingIndicator />
                </div>
            )}
            {fallbackImage ? (
                <Image
                    className={cx(
                        HIDE_IF_JS_ENABLED_CLASSNAME,
                        "bespoke-component__fallback-image"
                    )}
                    imageData={fallbackImage}
                    containerType={`bespoke-component--${block.size}`}
                    shouldLightbox={false}
                />
            ) : (
                <div className="js--show-warning-block-if-js-disabled" />
            )}
            <div ref={containerRef}></div>
        </div>
    )
}

function BespokeError({
    className,
    message,
}: {
    className?: string
    message: string
}) {
    return (
        <div className={cx(className, "bespoke-component__error")}>
            {message}
        </div>
    )
}
