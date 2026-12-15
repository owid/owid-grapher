import * as React from "react"
import { useState } from "react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faDownload, faSpinner } from "@fortawesome/free-solid-svg-icons"
import { DownloadIconFull } from "../icons/DownloadIconFull.js"
import { DownloadIconSelected } from "../icons/DownloadIconSelected.js"
import { useSpinDelay } from "@ourworldindata/utils"
import type { TrackNote } from "@ourworldindata/types"

export function DownloadButton({
    className,
    title,
    description,
    icon,
    previewImageUrl,
    previewImageDimensions,
    imageStyle,
    trackingNote,
    onClick,
    disabled,
}: {
    className?: string
    title: string
    description: string
    icon?: "full" | "selected"
    previewImageUrl?: string
    previewImageDimensions?: { width: number; height: number }
    imageStyle?: React.CSSProperties
    trackingNote?: TrackNote
    onClick: () => void | Promise<void>
    disabled?: boolean
}) {
    const [isDownloading, setIsDownloading] = useState(false)
    const showLoading = useSpinDelay(isDownloading, {
        delay: 300,
        ssr: false,
    })
    const showDisabled = useSpinDelay(!!disabled, {
        delay: 300,
        ssr: false,
    })

    const handleClick = async (): Promise<void> => {
        setIsDownloading(true)

        try {
            await onClick()
        } finally {
            setIsDownloading(false)
        }
    }

    return (
        <button
            className={cx("download-button", className, {
                "download-button--loading": showLoading,
                "download-button--disabled": showDisabled && !showLoading,
            })}
            onClick={handleClick}
            data-track-note={trackingNote}
            disabled={disabled || isDownloading || showLoading}
        >
            {icon && (
                <div className="download-button__icon">
                    {icon === "full" ? (
                        <DownloadIconFull />
                    ) : (
                        <DownloadIconSelected />
                    )}
                </div>
            )}
            {(previewImageUrl || previewImageDimensions) && (
                <div
                    className="download-button__preview-image"
                    style={previewImageDimensions}
                >
                    {previewImageUrl && (
                        <img
                            src={previewImageUrl}
                            width={previewImageDimensions?.width}
                            height={previewImageDimensions?.height}
                            style={imageStyle}
                            alt=""
                        />
                    )}
                </div>
            )}
            <div className="download-button__content">
                <h4 className="download-button__title">{title}</h4>
                <div className="download-button__description-wrapper">
                    <p className="download-button__description">
                        {description}
                    </p>
                    {showLoading && (
                        <p className="download-button__loading-label">
                            Loading…
                        </p>
                    )}
                </div>
            </div>
            <div className="download-button__download-icon">
                {showLoading ? (
                    <FontAwesomeIcon icon={faSpinner} spin />
                ) : (
                    <FontAwesomeIcon icon={faDownload} />
                )}
            </div>
        </button>
    )
}
