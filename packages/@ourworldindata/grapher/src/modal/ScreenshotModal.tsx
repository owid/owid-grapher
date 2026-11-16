import * as React from "react"
import { observable, computed, action, makeObservable, reaction } from "mobx"
import { observer } from "mobx-react"
import { Bounds, triggerDownloadFromBlob } from "@ourworldindata/utils"
import { OverlayHeader } from "@ourworldindata/components"
import { type GrapherImageDownloadEvent } from "@ourworldindata/types"
import { Modal } from "./Modal"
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

@observer
export class ScreenshotModal extends React.Component<ScreenshotModalProps> {
    private exportPromise: Promise<GrapherExport> | undefined = undefined
    private exportResult: GrapherExport | undefined = undefined
    private disposeBoundsReaction: (() => void) | undefined = undefined

    constructor(props: ScreenshotModalProps) {
        super(props)
        makeObservable<ScreenshotModal, "exportResult">(this, {
            exportResult: observable.ref,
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

    @action.bound private onDismiss(): void {
        this.manager.activeModal = undefined
    }

    override componentDidMount(): void {
        this.disposeBoundsReaction = reaction(
            () => this.exportBounds,
            () => this.export()
        )
        queueMicrotask(() => this.export())
    }

    override componentWillUnmount(): void {
        this.disposeBoundsReaction?.()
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
                            <button
                                type="button"
                                className="screenshot-modal__button"
                                onClick={this.onDownload}
                                disabled={!exportResult}
                            >
                                Download
                            </button>
                        </div>
                    </div>
                </div>
            </Modal>
        )
    }
}
