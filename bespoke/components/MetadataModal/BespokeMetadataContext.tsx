import {
    createContext,
    useCallback,
    useContext,
    useMemo,
    useRef,
    useState,
} from "react"

import { BespokeMetadata } from "@ourworldindata/types"

import { useBespokeAnalytics } from "../../hooks/useBespokeAnalytics.js"
import { useEmbedOptions } from "../../hooks/useEmbedOptions.js"

interface BespokeMetadataContextValue {
    metadata?: BespokeMetadata
    /** False when the embedding page shows the metadata itself, as a featured viz page does */
    hasModal: boolean
    isModalOpen: boolean
    openModal: () => void
    closeModal: () => void
    frameRef: React.RefObject<HTMLDivElement | null>
}

const BespokeMetadataContext = createContext<
    BespokeMetadataContextValue | undefined
>(undefined)

export function BespokeMetadataProvider({
    metadata,
    children,
}: {
    metadata: BespokeMetadata | undefined
    children: React.ReactNode
}): React.ReactElement {
    const { hideMetadataModal } = useEmbedOptions()
    const track = useBespokeAnalytics()
    const [isModalOpen, setIsModalOpen] = useState(false)
    const frameRef = useRef<HTMLDivElement | null>(null)

    const openModal = useCallback(() => {
        setIsModalOpen(true)
        track({ action: "metadata_modal_open" })
    }, [track])
    const closeModal = useCallback(() => setIsModalOpen(false), [])

    const value = useMemo(
        () => ({
            metadata,
            hasModal: !!metadata && !hideMetadataModal,
            isModalOpen,
            openModal,
            closeModal,
            frameRef,
        }),
        [metadata, hideMetadataModal, isModalOpen, openModal, closeModal]
    )

    return (
        <BespokeMetadataContext.Provider value={value}>
            {children}
        </BespokeMetadataContext.Provider>
    )
}

export function useBespokeMetadataContext():
    | BespokeMetadataContextValue
    | undefined {
    return useContext(BespokeMetadataContext)
}
