import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLocation } from "react-router"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faRobot, faXmark } from "@fortawesome/free-solid-svg-icons"
import {
    type AgentWorkItem,
    AGENTS_SERVER_ORIGIN,
    parseEmbedMessage,
    workItemFromAdminPath,
} from "./agentDrawerBridge.js"

/**
 * Elsewhere (localhost, staging) the drawer can't sign in: the agents server's
 * login cookie is only sent to frames within owid.io.
 */
const CAN_CONNECT = window.location.hostname.endsWith(".owid.io")

/**
 * The title of the page at `pathname`, or undefined until the page has set one.
 * Editors only know their title once their data has loaded; until then
 * document.title is still the previous page's. Later changes are ignored, since
 * a new title makes the embed reload the item's conversations.
 */
function usePageTitle(pathname: string): string | undefined {
    // Runs while rendering the new page, so before it can set its own title.
    const previousTitle = useMemo(
        () => document.title,
        // oxlint-disable-next-line react-hooks/exhaustive-deps
        [pathname]
    )
    const [loaded, setLoaded] = useState<{ pathname: string; title: string }>()

    useEffect(() => {
        const observer = new MutationObserver(update)
        function update(): void {
            if (document.title === previousTitle) return
            observer.disconnect()
            setLoaded({ pathname, title: document.title })
        }
        observer.observe(document.head, {
            subtree: true,
            childList: true,
            characterData: true,
        })
        update()
        return () => observer.disconnect()
    }, [pathname, previousTitle])

    return loaded?.pathname === pathname
        ? loaded.title.replace(/ - owid-admin$/, "").replace(/^Previewing /, "")
        : undefined
}

/**
 * A right-hand drawer with the OWID agents server's chat (its /embed page in an iframe).
 * It sits outside the routes, so a conversation keeps running across admin pages. The
 * drawer tells the embed which chart, multi-dim or gdoc is open, and answers the agent's
 * get_active_context tool. Messages go to, and are accepted from, the agents server's
 * origin and this drawer's own iframe only.
 */
export function AgentDrawer() {
    const location = useLocation()
    const iframeRef = useRef<HTMLIFrameElement>(null)
    const [open, setOpen] = useState(false)
    // Mounted on first open and kept, so the chat survives closing the drawer.
    const [mounted, setMounted] = useState(false)
    const [ready, setReady] = useState(false)
    const [attempt, setAttempt] = useState(0)
    const [timedOut, setTimedOut] = useState(false)
    useEffect(() => {
        if (!mounted || ready || timedOut) return
        const timeout = window.setTimeout(() => setTimedOut(true), 8000)
        return () => window.clearTimeout(timeout)
    }, [mounted, ready, timedOut])

    const title = usePageTitle(location.pathname)
    const workItem = useMemo(() => {
        const item = workItemFromAdminPath(location.pathname)
        return item && title ? { ...item, title } : item
    }, [location.pathname, title])

    // The open item's conversations; the embed only reports counts for items.
    const [counted, setCounted] = useState<{
        workItem: AgentWorkItem
        count: number
    }>()
    const count =
        counted &&
        counted.workItem.kind === workItem?.kind &&
        counted.workItem.externalId === workItem.externalId
            ? counted.count
            : 0

    const post = useCallback((message: unknown) => {
        const target = iframeRef.current?.contentWindow
        target?.postMessage(message, AGENTS_SERVER_ORIGIN)
    }, [])

    const activeContext = useCallback(
        () => ({
            route: location.pathname,
            workItem,
            pageTitle: document.title,
            url: window.location.href,
        }),
        [location.pathname, workItem]
    )

    // Context on every navigation, once the embed is ready.
    useEffect(() => {
        if (!ready) return
        const ctx = activeContext()
        post({
            type: "owid-admin:context-changed",
            workItem: ctx.workItem,
            route: ctx.route,
        })
    }, [ready, activeContext, post])

    useEffect(() => {
        const onMessage = (event: MessageEvent) => {
            const msg = parseEmbedMessage(event, {
                origin: AGENTS_SERVER_ORIGIN,
                source: iframeRef.current?.contentWindow ?? null,
            })
            if (!msg) return
            if (msg.type === "owid-agents:ready") setReady(true)
            else if (msg.type === "owid-agents:conversation-count")
                setCounted({ workItem: msg.workItem, count: msg.count })
            else if (msg.type === "owid-agents:client-tool-call") {
                if (msg.toolName === "get_active_context") {
                    post({
                        type: "owid-host:client-tool-result",
                        callId: msg.callId,
                        ok: true,
                        result: activeContext(),
                    })
                } else {
                    post({
                        type: "owid-host:client-tool-result",
                        callId: msg.callId,
                        ok: false,
                        error: `The admin does not support ${msg.toolName}.`,
                    })
                }
            }
        }
        window.addEventListener("message", onMessage)
        return () => window.removeEventListener("message", onMessage)
    }, [post, activeContext])

    const disconnected = timedOut && !ready

    return (
        <>
            {!open && (
                <button
                    type="button"
                    className="AgentDrawerToggle"
                    onClick={() => {
                        setMounted(true)
                        setOpen(true)
                    }}
                    title="Ask the OWID agent"
                >
                    <FontAwesomeIcon icon={faRobot} />
                    {count > 0 && (
                        <span className="AgentDrawerToggle__count">
                            {count}
                        </span>
                    )}
                </button>
            )}
            {mounted && (
                <aside
                    className="AgentDrawer"
                    hidden={!open}
                    aria-label="OWID agent"
                >
                    <header className="AgentDrawer__header">
                        <span>OWID agent</span>
                        <button
                            type="button"
                            className="AgentDrawer__close"
                            onClick={() => setOpen(false)}
                            title="Close the agent"
                        >
                            <FontAwesomeIcon icon={faXmark} />
                        </button>
                    </header>
                    {disconnected && (
                        <div role="status" className="AgentDrawer__status">
                            {CAN_CONNECT ? (
                                <>
                                    The agent hasn't connected.{" "}
                                    <a
                                        href={AGENTS_SERVER_ORIGIN}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        Open Agents to sign in
                                    </a>{" "}
                                    then{" "}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setTimedOut(false)
                                            setAttempt((a) => a + 1)
                                        }}
                                    >
                                        Retry
                                    </button>
                                </>
                            ) : (
                                <>
                                    The agent only connects to the live admin,
                                    not to {window.location.host}. You can still{" "}
                                    <a
                                        href={AGENTS_SERVER_ORIGIN}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        open Agents in a new tab
                                    </a>
                                    .
                                </>
                            )}
                        </div>
                    )}
                    <iframe
                        key={attempt}
                        ref={iframeRef}
                        hidden={disconnected}
                        title="OWID agent"
                        src={`${AGENTS_SERVER_ORIGIN}/embed?surface=admin&tools=get_active_context`}
                        allow="clipboard-write"
                    />
                </aside>
            )}
        </>
    )
}
