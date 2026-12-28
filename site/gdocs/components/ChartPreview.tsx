import { useState } from "react"
import { GRAPHER_DYNAMIC_THUMBNAIL_URL } from "../../../settings/clientSettings.mjs"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faHeartBroken } from "@fortawesome/free-solid-svg-icons"

interface ChartPreviewProps {
    chartSlug: string
    queryString?: string
}

export function ChartPreview({
    chartSlug,
    queryString = "",
}: ChartPreviewProps) {
    const [imgLoaded, setImgLoaded] = useState(false)
    const [imgError, setImgError] = useState(false)
    const thumbnailUrl = `${GRAPHER_DYNAMIC_THUMBNAIL_URL}/${chartSlug}.png${queryString}`

    return (
        <div className="chart-preview">
            {imgError ? (
                <div className="chart-preview-error">
                    <FontAwesomeIcon icon={faHeartBroken} />
                    Preview unavailable
                </div>
            ) : (
                <img
                    src={thumbnailUrl}
                    alt="Chart preview"
                    style={{
                        display: imgLoaded ? "block" : "none",
                    }}
                    onLoad={() => setImgLoaded(true)}
                    onError={() => setImgError(true)}
                />
            )}
            {!imgLoaded && !imgError && (
                <div className="chart-preview-loading">
                    Loading preview&hellip;
                </div>
            )}
        </div>
    )
}
