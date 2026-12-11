import { PublicTagGraphArea } from "@ourworldindata/types"
import { QueryClientProvider } from "@tanstack/react-query"
import { Search } from "./Search.js"
import { getSiteQueryClient } from "../queryClient.js"

export const SearchWrapper = ({
    topicTagGraph,
}: {
    topicTagGraph: PublicTagGraphArea[]
}) => {
    const queryClient = getSiteQueryClient()

    return (
        <QueryClientProvider client={queryClient}>
            <Search topicTagGraph={topicTagGraph} />
        </QueryClientProvider>
    )
}
