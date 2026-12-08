import { observer } from "mobx-react"
import * as React from "react"
import { computed, action, makeObservable } from "mobx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faCode,
    faShareAlt,
    faLink,
    faEdit,
    faPanorama,
} from "@fortawesome/free-solid-svg-icons"
import {
    canWriteToClipboard,
    copyToClipboard,
    isAndroid,
    isIOS,
} from "@ourworldindata/utils"
import { Dialog } from "react-aria-components"
import {
    GRAPHER_FRAME_PADDING_HORIZONTAL,
    GrapherModal,
} from "../core/GrapherConstants"
import { PortaledPopover } from "./PortaledPopover"

export interface ShareMenuManager {
    slug?: string
    fullTitle?: string
    canonicalUrl?: string
    editUrl?: string
    createNarrativeChartUrl?: string
    activeModal?: GrapherModal
    base: React.RefObject<HTMLDivElement | null>
}

interface ShareMenuProps {
    manager: ShareMenuManager
    triggerRef: React.RefObject<Element | null>
    isOpen: boolean
    onOpenChange: (isOpen: boolean) => void
    widthRightOfTrigger: number
}

const SHARE_MENU_WIDTH = 200

interface ShareMenuItemsProps {
    manager: ShareMenuManager
    onDismiss: () => void
}

interface ShareMenuItemsState {
    canWriteToClipboard: boolean
    copiedLink: boolean
}

type ShareApiManager = Pick<ShareMenuManager, "canonicalUrl" | "fullTitle">

export const getShareData = (
    manager: ShareApiManager
): ShareData | undefined => {
    if (!manager.canonicalUrl) return undefined

    return {
        title: manager.fullTitle ?? "",
        url: manager.canonicalUrl,
    }
}

export type ShareOutcome = "shared" | "dismissed" | "failed"

const canUseShareApi = (shareData: ShareData): boolean =>
    "share" in navigator &&
    "canShare" in navigator &&
    navigator.canShare(shareData)

// On mobile OSs, the system-level share API does a way better job of providing
// relevant options to the user than our own <ShareMenu> does - for example,
// quick access to messaging apps, the user's frequent contacts, etc.
// So, on Android and iOS, we want to just show the system-level share dialog
// immediately when the user clicks the share button, rather than showing our
// own menu.
// See https://github.com/owid/owid-grapher/issues/3446
// -@marcelgerber, 2024-04-24
export const shouldUseShareApi = (shareData: ShareData): boolean =>
    (isAndroid() || isIOS()) && canUseShareApi(shareData)

export const shareUsingShareApi = async (
    shareData: ShareData
): Promise<ShareOutcome> => {
    try {
        await navigator.share(shareData)
        return "shared"
    } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError")
            return "dismissed"
        console.error("couldn't share using navigator.share", err)
        return "failed"
    }
}

@observer
class ShareMenuItems extends React.Component<
    ShareMenuItemsProps,
    ShareMenuItemsState
> {
    constructor(props: ShareMenuItemsProps) {
        super(props)

        makeObservable(this)

        this.state = {
            canWriteToClipboard: false,
            copiedLink: false,
        }
    }

    @computed private get manager(): ShareMenuManager {
        return this.props.manager
    }

    @computed private get canonicalUrl(): string | undefined {
        return this.manager.canonicalUrl
    }

    override componentDidMount(): void {
        void canWriteToClipboard().then((canWriteToClipboard) =>
            this.setState({ canWriteToClipboard })
        )
    }

    @action.bound private onEmbed(): void {
        if (!this.canonicalUrl) return
        this.manager.activeModal = GrapherModal.Embed
        this.props.onDismiss()
    }

    @action.bound private async onNavigatorShare(): Promise<void> {
        if (!this.shareData) return
        await shareUsingShareApi(this.shareData)
    }

    @action.bound private async onCopyUrl(): Promise<void> {
        if (!this.canonicalUrl) return

        try {
            this.setState({ copiedLink: false })
            const success = await copyToClipboard(this.canonicalUrl)
            if (success) {
                this.setState({ copiedLink: true })
            } else {
                console.error("Failed to copy link to clipboard")
            }
        } catch (err) {
            console.error(
                "couldn't copy to clipboard using navigator.clipboard",
                err
            )
        }
    }

    @computed private get shareData(): ShareData | undefined {
        return getShareData(this.manager)
    }

    @computed private get canUseShareApi(): boolean {
        return this.shareData !== undefined && canUseShareApi(this.shareData)
    }

    override render(): React.ReactElement {
        const { canUseShareApi, manager } = this
        const { editUrl, createNarrativeChartUrl } = manager

        return (
            <>
                <h2 className="share-menu__title">Share</h2>
                {this.canonicalUrl && (
                    <a
                        className="share-menu__item share-menu__item--embed"
                        title="Embed this interactive visualization in another HTML document, e.g. a blog post or website"
                        data-track-note="chart_share_embed"
                        onClick={this.onEmbed}
                    >
                        <FontAwesomeIcon
                            className="share-menu__icon"
                            icon={faCode}
                        />
                        Embed this chart
                    </a>
                )}
                {canUseShareApi && (
                    <a
                        className="share-menu__item"
                        title="Share this visualization with an app on your device"
                        data-track-note="chart_share_navigator"
                        onClick={this.onNavigatorShare}
                    >
                        <FontAwesomeIcon
                            className="share-menu__icon"
                            icon={faShareAlt}
                        />
                        Share via&hellip;
                    </a>
                )}
                {this.state.canWriteToClipboard && this.canonicalUrl && (
                    <a
                        className="share-menu__item"
                        title="Copy a link to this chart to the clipboard"
                        data-track-note="chart_share_copylink"
                        onClick={this.onCopyUrl}
                    >
                        <FontAwesomeIcon
                            className="share-menu__icon"
                            icon={faLink}
                        />
                        {this.state.copiedLink
                            ? "Link copied!"
                            : "Copy link to chart"}
                    </a>
                )}
                {editUrl && (
                    <a
                        className="share-menu__item"
                        title="Edit chart"
                        href={editUrl}
                        target="_blank"
                        rel="noopener"
                    >
                        <FontAwesomeIcon
                            className="share-menu__icon"
                            icon={faEdit}
                        />
                        Edit
                    </a>
                )}
                {createNarrativeChartUrl && (
                    <a
                        className="share-menu__item"
                        title="Create a narrative chart"
                        href={createNarrativeChartUrl}
                        target="_blank"
                        rel="noopener"
                    >
                        <FontAwesomeIcon
                            className="share-menu__icon"
                            icon={faPanorama}
                        />
                        Create narrative chart
                    </a>
                )}
            </>
        )
    }
}

@observer
export class ShareMenu extends React.Component<ShareMenuProps> {
    static shouldShow(manager: ShareMenuManager): boolean {
        return !!manager.canonicalUrl || !!manager.editUrl
    }

    private readonly shouldCloseOnInteractOutside = (
        element: Element
    ): boolean => !this.props.triggerRef.current?.contains(element)

    private readonly dismiss = (): void => this.props.onOpenChange(false)

    override render(): React.ReactElement {
        const { manager, triggerRef, isOpen, onOpenChange } = this.props
        const { widthRightOfTrigger } = this.props
        const base = manager.base.current ?? undefined
        return (
            <PortaledPopover
                className="share-menu"
                style={{ width: SHARE_MENU_WIDTH }}
                portalContainer={base}
                triggerRef={triggerRef}
                isOpen={isOpen}
                onOpenChange={onOpenChange}
                placement="top end"
                offset={4}
                crossOffset={Math.min(
                    SHARE_MENU_WIDTH / 2,
                    widthRightOfTrigger
                )}
                containerPadding={GRAPHER_FRAME_PADDING_HORIZONTAL}
                shouldCloseOnInteractOutside={this.shouldCloseOnInteractOutside}
            >
                <Dialog className="share-menu__dialog" aria-label="Share">
                    <ShareMenuItems
                        manager={manager}
                        onDismiss={this.dismiss}
                    />
                </Dialog>
            </PortaledPopover>
        )
    }
}
