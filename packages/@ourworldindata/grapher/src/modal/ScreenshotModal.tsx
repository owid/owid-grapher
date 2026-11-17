import * as React from "react"
import { observable, computed, action, makeObservable, reaction } from "mobx"
import { observer } from "mobx-react"
import {
    Bounds,
    canWriteToClipboard,
    triggerDownloadFromBlob,
} from "@ourworldindata/utils"
import { OverlayHeader } from "@ourworldindata/components"
import { type GrapherImageDownloadEvent } from "@ourworldindata/types"
import { faCheck, faCopy, faDownload } from "@fortawesome/free-solid-svg-icons"
import { Modal } from "./Modal"
import { ActionButton } from "../controls/ActionButtons"
import {
    GrapherExport,
    GrapherRasterizeFn,
} from "../captionedChart/StaticChartRasterizer.js"
import {
    DEFAULT_GRAPHER_BOUNDS,
    DEFAULT_GRAPHER_BOUNDS_SQUARE,
    GrapherModal,
} from "../core/GrapherConstants"

export interface ScreenshotModalManager {
    displaySlug: string
    rasterize: GrapherRasterizeFn
    isPortrait: boolean
    activeModal?: GrapherModal
    frameBounds?: Bounds
    base: React.RefObject<HTMLDivElement | null>
    logImageDownloadEvent?: (action: GrapherImageDownloadEvent) => void
}

interface ScreenshotModalProps {
    manager: ScreenshotModalManager
}

const MODAL_MAX_WIDTH = 640
const MODAL_PADDING = 24
const MODAL_CHROME_HEIGHT = 140
const COPIED_LABEL_DURATION_MS = 2000

@observer
export class ScreenshotModal extends React.Component<ScreenshotModalProps> {
    private exportPromise: Promise<GrapherExport> | undefined = undefined
    private exportResult: GrapherExport | undefined = undefined
    private disposeBoundsReaction: (() => void) | undefined = undefined
    private exportTimeout: ReturnType<typeof setTimeout> | undefined = undefined
    private copiedTimeout: ReturnType<typeof setTimeout> | undefined = undefined
    private canCopyToClipboard = false
    private isCopied = false

    constructor(props: ScreenshotModalProps) {
        super(props)
        makeObservable<
            ScreenshotModal,
            "exportResult" | "canCopyToClipboard" | "isCopied"
        >(this, {
            exportResult: observable.ref,
            canCopyToClipboard: observable,
            isCopied: observable,
        })
    }

    @computed private get manager(): ScreenshotModalManager {
        return this.props.manager
    }

    @computed get exportBounds(): Bounds {
        return this.manager.isPortrait
            ? DEFAULT_GRAPHER_BOUNDS_SQUARE
            : DEFAULT_GRAPHER_BOUNDS
    }

    @computed private get frameBounds(): Bounds {
        return this.manager.frameBounds ?? DEFAULT_GRAPHER_BOUNDS
    }

    @computed private get modalBounds(): Bounds {
        const padWidth = Math.max(
            16,
            (this.frameBounds.width - MODAL_MAX_WIDTH) / 2
        )
        return this.frameBounds.padHeight(16).padWidth(padWidth)
    }

    @computed private get previewSize(): { width: number; height: number } {
        const { width, height } = this.exportBounds
        const availableWidth = this.modalBounds.width - 2 * MODAL_PADDING
        const availableHeight = this.modalBounds.height - MODAL_CHROME_HEIGHT
        const scale = Math.min(
            1,
            availableWidth / width,
            Math.max(availableHeight, 0) / height
        )
        return {
            width: Math.round(width * scale),
            height: Math.round(height * scale),
        }
    }

    @action.bound private setExportResult(
        result: GrapherExport | undefined
    ): void {
        this.exportResult = result
    }

    private export(): void {
        const bounds = this.exportBounds
        this.setExportResult(undefined)
        const promise = this.manager.rasterize({
            includeDetails: false,
            bounds,
        })
        this.exportPromise = promise
        promise
            .then((result) => {
                if (this.exportPromise === promise) {
                    this.setExportResult(result)
                }
            })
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

    private onCopy(): void {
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

    @action.bound private onDismiss(): void {
        this.manager.activeModal = undefined
    }

    private scheduleExport(): void {
        // A task, not a microtask: rasterize renders through flushSync, which
        // would flush grapher's pending click-priority update mid-export and
        // remount this modal, starting the export again
        clearTimeout(this.exportTimeout)
        this.exportTimeout = setTimeout(() => this.export())
    }

    override componentDidMount(): void {
        this.disposeBoundsReaction = reaction(
            () => this.exportBounds,
            () => this.scheduleExport()
        )
        this.scheduleExport()
        void canWriteToClipboard().then((value) =>
            this.setCanCopyToClipboard(value)
        )
    }

    override componentWillUnmount(): void {
        this.disposeBoundsReaction?.()
        clearTimeout(this.exportTimeout)
        clearTimeout(this.copiedTimeout)
    }

    override render(): React.ReactElement {
        const { exportResult, previewSize } = this
        return (
            <Modal
                ariaLabel="Screenshot"
                grapherRef={this.manager.base}
                bounds={this.modalBounds}
                onDismiss={this.onDismiss}
                alignVertical="top"
            >
                <div
                    className="screenshot-modal-content"
                    style={{ maxHeight: this.modalBounds.height }}
                >
                    <OverlayHeader
                        title="Screenshot"
                        onDismiss={this.onDismiss}
                    />
                    <div className="screenshot-modal__body">
                        <div
                            className="screenshot-modal__preview"
                            style={previewSize}
                        >
                            {exportResult && (
                                <img
                                    src={exportResult.url}
                                    alt="Screenshot of the chart"
                                    width={previewSize.width}
                                    height={previewSize.height}
                                />
                            )}
                        </div>
                        <div className="screenshot-modal__buttons">
                            {this.canCopyToClipboard && (
                                <ActionButton
                                    label={
                                        this.isCopied
                                            ? "Copied!"
                                            : "Copy to clipboard"
                                    }
                                    icon={this.isCopied ? faCheck : faCopy}
                                    showLabel
                                    onClick={() => this.onCopy()}
                                />
                            )}
                            <ActionButton
                                label="Download"
                                icon={faDownload}
                                showLabel
                                isDisabled={!exportResult}
                                onClick={this.onDownload}
                            />
                        </div>
                    </div>
                </div>
            </Modal>
        )
    }
}
