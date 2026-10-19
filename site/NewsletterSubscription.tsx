import { useState } from "react"
import * as React from "react"
import cx from "clsx"
import { faTimes, faEnvelopeOpenText } from "@fortawesome/free-solid-svg-icons"
import { SiteAnalytics } from "./SiteAnalytics.js"
import { TextInput } from "@ourworldindata/components"
import {
    FEATURE_FLAGS,
    Features,
    IS_ARCHIVE,
} from "../settings/clientSettings.mjs"
import {
    LATEST_DATA_INSIGHTS_NEWSLETTER_PATH,
    LATEST_OWID_BRIEF_PATH,
    NewsletterSubscriptionContext,
} from "./newsletter.js"
import { NewsletterIcon } from "./gdocs/components/NewsletterIcon.js"
import { SiteToolsButton } from "./SiteToolsButton.js"
import {
    MAILCHIMP_NEWSLETTER_GROUP_ID,
    MAILCHIMP_NEWSLETTER_SIGNUP_FORM_ACTION,
    MAILCHIMP_OWID_BRIEF_GROUP_VALUE,
    MAILCHIMP_SIGNUP_HONEYPOT_NAME,
    makeMailchimpNewsletterGroupInputName,
} from "./Newsletter/mailchimpSignup.js"
import { NewsletterSignupForm } from "./Newsletter/NewsletterSignupForm.js"
import { PROD_URL } from "./SiteConstants.js"

const analytics = new SiteAnalytics()

const isEmailNotificationsEnabled = FEATURE_FLAGS.includes(
    Features.EmailNotifications
)

// The latest-edition redirects are Cloudflare functions, which don't run on
// the archive
const LATEST_EDITION_BASE_URL = IS_ARCHIVE ? PROD_URL : ""

const LatestEditionLink = ({ path }: { path: string }) => (
    <>
        {" "}
        <span className="newsletter-subscription-form__latest">
            <a
                href={`${LATEST_EDITION_BASE_URL}${path}`}
                data-track-note="newsletter_latest_edition"
            >
                Read the latest
            </a>{" "}
            →
        </span>
    </>
)

export const NewsletterSignup = ({
    context,
    className,
    showSubheading,
    children,
}: {
    context: NewsletterSubscriptionContext
    className?: string
    showSubheading?: boolean
    children?: React.ReactNode
}) => (
    <div
        className={cx(
            isEmailNotificationsEnabled && "newsletter-signup-panel",
            className
        )}
    >
        <NewsletterSubscriptionHeader showSubheading={showSubheading} />
        {isEmailNotificationsEnabled ? (
            <NewsletterSignupForm context={context} />
        ) : (
            <MailchimpSubscriptionForm context={context} />
        )}
        {children}
    </div>
)

export const NewsletterSubscription = ({
    context,
}: {
    context:
        | NewsletterSubscriptionContext.Homepage
        | NewsletterSubscriptionContext.Floating
}) => {
    const [isOpen, setIsOpen] = useState(false)

    const subscribeText = "Subscribe"

    return (
        <div className={`newsletter-subscription${isOpen ? " active" : ""}`}>
            {isOpen && (
                <>
                    <div
                        className="overlay"
                        onClick={() => {
                            setIsOpen(false)
                        }}
                    />
                    <div className="box">
                        <NewsletterSignup context={context} />
                    </div>
                </>
            )}
            {isOpen ? (
                <SiteToolsButton
                    icon={faTimes}
                    label="Close subscription form"
                    tooltip={false}
                    onClick={() => setIsOpen(false)}
                />
            ) : (
                <SiteToolsButton
                    icon={faEnvelopeOpenText}
                    label={subscribeText}
                    dataTrackNote="dialog_open_newsletter"
                    onClick={() => setIsOpen(true)}
                />
            )}
        </div>
    )
}

export const NewsletterSubscriptionHeader = ({
    showSubheading = false,
}: {
    showSubheading?: boolean
}) => {
    return (
        <div className="newsletter-subscription-header">
            <NewsletterIcon className="newsletter-subscription-header__icon" />
            <h4 className="newsletter-subscription-header__heading h3-bold">
                Subscribe to our newsletters
            </h4>
            {showSubheading && (
                <span className="newsletter-subscription-header__subheading">
                    Receive our latest work by email
                </span>
            )}
        </div>
    )
}

/** The pre-email-notifications form, posting straight to Mailchimp. */
export const MailchimpSubscriptionForm = ({
    context,
    className = "",
}: {
    context: NewsletterSubscriptionContext
    className?: string
}) => {
    const DATA_INSIGHTS = "16"
    const BIWEEKLY = MAILCHIMP_OWID_BRIEF_GROUP_VALUE
    const idDataInsights = `mce-group[${MAILCHIMP_NEWSLETTER_GROUP_ID}]-${MAILCHIMP_NEWSLETTER_GROUP_ID}-0${context ? "-" + context : ""}`
    const idBiweekly = `mce-group[${MAILCHIMP_NEWSLETTER_GROUP_ID}]-${MAILCHIMP_NEWSLETTER_GROUP_ID}-1${context ? "-" + context : ""}`

    const [frequencies, setFrequencies] = useState([DATA_INSIGHTS, BIWEEKLY])
    const isSubmittable = frequencies.length !== 0

    const updateFrequencies = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            setFrequencies([e.target.value, ...frequencies])
        } else {
            setFrequencies(
                frequencies.filter((frequency) => frequency !== e.target.value)
            )
        }
    }

    return (
        <form
            className={cx("newsletter-subscription-form", className)}
            action={MAILCHIMP_NEWSLETTER_SIGNUP_FORM_ACTION}
            method="post"
            id="mc-embedded-subscribe-banner"
            name="mc-embedded-subscribe-banner"
            onSubmit={() =>
                analytics.logSiteFormSubmit(
                    "newsletter-subscribe",
                    `Subscribe [${context ?? "other-contexts"}]`
                )
            }
        >
            <img
                alt=""
                className="newsletter-subscription-form__checkbox-image"
                src="/images/biweekly-newsletter.webp"
                width={1200}
                height={630}
            />
            <div className="newsletter-subscription-form__checkbox">
                <input
                    type="checkbox"
                    value={BIWEEKLY}
                    name={makeMailchimpNewsletterGroupInputName(BIWEEKLY)}
                    id={idBiweekly}
                    checked={frequencies.includes(BIWEEKLY)}
                    onChange={updateFrequencies}
                />
                <label htmlFor={idBiweekly}>
                    <span className="newsletter-subscription-form__label-title">
                        The OWID Brief
                    </span>{" "}
                    <span className="newsletter-subscription-form__label-frequency note-12-medium">
                        Twice a month
                    </span>
                    <div className="newsletter-subscription-form__label-text">
                        Stay up to date with our latest work plus curated
                        highlights from across Our World in Data, twice a month.
                        <LatestEditionLink path={LATEST_OWID_BRIEF_PATH} />
                    </div>
                </label>
                <span className="newsletter-subscription-form__example-link note-12-medium">
                    <a
                        href={`${LATEST_EDITION_BASE_URL}${LATEST_OWID_BRIEF_PATH}`}
                        data-track-note="newsletter_latest_edition"
                    >
                        Read the latest OWID Brief
                    </a>{" "}
                    →
                </span>
            </div>
            <img
                alt=""
                className="newsletter-subscription-form__checkbox-image"
                src="/images/data-insights.webp"
                width={1200}
                height={630}
            />
            <div className="newsletter-subscription-form__checkbox">
                <input
                    type="checkbox"
                    value={DATA_INSIGHTS}
                    name={makeMailchimpNewsletterGroupInputName(DATA_INSIGHTS)}
                    id={idDataInsights}
                    checked={frequencies.includes(DATA_INSIGHTS)}
                    onChange={updateFrequencies}
                />
                <label htmlFor={idDataInsights}>
                    <span className="newsletter-subscription-form__label-title">
                        Data Insights
                    </span>{" "}
                    <span className="newsletter-subscription-form__label-frequency note-12-medium">
                        Every few days
                    </span>
                    <div className="newsletter-subscription-form__label-text">
                        Receive our bite-sized insights on how the world is
                        changing, every few days.
                        <LatestEditionLink
                            path={LATEST_DATA_INSIGHTS_NEWSLETTER_PATH}
                        />
                    </div>
                </label>
                <span className="newsletter-subscription-form__example-link note-12-medium">
                    <a
                        href={`${LATEST_EDITION_BASE_URL}${LATEST_DATA_INSIGHTS_NEWSLETTER_PATH}`}
                        data-track-note="newsletter_latest_edition"
                    >
                        Read the latest Data Insight
                    </a>{" "}
                    →
                </span>
            </div>
            {frequencies.length === 0 && (
                <div className="newsletter-subscription-form__alert">
                    Please select at least one option.
                </div>
            )}
            <div className="newsletter-subscription-form__email-submit">
                <TextInput
                    placeholder="Your email address"
                    type="email"
                    className="newsletter-subscription-form__email sentry-mask"
                    name="EMAIL"
                    required={true}
                />
                <button
                    aria-label="Subscribe to newsletter"
                    disabled={!isSubmittable}
                    onClick={() =>
                        analytics.logSiteClick(
                            "newsletter-subscribe",
                            `Subscribe [${context ?? "other-contexts"}]`
                        )
                    }
                    className="newsletter-subscription-form__submit"
                >
                    Subscribe
                </button>
            </div>
            {/* This hidden field should not be the last element in the form as long as we use the row-gap mixin
            to space elements vertically. When placed as the last element of the form, this hidden element becomes
            the target of the :last-child selector of the row-gap mixin, when it should be applied to the last visible
            element instead */}
            <input
                type="hidden"
                name={MAILCHIMP_SIGNUP_HONEYPOT_NAME}
                tabIndex={-1}
            />
            <div className="newsletter-subscription-form__privacy-notice">
                By subscribing you are agreeing to the terms of our{" "}
                <a href="/privacy-policy">privacy policy</a>.
            </div>
        </form>
    )
}
