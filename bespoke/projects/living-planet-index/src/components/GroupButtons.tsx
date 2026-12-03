import cx from "clsx"
import { faXmark } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"

import type { Filters } from "../core/filterHelpers.js"
import { GROUPS, type Group } from "../core/livingPlanetDataHelpers.js"
import { GroupIcon } from "./GroupIcon.js"

export function GroupButtons({
    filters,
    onGroupSelect,
}: {
    filters: Filters
    onGroupSelect: (group: Group | null) => void
}): React.ReactElement {
    return (
        <div className="living-planet-index-search__groups">
            {GROUPS.map((group) => {
                const isChosen = filters.group === group
                return (
                    <button
                        key={group}
                        type="button"
                        className={cx("living-planet-index-search__group", {
                            "living-planet-index-search__group--chosen":
                                isChosen,
                        })}
                        aria-pressed={isChosen}
                        title={
                            isChosen
                                ? "Show all groups"
                                : `Show only ${group.toLowerCase()}`
                        }
                        onClick={() => onGroupSelect(isChosen ? null : group)}
                    >
                        <span className="living-planet-index-search__group-icon">
                            <GroupIcon group={group} />
                        </span>
                        {group}
                        {isChosen && (
                            <FontAwesomeIcon
                                icon={faXmark}
                                className="living-planet-index-search__group-clear"
                                aria-hidden
                            />
                        )}
                    </button>
                )
            })}
        </div>
    )
}
