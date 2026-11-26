/**
 * @vitest-environment happy-dom
 */

import fs from "fs"
import path from "path"
import { beforeEach, describe, expect, it } from "vitest"
import { DATA_PERSPECTIVES_ARMS } from "@ourworldindata/utils"
import {
    armOpensOnLead,
    armShowsPanel,
    DATA_PERSPECTIVES_ARM_CLASS_PREFIX,
    getPreviewScript,
    readArm,
    readLayout,
    readNextStepDesign,
    readPreviewParams,
    readThumbnailDesign,
} from "./perspectivesArm.js"

const armClass = (arm: string): string =>
    `${DATA_PERSPECTIVES_ARM_CLASS_PREFIX}${arm}`

function runPreviewScript(search: string): void {
    window.history.replaceState(null, "", `/grapher/some-chart${search}`)
    // The script is plain JavaScript meant for an inline <script>
    new Function(getPreviewScript())()
}

beforeEach(() => {
    document.body.className = "DataPage"
    for (const attribute of [
        "data-perspectives-layout",
        "data-perspectives-next-step",
        "data-perspectives-thumbnails",
        "data-perspectives-preview",
    ])
        document.body.removeAttribute(attribute)
    window.sessionStorage.clear()
})

describe("arms", () => {
    it("knows which arms show the panel and which open on the lead", () => {
        const { control, panel, leadDefault, panelLeadDefault } =
            DATA_PERSPECTIVES_ARMS
        expect(
            [control, panel, leadDefault, panelLeadDefault].map(armShowsPanel)
        ).toEqual([false, true, false, true])
        expect(
            [control, panel, leadDefault, panelLeadDefault].map(armOpensOnLead)
        ).toEqual([false, false, true, true])
        expect(armShowsPanel(undefined)).toBe(false)
        expect(armOpensOnLead(undefined)).toBe(false)
    })

    it("reads the arm from the class the middleware puts on <body>", () => {
        expect(readArm()).toBeUndefined()
        document.body.classList.add(armClass("panel-lead-default"))
        expect(readArm()).toBe("panel-lead-default")
    })

    it("ignores an arm it doesn't know", () => {
        document.body.classList.add(armClass("something-else"))
        expect(readArm()).toBeUndefined()
    })

    // The stylesheet can't import the experiment id, so it spells the
    // classes out. This fails if the id or an arm is renamed without it.
    it("matches the classes the stylesheet shows the panel for", () => {
        const scss = fs.readFileSync(
            path.join(__dirname, "DataPerspectives.scss"),
            "utf8"
        )
        for (const arm of Object.values(DATA_PERSPECTIVES_ARMS)) {
            expect(scss.includes(`body.${armClass(arm)} `)).toBe(
                armShowsPanel(arm)
            )
        }
    })
})

describe("preview script", () => {
    it("does nothing without preview parameters", () => {
        runPreviewScript("")
        expect(document.body.className).toBe("DataPage")
        expect(readLayout()).toBe("sidebar")
        expect(readNextStepDesign()).toBe("in-dp")
        expect(readThumbnailDesign()).toBe("side")
    })

    it("sets the arm, replacing one the middleware assigned", () => {
        document.body.classList.add(armClass("control"))
        runPreviewScript("?perspectivesArm=panel")
        expect(document.body.className).toBe(`DataPage ${armClass("panel")}`)
        expect(readArm()).toBe("panel")
    })

    it("sets the layout, next-step and thumbnail designs", () => {
        runPreviewScript(
            "?perspectivesLayout=strip&perspectivesNextStep=below-chart&perspectivesThumbnails=stacked"
        )
        expect(readLayout()).toBe("strip")
        expect(readNextStepDesign()).toBe("below-chart")
        expect(readThumbnailDesign()).toBe("stacked")
    })

    it("records the choices in force, wherever they came from", () => {
        runPreviewScript("?perspectivesArm=panel")
        runPreviewScript(
            "?perspectivesThumbnails=stacked&perspectivesLayout=sidebar&utm_source=x"
        )
        expect(Object.fromEntries(readPreviewParams())).toEqual({
            perspectivesArm: "panel",
            perspectivesThumbnails: "stacked",
        })
    })

    it("ignores a design it doesn't know", () => {
        runPreviewScript("?perspectivesNextStep=fireworks")
        expect(readNextStepDesign()).toBe("in-dp")
    })

    it("remembers a choice once the parameter is gone from the URL", () => {
        runPreviewScript("?perspectivesArm=lead-default")
        document.body.className = "DataPage"
        runPreviewScript("")
        expect(readArm()).toBe("lead-default")
    })

    it("forgets the choice when given an unknown value", () => {
        runPreviewScript("?perspectivesArm=panel")
        document.body.className = `DataPage ${armClass("control")}`
        runPreviewScript("?perspectivesArm=off")
        expect(readArm()).toBe("control")
        document.body.className = "DataPage"
        runPreviewScript("")
        expect(readArm()).toBeUndefined()
    })
})
