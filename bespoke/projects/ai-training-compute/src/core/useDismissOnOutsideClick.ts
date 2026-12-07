import { useEffect } from "react"

/**
 * Calls `onDismiss` on a click anywhere on the page that `isInside` rejects,
 * while `isActive`. `isInside` gets the click's composed path: `event.target`
 * is retargeted to the Shadow DOM host by the time the event reaches the
 * document
 */
export function useDismissOnOutsideClick(
    isActive: boolean,
    isInside: (path: EventTarget[]) => boolean,
    onDismiss: () => void
): void {
    useEffect(() => {
        if (!isActive) return
        const onDocumentClick = (event: MouseEvent): void => {
            if (!isInside(event.composedPath())) onDismiss()
        }
        document.addEventListener("click", onDocumentClick)
        return () => document.removeEventListener("click", onDocumentClick)
    }, [isActive, isInside, onDismiss])
}
