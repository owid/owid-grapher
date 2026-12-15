import { useState } from "react"
import { shouldShowStaffControls } from "@ourworldindata/grapher"

// The models "Find a view" can ask, and the staff-only choice between them

export const MODELS = [
    { id: "claude-haiku-5-5", label: "Haiku 5.5" },
    { id: "claude-sonnet-5-5", label: "Sonnet 5.5" },
    { id: "claude-opus-5-5", label: "Opus 5.5" },
] as const
export type ModelId = (typeof MODELS)[number]["id"]
export const DEFAULT_MODEL: ModelId = "claude-sonnet-5-5"
const MODEL_STORAGE_KEY = "configure-with-ai:model"
export const MAX_QUERY_LENGTH = 100

function readStoredModel(): ModelId {
    try {
        const stored = localStorage.getItem(MODEL_STORAGE_KEY)
        return MODELS.find((m) => m.id === stored)?.id ?? DEFAULT_MODEL
    } catch {
        return DEFAULT_MODEL
    }
}

/** The model to ask: staff pick one in the footer, everyone else gets the default */
export function useModel(): {
    isStaff: boolean
    model: ModelId
    changeModel: (id: ModelId) => void
} {
    const [isStaff] = useState(shouldShowStaffControls)
    const [storedModel, setModel] = useState<ModelId>(readStoredModel)
    const changeModel = (id: ModelId): void => {
        setModel(id)
        try {
            localStorage.setItem(MODEL_STORAGE_KEY, id)
        } catch {
            // The choice just isn't remembered
        }
    }
    return {
        isStaff,
        model: isStaff ? storedModel : DEFAULT_MODEL,
        changeModel,
    }
}

