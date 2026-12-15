import * as React from "react"
import { useCallback, useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { observer } from "mobx-react"
import classNames from "clsx"
import { useTimeout } from "usehooks-ts"
import {
    Bounds,
    canWriteToClipboard,
    hasClipboardWriteApi,
    triggerDownloadFromBlob,
    useSpinDelay,
} from "@ourworldindata/utils"
import { LoadingIndicator } from "@ourworldindata/components"
import { type GrapherImageDownloadEvent } from "@ourworldindata/types"
import {
    faCheck,
    faCircleExclamation,
    faCopy,
    faDownload,
} from "@fortawesome/free-solid-svg-icons"
import { ActionButton } from "./ActionButtons"
import {
    GrapherExport,
    GrapherRasterizeFn,
} from "../captionedChart/rasterizeSvg.js"
import {
    DEFAULT_GRAPHER_BOUNDS,
    DEFAULT_GRAPHER_BOUNDS_SQUARE,
    GRAPHER_FRAME_PADDING_HORIZONTAL,
} from "../core/GrapherConstants"
import { Dialog } from "react-aria-components"
import { PortaledPopover } from "./PortaledPopover"
import {
    ShareOutcome,
    shareUsingShareApi,
    shouldUseShareApi,
} from "./ShareMenu.js"
import { useObjectUrl, useRasterizedExport } from "../hooks.js"

export interface ScreenshotMenuManager {
    displaySlug: string
    rasterize: GrapherRasterizeFn
    isPortrait: boolean
    base: React.RefObject<HTMLDivElement | null>
    logImageDownloadEvent?: (action: GrapherImageDownloadEvent) => void
}

interface ScreenshotPreviewProps {
    manager: ScreenshotMenuManager
    initialExport?: GrapherExport
}

interface ScreenshotMenuProps {
    manager: ScreenshotMenuManager
    triggerRef: React.RefObject<Element | null>
    isOpen: boolean
    onOpenChange: (isOpen: boolean) => void
    initialExport?: GrapherExport
}

type CopyState = "idle" | "copying" | "copied" | "error"

const THUMBNAIL_WIDTH = 188
const COPIED_LABEL_DURATION_MS = 2000
const LOADING_INDICATOR_DELAY_MS = 200
const LOADING_INDICATOR_MIN_DURATION_MS = 300

const COPY_BUTTON_LABELS: Record<CopyState, string> = {
    idle: "Copy to clipboard",
    copying: "Copying…",
    copied: "Copied to clipboard",
    error: "Couldn't copy",
}

export function ScreenshotPreview({
    manager,
    initialExport,
}: ScreenshotPreviewProps): React.ReactElement {
    const bounds = getScreenshotBounds(manager.isPortrait)
    const thumbnailSize = {
        width: THUMBNAIL_WIDTH,
        height: Math.round((THUMBNAIL_WIDTH * bounds.height) / bounds.width),
    }

    const {
        state: exportState,
        getPromise,
        retry,
    } = useRasterizedExport({
        rasterize: manager.rasterize,
        bounds,
        includeDetails: false,
        initialExport,
    })

    const exported =
        exportState.status === "ready" ? exportState.result : undefined
    const previewUrl = useObjectUrl(exported?.blob)
    const [loadedUrl, setLoadedUrl] = useState<string | undefined>(undefined)
    const isThumbnailLoaded =
        previewUrl !== undefined && loadedUrl === previewUrl

    const isReady = exportState.status === "ready"
    const isError = exportState.status === "error"
    const isLoading =
        exportState.status === "loading" || (isReady && !isThumbnailLoaded)
    const showLoadingIndicator = useSpinDelay(isLoading, {
        delay: LOADING_INDICATOR_DELAY_MS,
        minDuration: LOADING_INDICATOR_MIN_DURATION_MS,
        ssr: false,
    })

    const [canCopyToClipboard, setCanCopyToClipboard] =
        useState(hasClipboardWriteApi)
    const [copyState, setCopyState] = useState<CopyState>("idle")

    useTimeout(
        () => setCopyState("idle"),
        copyState === "copied" || copyState === "error"
            ? COPIED_LABEL_DURATION_MS
            : null
    )

    useEffect(() => {
        if (!canCopyToClipboard) return
        let cancelled = false
        void canWriteToClipboard().then((value) => {
            if (!cancelled) setCanCopyToClipboard(value)
        })
        return (): void => {
            cancelled = true
        }
    }, [canCopyToClipboard])

    const onRetry = useCallback((): void => {
        setCopyState("idle")
        retry()
    }, [retry])

    const onDownload = useCallback((): void => {
        if (!exported) return
        triggerDownloadFromBlob(`${manager.displaySlug}.png`, exported.blob)
        manager.logImageDownloadEvent?.("chart_screenshot_download_png")
    }, [exported, manager])

    const onCopy = useCallback((): void => {
        const exportPromise = getPromise()
        if (!exportPromise || isError || copyState === "copying") return
        if (exportState.status === "loading") {
            setCopyState("copying")
        }
        // Safari requires clipboard.write to run synchronously within the
        // click, so the ClipboardItem gets the promise instead of an awaited
        // blob. This also lets users click Copy before rasterization finishes.
        // https://stackoverflow.com/a/68241516/10670163
        navigator.clipboard
            .write([
                new ClipboardItem({
                    "image/png": exportPromise.then(({ blob }) => blob),
                }),
            ])
            .then(() => {
                setCopyState("copied")
                manager.logImageDownloadEvent?.("chart_screenshot_copy_png")
            })
            .catch((err) => {
                console.error("couldn't copy screenshot to clipboard", err)
                setCopyState("error")
            })
    }, [getPromise, isError, copyState, exportState.status, manager])

    const copyIcon =
        copyState === "copied"
            ? faCheck
            : copyState === "error"
              ? faCircleExclamation
              : faCopy

    return (
        <div className="screenshot-menu__preview">
            <div
                className={classNames("screenshot-menu__thumbnail", {
                    "screenshot-menu__thumbnail--loaded":
                        isReady && isThumbnailLoaded && !showLoadingIndicator,
                    "screenshot-menu__thumbnail--error": isError,
                })}
                style={thumbnailSize}
            >
                {showLoadingIndicator && !isError && (
                    <LoadingIndicator title="Rendering screenshot..." />
                )}
                {previewUrl && (
                    <img
                        className="screenshot-menu__image"
                        src={previewUrl}
                        alt="Screenshot of the chart"
                        onLoad={(): void => setLoadedUrl(previewUrl)}
                    />
                )}
                {isError && (
                    <div className="screenshot-menu__error" role="alert">
                        <p className="screenshot-menu__error-message">
                            Couldn’t render screenshot
                        </p>
                        <button
                            type="button"
                            className="screenshot-menu__retry"
                            onClick={onRetry}
                        >
                            Try again
                        </button>
                    </div>
                )}
            </div>
            <div className="screenshot-menu__buttons">
                {canCopyToClipboard && (
                    <ActionButton
                        className="screenshot-menu__button"
                        label={COPY_BUTTON_LABELS[copyState]}
                        icon={copyIcon}
                        showLabel
                        isActive={copyState === "copied"}
                        isLoading={copyState === "copying"}
                        isDisabled={isError}
                        onClick={onCopy}
                    />
                )}
                <ActionButton
                    className="screenshot-menu__button"
                    label="Download image"
                    icon={faDownload}
                    showLabel
                    isDisabled={!isReady}
                    onClick={onDownload}
                />
            </div>
            <span className="sr-only" aria-live="polite">
                {copyState === "copied"
                    ? "Copied to clipboard"
                    : copyState === "error"
                      ? "Couldn't copy screenshot to clipboard"
                      : ""}
            </span>
        </div>
    )
}

@observer
export class ScreenshotMenu extends React.Component<ScreenshotMenuProps> {
    private readonly shouldCloseOnInteractOutside = (
        element: Element
    ): boolean => !this.props.triggerRef.current?.contains(element)

    override render(): React.ReactElement | null {
        const { manager, triggerRef, isOpen, onOpenChange, initialExport } =
            this.props
        if (!isOpen) return null
        const base = manager.base.current ?? undefined
        return (
            <>
                {base &&
                    createPortal(
                        <div className="screenshot-menu-scrim" />,
                        base
                    )}
                <PortaledPopover
                    className="screenshot-menu"
                    portalContainer={base}
                    triggerRef={triggerRef}
                    isOpen={isOpen}
                    onOpenChange={onOpenChange}
                    placement="top"
                    offset={4}
                    containerPadding={GRAPHER_FRAME_PADDING_HORIZONTAL}
                    shouldCloseOnInteractOutside={
                        this.shouldCloseOnInteractOutside
                    }
                >
                    <Dialog
                        className="screenshot-menu__dialog"
                        aria-label="Screenshot"
                    >
                        <ScreenshotPreview
                            key={manager.isPortrait ? "square" : "landscape"}
                            manager={manager}
                            initialExport={initialExport}
                        />
                    </Dialog>
                </PortaledPopover>
            </>
        )
    }
}

const getScreenshotBounds = (isPortrait: boolean): Bounds =>
    isPortrait ? DEFAULT_GRAPHER_BOUNDS_SQUARE : DEFAULT_GRAPHER_BOUNDS

export const shouldShareScreenshotUsingShareApi = (): boolean => {
    const probeFile = new File([""], "chart.png", { type: "image/png" })
    return shouldUseShareApi({ files: [probeFile] })
}

export type ShareScreenshotResult =
    | { outcome: Exclude<ShareOutcome, "failed"> }
    | { outcome: "failed"; exported?: GrapherExport }

export const shareScreenshotUsingShareApi = async (
    manager: ScreenshotMenuManager
): Promise<ShareScreenshotResult> => {
    let exported: GrapherExport
    try {
        exported = await manager.rasterize({
            includeDetails: false,
            bounds: getScreenshotBounds(manager.isPortrait),
        })
    } catch (err) {
        console.error("couldn't render the screenshot", err)
        return { outcome: "failed" }
    }

    const file = new File([exported.blob], `${manager.displaySlug}.png`, {
        type: "image/png",
    })
    const outcome = await shareUsingShareApi({ files: [file] })
    if (outcome === "shared") {
        manager.logImageDownloadEvent?.("chart_screenshot_share_png")
        return { outcome }
    }
    if (outcome === "dismissed") return { outcome }
    return { outcome: "failed", exported }
}
