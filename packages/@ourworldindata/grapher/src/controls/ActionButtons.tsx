import * as React from "react"
import { observable, computed, action, makeObservable, runInAction } from "mobx"
import { observer } from "mobx-react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faShareNodes,
    faExpand,
    faCompress,
    faDownload,
    faCamera,
    faQuoteRight,
    faArrowRight,
    IconDefinition,
    faHeart,
    faSpinner,
} from "@fortawesome/free-solid-svg-icons"
import {
    ShareMenu,
    ShareMenuManager,
    getShareData,
    shareUsingShareApi,
    shouldUseShareApi,
} from "./ShareMenu.js"
import {
    ScreenshotMenu,
    ScreenshotMenuManager,
    shareScreenshotUsingShareApi,
    shouldShareScreenshotUsingShareApi,
} from "./ScreenshotMenu.js"
import { CiteMenu, CiteMenuManager } from "./CiteMenu.js"
import { GrapherExport } from "../captionedChart/rasterizeSvg.js"
import { Bounds, Tippy } from "@ourworldindata/utils"
import type { TrackNote } from "@ourworldindata/types"
import classNames from "clsx"
import {
    DEFAULT_GRAPHER_BOUNDS,
    ActionMenu,
    GrapherModal,
} from "../core/GrapherConstants.js"
import { DownloadModalTabName } from "../modal/DownloadModal.js"

export interface ActionButtonsManager
    extends ShareMenuManager, ScreenshotMenuManager, CiteMenuManager {
    isAdmin?: boolean
    activeActionMenu?: ActionMenu
    hideShareButton?: boolean
    hideDonateButton?: boolean
    hideExploreTheDataButton?: boolean
    isInIFrame?: boolean
    canonicalUrl?: string
    isInFullScreenMode?: boolean
    activeModal?: GrapherModal
    activeDownloadModalTab?: DownloadModalTabName
    isOnTableTab?: boolean
    hideFullScreenButton?: boolean
    hideDownloadButton?: boolean
    hideScreenshotButton?: boolean
}

// keep in sync with sass variables in ActionButtons.scss
const BUTTON_HEIGHT = 32
const PADDING_BETWEEN_BUTTONS = 8
const PADDING_BETWEEN_ICON_AND_LABEL = 8
const PADDING_X = 12

const BUTTON_WIDTH_ICON_ONLY = BUTTON_HEIGHT

interface ActionButtonsProps {
    manager: ActionButtonsManager
    maxWidth?: number
}

@observer
export class ActionButtons extends React.Component<ActionButtonsProps> {
    private readonly screenshotButtonRef = React.createRef<HTMLLIElement>()
    private readonly shareButtonRef = React.createRef<HTMLLIElement>()
    private readonly citeButtonRef = React.createRef<HTMLLIElement>()
    private isSharingScreenshot = false
    private screenshotFallbackExport:
        | { exported: GrapherExport; isPortrait: boolean }
        | undefined = undefined
    private isUnmounted = false

    constructor(props: ActionButtonsProps) {
        super(props)
        makeObservable<
            ActionButtons,
            "isSharingScreenshot" | "screenshotFallbackExport"
        >(this, {
            isSharingScreenshot: observable,
            screenshotFallbackExport: observable.ref,
        })
    }

    override componentWillUnmount(): void {
        this.isUnmounted = true
    }

    @computed private get manager(): ActionButtonsManager {
        return this.props.manager
    }

    @computed protected get maxWidth(): number {
        return this.props.maxWidth ?? DEFAULT_GRAPHER_BOUNDS.width
    }

    @computed get height(): number {
        return BUTTON_HEIGHT
    }

    @computed private get widthWithButtonLabels(): number {
        const {
            buttonCount,
            hasDownloadButton,
            hasScreenshotButton,
            hasCiteButton,
            hasShareButton,
            hasFullScreenButton,
            hasDonateButton,
            hasExploreTheDataButton,
            downloadButtonWithLabelWidth,
            screenshotButtonWithLabelWidth,
            citeButtonWithLabelWidth,
            shareButtonWithLabelWidth,
            donateButtonWithLabelWidth,
            exploreTheDataButtonWithLabelWidth,
        } = this

        let width = 0
        if (hasDownloadButton) {
            width += downloadButtonWithLabelWidth
        }
        if (hasScreenshotButton) {
            width += screenshotButtonWithLabelWidth
        }
        if (hasCiteButton) {
            width += citeButtonWithLabelWidth
        }
        if (hasShareButton) {
            width += shareButtonWithLabelWidth
        }
        if (hasFullScreenButton) {
            width += BUTTON_WIDTH_ICON_ONLY
        }
        if (hasDonateButton) {
            width += donateButtonWithLabelWidth
        }
        if (hasExploreTheDataButton) {
            width += exploreTheDataButtonWithLabelWidth
        }

        return width + Math.max(0, buttonCount - 1) * PADDING_BETWEEN_BUTTONS
    }

    @computed get widthWithIconsOnly(): number {
        const {
            buttonCount,
            hasExploreTheDataButton,
            exploreTheDataButtonWidth,
        } = this

        let width = 0
        let remainingButtonCount = buttonCount

        // When shown, the explore the data button always has a label
        if (hasExploreTheDataButton) {
            width += exploreTheDataButtonWidth
            remainingButtonCount--
        }
        width += remainingButtonCount * BUTTON_WIDTH_ICON_ONLY
        width += Math.max(0, buttonCount - 1) * PADDING_BETWEEN_BUTTONS

        return width
    }

    // The Cite button is the first to lose its label when space is short
    @computed private get widthWithLabelsExceptCite(): number {
        const {
            hasCiteButton,
            widthWithButtonLabels,
            citeButtonWithLabelWidth,
        } = this
        if (!hasCiteButton) return widthWithButtonLabels
        return (
            widthWithButtonLabels -
            citeButtonWithLabelWidth +
            BUTTON_WIDTH_ICON_ONLY
        )
    }

    @computed get showButtonLabels(): boolean {
        const { maxWidth, widthWithLabelsExceptCite } = this
        return widthWithLabelsExceptCite <= maxWidth
    }

    @computed private get showCiteButtonLabel(): boolean {
        const { maxWidth, showButtonLabels, widthWithButtonLabels } = this
        return showButtonLabels && widthWithButtonLabels <= maxWidth
    }

    @computed get width(): number {
        const {
            showButtonLabels,
            showCiteButtonLabel,
            widthWithButtonLabels,
            widthWithLabelsExceptCite,
            widthWithIconsOnly,
        } = this
        if (showCiteButtonLabel) return widthWithButtonLabels
        if (showButtonLabels) return widthWithLabelsExceptCite
        return widthWithIconsOnly
    }

    private static computeButtonWidth(label: string): number {
        const labelWidth = Bounds.forText(label, { fontSize: 13 }).width
        return (
            2 * PADDING_X +
            12 + // icon width
            PADDING_BETWEEN_ICON_AND_LABEL +
            labelWidth
        )
    }

    @computed private get screenshotButtonWithLabelWidth(): number {
        return ActionButtons.computeButtonWidth("Screenshot")
    }

    @computed private get citeButtonWithLabelWidth(): number {
        return ActionButtons.computeButtonWidth("Cite")
    }

    @computed private get downloadButtonWithLabelWidth(): number {
        return ActionButtons.computeButtonWidth("Download")
    }

    @computed private get shareButtonWithLabelWidth(): number {
        return ActionButtons.computeButtonWidth("Share")
    }

    @computed private get fullScreenButtonLabel(): string {
        const { isInFullScreenMode } = this.manager
        return isInFullScreenMode ? "Exit full-screen" : "Enter full-screen"
    }

    @computed private get donateButtonWithLabelWidth(): number {
        return ActionButtons.computeButtonWidth("Donate")
    }

    @computed private get exploreTheDataButtonWithLabelWidth(): number {
        return ActionButtons.computeButtonWidth("Explore the data")
    }

    @computed private get screenshotButtonWidth(): number {
        const {
            hasScreenshotButton,
            showButtonLabels,
            screenshotButtonWithLabelWidth,
        } = this
        if (!hasScreenshotButton) return 0
        if (!showButtonLabels) return BUTTON_WIDTH_ICON_ONLY
        return screenshotButtonWithLabelWidth
    }

    @computed private get citeButtonWidth(): number {
        const { hasCiteButton, showCiteButtonLabel, citeButtonWithLabelWidth } =
            this
        if (!hasCiteButton) return 0
        if (!showCiteButtonLabel) return BUTTON_WIDTH_ICON_ONLY
        return citeButtonWithLabelWidth
    }

    @computed private get downloadButtonWidth(): number {
        const {
            hasDownloadButton,
            showButtonLabels,
            downloadButtonWithLabelWidth,
        } = this
        if (!hasDownloadButton) return 0
        if (!showButtonLabels) return BUTTON_WIDTH_ICON_ONLY
        return downloadButtonWithLabelWidth
    }

    @computed private get shareButtonWidth(): number {
        const { hasShareButton, showButtonLabels, shareButtonWithLabelWidth } =
            this
        if (!hasShareButton) return 0
        if (!showButtonLabels) return BUTTON_WIDTH_ICON_ONLY
        return shareButtonWithLabelWidth
    }

    @computed private get fullScreenButtonWidth(): number {
        if (!this.hasFullScreenButton) return 0
        return BUTTON_WIDTH_ICON_ONLY
    }

    @computed private get donateButtonWidth(): number {
        const {
            hasDonateButton,
            showButtonLabels,
            donateButtonWithLabelWidth,
        } = this
        if (!hasDonateButton) return 0
        if (!showButtonLabels) return BUTTON_WIDTH_ICON_ONLY
        return donateButtonWithLabelWidth
    }

    // the "Explore the data" button is never shown without a label
    @computed private get exploreTheDataButtonWidth(): number {
        const { hasExploreTheDataButton, exploreTheDataButtonWithLabelWidth } =
            this
        if (!hasExploreTheDataButton) return 0
        return exploreTheDataButtonWithLabelWidth
    }

    @action.bound toggleShareMenu(): void {
        const shareData = getShareData(this.manager)
        if (shareData && shouldUseShareApi(shareData)) {
            void shareUsingShareApi(shareData)
            return
        }
        this.toggleActionMenu(ActionMenu.Share)
    }

    @action.bound toggleFullScreenMode(): void {
        this.manager.isInFullScreenMode = !this.manager.isInFullScreenMode
    }

    @action.bound toggleScreenshotMenu(): void {
        if (this.manager.activeActionMenu === ActionMenu.Screenshot) {
            this.screenshotFallbackExport = undefined
            this.manager.activeActionMenu = undefined
            return
        }
        if (shouldShareScreenshotUsingShareApi()) {
            void this.shareScreenshot()
            return
        }
        this.screenshotFallbackExport = undefined
        this.toggleActionMenu(ActionMenu.Screenshot)
    }

    @action.bound private toggleActionMenu(menu: ActionMenu): void {
        if (menu !== ActionMenu.Screenshot) {
            this.screenshotFallbackExport = undefined
        }
        if (this.manager.activeActionMenu === menu) {
            this.manager.activeActionMenu = undefined
            return
        }
        this.manager.activeActionMenu = menu
    }

    private async shareScreenshot(): Promise<void> {
        if (this.isSharingScreenshot) return
        const isPortrait = this.manager.isPortrait
        runInAction(() => {
            this.isSharingScreenshot = true
        })
        const result = await shareScreenshotUsingShareApi(this.manager)
        if (this.isUnmounted) return
        runInAction(() => {
            this.isSharingScreenshot = false
            if (result.outcome === "failed") {
                this.screenshotFallbackExport = result.exported
                    ? { exported: result.exported, isPortrait }
                    : undefined
                this.manager.activeActionMenu = ActionMenu.Screenshot
            }
        })
    }

    @action.bound private onActionMenuOpenChange(isOpen: boolean): void {
        if (isOpen) return
        this.screenshotFallbackExport = undefined
        this.manager.activeActionMenu = undefined
    }

    @action.bound openDownloadModal(): void {
        this.manager.activeModal = GrapherModal.Download

        // Open the Data tab when opening from the table view, otherwise open the Vis tab
        if (this.manager.isOnTableTab) {
            this.manager.activeDownloadModalTab = DownloadModalTabName.Data
        } else {
            this.manager.activeDownloadModalTab = DownloadModalTabName.Vis
        }
    }

    @computed private get hasScreenshotButton(): boolean {
        return !this.manager.hideScreenshotButton && !this.manager.isOnTableTab
    }

    @computed private get hasCiteButton(): boolean {
        return !!this.manager.citationShort
    }

    @computed private get hasDownloadButton(): boolean {
        return !this.manager.hideDownloadButton
    }

    @computed private get hasDonateButton(): boolean {
        return (
            !this.manager.hideDonateButton &&
            !!this.manager.isInIFrame &&
            !this.manager.isAdmin
        )
    }

    @computed private get hasShareButton(): boolean {
        return (
            !this.manager.hideShareButton && ShareMenu.shouldShow(this.manager)
        )
    }

    @computed private get hasFullScreenButton(): boolean {
        return !this.manager.hideFullScreenButton && !this.manager.isInIFrame
    }

    @computed private get widthRightOfShareButton(): number {
        let width = 0
        if (this.hasFullScreenButton)
            width += PADDING_BETWEEN_BUTTONS + this.fullScreenButtonWidth
        if (this.hasExploreTheDataButton)
            width += PADDING_BETWEEN_BUTTONS + this.exploreTheDataButtonWidth
        return width
    }

    @computed private get hasExploreTheDataButton(): boolean {
        const { manager } = this
        if (!manager.canonicalUrl) return false
        return !manager.hideExploreTheDataButton || !!manager.isInIFrame
    }

    @computed private get buttonCount(): number {
        let count = 0
        if (this.hasDownloadButton) count += 1
        if (this.hasScreenshotButton) count += 1
        if (this.hasCiteButton) count += 1
        if (this.hasShareButton) count += 1
        if (this.hasFullScreenButton) count += 1
        if (this.hasDonateButton) count += 1
        if (this.hasExploreTheDataButton) count += 1
        return count
    }

    override render(): React.ReactElement {
        const { manager } = this
        const isShareMenuOpen = manager.activeActionMenu === ActionMenu.Share
        const isScreenshotMenuOpen =
            manager.activeActionMenu === ActionMenu.Screenshot
        const isCiteMenuOpen = manager.activeActionMenu === ActionMenu.Cite
        const screenshotInitialExport =
            this.screenshotFallbackExport &&
            this.screenshotFallbackExport.isPortrait === manager.isPortrait
                ? this.screenshotFallbackExport.exported
                : undefined

        return (
            <div
                className="ActionButtons"
                style={{ height: this.height, width: this.width }}
            >
                <ul>
                    {this.hasDownloadButton && (
                        <li style={{ width: this.downloadButtonWidth }}>
                            <ActionButton
                                label="Download"
                                dataTrackNote="chart_click_download"
                                showLabel={this.showButtonLabels}
                                icon={faDownload}
                                onClick={action((e): void => {
                                    this.openDownloadModal()
                                    e.stopPropagation()
                                })}
                            />
                        </li>
                    )}
                    {this.hasScreenshotButton && (
                        <li
                            ref={this.screenshotButtonRef}
                            style={{ width: this.screenshotButtonWidth }}
                        >
                            <ActionButton
                                label="Screenshot"
                                dataTrackNote="chart_click_screenshot"
                                showLabel={this.showButtonLabels}
                                icon={faCamera}
                                onClick={action((e): void => {
                                    this.toggleScreenshotMenu()
                                    e.stopPropagation()
                                })}
                                isActive={isScreenshotMenuOpen}
                                isLoading={this.isSharingScreenshot}
                                ariaExpanded={isScreenshotMenuOpen}
                                ariaHasPopup="dialog"
                            />
                            <ScreenshotMenu
                                manager={manager}
                                triggerRef={this.screenshotButtonRef}
                                isOpen={isScreenshotMenuOpen}
                                onOpenChange={this.onActionMenuOpenChange}
                                initialExport={screenshotInitialExport}
                            />
                        </li>
                    )}
                    {this.hasCiteButton && (
                        <li
                            ref={this.citeButtonRef}
                            style={{ width: this.citeButtonWidth }}
                        >
                            <ActionButton
                                label="Cite"
                                dataTrackNote="chart_click_cite"
                                showLabel={this.showCiteButtonLabel}
                                icon={faQuoteRight}
                                onClick={action((e): void => {
                                    this.toggleActionMenu(ActionMenu.Cite)
                                    e.stopPropagation()
                                })}
                                isActive={isCiteMenuOpen}
                                ariaExpanded={isCiteMenuOpen}
                                ariaHasPopup="dialog"
                            />
                            <CiteMenu
                                manager={manager}
                                triggerRef={this.citeButtonRef}
                                isOpen={isCiteMenuOpen}
                                onOpenChange={this.onActionMenuOpenChange}
                            />
                        </li>
                    )}
                    {this.hasShareButton && (
                        <li
                            ref={this.shareButtonRef}
                            style={{ width: this.shareButtonWidth }}
                        >
                            <ActionButton
                                label="Share"
                                dataTrackNote="chart_click_share"
                                showLabel={this.showButtonLabels}
                                icon={faShareNodes}
                                onClick={action((e): void => {
                                    this.toggleShareMenu()
                                    e.stopPropagation()
                                })}
                                isActive={isShareMenuOpen}
                            />
                            <ShareMenu
                                manager={manager}
                                triggerRef={this.shareButtonRef}
                                isOpen={isShareMenuOpen}
                                widthRightOfTrigger={
                                    this.widthRightOfShareButton
                                }
                                onOpenChange={this.onActionMenuOpenChange}
                            />
                        </li>
                    )}
                    {this.hasFullScreenButton && (
                        <li style={{ width: this.fullScreenButtonWidth }}>
                            <ActionButton
                                label={this.fullScreenButtonLabel}
                                dataTrackNote="chart_click_fullscreen"
                                showLabel={false}
                                icon={
                                    manager.isInFullScreenMode
                                        ? faCompress
                                        : faExpand
                                }
                                onClick={this.toggleFullScreenMode}
                            />
                        </li>
                    )}
                    {this.hasDonateButton && (
                        <li style={{ width: this.donateButtonWidth }}>
                            <ActionButton
                                className="ActionButton--donate"
                                label="Donate"
                                dataTrackNote="chart_click_donate"
                                showLabel={this.showButtonLabels}
                                icon={faHeart}
                                href="https://ourworldindata.org/donate"
                            />
                        </li>
                    )}
                    {this.hasExploreTheDataButton && (
                        <li style={{ width: this.exploreTheDataButtonWidth }}>
                            <ActionButton
                                label="Explore the data"
                                dataTrackNote="chart_click_exploredata"
                                icon={faArrowRight}
                                iconPlacement="right"
                                href={manager.canonicalUrl}
                                className="ActionButton--exploreData"
                                showLabel={true}
                            />
                        </li>
                    )}
                </ul>
            </div>
        )
    }
}

export function ActionButton(props: {
    label: string
    icon: IconDefinition
    iconPlacement?: "left" | "right"
    href?: string
    width?: number
    dataTrackNote?: TrackNote
    onClick?: React.MouseEventHandler<HTMLElement>
    onMouseDown?: React.MouseEventHandler<HTMLElement>
    showLabel?: boolean
    isActive?: boolean
    isDisabled?: boolean
    isLoading?: boolean
    ariaExpanded?: boolean
    ariaHasPopup?: React.AriaAttributes["aria-haspopup"]
    style?: React.CSSProperties
    className?: string
}): React.ReactElement {
    const isDisabled = props.isDisabled || props.isLoading
    const buttonClassnames = classNames({
        active: props.isActive,
        "icon-only": !props.showLabel,
    })

    const iconPlacement = props.iconPlacement ?? "left"
    const iconElement = props.isLoading ? (
        <FontAwesomeIcon icon={faSpinner} spin />
    ) : (
        <FontAwesomeIcon icon={props.icon} />
    )

    const buttonContents = (
        <>
            {iconPlacement === "left" && iconElement}
            {props.showLabel && <span className="label">{props.label}</span>}
            {iconPlacement === "right" && iconElement}
        </>
    )

    return (
        <Tippy
            content={props.label}
            theme="grapher-dark"
            placement="top"
            arrow={false}
            offset={[0, 4]}
            trigger="mouseenter"
            touch={false}
            disabled={props.showLabel}
        >
            <div
                className={classNames("ActionButton", props.className)}
                style={props.style}
                data-track-note={props.dataTrackNote}
            >
                {props.href ? (
                    <a
                        href={props.href}
                        className={buttonClassnames}
                        aria-label={props.label}
                        target="_blank"
                        rel="noopener"
                        onClick={props.onClick}
                        onMouseDown={props.onMouseDown}
                    >
                        {buttonContents}
                    </a>
                ) : (
                    <button
                        className={buttonClassnames}
                        aria-label={props.label}
                        aria-busy={props.isLoading || undefined}
                        aria-expanded={props.ariaExpanded}
                        aria-haspopup={props.ariaHasPopup}
                        type="button"
                        disabled={isDisabled}
                        onClick={props.onClick}
                        onMouseDown={props.onMouseDown}
                    >
                        {buttonContents}
                    </button>
                )}
            </div>
        </Tippy>
    )
}
