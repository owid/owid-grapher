import cx from "clsx"
import { faXmark } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"

import {
    describeUnavailableGroup,
    type Filters,
} from "../core/filterHelpers.js"
import { GROUPS, type Group } from "../core/livingPlanetDataHelpers.js"
import { GroupIcon } from "./GroupIcon.js"

export function GroupButtons({
    filters,
    availableGroups,
    onGroupSelect,
}: {
    filters: Filters
    availableGroups: ReadonlySet<Group>
    onGroupSelect: (group: Group | null) => void
}): React.ReactElement {
    return (
        <div className="living-planet-index-search__groups">
            {GROUPS.map((group) => {
                const isChosen = filters.group === group
                const isAvailable = availableGroups.has(group)
                return (
                    <button
                        key={group}
                        type="button"
                        className={cx("living-planet-index-search__group", {
                            "living-planet-index-search__group--chosen":
                                isChosen,
                        })}
                        aria-pressed={isChosen}
                        disabled={!isAvailable}
                        title={getGroupTitle(group, {
                            filters,
                            isChosen,
                            isAvailable,
                        })}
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

function getGroupTitle(
    group: Group,
    {
        filters,
        isChosen,
        isAvailable,
    }: { filters: Filters; isChosen: boolean; isAvailable: boolean }
): string {
    if (!isAvailable) return describeUnavailableGroup(group, filters)
    if (isChosen) return "Show all groups"
    return `Show only ${group.toLowerCase()}`
}
