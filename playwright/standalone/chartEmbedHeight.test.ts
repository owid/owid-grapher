import { expect, test } from "@playwright/test"
import { compile } from "sass"

test("widest chart frames reserve one row of multi-dim controls before loading and in archives", async ({
    page,
}) => {
    const { css } = compile("site/owid.scss", {
        loadPaths: ["node_modules"],
        silenceDeprecations: ["import"],
    })
    await page.setContent(`
        <div class="article-block__chart--widest span-cols-12">
            <div class="owid-chart-frame owid-chart-frame--multi-dim-with-controls">
                <div class="multi-dim-embed">
                    <div class="multi-dim-container">
                        <div class="multi-dim-embed-header">
                            <div class="md-embed-settings">
                                <div class="md-controls">
                                    <div class="md-settings__control md-settings__dropdown">
                                        <div class="md-settings__control-label"><label class="h6-black-caps">Metric</label></div>
                                        <span class="md-settings__dropdown-toggle-wrapper">
                                            <button class="md-settings__dropdown-toggle">Total</button>
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="multi-dim-grapher-container"></div>
                    </div>
                </div>
            </div>
        </div>
        <div class="article-block__chart--widest span-cols-12">
            <iframe class="owid-chart-frame owid-chart-frame--multi-dim-with-controls"></iframe>
        </div>
        <div class="article-block__chart--widest span-cols-6">
            <div class="owid-chart-frame"></div>
        </div>
    `)
    await page.addStyleTag({ content: css })

    for (const [width, height] of [
        [1280, 575],
        [1281, 680],
    ]) {
        await page.setViewportSize({ width, height: 900 })
        const chart = page.locator(".multi-dim-grapher-container")
        await expect(chart).toHaveCSS("height", `${height}px`)
        await expect(
            page.locator(".span-cols-6 > .owid-chart-frame")
        ).toHaveCSS("height", "575px")

        // Measure the loaded content independently of the frame's min-height.
        const loadedHeight = await page
            .locator(".multi-dim-container")
            .evaluate((element) => element.getBoundingClientRect().height)
        await expect(
            page.locator("div.owid-chart-frame--multi-dim-with-controls")
        ).toHaveCSS("min-height", `${loadedHeight}px`)
        const iframe = page.locator("iframe")
        await expect(iframe).toHaveCSS("height", `${loadedHeight}px`)
        await expect(iframe).toHaveCSS("margin-bottom", "0px")
    }
})
