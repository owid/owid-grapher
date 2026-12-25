import { useEffect } from "react"
import { useBlocker } from "react-router"

const DEFAULT_MESSAGE =
    "Are you sure you want to leave? Unsaved changes will be lost."

/**
 * Asks for confirmation before navigating away within the admin while `when`
 * is true, like React Router v5's `<Prompt>` did. Needs the data router set up
 * in AdminApp.
 */
export function UnsavedChangesPrompt({
    when,
    message = DEFAULT_MESSAGE,
}: {
    when: boolean
    message?: string
}): null {
    // A query change stays on the page, e.g. searching a tag's charts
    const blocker = useBlocker(
        ({ currentLocation, nextLocation }) =>
            when && currentLocation.pathname !== nextLocation.pathname
    )

    useEffect(() => {
        if (blocker.state !== "blocked") return
        if (window.confirm(message)) blocker.proceed()
        else blocker.reset()
    }, [blocker, message])

    return null
}
