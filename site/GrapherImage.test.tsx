/**
 * @vitest-environment happy-dom
 */

import { expect, it } from "vitest"
import { render } from "@testing-library/react"
import { GRAPHER_DYNAMIC_THUMBNAIL_URL } from "../settings/clientSettings.mjs"
import GrapherImage from "./GrapherImage.js"

const getImgSrc = (container: HTMLElement) =>
    container.querySelector("img")?.getAttribute("src")

it("builds the thumbnail url from a slug", () => {
    const { container } = render(
        <GrapherImage slug="life-expectancy" alt="Life expectancy" />
    )

    expect(getImgSrc(container)).toBe(
        `${GRAPHER_DYNAMIC_THUMBNAIL_URL}/life-expectancy.png`
    )
    expect(container.querySelector("img")?.getAttribute("alt")).toBe(
        "Life expectancy"
    )
})

it("appends the query string to the thumbnail url", () => {
    const { container } = render(
        <GrapherImage slug="life-expectancy" queryString="?time=2020" />
    )

    expect(getImgSrc(container)).toBe(
        `${GRAPHER_DYNAMIC_THUMBNAIL_URL}/life-expectancy.png?time=2020`
    )
})

it("takes the slug and query string from a chart url", () => {
    const { container } = render(
        <GrapherImage url="https://ourworldindata.org/grapher/life-expectancy?time=2020" />
    )

    expect(getImgSrc(container)).toBe(
        `${GRAPHER_DYNAMIC_THUMBNAIL_URL}/life-expectancy.png?time=2020`
    )
})
