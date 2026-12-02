import {
    BESPOKE_METADATA_TITLE,
    BespokeMetadataHeading,
    BespokeMetadataKeyData,
    BespokeMetadataSections,
    OverlayHeader,
    SimpleMarkdownText,
} from "@ourworldindata/components"
import { BespokeMetadata } from "@ourworldindata/types"
import { FocusScope } from "react-aria"
import { Dialog } from "react-aria-components"

interface MetadataModalProps {
    metadata: BespokeMetadata
    isOpen: boolean
    onDismiss: () => void
}

/**
 * The sources panel, laid over the chart's frame. Unlike a react-aria
 * Modal it doesn't lock the page's scrolling or hide the rest of the page:
 * it stays anchored in the frame while the reader scrolls past it.
 */
export function MetadataModal({
    metadata,
    isOpen,
    onDismiss,
}: MetadataModalProps): React.ReactElement | null {
    if (!isOpen) return null
    return (
        <div
            className="metadata-modal"
            onClick={(event) => {
                if (event.target === event.currentTarget) onDismiss()
            }}
            onKeyDown={(event) => {
                if (event.key !== "Escape") return
                event.stopPropagation()
                onDismiss()
            }}
        >
            <FocusScope contain restoreFocus autoFocus>
                <div className="metadata-modal__panel">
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
