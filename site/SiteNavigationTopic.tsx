import { PublicTagGraphTopic } from "@ourworldindata/types"

export const SiteNavigationTopic = ({
    topic,
}: {
    topic: PublicTagGraphTopic
}) => {
    return (
        <li className="SiteNavigationTopic">
            <a href={`/${topic.slug}`} data-track-note="header_navigation">
                <span className="label">{topic.name}</span>
            </a>
        </li>
    )
}
