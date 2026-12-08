/**
 * The admin side of the postMessage bridge to the OWID agents server's /embed page
 * (owid-agents-server, packages/web/src/EmbedApp.tsx and the protocol package's
 * "Embed postMessage Protocol"). Kept free of React so it is easy to test.
 */

export type AgentWorkItemKind = "gdoc" | "chart" | "multi-dim" | "pr"

export interface AgentWorkItem {
    kind: AgentWorkItemKind
    externalId: string
    title?: string
    url?: string
}

/** The work item an admin page is about, from its path below /admin. */
export function workItemFromAdminPath(pathname: string): AgentWorkItem | null {
    const path = pathname.replace(/^\/admin(?=\/)/, "")
    const chart = /^\/charts\/(\d+)\/edit\b/.exec(path)
    if (chart) return { kind: "chart", externalId: chart[1] }
    const multiDim = /^\/multi-dims\/([^/]+)\/?$/.exec(path)
    if (multiDim)
        return {
            kind: "multi-dim",
            externalId: decodeURIComponent(multiDim[1]),
        }
    const gdoc = /^\/gdocs\/([^/]+)\/(preview|coverage)\b/.exec(path)
    if (gdoc) return { kind: "gdoc", externalId: gdoc[1] }
    return null
}

export type EmbedMessage =
    | { type: "owid-agents:ready" }
    | {
          type: "owid-agents:client-tool-call"
          callId: string
          toolName: string
          args?: Record<string, unknown>
      }
    | {
          type: "owid-agents:conversation-count"
          workItem: AgentWorkItem
          count: number
      }
    | { type: "owid-agents:reload-object"; workItem: AgentWorkItem }

/**
 * Parses a message from the embed, or returns undefined for anything else: other origins,
 * other windows, unknown shapes. Only the agents server's origin and the drawer's own
 * iframe are trusted.
 */
export function parseEmbedMessage(
    event: Pick<MessageEvent, "origin" | "source" | "data">,
    expected: { origin: string; source: MessageEventSource | null }
): EmbedMessage | undefined {
    if (event.origin !== expected.origin) return undefined
    if (!expected.source || event.source !== expected.source) return undefined
    const data = event.data as { type?: unknown } | null
    if (!data || typeof data !== "object" || typeof data.type !== "string")
        return undefined
    switch (data.type) {
        case "owid-agents:ready":
        case "owid-agents:conversation-count":
        case "owid-agents:reload-object":
            return data as EmbedMessage
        case "owid-agents:client-tool-call": {
            const call = data as { callId?: unknown; toolName?: unknown }
            if (
                typeof call.callId !== "string" ||
                typeof call.toolName !== "string"
            )
                return undefined
            return data as EmbedMessage
        }
        default:
            return undefined
    }
}

/** The origin of the agents server URL, or undefined when it is not a valid http(s) URL. */
export function agentsServerOrigin(serverUrl: string): string | undefined {
    try {
        const url = new URL(serverUrl)
        return url.protocol === "https:" || url.protocol === "http:"
            ? url.origin
            : undefined
    } catch {
        return undefined
    }
}
