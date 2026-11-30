import { TagGraphRoot } from "@ourworldindata/types"
import { LatestSearch } from "./LatestSearch.js"
import { SiteQueryClientProvider } from "../SiteQueryClientProvider.js"

export const LatestSearchWrapper = ({
    topicTagGraph,
}: {
    topicTagGraph: TagGraphRoot
}) => (
    <SiteQueryClientProvider>
        <LatestSearch topicTagGraph={topicTagGraph} />
    </SiteQueryClientProvider>
)
