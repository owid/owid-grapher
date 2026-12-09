// Checks every `data-track-note` attribute in this project's JSX against the
// TrackNote list, on HTML elements and on react-aria components. Each project
// that sets the attribute has a copy of this file: declaring it once in
// @ourworldindata/types would leak it into the published type declarations of
// @ourworldindata/grapher.

import type { TrackNote } from "@ourworldindata/types"

// Plain HTML elements, e.g. `<div data-track-note="…">`
declare module "react" {
    interface HTMLAttributes<T> {
        "data-track-note"?: TrackNote
    }
}

// react-aria components, e.g. `<ToggleButton data-track-note="…">`
declare module "@react-types/shared" {
    interface GlobalDOMAttributes<T> {
        "data-track-note"?: TrackNote
    }
}
