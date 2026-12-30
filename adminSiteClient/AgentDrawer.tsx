import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLocation } from "react-router"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faRobot, faXmark } from "@fortawesome/free-solid-svg-icons"
import {
    agentsServerOrigin,
    parseEmbedMessage,
    workItemFromAdminPath,
} from "./agentDrawerBridge.js"

/**
 * A right-hand drawer with the OWID agents server's chat (its /embed page in an iframe).
 * It sits outside the routes, so a conversation keeps running across admin pages. The
 * drawer tells the embed which chart, multi-dim or gdoc is open, and answers the agent's
 * get_active_context tool. Messages go to, and are accepted from, the agents server's
 * origin and this drawer's own iframe only.
 */
export function AgentDrawer({ serverUrl }: { serverUrl: string }) {
    const origin = useMemo(() => agentsServerOrigin(serverUrl), [serverUrl])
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

    const [count, setCount] = useState(0)

    const workItem = useMemo(
        () => workItemFromAdminPath(location.pathname),
        [location.pathname]
    )

    const post = useCallback(
        (message: unknown) => {
            const target = iframeRef.current?.contentWindow
            if (target && origin) target.postMessage(message, origin)
        },
        [origin]
    )

    const activeContext = useCallback(
        () => ({
            route: location.pathname,
            workItem: workItem
                ? {
                      ...workItem,
                      title: document.title.replace(/ - owid-admin$/, ""),
                  }
                : null,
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
        if (!origin) return
        const onMessage = (event: MessageEvent) => {
            const msg = parseEmbedMessage(event, {
                origin,
                source: iframeRef.current?.contentWindow ?? null,
            })
            if (!msg) return
            if (msg.type === "owid-agents:ready") setReady(true)
            else if (msg.type === "owid-agents:conversation-count")
                setCount(msg.count)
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
    }, [origin, post, activeContext])

    if (!origin) return null

    const toggle = () => {
        setMounted(true)
        setOpen((o) => !o)
    }

    return (
        <>
            <button
                type="button"
                className="AgentDrawerToggle"
                onClick={toggle}
                title={open ? "Close the agent" : "Ask the OWID agent"}
            >
                <FontAwesomeIcon icon={open ? faXmark : faRobot} />
                {!open && count > 0 && (
                    <span className="AgentDrawerToggle__count">{count}</span>
                )}
            </button>
            {mounted && (
                <aside
                    className="AgentDrawer"
                    hidden={!open}
                    aria-label="OWID agent"
                >
                    {timedOut && !ready && (
                        <div role="status" style={{ padding: 16 }}>
                            The agent hasn't connected.{" "}
                            <a href={origin} target="_blank" rel="noreferrer">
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
                        </div>
                    )}
                    <iframe
                        key={attempt}
                        ref={iframeRef}
                        title="OWID agent"
                        src={`${origin}/embed?surface=admin&tools=get_active_context`}
                        allow="clipboard-write"
                    />
                </aside>
            )}
        </>
    )
}
