import { useState } from "react"

import { GROUPS, type Group } from "../core/livingPlanetDataHelpers.js"
import type { Place } from "../core/filterHelpers.js"
import type { LivingPlanetAction } from "../core/livingPlanetReducer.js"

export function DevFilterControls({
    dispatch,
}: {
    dispatch: React.Dispatch<LivingPlanetAction>
}): React.ReactElement {
    const [placeKind, setPlaceKind] = useState<Place["kind"]>("country")
    const [placeName, setPlaceName] = useState("")

    function dispatchPlace(kind: Place["kind"], name: string): void {
        dispatch({
            type: "setPlaceFilter",
            place: name ? { kind, name } : null,
        })
    }

    return (
        <div
            style={{
                position: "fixed",
                top: 0,
                left: 0,
                zIndex: 10,
                display: "flex",
                gap: 8,
                padding: 4,
                background: "#fff",
            }}
        >
            <input
                type="search"
                placeholder="Text"
                onChange={(event) =>
                    dispatch({
                        type: "setTextFilter",
                        text: event.target.value,
                    })
                }
            />
            <select
                value={placeKind}
                onChange={(event) => {
                    const kind = event.target.value as Place["kind"]
                    setPlaceKind(kind)
                    dispatchPlace(kind, placeName)
                }}
            >
                <option value="country">country</option>
                <option value="region">region</option>
            </select>
            <input
                type="text"
                placeholder="Place name"
                value={placeName}
                onChange={(event) => {
                    setPlaceName(event.target.value)
                    dispatchPlace(placeKind, event.target.value)
                }}
            />
            <select
                defaultValue=""
                onChange={(event) =>
                    dispatch({
                        type: "setGroupFilter",
                        group: (event.target.value as Group) || null,
                    })
                }
            >
                <option value="">All groups</option>
                {GROUPS.map((group) => (
                    <option key={group} value={group}>
                        {group}
                    </option>
                ))}
            </select>
        </div>
    )
}
