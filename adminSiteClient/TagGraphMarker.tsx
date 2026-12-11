import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faCompass, faLinkSlash } from "@fortawesome/free-solid-svg-icons"
import { ReactElement } from "react"
import { TAG_GRAPH_ROLE_DESCRIPTIONS } from "./TagGraphMetadata.js"

export function TagGraphMarker({
    variant,
    className,
}: {
    variant: "area" | "orphan"
    className: string
}): ReactElement {
    return (
        <span
            className={className}
            title={TAG_GRAPH_ROLE_DESCRIPTIONS[variant]}
        >
            <FontAwesomeIcon
                icon={variant === "area" ? faCompass : faLinkSlash}
            />
        </span>
    )
}
