import * as Sentry from "@sentry/cloudflare"
import { createCheckoutSession } from "./_utils/checkout.js"
import {
    DonateSessionResponse,
    DonationRequestTypeObject,
    JsonError,
    PLEASE_TRY_AGAIN,
    stringifyUnknownError,
} from "@ourworldindata/utils"
import { Env } from "../_common/env.js"
import { DEFAULT_HEADERS, CORS_HEADERS } from "./_utils/constants.js"
import { logError } from "./_utils/error.js"
import * as z from "zod"

const filePath = "donation/donate.ts"

const hasDonateEnvVars = (env: Env) => {
    return !!env.STRIPE_API_KEY && !!env.TURNSTILE_SECRET_KEY
}

// This function is called when the request is a preflight request ("OPTIONS").
export const onRequestOptions: PagesFunction = async () => {
    return new Response(null, {
        headers: CORS_HEADERS,
        status: 200,
    })
}

export const onRequestPost: PagesFunction<Env> = async ({
    request,
    env,
    waitUntil,
}: {
    request: Request
    env: Env
    waitUntil: (promise: Promise<any>) => void
}) => {
    try {
        if (!hasDonateEnvVars(env))
            throw new JsonError(
                "Missing environment variables. Please check that both STRIPE_API_KEY and TURNSTILE_SECRET_KEY are set.",
                500
            )
        // Parse the body of the request as JSON
        const donation = await request.json()

        // Check that the received donation object has the right type. Given that we
        // use the same types in the client and the server, this should never fail
        // when the request is coming from the client. However, it could happen if a
        // request is manually crafted. In this case, we select the first error and
        // send TypeBox's default error message.
        const { data, error } = DonationRequestTypeObject.safeParse(donation)
        if (!data) {
            const message = z.prettifyError(error)
            throw new JsonError(`Invalid donation request: ${message}`, 400)
        }

        const captcha = await verifyCaptcha(
            data.captchaToken,
            env.TURNSTILE_SECRET_KEY
        )
        if (!captcha.success)
            throw new JsonError(
                `The CAPTCHA challenge failed. ${PLEASE_TRY_AGAIN}`,
                400,
                {
                    cause: `Turnstile error codes: ${captcha.errorCodes.join(", ") || "none"}`,
                }
            )

        const session = await createCheckoutSession(data, env.STRIPE_API_KEY)
        const sessionResponse: DonateSessionResponse = {
            url: session.url ?? undefined,
        }

        return new Response(JSON.stringify(sessionResponse), {
            headers: DEFAULT_HEADERS,
            status: 200,
        })
    } catch (error) {
        // Using "waitUntil" to make sure the worker doesn't exit before the
        // request to Slack is complete. Not using "await" to avoid delaying
        // sending the response to the client.
        const message = stringifyUnknownError(error) ?? "Unknown error"
        // The cause is only logged, not sent to the client.
        const cause =
            error instanceof Error && typeof error.cause === "string"
                ? ` (${error.cause})`
                : ""
        waitUntil(logError(`${message}${cause}`, filePath, env))
        if (!(error instanceof JsonError) || error.status >= 500) {
            Sentry.captureException(error)
        }
        return new Response(
            JSON.stringify({ error: stringifyUnknownError(error) }),
            {
                headers: DEFAULT_HEADERS,
                status: error instanceof JsonError ? error.status : 500,
            }
        )
    }
}

// TODO: replace with validateNewsletterCaptcha from _common/newsletterCaptcha.ts
// once it accepts a "donate" action; that version adds a timeout and checks
// the widget action.
// Error codes: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/#error-codes
async function verifyCaptcha(
    token: string,
    key: string
): Promise<{ success: boolean; errorCodes: string[] }> {
    const response = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                secret: key,
                response: token,
            }),
        }
    )
    const json: { success: boolean; "error-codes"?: string[] } =
        await response.json()
    return { success: json.success, errorCodes: json["error-codes"] ?? [] }
}
