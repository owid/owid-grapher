import {
    useContext,
    useState,
    useEffect,
    useCallback,
    useEffectEvent,
} from "react"
import { useLocation, useNavigate } from "react-router"
import { AdminAppContext } from "./AdminAppContext.js"
import { AdminLayout } from "./AdminLayout.js"
import { Spin } from "antd"

type CalloutFunctionsResponse = {
    url: string
    functionStringsByName: Record<string, string[]>
}

export const CalloutFunctionsPage = () => {
    const { admin } = useContext(AdminAppContext)
    const location = useLocation()
    const navigate = useNavigate()

    // Get initial URL from query params
    const searchParams = new URLSearchParams(location.search)
    const initialUrl = searchParams.get("url") ?? ""

    const [chartUrl, setChartUrl] = useState(initialUrl)
    const [data, setData] = useState<CalloutFunctionsResponse | undefined>()
    const [error, setError] = useState<string | undefined>()
    // Starts out loading if there's a URL to auto-fetch (see below)
    const [isLoading, setIsLoading] = useState(() => !!initialUrl.trim())

    const loadFunctions = useCallback(
        (url: string): Promise<void> =>
            admin
                .getJSON(
                    `/api/callout-functions?url=${encodeURIComponent(url)}`
                )
                .then(
                    (response) => setData(response as CalloutFunctionsResponse),
                    (err) => setError(String(err))
                )
                .finally(() => setIsLoading(false)),
        [admin]
    )

    const fetchFunctions = async (url: string) => {
        if (!url.trim()) return

        setIsLoading(true)
        setError(undefined)
        setData(undefined)
        await loadFunctions(url)
    }

    // Auto-fetch on mount if URL is provided in query params
    const loadInitialFunctions = useEffectEvent(() => {
        if (initialUrl.trim()) void loadFunctions(initialUrl)
    })
    useEffect(() => {
        loadInitialFunctions()
    }, [])

    const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (!chartUrl.trim()) return

        // Update query params
        const newSearchParams = new URLSearchParams()
        newSearchParams.set("url", chartUrl)
        void navigate({ search: newSearchParams.toString() }, { replace: true })

        await fetchFunctions(chartUrl)
    }

    return (
        <AdminLayout title="Callout function strings">
            <main className="CalloutFunctionsPage">
                <h2>Callout Function Strings</h2>
                <p>
                    Enter a chart URL to get the available function strings for
                    use in data-callout blocks.
                </p>

                <form
                    onSubmit={handleSubmit}
                    className="CalloutFunctionsPage__form"
                >
                    <div className="CalloutFunctionsPage__input-group">
                        <input
                            type="text"
                            value={chartUrl}
                            onChange={(e) => setChartUrl(e.target.value)}
                            placeholder="https://ourworldindata.org/grapher/life-expectancy"
                            className="form-control"
                        />
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={isLoading || !chartUrl.trim()}
                        >
                            {isLoading ? (
                                <Spin size="small" />
                            ) : (
                                "Get Functions"
                            )}
                        </button>
                    </div>
                </form>

                {error && (
                    <div className="alert alert-danger mt-3">{error}</div>
                )}

                {data && (
                    <div className="CalloutFunctionsPage__results mt-4">
                        <h4>Available function strings:</h4>
                        <p className="text-muted">
                            Copy these into your data-callout blocks
                        </p>
                        <ul className="CalloutFunctionsPage__function-list">
                            {Object.entries(data.functionStringsByName).map(
                                ([name, fns]) => (
                                    <li
                                        key={name}
                                        className="CalloutFunctionsPage__column-functions"
                                    >
                                        <span>{name}</span>
                                        <ul>
                                            {fns.map((fn) => (
                                                <li key={fn}>
                                                    <code>{fn}</code>
                                                    <button
                                                        className="btn btn-sm btn-outline-secondary ms-2"
                                                        onClick={() =>
                                                            navigator.clipboard.writeText(
                                                                fn
                                                            )
                                                        }
                                                        title="Copy to clipboard"
                                                    >
                                                        Copy
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    </li>
                                )
                            )}
                        </ul>
                    </div>
                )}
            </main>
        </AdminLayout>
    )
}
