import { defineConfig, devices } from "@playwright/test"
import { BAKED_BASE_URL, ENV } from "./settings/clientSettings.mts"

const wikipediaArchiveDir =
    ENV === "development"
        ? "wikipedia-archive"
        : "/home/owid/live-data/wikipedia-archive"

export default defineConfig({
    testDir: "./playwright",
    testIgnore: "standalone/**",
    reporter: ENV === "development" ? [["line"]] : [["dot"]],
    // A staging server serves the whole site from one wrangler dev process, so a
    // request for a CSS or JS file waits behind any chart thumbnail it's rendering
    // (several seconds each), and the parallel workers' first page loads all ask
    // for thumbnails at once. Waits of over 5 s (Playwright's default assertion
    // timeout) for the render-blocking stylesheet happen early in a run, and a
    // page has no DOM to assert on until it arrives.
    timeout: 60_000,
    expect: { timeout: 15_000 },
    use: {
        baseURL: `${BAKED_BASE_URL}${ENV !== "development" ? ".tail6e23.ts.net" : ""}`,
    },
    webServer: [
        {
            command: `http-server ${wikipediaArchiveDir} -p 8765 -c-1 --silent`,
            port: 8765,
            reuseExistingServer: true,
        },
    ],
    projects: [
        {
            name: "chromium",
            // use chromium new headless mode https://playwright.dev/docs/browsers#chromium-new-headless-mode
            use: { ...devices["Desktop Chrome"], channel: "chromium" },
        },
    ],
})
