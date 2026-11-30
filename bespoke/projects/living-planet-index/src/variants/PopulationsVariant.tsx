import type { LivingPlanetIndexConfig } from "../index.js"

export function PopulationsVariant(_props: {
    config: LivingPlanetIndexConfig
}): React.ReactElement {
    return (
        <div className="living-planet-index">
            <p className="living-planet-index__placeholder">
                Living Planet Index
            </p>
        </div>
    )
}
