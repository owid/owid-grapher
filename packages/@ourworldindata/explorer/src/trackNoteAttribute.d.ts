// Checks every `data-track-note` attribute in this project's JSX against the
// TrackNote list, on HTML elements. Each project that sets the attribute has a
// copy of this file: declaring it once in @ourworldindata/types would leak it
// into the published type declarations of @ourworldindata/grapher.
//
// Unlike the other copies, this one has no react-aria block: explorer doesn't
// use react-aria components, so there is nothing for it to check.

import type { TrackNote } from "@ourworldindata/types"

// Plain HTML elements, e.g. `<div data-track-note="…">`
declare module "react" {
    interface HTMLAttributes<T> {
        "data-track-note"?: TrackNote
    }
}
