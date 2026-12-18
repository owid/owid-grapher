import { describe, expect, it } from "vitest"
import {
    EmailNotificationsPreferences,
    MAILCHIMP_ARTICLES_INTEREST_ID,
    MAILCHIMP_DATA_INSIGHTS_INTEREST_ID,
} from "@ourworldindata/types"
import { getMailchimpRssInterestsCoveredBy } from "./mailchimp.js"

// A Mailchimp RSS newsletter is turned off when the address's email
// notifications deliver everything it sends, so the address doesn't get the
// same content twice. The newsletters send every topic.

const allTopics = (
    contentTypes: EmailNotificationsPreferences["contentTypes"]
): EmailNotificationsPreferences => ({
    topicTags: [],
    contentTypes,
    frequency: "weekly",
})

describe(getMailchimpRssInterestsCoveredBy, () => {
    it("covers the newsletter of each content type on all topics", () => {
        expect(
            getMailchimpRssInterestsCoveredBy(
                allTopics(["data-insight", "article", "data-update"])
            )
        ).toEqual([
            MAILCHIMP_DATA_INSIGHTS_INTEREST_ID,
            MAILCHIMP_ARTICLES_INTEREST_ID,
        ])
        expect(
            getMailchimpRssInterestsCoveredBy(allTopics(["data-insight"]))
        ).toEqual([MAILCHIMP_DATA_INSIGHTS_INTEREST_ID])
    })

    it("covers nothing for content types without a newsletter", () => {
        expect(
            getMailchimpRssInterestsCoveredBy(
                allTopics(["data-update", "announcement"])
            )
        ).toEqual([])
    })

    it("covers nothing when limited to some topics", () => {
        // Turning the newsletter off would drop the other topics.
        expect(
            getMailchimpRssInterestsCoveredBy({
                ...allTopics(["data-insight", "article"]),
                topicTags: ["Energy and Environment"],
            })
        ).toEqual([])
    })
})
