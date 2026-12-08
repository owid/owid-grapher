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
import { GrapherModal } from "../core/GrapherConstants"
import { isTargetOutsideElement } from "../chart/ChartUtils.js"

export interface ShareMenuManager {
    slug?: string
    fullTitle?: string
    canonicalUrl?: string
    editUrl?: string
    createNarrativeChartUrl?: string
    activeModal?: GrapherModal
}

interface ShareMenuProps {
    manager: ShareMenuManager
    onDismiss?: () => void
    right?: number
}

interface ShareMenuState {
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
export class ShareMenu extends React.Component<ShareMenuProps, ShareMenuState> {
    private readonly menuRef = React.createRef<HTMLDivElement>()

    constructor(props: ShareMenuProps) {
        super(props)

        makeObservable(this)

        this.state = {
            canWriteToClipboard: false,
            copiedLink: false,
        }
    }

    static shouldShow(manager: ShareMenuManager): boolean {
        const test = new ShareMenu({ manager })
        return test.showShareMenu
    }

    @computed get manager(): ShareMenuManager {
        return this.props.manager
    }

    @computed get title(): string {
        return this.manager.fullTitle ?? ""
    }

    @computed get showShareMenu(): boolean {
        return !!this.canonicalUrl || !!this.manager.editUrl
    }

    @computed get canonicalUrl(): string | undefined {
        return this.manager.canonicalUrl
    }

    @action.bound dismiss(): void {
        this.props.onDismiss?.()
    }

    @action.bound onClickSomewhere(e: Event): void {
        if (
            this.menuRef.current &&
            e.target &&
            isTargetOutsideElement(e.target, this.menuRef.current)
        ) {
            this.dismiss()
        }
    }

    override componentDidMount(): void {
        document.addEventListener("click", this.onClickSomewhere)
        void canWriteToClipboard().then((canWriteToClipboard) =>
            this.setState({ canWriteToClipboard })
        )
    }

    override componentWillUnmount(): void {
        document.removeEventListener("click", this.onClickSomewhere)
    }

    @action.bound onEmbed(e: React.MouseEvent): void {
        const { canonicalUrl, manager } = this
        if (!canonicalUrl) return
        manager.activeModal = GrapherModal.Embed
        this.dismiss()
        e.stopPropagation()
    }

    @action.bound async onNavigatorShare(): Promise<void> {
        if (!this.shareData) return
        await shareUsingShareApi(this.shareData)
    }

    @action.bound async onCopyUrl(): Promise<void> {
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

    @computed get canUseShareApi(): boolean {
        return this.shareData !== undefined && canUseShareApi(this.shareData)
    }

    override render(): React.ReactElement {
        const { canUseShareApi, manager } = this
        const { editUrl, createNarrativeChartUrl } = manager

        const width = 200
        const right = this.props.right ?? 0
        const style: React.CSSProperties = {
            width,
            right: Math.max(-width * 0.5, -right),
        }

        return (
            <div className="ShareMenu" ref={this.menuRef} style={style}>
                <h2>Share</h2>
                {this.canonicalUrl && (
                    <a
                        className="embed"
                        title="Embed this interactive visualization in another HTML document, e.g. a blog post or website"
                        data-track-note="chart_share_embed"
                        onClick={this.onEmbed}
                    >
                        <FontAwesomeIcon className="icon" icon={faCode} />
                        <span className="label">Embed this chart</span>
                    </a>
                )}
                {canUseShareApi && (
                    <a
                        title="Share this visualization with an app on your device"
                        data-track-note="chart_share_navigator"
                        onClick={this.onNavigatorShare}
                    >
                        <FontAwesomeIcon className="icon" icon={faShareAlt} />
                        <span className="label">Share via&hellip;</span>
                    </a>
                )}
                {this.state.canWriteToClipboard && this.canonicalUrl && (
                    <a
                        title="Copy a link to this chart to the clipboard"
                        data-track-note="chart_share_copylink"
                        onClick={this.onCopyUrl}
                    >
                        <FontAwesomeIcon className="icon" icon={faLink} />
                        <span className="label">
                            {this.state.copiedLink
                                ? "Link copied!"
                                : "Copy link to chart"}
                        </span>
                    </a>
                )}
                {editUrl && (
                    <a
                        title="Edit chart"
                        href={editUrl}
                        target="_blank"
                        rel="noopener"
                    >
                        <FontAwesomeIcon className="icon" icon={faEdit} />
                        <span className="label">Edit</span>
                    </a>
                )}
                {createNarrativeChartUrl && (
                    <a
                        title="Create a narrative chart"
                        href={createNarrativeChartUrl}
                        target="_blank"
                        rel="noopener"
                    >
                        <FontAwesomeIcon className="icon" icon={faPanorama} />
                        <span className="label">Create narrative chart</span>
                    </a>
                )}
            </div>
        )
    }
}
