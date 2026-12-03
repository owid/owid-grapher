import { useEffect, useRef } from "react"
import {
    BESPOKE_METADATA_TITLE,
    BespokeMetadataHeading,
    BespokeMetadataKeyData,
    BespokeMetadataSections,
    OverlayHeader,
    SimpleMarkdownText,
} from "@ourworldindata/components"
import { BespokeMetadata } from "@ourworldindata/types"
import { FocusScope, useOverlay } from "react-aria"
import { Dialog } from "react-aria-components"

interface MetadataModalProps {
    metadata: BespokeMetadata
    isOpen: boolean
    onDismiss: () => void
    frameRef: React.RefObject<HTMLElement | null>
}

/**
 * The sources panel, laid over the chart's frame as a non-modal dialog:
 * only the chart it covers is hidden and inert, the rest of the page stays
 * usable and scrollable
 */
export function MetadataModal({
    isOpen,
    ...props
}: MetadataModalProps): React.ReactElement | null {
    if (!isOpen) return null
    return <MetadataPanel {...props} />
}

function MetadataPanel({
    metadata,
    onDismiss,
    frameRef,
}: Omit<MetadataModalProps, "isOpen">): React.ReactElement {
    const scrimRef = useRef<HTMLDivElement>(null)
    const panelRef = useRef<HTMLDivElement>(null)

    const { overlayProps, underlayProps } = useOverlay(
        {
            isOpen: true,
            onClose: onDismiss,
            isDismissable: true,
            // Clicks elsewhere on the page leave it open
            shouldCloseOnInteractOutside: (element) =>
                element === scrimRef.current,
        },
        panelRef
    )

    // The chart underneath, i.e. the frame's other children, goes inert
    useEffect(() => {
        const covered = [...(frameRef.current?.children ?? [])].filter(
            (child): child is HTMLElement =>
                child instanceof HTMLElement && child !== scrimRef.current
        )
        for (const element of covered) element.inert = true
        return () => {
            for (const element of covered) element.inert = false
        }
    }, [frameRef])

    return (
        <div ref={scrimRef} className="metadata-modal" {...underlayProps}>
            <FocusScope restoreFocus>
                <div
                    ref={panelRef}
                    className="metadata-modal__panel"
                    {...overlayProps}
                >
                    <Dialog
                        className="metadata-modal__dialog"
                        aria-label={BESPOKE_METADATA_TITLE}
                    >
                        <OverlayHeader
                            title={BESPOKE_METADATA_TITLE}
                            onDismiss={onDismiss}
                        />
                        <div className="metadata-modal__body">
                            <BespokeMetadataHeading
                                metadata={metadata}
                                headingLevel="h3"
                            />
                            <BespokeMetadataKeyData metadata={metadata} />
                            {metadata.descriptionKey && (
                                <div className="metadata-modal__prose">
                                    <SimpleMarkdownText
                                        text={metadata.descriptionKey}
                                    />
                                </div>
                            )}
                            <BespokeMetadataSections metadata={metadata} />
                        </div>
                    </Dialog>
                </div>
            </FocusScope>
        </div>
    )
}
