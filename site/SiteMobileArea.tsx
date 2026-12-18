import * as React from "react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faCaretDown } from "@fortawesome/free-solid-svg-icons"
import { SiteNavigationTopic } from "./SiteNavigationTopic.js"
import { PublicTagGraphArea } from "@ourworldindata/types"
import { getPrefersReducedMotion } from "@ourworldindata/components"
import { MOBILE_MENU_DETAILS_NAME } from "./SiteConstants.js"

export const SiteMobileArea = ({ area }: { area: PublicTagGraphArea }) => {
    const scrollAreaIntoView = (
        event: React.ToggleEvent<HTMLDetailsElement>
    ) => {
        if (event.newState !== "open") return
        const rect = event.currentTarget.getBoundingClientRect()
        const isFullyVisible =
            rect.top >= 0 && rect.bottom <= window.innerHeight
        if (isFullyVisible) return
        event.currentTarget.scrollIntoView({
            behavior: getPrefersReducedMotion() ? "auto" : "smooth",
        })
    }

    return (
        <li className="SiteMobileArea">
            <details
                name={MOBILE_MENU_DETAILS_NAME}
                onToggle={scrollAreaIntoView}
            >
                <summary className="SiteMobileArea__summary">
                    {area.name}
                    <FontAwesomeIcon
                        className="SiteMobileMenu__caret"
                        icon={faCaretDown}
                    />
                </summary>
                <div className="SiteMobileMenu__dropdown">
                    <ul>
                        {area.topics
                            .filter((topic) => topic.slug !== null)
                            .map((topic) => (
                                <SiteNavigationTopic
                                    key={topic.id}
                                    topic={topic}
                                />
                            ))}
                    </ul>
                </div>
            </details>
        </li>
    )
}
