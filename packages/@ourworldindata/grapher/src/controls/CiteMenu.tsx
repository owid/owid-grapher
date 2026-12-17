import * as React from "react"
import { useCallback, useState } from "react"
import { action } from "mobx"
import { observer } from "mobx-react"
import { useTimeout } from "usehooks-ts"
import { copyToClipboard } from "@ourworldindata/utils"
import { REUSE_THIS_WORK_SECTION_ID } from "@ourworldindata/components"
import {
    faCheck,
    faCircleExclamation,
    faCopy,
} from "@fortawesome/free-solid-svg-icons"
import { Dialog } from "react-aria-components"
import { ActionButton } from "./ActionButtons"
import { PortaledPopover } from "./PortaledPopover"
import {
    GRAPHER_FRAME_PADDING_HORIZONTAL,
    GrapherModal,
} from "../core/GrapherConstants"

export interface CiteMenuManager {
    citationShort?: string
    base: React.RefObject<HTMLDivElement | null>
    isEmbeddedInADataPage?: boolean
    activeModal?: GrapherModal
}

interface CiteMenuProps {
    manager: CiteMenuManager
    triggerRef: React.RefObject<Element | null>
    isOpen: boolean
    onOpenChange: (isOpen: boolean) => void
}

type CopyState = "idle" | "copied" | "error"

const COPIED_LABEL_DURATION_MS = 2000

const COPY_BUTTON_LABELS: Record<CopyState, string> = {
    idle: "Copy to clipboard",
    copied: "Copied to clipboard",
    error: "Couldn't copy",
}

function CitePanel({
    citation,
    onShowMoreOptions,
}: {
    citation: string
    onShowMoreOptions: () => void
}): React.ReactElement {
    const [copyState, setCopyState] = useState<CopyState>("idle")

    useTimeout(
        () => setCopyState("idle"),
        copyState === "idle" ? null : COPIED_LABEL_DURATION_MS
    )

    const onCopy = useCallback((): void => {
        void copyToClipboard(citation).then((success) =>
            setCopyState(success ? "copied" : "error")
        )
    }, [citation])

    const copyIcon =
        copyState === "copied"
            ? faCheck
            : copyState === "error"
              ? faCircleExclamation
              : faCopy

    return (
        <div className="cite-menu__panel">
            <p className="cite-menu__citation">{citation}</p>
            <ActionButton
                className="cite-menu__button"
                label={COPY_BUTTON_LABELS[copyState]}
                icon={copyIcon}
                showLabel
                isActive={copyState === "copied"}
                onClick={onCopy}
            />
            <button
                type="button"
                className="cite-menu__more"
                data-track-note="chart_click_cite_more_options"
                onClick={onShowMoreOptions}
            >
                More citation options
            </button>
            <span className="sr-only" aria-live="polite">
                {copyState === "copied"
                    ? "Copied to clipboard"
                    : copyState === "error"
                      ? "Couldn't copy the citation to clipboard"
                      : ""}
            </span>
        </div>
    )
}

@observer
export class CiteMenu extends React.Component<CiteMenuProps> {
    // On a data page, go to the citation box below the chart; elsewhere
    // (embeds, articles), open the Sources tab, which has the same options
    private readonly showMoreOptions = action((): void => {
        const { manager, onOpenChange } = this.props
        onOpenChange(false)
        const target = manager.isEmbeddedInADataPage
            ? document.getElementById(REUSE_THIS_WORK_SECTION_ID)
            : null
        if (!target) {
            manager.activeModal = GrapherModal.Sources
            return
        }
        const hash = `#${REUSE_THIS_WORK_SECTION_ID}`
        if (window.location.hash === hash)
            window.dispatchEvent(new HashChangeEvent("hashchange"))
        else window.location.hash = hash
    })

    private readonly shouldCloseOnInteractOutside = (
        element: Element
    ): boolean => !this.props.triggerRef.current?.contains(element)

    override render(): React.ReactElement | null {
        const { manager, triggerRef, isOpen, onOpenChange } = this.props
        if (!isOpen || !manager.citationShort) return null
        return (
            <PortaledPopover
                className="cite-menu"
                portalContainer={manager.base.current ?? undefined}
                triggerRef={triggerRef}
                isOpen={isOpen}
                onOpenChange={onOpenChange}
                placement="top"
                offset={4}
                containerPadding={GRAPHER_FRAME_PADDING_HORIZONTAL}
                shouldCloseOnInteractOutside={this.shouldCloseOnInteractOutside}
            >
                <Dialog className="cite-menu__dialog" aria-label="Cite">
                    <CitePanel
                        citation={manager.citationShort}
                        onShowMoreOptions={this.showMoreOptions}
                    />
                </Dialog>
            </PortaledPopover>
        )
    }
}
