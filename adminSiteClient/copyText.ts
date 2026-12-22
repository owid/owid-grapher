import { message } from "antd"
import { copyToClipboard, hasClipboardWriteApi } from "@ourworldindata/utils"

/** Copy plain text, optionally linking it when pasted into rich text. */
export async function copyText(
    text: string,
    what: string,
    href?: string
): Promise<void> {
    const copied = href
        ? await copyLink(text, href)
        : await copyToClipboard(text)
    if (copied) void message.success(`Copied ${what}`)
    else void message.error("Couldn't copy to the clipboard")
}

/** A bare link, so it pastes into docs and chats as a link in their own style */
function linkHtml(text: string, href: string): string {
    const link = document.createElement("a")
    link.href = href
    link.textContent = text
    return link.outerHTML
}

/**
 * Copies text that pastes as a link wherever rich text is accepted. The
 * clipboard API needs HTTPS or localhost, so on staging servers (plain HTTP)
 * this falls back to the older copy command, as `copyToClipboard` does.
 */
async function copyLink(text: string, href: string): Promise<boolean> {
    const html = linkHtml(text, href)
    if (hasClipboardWriteApi()) {
        try {
            await navigator.clipboard.write([
                new ClipboardItem({
                    "text/plain": new Blob([text], { type: "text/plain" }),
                    "text/html": new Blob([html], { type: "text/html" }),
                }),
            ])
            return true
        } catch {
            // Try the fallback
        }
    }
    const setData = (event: ClipboardEvent): void => {
        event.clipboardData?.setData("text/plain", text)
        event.clipboardData?.setData("text/html", html)
        event.preventDefault()
    }
    document.addEventListener("copy", setData)
    try {
        // oxlint-disable-next-line typescript/no-deprecated -- only where the clipboard API isn't available
        return document.execCommand("copy")
    } catch {
        return false
    } finally {
        document.removeEventListener("copy", setData)
    }
}
