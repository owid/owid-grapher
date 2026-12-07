import * as React from "react"
import { createPortal } from "react-dom"
import { observable, computed, action, makeObservable } from "mobx"
import { observer } from "mobx-react"
import classNames from "clsx"
import {
    Bounds,
    canWriteToClipboard,
    triggerDownloadFromBlob,
} from "@ourworldindata/utils"
import { type GrapherImageDownloadEvent } from "@ourworldindata/types"
import { faCheck, faCopy, faDownload } from "@fortawesome/free-solid-svg-icons"
import { ActionButton } from "./ActionButtons"
import {
    GrapherExport,
    GrapherRasterizeFn,
} from "../captionedChart/StaticChartRasterizer.js"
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

export interface ScreenshotMenuManager {
    displaySlug: string
    rasterize: GrapherRasterizeFn
    isPortrait: boolean
    base: React.RefObject<HTMLDivElement | null>
    logImageDownloadEvent?: (action: GrapherImageDownloadEvent) => void
}

interface ScreenshotPreviewProps {
    manager: ScreenshotMenuManager
}

interface ScreenshotMenuProps {
    manager: ScreenshotMenuManager
    triggerRef: React.RefObject<Element | null>
    isOpen: boolean
    onOpenChange: (isOpen: boolean) => void
}

const THUMBNAIL_WIDTH = 188
const COPIED_LABEL_DURATION_MS = 2000

@observer
export class ScreenshotPreview extends React.Component<ScreenshotPreviewProps> {
    private exportPromise: Promise<GrapherExport> | undefined = undefined
    private exportResult: GrapherExport | undefined = undefined
    private exportTimeout: ReturnType<typeof setTimeout> | undefined = undefined
    private copiedTimeout: ReturnType<typeof setTimeout> | undefined = undefined
    private canCopyToClipboard = false
    private isCopied = false
    private isThumbnailLoaded = false

    constructor(props: ScreenshotPreviewProps) {
        super(props)
        makeObservable<
            ScreenshotPreview,
            | "exportResult"
            | "canCopyToClipboard"
            | "isCopied"
            | "isThumbnailLoaded"
        >(this, {
            exportResult: observable.ref,
            canCopyToClipboard: observable,
            isCopied: observable,
            isThumbnailLoaded: observable,
        })
    }

    @computed private get manager(): ScreenshotMenuManager {
        return this.props.manager
    }

    @computed private get exportBounds(): Bounds {
        return getScreenshotBounds(this.manager.isPortrait)
    }

    @computed private get thumbnailSize(): { width: number; height: number } {
        const { width, height } = this.exportBounds
        return {
            width: THUMBNAIL_WIDTH,
            height: Math.round((THUMBNAIL_WIDTH * height) / width),
        }
    }

    @action.bound private setExportResult(result: GrapherExport): void {
        this.exportResult = result
    }

    private export(): void {
        this.exportPromise = this.manager.rasterize({
            includeDetails: false,
            bounds: this.exportBounds,
        })
        this.exportPromise
            .then(this.setExportResult)
            .catch((err) =>
                console.error("couldn't render the screenshot", err)
            )
    }

    @action.bound private onDownload(): void {
        if (!this.exportResult) return
        triggerDownloadFromBlob(
            `${this.manager.displaySlug}.png`,
            this.exportResult.blob
        )
        this.manager.logImageDownloadEvent?.("chart_screenshot_download_png")
    }

    @action.bound private setCanCopyToClipboard(value: boolean): void {
        this.canCopyToClipboard = value
    }

    @action.bound private setIsCopied(value: boolean): void {
        this.isCopied = value
    }

    @action.bound private onThumbnailLoad(): void {
        this.isThumbnailLoaded = true
    }

    @action.bound private onCopy(): void {
        if (!this.exportPromise) return
        // Safari requires clipboard.write to run synchronously within the
        // click, so the ClipboardItem gets the promise instead of an awaited blob
        // https://stackoverflow.com/a/68241516/10670163
        navigator.clipboard
            .write([
                new ClipboardItem({
                    "image/png": this.exportPromise.then(({ blob }) => blob),
                }),
            ])
            .then(() => {
                this.setIsCopied(true)
                clearTimeout(this.copiedTimeout)
                this.copiedTimeout = setTimeout(
                    () => this.setIsCopied(false),
                    COPIED_LABEL_DURATION_MS
                )
                this.manager.logImageDownloadEvent?.(
                    "chart_screenshot_copy_png"
                )
            })
            .catch((err) =>
                console.error("couldn't copy screenshot to clipboard", err)
            )
    }

    private exportOutsideClick(): void {
        this.exportTimeout = setTimeout(() => this.export())
    }

    override componentDidMount(): void {
        this.exportOutsideClick()
        void canWriteToClipboard().then((value) =>
            this.setCanCopyToClipboard(value)
        )
    }

    override componentWillUnmount(): void {
        clearTimeout(this.exportTimeout)
        clearTimeout(this.copiedTimeout)
    }

    override render(): React.ReactElement {
        const { exportResult, thumbnailSize } = this
        return (
            <div className="screenshot-menu__preview">
                <div
                    className={classNames("screenshot-menu__thumbnail", {
                        "screenshot-menu__thumbnail--loaded":
                            this.isThumbnailLoaded,
                    })}
                    style={thumbnailSize}
                >
                    {exportResult && (
                        <img
                            className="screenshot-menu__image"
                            src={exportResult.url}
                            alt="Screenshot of the chart"
                            onLoad={this.onThumbnailLoad}
                        />
                    )}
                </div>
                <div className="screenshot-menu__buttons">
                    {this.canCopyToClipboard && (
                        <ActionButton
                            className="screenshot-menu__button"
                            label={
                                this.isCopied
                                    ? "Copied to clipboard"
                                    : "Copy to clipboard"
                            }
                            icon={this.isCopied ? faCheck : faCopy}
                            showLabel
                            isActive={this.isCopied}
                            isDisabled={!exportResult}
                            onClick={this.onCopy}
                        />
                    )}
                    <ActionButton
                        className="screenshot-menu__button"
                        label="Download image"
                        icon={faDownload}
                        showLabel
                        isDisabled={!exportResult}
                        onClick={this.onDownload}
                    />
                </div>
            </div>
        )
    }
}

@observer
export class ScreenshotMenu extends React.Component<ScreenshotMenuProps> {
    private readonly shouldCloseOnInteractOutside = (
        element: Element
    ): boolean => !this.props.triggerRef.current?.contains(element)

    override render(): React.ReactElement {
        const { manager, triggerRef, isOpen, onOpenChange } = this.props
        const base = manager.base.current ?? undefined
        return (
            <>
                {isOpen &&
                    base &&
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

export const shareScreenshotUsingShareApi = async (
    manager: ScreenshotMenuManager
): Promise<ShareOutcome> => {
    try {
        const { blob } = await manager.rasterize({
            includeDetails: false,
            bounds: getScreenshotBounds(manager.isPortrait),
        })
        const file = new File([blob], `${manager.displaySlug}.png`, {
            type: "image/png",
        })
        const outcome = await shareUsingShareApi({ files: [file] })
        if (outcome === "shared")
            manager.logImageDownloadEvent?.("chart_screenshot_share_png")
        return outcome
    } catch (err) {
        console.error("couldn't render the screenshot", err)
        return "failed"
    }
}
