import * as React from "react"
import { observer } from "mobx-react"
import { DbChartTagJoin, TagGraphRole } from "@ourworldindata/utils"

import { Link } from "./Link.js"
import Tippy from "@tippyjs/react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faClock } from "@fortawesome/free-solid-svg-icons"
import { TagGraphMarker } from "./TagGraphMarker.js"
import { TAG_GRAPH_ROLE_DESCRIPTIONS } from "./TagGraphMetadata.js"

interface TagBadgeProps {
    tag: DbChartTagJoin
    onApprove?: () => void
    searchHighlight?: (text: string) => string | React.ReactElement
    tagGraphRole: TagGraphRole
}

export const TagBadge = observer(function TagBadge({
    tag,
    searchHighlight,
    onApprove,
    tagGraphRole,
}: TagBadgeProps) {
    const isPending = !tag.isApproved && onApprove

    return (
        <span
            // Also on the tag, for where the lists leave out the icon
            title={
                tagGraphRole === "area" || tagGraphRole === "orphan"
                    ? TAG_GRAPH_ROLE_DESCRIPTIONS[tagGraphRole]
                    : undefined
            }
            className={cx("TagBadge", {
                "TagBadge--is-pending": isPending,
                "TagBadge--is-area": tagGraphRole === "area",
                "TagBadge--is-orphan": tagGraphRole === "orphan",
            })}
        >
            <Link className="TagBadge__name" to={`/tags/${tag.id}`}>
                {tagGraphRole !== "descendant" && tagGraphRole && (
                    <TagGraphMarker
                        variant={tagGraphRole}
                        className="TagBadge__graph-icon"
                    />
                )}
                {searchHighlight ? searchHighlight(tag.name) : tag.name}
            </Link>
            {isPending && (
                <Tippy content="Click to approve">
                    <span className="TagBadge__approve" onClick={onApprove}>
                        <FontAwesomeIcon icon={faClock} />
                    </span>
                </Tippy>
            )}
        </span>
    )
})
