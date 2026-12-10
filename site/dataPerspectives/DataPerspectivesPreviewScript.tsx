import { ENV } from "../../settings/clientSettings.mjs"
import { getPreviewScript } from "./perspectivesArm.js"

/**
 * Lets staging and local dev show any arm of the data perspectives beta, and
 * the designs we are still comparing, through URL parameters such as
 * `?perspectivesArm=panel` (see PREVIEW_PARAMS). Rendered first thing in
 * <body>, so it runs before first paint. Not baked in production, where only
 * the experiments middleware decides the arm.
 */
export function DataPerspectivesPreviewScript() {
    if (ENV === "production") return null
    return <script dangerouslySetInnerHTML={{ __html: getPreviewScript() }} />
}
