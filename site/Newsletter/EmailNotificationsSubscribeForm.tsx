import { NewsletterSpamProtection } from "./NewsletterSpamProtection.js"
import { useNewsletterSpamProtection } from "./useNewsletterSpamProtection.js"
import { useEffect, useRef, useState } from "react"
import * as React from "react"
import { flushSync } from "react-dom"
import { useMutation } from "@tanstack/react-query"
import {
    EmailNotificationsSubscribeRequest,
    LatestUrlParam,
    TOPIC_AREA_NAMES,
} from "@ourworldindata/types"
import { getWindowUrl, setWindowUrl } from "@ourworldindata/utils"
import { Button, TextInput } from "@ourworldindata/components"
import { SiteAnalytics } from "../SiteAnalytics.js"
import { EmailNotificationsPreferenceFields } from "./EmailNotificationsPreferenceFields.js"
import { scrollAlertIntoView } from "./scrollAlertIntoView.js"
import {
    apiPost,
    getErrorMessage,
    throwIfApiError,
} from "./emailNotificationsApi.js"
import { topicAreasFromSearchParams } from "../search/searchUtils.js"
import { useNotificationPreferences } from "./useNotificationPreferences.js"
import { takeSubscribePrefill } from "./subscribePrefill.js"
import {
    FOLLOW_TOPICS_CADENCE,
    FOLLOW_TOPICS_DESCRIPTION,
    FOLLOW_TOPICS_TITLE,
    OWID_BRIEF_CADENCE,
    OWID_BRIEF_DESCRIPTION,
    OWID_BRIEF_TITLE,
    PrivacyNotice,
} from "./newsletterCopy.js"

import { NewsletterOption } from "./NewsletterOption.js"
import { LATEST_OWID_BRIEF_PATH } from "../newsletter.js"

const analytics = new SiteAnalytics()

export interface Subscription {
    email: string
    followTopics: boolean
    subscribeToOwidBrief: boolean
}

export const EmailNotificationsSubscribeForm = ({
    onSubscribed,
}: {
    onSubscribed: (subscription: Subscription) => void
}) => {
    const {
        ref: captchaRef,
        captchaToken,
        setCaptchaToken,
        resetCaptcha,
        spamProtectionFields,
    } = useNewsletterSpamProtection()
    const [email, setEmail] = useState("")
    const [subscribeToOwidBrief, setSubscribeToOwidBrief] = useState(true)
    const [followTopics, setFollowTopics] = useState(true)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)
    const alertRef = useRef<HTMLDivElement>(null)
    const preferences = useNotificationPreferences()
    const { setTopicTags } = preferences

    // Client-side and server errors share this path. The alert is rendered
    // synchronously so it can be scrolled to before the handler returns.
    const showError = (message: string) => {
        flushSync(() => setErrorMessage(message))
        scrollAlertIntoView(alertRef.current)
    }

    // The page is baked, so the URL and storage are only known after
    // hydration. The form isn't kept in sync with either afterwards, so both
    // are consumed once.
    useEffect(() => {
        const prefill = takeSubscribePrefill()
        if (prefill) {
            // oxlint-disable-next-line react/set-state-in-effect -- reads client-only sessionStorage after hydration
            setEmail(prefill.email)
            setSubscribeToOwidBrief(prefill.subscribeToOwidBrief)
            setFollowTopics(true)
        }

        const url = getWindowUrl()
        const topicAreas = topicAreasFromSearchParams(
            new URLSearchParams(url.queryStr),
            TOPIC_AREA_NAMES
        )
        if (!topicAreas.length) return
        setTopicTags(topicAreas)
        setWindowUrl(
            url.updateQueryParams({ [LatestUrlParam.TOPICS]: undefined })
        )
    }, [setTopicTags])

    const subscribe = useMutation({
        mutationFn: async (request: EmailNotificationsSubscribeRequest) => {
            const response = await apiPost("/subscribe", request)
            await throwIfApiError(response)
        },
        onError: (error) => {
            analytics.logNewsletterSubscribeError(
                "subscribe-page",
                getErrorMessage(error)
            )
            resetCaptcha()
        },
        retry: false,
        onSuccess: (_, request) => {
            analytics.logSiteFormSubmit(
                "newsletter-subscribe",
                "Subscribe [subscribe-page]"
            )
            onSubscribed({
                email: request.email,
                followTopics: request.notifications !== undefined,
                subscribeToOwidBrief: request.subscribeToOwidBrief,
            })
        },
    })

    const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (subscribe.isPending || !captchaToken) return
        setErrorMessage(null)
        preferences.resetValidation()

        const trimmedEmail = email.trim()
        if (!trimmedEmail) return showError("Please enter your email address.")
        if (!followTopics && !subscribeToOwidBrief)
            return showError("Please select at least one newsletter.")
        if (followTopics && !preferences.validate()) return

        subscribe.mutate(
            {
                ...spamProtectionFields(event.currentTarget),
                email: trimmedEmail,
                notifications: followTopics
                    ? preferences.forStorage()
                    : undefined,
                subscribeToOwidBrief,
            },
            { onError: (error) => showError(getErrorMessage(error)) }
        )
    }

    return (
        <form
            className="email-notifications-subscribe-form"
            onSubmit={handleSubmit}
        >
            <NewsletterOption
                id="email-notifications-owid-brief"
                imageSrc="/images/biweekly-newsletter.webp"
                title={OWID_BRIEF_TITLE}
                cadence={OWID_BRIEF_CADENCE}
                description={OWID_BRIEF_DESCRIPTION}
                latestEditionPath={LATEST_OWID_BRIEF_PATH}
                checked={subscribeToOwidBrief}
                onChange={() => setSubscribeToOwidBrief(!subscribeToOwidBrief)}
            />
            <hr className="newsletter-form__divider" />
            <NewsletterOption
                id="email-notifications-follow-topics"
                imageSrc="/images/data-insights.webp"
                title={FOLLOW_TOPICS_TITLE}
                cadence={FOLLOW_TOPICS_CADENCE}
                description={FOLLOW_TOPICS_DESCRIPTION}
                checked={followTopics}
                onChange={() => setFollowTopics(!followTopics)}
            />
            {followTopics && (
                <div className="email-notifications-subscribe-form__topic-preferences">
                    <EmailNotificationsPreferenceFields
                        {...preferences.fieldsProps}
                    />
                </div>
            )}
            {errorMessage && (
                <div
                    ref={alertRef}
                    className="newsletter-form__alert"
                    role="alert"
                >
                    {errorMessage}
                </div>
            )}
            <NewsletterSpamProtection
                ref={captchaRef}
                onToken={setCaptchaToken}
            />
            <div className="newsletter-form__email-submit">
                <TextInput
                    placeholder="Your email address"
                    type="email"
                    className="newsletter-form__email sentry-mask"
                    name="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required={true}
                />
                <Button
                    type="submit"
                    theme="solid-vermillion"
                    icon={null}
                    ariaLabel="Subscribe to email notifications"
                    text={subscribe.isPending ? "Subscribing…" : "Subscribe"}
                    disabled={subscribe.isPending || !captchaToken}
                />
            </div>
            <PrivacyNotice className="email-notifications-subscribe-form__privacy-notice" />
        </form>
    )
}
