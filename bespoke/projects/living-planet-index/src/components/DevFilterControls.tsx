import { GROUPS, type Group } from "../core/livingPlanetDataHelpers.js"
import type { LivingPlanetAction } from "../core/livingPlanetReducer.js"

export function DevFilterControls({
    dispatch,
}: {
    dispatch: React.Dispatch<LivingPlanetAction>
}): React.ReactElement {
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
