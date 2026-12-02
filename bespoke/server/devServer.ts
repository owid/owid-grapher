/* eslint-disable no-console */

/**
 * Bespoke dev server — a reverse proxy that lazily starts a Vite dev server
 * for each project under bespoke/projects/ on first request.
 *
 * Requests to /<project>/* are routed to the corresponding Vite instance.
 * WebSocket upgrades (for Vite HMR) are proxied at the TCP level.
 * Visiting / lists all available projects, /__all stacks every project's demo page.
 *
 * Usage:  npx tsx devServer.ts
 * Port:   BESPOKE_PORT (from the env or .env), defaults to 8089; PORT still works as a fallback
 *
 * NOTE that this file has been fully written by Claude Code, and is therefore not very understandable.
 */

import http from "node:http"
import net from "node:net"
import { execSync, spawn, type ChildProcess } from "node:child_process"
import path from "node:path"
import fs from "node:fs"
import util from "node:util"

// The demo pages mount a component the way an article does, so they need the same feed root the
// site would pass it. Importing the setting (rather than reading process.env) also loads the
// repo's .env, which is what gives a staging server's demo pages that environment's own feed.
import { escapeJSONStringForInlineScript } from "@ourworldindata/utils"

import {
    BESPOKE_DATA_URL,
    BESPOKE_PORT,
} from "../../settings/clientSettings.mjs"

const dirname = import.meta.dirname
// PORT is the older override; BESPOKE_PORT wins, since it's what the rest of the dev setup reads
const PORT =
    !process.env.BESPOKE_PORT && process.env.PORT
        ? parseInt(process.env.PORT, 10)
        : BESPOKE_PORT
const PROJECTS_DIR = path.resolve(dirname, "..", "projects")
// Where the internal Vite servers listen and where this server proxies to.
// Every request reaches them through this server, so they stay on loopback.
// Not os.hostname(): on a staging server that name resolves to different
// addresses over time (Tailscale IP, then the container's IPv6), so a Vite
// server bound to the first stopped being reachable by the second ("Bad
// gateway"). Not "localhost" either, which may resolve to ::1 or 127.0.0.1.
const hostname = "127.0.0.1"
const BUILD_MODE = process.argv.includes("--build")

interface ViteServer {
    port: number
    process: ChildProcess
    ready: Promise<void>
}

interface ProjectServer extends ViteServer {
    entrypoints: Record<string, string> | null
}

// Map of project name -> running Vite server info
const servers = new Map<string, ProjectServer>()

// Shared Vite dev server for demo infrastructure (CSS, shared TS)
let bespokeInternalServer: ViteServer | null = null

// Bind to an ephemeral port and return it, so each Vite instance gets a unique port
function findFreePort(): Promise<number> {
    return new Promise((resolve, reject) => {
        const srv = net.createServer()
        srv.listen(0, () => {
            const addr = srv.address() as net.AddressInfo
            srv.close(() => resolve(addr.port))
        })
        srv.on("error", reject)
    })
}

function isValidProjectName(name: string): boolean {
    return /^[a-zA-Z0-9_-]+$/.test(name)
}

function isProject(name: string): boolean {
    return (
        isValidProjectName(name) &&
        fs.existsSync(path.join(PROJECTS_DIR, name, "vite.config.ts"))
    )
}

/**
 * Returns the shared Vite dev server for __bespoke internal assets
 * (demo CSS, shared TS helpers). Always runs in dev mode so it can
 * transform TypeScript on the fly, even when projects use preview mode.
 */
async function getOrStartBespokeInternalServer(): Promise<ViteServer> {
    if (bespokeInternalServer) {
        await bespokeInternalServer.ready
        return bespokeInternalServer
    }

    const port = await findFreePort()
    const bespokeDir = path.resolve(dirname, "..")

    let resolveReady: () => void
    const ready = new Promise<void>((r) => {
        resolveReady = r
    })

    console.log(
        `Starting internal Vite dev server for __bespoke on port ${port}...`
    )

    const proc = spawn(
        "npx",
        [
            "vite",
            "dev",
            "--host",
            hostname,
            "--port",
            String(port),
            "--base",
            "/__bespoke/",
        ],
        {
            cwd: bespokeDir,
            stdio: ["ignore", "pipe", "pipe"],
            env: { ...process.env, FORCE_COLOR: "1" },
        }
    )

    proc.stdout.on("data", (data: Buffer) => {
        const text = data.toString().trim()
        if (text) console.log(`[__bespoke stdout] ${text}`)

        const strippedText = util.stripVTControlCharacters(text)
        if (
            strippedText.includes("Local:") ||
            strippedText.includes("Network:") ||
            strippedText.includes("ready in")
        ) {
            resolveReady!()
        }
    })

    proc.stderr.on("data", (data: Buffer) => {
        const text = data.toString().trim()
        if (text) console.error(`[__bespoke stderr] ${text}`)
    })

    proc.on("exit", (code: number | null) => {
        console.log(`[__bespoke] Vite exited with code ${code}`)
        bespokeInternalServer = null
    })

    bespokeInternalServer = { port, process: proc, ready }
    await ready
    console.log(`[__bespoke] Ready`)
    return bespokeInternalServer
}

/**
 * Returns the running server for a project, starting one if needed.
 * Concurrent callers for the same project will share the same Promise,
 * so only one Vite process is ever spawned per project.
 */
async function getOrStartProject(name: string): Promise<ProjectServer | null> {
    if (servers.has(name)) {
        const existing = servers.get(name)!
        await existing.ready
        return existing
    }
    if (!isProject(name)) return null

    const entrypoints = getProjectEntrypoints(name)
    if (!entrypoints) {
        console.warn(
            `[${name}] Warning: missing "entrypoints" field in package.json. `
        )
    }

    const port = await findFreePort()
    const dir = path.join(PROJECTS_DIR, name)

    let resolveReady: () => void
    const ready = new Promise<void>((r) => {
        resolveReady = r
    })

    console.log(`Running yarn install in "${name}"...`)
    execSync("yarn install", { cwd: dir, stdio: "inherit" })

    if (BUILD_MODE) {
        console.log(`Building "${name}"...`)
        execSync("yarn build", { cwd: dir, stdio: "inherit" })
    }

    const mode = BUILD_MODE ? "preview" : "dev"
    console.log(
        `Starting Vite ${mode} for "${name}" (${dir}) on port ${port}...`
    )

    const proc = spawn(
        "npx",
        [
            "vite",
            mode,
            "--host",
            hostname,
            "--port",
            String(port),
            "--base",
            `/${name}/`,
        ],
        {
            cwd: dir,
            stdio: ["ignore", "pipe", "pipe"],
            env: { ...process.env, FORCE_COLOR: "1" },
        }
    )

    proc.stdout.on("data", (data: Buffer) => {
        const text = data.toString().trim()
        if (text) console.log(`[${name} stdout] ${text}`)

        const stippedText = util.stripVTControlCharacters(text)
        if (
            stippedText.includes("Local:") ||
            stippedText.includes("Network:") ||
            stippedText.includes("ready in")
        ) {
            console.log("ready stdout", text)
            resolveReady!()
        }
    })

    proc.stderr.on("data", (data: Buffer) => {
        const text = data.toString().trim()
        if (text) console.error(`[${name} stderr] ${text}`)
    })

    proc.on("exit", (code: number | null) => {
        console.log(`[${name}] Vite exited with code ${code}`)
        servers.delete(name)
    })

    // Store entry before awaiting so concurrent requests share the same Promise
    const entry: ProjectServer = { port, process: proc, ready, entrypoints }
    servers.set(name, entry)

    await ready
    console.log(`[${name}] Ready at http://localhost:${PORT}/${name}/`)
    return entry
}

// Buffer the full request body so it can be re-sent on retries
function collectBody(req: http.IncomingMessage): Promise<Buffer> {
    return new Promise((resolve) => {
        const chunks: Buffer[] = []
        req.on("data", (chunk: Buffer) => chunks.push(chunk))
        req.on("end", () => resolve(Buffer.concat(chunks)))
    })
}

// Forward an HTTP request to the target Vite port, retrying on ECONNREFUSED
function sendProxy(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    targetPort: number,
    body: Buffer,
    retries: number
): void {
    const proxyReq = http.request(
        {
            hostname,
            port: targetPort,
            path: req.url,
            method: req.method,
            headers: {
                ...req.headers,

                // Override the Host header so Vite doesn't reject the request
                // when the original host (e.g. a staging server) isn't in allowedHosts
                host: `${hostname}:${targetPort}`,
                "content-length": String(body.length),
            },
        },
        (proxyRes: http.IncomingMessage) => {
            res.writeHead(proxyRes.statusCode!, proxyRes.headers)
            proxyRes.pipe(res)
        }
    )

    proxyReq.on("error", (err: NodeJS.ErrnoException) => {
        if (retries > 0 && err.code === "ECONNREFUSED") {
            setTimeout(
                () => sendProxy(req, res, targetPort, body, retries - 1),
                200
            )
        } else {
            res.writeHead(502, { "Content-Type": "text/plain" })
            res.end(`Bad gateway: ${err.message}`)
        }
    })

    proxyReq.end(body)
}

async function proxyRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    targetPort: number
): Promise<void> {
    const body = await collectBody(req)
    sendProxy(req, res, targetPort, body, 5)
}

// Proxy a WebSocket upgrade at the TCP level by replaying the raw HTTP headers
function proxyWebSocket(
    req: http.IncomingMessage,
    socket: net.Socket,
    head: Buffer,
    targetPort: number
): void {
    const target = net.createConnection(
        { port: targetPort, host: hostname },
        () => {
            let raw = `${req.method} ${req.url} HTTP/${req.httpVersion}\r\n`
            for (let i = 0; i < req.rawHeaders.length; i += 2) {
                raw += `${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`
            }
            raw += "\r\n"

            target.write(raw)
            if (head.length > 0) target.write(head)
            socket.pipe(target).pipe(socket)
        }
    )

    target.on("error", () => socket.destroy())
    socket.on("error", () => target.destroy())
}

// Serve the shared component demo page for /<project>/demo,
// with the project name substituted into the template
const demoTemplate = fs.readFileSync(
    path.join(dirname, "component-demo.html"),
    "utf-8"
)
const allDemosTemplate = fs.readFileSync(
    path.join(dirname, "all-demos.html"),
    "utf-8"
)

function serveDemoPage(
    projectName: string,
    res: http.ServerResponse,
    entrypoints: Record<string, string> | null
): void {
    const devOnlyGlobalCss = entrypoints?.["dev-only-global-css"]
        ? BUILD_MODE
            ? `<link rel="stylesheet" href="/__bespoke/projects/${projectName}/${entrypoints["dev-only-global-css"]}" />`
            : `<link rel="stylesheet" href="/${projectName}/${entrypoints["dev-only-global-css"]}" />`
        : ""
    const jsEntrypoint = BUILD_MODE
        ? "index.js"
        : (entrypoints?.js ?? "src/index.ts")
    const viteDevScripts = BUILD_MODE
        ? ""
        : `<script type="module">
            import { injectIntoGlobalHook } from "/${projectName}/@react-refresh"
            injectIntoGlobalHook(window)
            window.$RefreshReg$ = () => {}
            window.$RefreshSig$ = () => (type) => type
        </script>
        <script type="module" src="/${projectName}/@vite/client"></script>`
    const html = demoTemplate
        .replaceAll("{{PROJECT}}", projectName)
        .replaceAll("{{VITE_DEV_SCRIPTS}}", viteDevScripts)
        .replaceAll("{{ENTRYPOINT_JS}}", jsEntrypoint)
        .replaceAll("{{DEV_ONLY_GLOBAL_CSS}}", devOnlyGlobalCss)
        .replaceAll(
            "{{BESPOKE_DATA_URL}}",
            escapeJSONStringForInlineScript(BESPOKE_DATA_URL)
        )
    res.writeHead(200, { "Content-Type": "text/html" })
    res.end(html)
}

// Read the "entrypoints" field from a project's package.json,
// mapping e.g. { js: "src/index.ts" }
function getProjectEntrypoints(
    projectName: string
): Record<string, string> | null {
    const pkgPath = path.join(PROJECTS_DIR, projectName, "package.json")
    try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"))
        return pkg.entrypoints ?? null
    } catch {
        return null
    }
}

// Map well-known filenames to the entrypoints key they correspond to
const ENTRYPOINT_ALIASES: Record<string, string> = {
    "index.js": "js",
}

// If the request is for /<project>/index.js, serve a module that re-exports
// the actual source entrypoint so Vite can serve it. It imports Vite's client
// first, as the demo page does: in dev, Vite doesn't replace `define`d
// constants in the code but sets them as globals from @vite/env, which the
// client imports. Stylesheets import the client too, but only once the
// modules imported before them have run, so a page that imports the bundle
// directly (an article on the local site) would throw on the first constant
// used at the top of a module (e.g. vite-plugin-css-position's
// __VITE_CSS_POS_GLOBAL_VAR_NAME__).
function tryServeEntrypoint(
    projectName: string,
    pathname: string,
    res: http.ServerResponse,
    entrypoints: Record<string, string> | null
): boolean {
    const prefix = `/${projectName}/`
    if (!pathname.startsWith(prefix)) return false

    const tail = pathname.slice(prefix.length)
    const entrypointKey = ENTRYPOINT_ALIASES[tail]
    if (!entrypointKey) return false

    const entrypoint = entrypoints?.[entrypointKey]
    // An entrypoint that is itself index.js can't be wrapped (the module
    // would re-export itself), so Vite serves it as-is
    if (!entrypoint || entrypoint === tail) return false

    res.writeHead(200, {
        "Content-Type": "text/javascript",
        "Cache-Control": "no-store",
    })
    res.end(
        `import "/${projectName}/@vite/client"\n` +
            `export * from "/${projectName}/${entrypoint}"\n`
    )
    return true
}

// Extract the project name (first path segment) from a URL
function getProjectName(rawUrl: string): string | null {
    try {
        // Use a dummy base to reliably parse relative URLs
        const parsed = new URL(rawUrl, "http://localhost")
        const pathname = parsed.pathname || "/"
        const segments = pathname.split("/").filter(Boolean)
        const name = segments[0]
        if (!name) return null
        if (!isValidProjectName(name)) return null
        return name
    } catch {
        return null
    }
}

function listProjects(): string[] {
    return fs.readdirSync(PROJECTS_DIR).filter((d: string) => isProject(d))
}

function listProjectsPage(): string {
    const links = listProjects()
        .map((p: string) => `<li><a href="/${p}/demo">${p}</a></li>`)
        .join("\n")
    return `<!doctype html>
<html>
<head><title>Bespoke Dev Server</title></head>
<body>
  <h2>Bespoke Projects</h2>
  <ul>${links}</ul>
  <p><a href="/__all">View all demos on one page</a></p>
</body>
</html>`
}

// Serve a page that stacks every project's demo page in a lazily loaded
// iframe. Starts no Vite instance itself; each project boots when its own
// frame loads. "example" is left out: it's the starter template, not a viz.
function serveAllDemosPage(res: http.ServerResponse): void {
    const projects = listProjects().filter((p: string) => p !== "example")
    const html = allDemosTemplate.replaceAll(
        "{{PROJECTS_JSON}}",
        JSON.stringify(projects)
    )
    res.writeHead(200, { "Content-Type": "text/html" })
    res.end(html)
}

const CORS_HEADERS: Record<string, string> = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "*",
}

const server = http.createServer(
    async (req: http.IncomingMessage, res: http.ServerResponse) => {
        for (const [key, value] of Object.entries(CORS_HEADERS)) {
            res.setHeader(key, value)
        }

        if (req.method === "OPTIONS") {
            res.writeHead(204)
            res.end()
            return
        }

        const rawPathname = (req.url || "/").split("?")[0]

        // Proxy __bespoke internal assets to the shared Vite instance
        if (rawPathname.startsWith("/__bespoke/")) {
            const internal = await getOrStartBespokeInternalServer()
            await proxyRequest(req, res, internal.port)
            return
        }

        if (rawPathname === "/__all" || rawPathname === "/__all/") {
            serveAllDemosPage(res)
            return
        }

        const projectName = getProjectName(req.url || "/")

        if (!projectName) {
            res.writeHead(200, { "Content-Type": "text/html" })
            res.end(listProjectsPage())
            return
        }

        const project = await getOrStartProject(projectName)
        if (!project) {
            res.writeHead(404, { "Content-Type": "text/plain" })
            res.end(`Project "${projectName}" not found`)
            return
        }

        // In dev mode, serve /<project>/index.js as a module re-exporting the source
        // entrypoint (see tryServeEntrypoint).
        // In build mode, that file exists as-is in dist/.
        if (
            !BUILD_MODE &&
            tryServeEntrypoint(
                projectName,
                rawPathname,
                res,
                project.entrypoints
            )
        )
            return

        // Serve the shared demo page for /<project>/demo
        if (
            rawPathname === `/${projectName}/demo` ||
            rawPathname === `/${projectName}/demo/`
        ) {
            serveDemoPage(projectName, res, project.entrypoints)
            return
        }

        await proxyRequest(req, res, project.port)
    }
)

// Forward WebSocket upgrades to the right Vite instance (needed for HMR)
server.on(
    "upgrade",
    async (req: http.IncomingMessage, socket: net.Socket, head: Buffer) => {
        // WebSocket upgrades for __bespoke (HMR for the shared Vite instance)
        if ((req.url || "").startsWith("/__bespoke/")) {
            const internal = await getOrStartBespokeInternalServer()
            proxyWebSocket(req, socket, head, internal.port)
            return
        }

        const projectName = getProjectName(req.url || "/")
        if (!projectName) {
            socket.destroy()
            return
        }

        const project = await getOrStartProject(projectName)
        if (!project) {
            socket.destroy()
            return
        }

        proxyWebSocket(req, socket, head, project.port)
    }
)

// Graceful shutdown: kill all spawned Vite processes
function shutdown(): void {
    console.log("\nShutting down...")
    if (bespokeInternalServer) {
        console.log("Stopping __bespoke...")
        bespokeInternalServer.process.kill()
    }
    for (const [name, { process: proc }] of servers) {
        console.log(`Stopping ${name}...`)
        proc.kill()
    }
    process.exit(0)
}

process.on("SIGINT", shutdown)
process.on("SIGTERM", shutdown)

server.listen(PORT, () => {
    console.log(
        `Bespoke ${BUILD_MODE ? "preview" : "dev"} server running at http://localhost:${PORT}`
    )
    console.log(`Projects directory: ${PROJECTS_DIR}`)
})
