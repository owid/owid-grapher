import { useState } from "react"
import * as React from "react"
import cx from "clsx"
import { faTimes, faEnvelopeOpenText } from "@fortawesome/free-solid-svg-icons"
import { NewsletterSubscriptionContext } from "./newsletter.js"
import { NewsletterIcon } from "./gdocs/components/NewsletterIcon.js"
import { SiteToolsButton } from "./SiteToolsButton.js"
import { NewsletterSignupForm } from "./Newsletter/NewsletterSignupForm.js"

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
    <div className={cx("newsletter-signup-panel", className)}>
        <NewsletterSubscriptionHeader showSubheading={showSubheading} />
        <NewsletterSignupForm context={context} />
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
