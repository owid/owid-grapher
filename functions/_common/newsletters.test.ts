import { describe, expect, it } from "vitest"
import { findLatestOwidBriefUrl } from "./newsletters.js"

// Trimmed from the real archive page: newest first, with non-Brief sends mixed
// in, and HTML-escaped titles and links.
const ARCHIVE_HTML = `<div class="display_archive">
<li class="campaign">17/10/2026 - <a href="http://eepurl.com/MwOfSeYHHM" title="Data Insight: How many people in the world identify with a particular religion?" target="_blank">Data Insight: How many people in the world identify with a particular religion?</a></li><li class="campaign">16/10/2026 - <a href="http://eepurl.com/RBCvlR1O7T" title="The OWID Brief: Wildlife populations, climate change &amp; malaria, oil production, and more." target="_blank">The OWID Brief: Wildlife populations, climate change &amp; malaria, oil production, and more.</a></li><li class="campaign">05/10/2026 - <a href="http://eepurl.com/BEihFD2YI-/" title="What impact will climate change have on malaria?" target="_blank">What impact will climate change have on malaria?</a></li><li class="campaign">02/10/2026 - <a href="http://eepurl.com/KzzrkYw1go" title="The OWID Brief: US immigration, deforestation, foreign aid, and more." target="_blank">The OWID Brief: US immigration, deforestation, foreign aid, and more.</a></li></div>`

describe(findLatestOwidBriefUrl, () => {
    it("returns the newest OWID Brief edition, over https", () => {
        expect(findLatestOwidBriefUrl(ARCHIVE_HTML)).toBe(
            "https://eepurl.com/RBCvlR1O7T"
        )
    })

    it("returns undefined when no OWID Brief edition is listed", () => {
        expect(findLatestOwidBriefUrl("<html></html>")).toBeUndefined()
    })

    it("ignores non-http(s) or malformed hrefs", () => {
        const badHref = `<li class="campaign">17/10/2026 - <a href="javascript:alert(1)" title="The OWID Brief: test" target="_blank">The OWID Brief: test</a></li>`
        expect(findLatestOwidBriefUrl(badHref)).toBeUndefined()
    })
})
