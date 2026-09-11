# Cloudflare Pages Functions

This directory contains code running in [Cloudflare Pages Functions](https://developers.cloudflare.com/pages/platform/functions/).
That is, the sites served on the paths where a function is defined are served dynamically, with our code running on Cloudflare's edge network.

Pages Functions are very similar to Cloudflare Workers; however they will always be kept in sync with the site, and they are also available in staging environments.

## File-based routing

Pages Functions use file-based routing, which means that the file `grapher/[slug].ts` will serve routes like `/grapher/child-mortality`.
In addition, there's a [`_routes.json`](../_routes.json) file that specifies which routes are to be served dynamically.

Inside a file-based route we sometimes use an instance of itty-router to decide on the exact functionality to provide (e.g. png vs svg generation)

## Development

1. Copy `.dev.vars.example` to `.dev.vars` and fill in the required variables.

2. Start the Cloudflare function development server with either:

- (preferred) `yarn make up.full`: starts the whole local development stack, including the functions development server
- `make up.worktree` in a git worktree: starts it too, on the worktree's own `WRANGLER_PORT` (see its `.env`)
- `yarn startLocalCloudflareFunctions`: only starts the functions development server

The development server reads the grapher config R2 buckets remotely, so wrangler has to be authenticated against the OWID Cloudflare account. `wrangler login` works, but it's a single login per machine: if you also use Cloudflare for other projects, put an API token in the repo's `.env` instead, which wrangler reads on its own and prefers over the login:

```
CLOUDFLARE_API_TOKEN=...   # Account scope: Workers Scripts (Edit), Workers R2 Storage (Read), Account Settings (Read)
CLOUDFLARE_ACCOUNT_ID=078fcdfed9955087315dd86792e71a7e
```

`make setup.worktree` copies both into new worktrees' `.env` from the main checkout.

Note: the compatibility date is defined in [`wrangler.jsonc`](../wrangler.jsonc) at the repo root, which is the authoritative source for local development, previews and production alike (not the Cloudflare dashboard). The e2e tests carry their own copy in [`test/wrangler.e2e.jsonc`](./test/wrangler.e2e.jsonc) — keep the two in sync.

3. _Refer to each function's "Development" section below for further instructions._

## Testing on Foundation staging sites vs Cloudflare previews

We have two cloudflare projects set up that you can deploy previews to. `owid` which is also where our production deployment runs, and `owid-staging`. Currently, `owid` is configured to require authentication while `owid-staging` is accessible from the internet without any kind of auth.

To deploy to Cloudflare preview at https://[PREVIEW_BRANCH].[PROJECT].pages.dev run the following from `ops` repository

```bash
BUILDKITE_BRANCH=$PREVIEW_BRANCH bash templates/owid-site-staging/deploy-content-preview.sh $HOST
```

This is the recommended way to test functions in a production-like environment.

### Rationale

A custom staging site is available at http://staging-site-[BRANCH] upon pushing your branch (see ops > templates > lxc-manager > staging-create). This site is served by `wrangler` (see ops > templates > owid-site-staging > grapher-refresh.sh). `wrangler` is helpful for testing the functions locally (and possibly for some debugging scenarios on staging servers), but is still not the closest match to the production Cloudflare environment.

When it comes to testing functions in a production-like environment, Cloudflare previews are recommended.

Cloudflare previews are served by Cloudflare (as opposed to `wrangler` on staging sites) and are available at https://[RANDOM_ID].[PROJECT].pages.dev. Cloudflare previews do not rely on the `wrangler` CLI and its `.dev.vars` file, but they do take the `wrangler.toml` file into account for environment variables. For secrets, they use the [values set via the Cloudflare dashboard](https://dash.cloudflare.com/078fcdfed9955087315dd86792e71a7e/pages/view/owid/settings/environment-variables), in the same way and place as the production site.

This proximity of configurations in the Cloudflare dashboard makes spotting differences between production and preview environments easier - and is one of the reason of using Cloudflare previews in the same project (owid) over using a new project specific to staging.

Our workflow uses `wrangler pages deploy` to deploy the `bakedSite` to
Cloudflare. Similarly, `yarn deployContentPreview` uses `wrangler pages deploy
--branch=[PREVIEW_BRANCH]` to deploy the `bakedSite` to a Cloudflare preview at
https://[PREVIEW_BRANCH].owid-staging.pages.dev.

# Analytics

Download requests are tracked via Google Analytics 4 using a middleware system. The analytics functionality is centralized in `_common/analytics.ts`.

## How it works

The analytics system operates through a middleware that runs for every request:

1. **Middleware execution**: The `analyticsMiddleware` function runs before all route handlers via `_middleware.ts`
2. **Download detection**: For download requests (based on file extensions), the middleware:
    - Applies sampling based on `CLOUDFLARE_GOOGLE_ANALYTICS_SAMPLING_RATE`, except for `/api/search`, where every request is tracked (unless the rate is `0`, which turns analytics off on previews)
    - Processes the request to capture the response status code
    - Sends analytics data to Google Analytics 4 using `context.waitUntil()` for non-blocking execution

## Configuration

The analytics system requires these environment variables:

- `CLOUDFLARE_GOOGLE_ANALYTICS_MEASUREMENT_PROTOCOL_KEY`
    - A secret API key to authorize requests to the measurement protocol endpoint.
    - Found in Google Analytics under "Measurement Protocol API secrets"
    - e.g. "Jh0bas87b12Ebhjas927ba"
- `CLOUDFLARE_GOOGLE_ANALYTICS_MEASUREMENT_ID`:
    - An ID that links this measurement protocol to our GA4 setup.
    - Found in Google Analytics under "Web stream details"
    - e.g. "A1B2C3D4E5"
- `CLOUDFLARE_GOOGLE_ANALYTICS_SAMPLING_RATE`
    - Sampling rate as decimal
    - e.g. "0.01" for 1%

## Performance considerations

- **Non-blocking**: Analytics requests use `context.waitUntil()` so they don't delay user responses
- **Sampling**: Only a percentage of requests are tracked (configurable via environment variable), except for `/api/search`. Each event records the rate it was sampled at (`sampling`), so `SUM(1 / sampling)` counts requests across both
- **Error handling**: Analytics failures are logged but don't affect user experience

# Our dynamic routes

## `/api/detect-country`

This route detects the visitor's country using Cloudflare's `cf.country` property (derived from the request's IP address) and returns structured country information.

This was previously handled by a separate service at `detect-country.owid.io` and has been moved in-house to reduce external dependencies.

### Response

The response is a JSON object with a single `country` key, which is either `null` (if the country could not be detected or is not in our regions dataset) or an object with the following fields:

| Field        | Type             | Description                            |
| ------------ | ---------------- | -------------------------------------- |
| `code`       | string           | OWID region code (e.g. `"DEU"`)        |
| `name`       | string           | Country name (e.g. `"Germany"`)        |
| `short_code` | string           | ISO 3166-1 alpha-2 code (e.g. `"DE"`)  |
| `slug`       | string           | URL slug (e.g. `"germany"`)            |
| `regions`    | string[] \| null | Parent region codes, or `null` if none |

### Headers

- `Access-Control-Allow-Origin: *` — accessible from any origin
- `Cache-Control: public, s-maxage=0, max-age=7200` — cached in the browser for 2 hours, not cached on the CDN edge

### Example

```
GET /api/detect-country

200 OK
{
  "country": {
    "code": "DEU",
    "name": "Germany",
    "short_code": "DE",
    "slug": "germany",
    "regions": [
      "OWID_EU27",
      "OWID_EUR",
      "OWID_HIC",
      "OWID_NH",
      "PEW_EUR",
      "UNM49_EUR",
      "UNM49_WEU",
      "UNSDG_ENA",
      "UN_EUR",
      "WB_ECA",
      "WHO_EUR"
    ]
  }
}
```

## `/api/search`

This route provides a search API for charts, pages (articles, about pages) and topics. `type=topics` returns topic recommendations derived from the best-ranked matching charts, the same way the site's search page does (see "Topic page recommendations" in `site/search/README.md`); it reads the baked `/topicTagGraph.json` to map chart tags to topic pages.

For detailed API documentation, including all parameters, response schemas, and examples, see [search-api.openapi.yaml](../docs/search-api.openapi.yaml).

## `/api/search/cached-queries`

A caching proxy for empty-query Algolia searches. The site routes Algolia multi-query requests where every query string is empty — the "browse" requests issued by default states like the search landing page or the empty autocomplete panel — to this endpoint (see `site/search/searchClients.ts`), which forwards them to Algolia and caches the response for a day — except for payloads touching the chronological pages index (which backs /latest and sorts by date), cached for only 15 minutes so newly published articles show up quickly. Requests containing a non-empty query are rejected with a 400 and should go to Algolia directly; the client falls back to a direct Algolia request whenever this endpoint fails or rejects.

## Email notifications

The email-notifications system lets readers subscribe to updates selected by
topic, content type, and frequency. It spans Cloudflare Pages Functions, a
dedicated D1 database, a scheduled sender, Postmark, and Mailchimp.

### Data ownership and invariants

Each system has a deliberately narrow responsibility:

| System           | Responsibility                                                                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| D1               | Subscription intent, notification preferences, sent-message metadata, Postmark suppression mirror, and webhook receipts |
| Postmark         | Sending notification email and enforcing broadcast-stream suppressions                                                  |
| Mailchimp        | The separate OWID Brief subscription                                                                                    |
| Scheduled sender | Selecting new content and producing daily or weekly notification emails                                                 |

The central modeling rule is that **subscription intent and deliverability are
different state**:

- `users.emailNotificationsStatus` records whether the reader wants email notifications.
- `postmark_suppressions` stores Postmark's latest known suppression state for
  each address and message stream.

Every address submitted through the subscription form has a D1 `users` row so
it can request a magic link and use the unified preferences page. A Brief-only
identity remains unsubscribed from Follow Topics and has no
`notification_preferences` row. The Brief's subscription state is never copied
to D1; Mailchimp remains its source of truth.

An address must be subscribed and unsuppressed to receive a scheduled message.
A hard bounce can suppress an address without changing the reader's intent.
Conversely, reactivating an address in Postmark does not demonstrate consent and
must not opt the reader back in.

An explicit resubscription through an OWID form may remove a locally mirrored
Postmark suppression. The local subscription is changed only after Postmark
accepts that reactivation, so the UI never claims success while the provider
would still refuse delivery. Spam-complaint suppressions cannot be removed, so
those attempts remain an error rather than silently opting the reader in.

### User flows and trust boundaries

The public subscribe form is single opt-in. Because it requires no inbox-ownership token, an existing
reader's selections may be broadened but not narrowed; narrowing preferences
requires a short-lived magic link proving current control of the inbox. The
form uses the same success response for new and existing addresses, and a
welcome email lets the owner notice and undo an unwanted submission.

Every subscribe API request requires a `captchaToken`, verified server-side with
Turnstile (action `subscribe`) before any database or email side effects. Both
signup forms use the existing `TURNSTILE_SITE_KEY`; the Functions environment
must have its matching `TURNSTILE_SECRET_KEY`. Local development must use a
matching Cloudflare test secret for the development test site key. Tokens are
single-use, so failed submissions refresh the challenge before retrying. An
optional `website` honeypot silently discards filled submissions with the normal
success response. It is only a supplementary filter, not proof of humanity.

Email-address requests to `/api/email-notifications/request-link` also require
a `captchaToken` (action `request-link`) before any user lookup or email is sent,
and use the same optional `website` honeypot. Requests using an existing email
footer token or expired magic-link token do not require Turnstile; those tokens
can only request mail for their own address.

Permanent tokens in email footers have intentionally limited authority: they
can unsubscribe or request a short-lived preferences link, but cannot expose or
edit preferences directly. Requesting a link for an unknown address produces
the same public response without sending email, avoiding both address
enumeration and an arbitrary-mail endpoint.

The OWID Brief remains a separate Mailchimp subscription, managed through the
Mailchimp Marketing API by both the public subscribe form and the
authenticated preferences API. A Brief signup depends on the address's
Mailchimp status:

- **New address:** created as an active member with the Brief interest enabled.
  This is single opt-in, like Follow Topics.
- **Active member:** the Brief interest is enabled immediately.
- **Previously unsubscribed:** set to `pending`, which makes Mailchimp send a
  double-opt-in confirmation email. Other interests are cleared because
  confirmation resubscribes the contact to the whole audience, but they
  consented only to the Brief.
- **Already pending:** keeps the interests from the unconfirmed signup.
  Mailchimp does not resend the confirmation email.
- **Cleaned (hard bounce):** cannot be resubscribed through the API or receive
  a confirmation email.

The APIs report these outcomes differently:

- **Token-gated preferences API:** reports whether the Brief is active,
  awaiting confirmation, or the address is cleaned.
- **Public subscribe form:** returns the same response in every case to avoid
  revealing an address's Mailchimp history. Its confirmation copy covers both
  immediate subscription and email confirmation.

Brief status reads fail soft so a Mailchimp outage does not make Follow Topics
preferences unavailable.

The relevant routes and their trust boundaries are:

| Route                                       | Role                                                                      |
| ------------------------------------------- | ------------------------------------------------------------------------- |
| `/api/email-notifications/subscribe`        | Public entry point for subscribing                                        |
| `/api/email-notifications/request-link`     | Exchanges a limited permanent token or known email for inbox verification |
| `/api/email-notifications/preferences`      | Reads and changes preferences after inbox verification                    |
| `/api/email-notifications/unsubscribe`      | Removes subscription intent without requiring a login                     |
| `/api/email-notifications/postmark-webhook` | Authenticated provider-to-provider synchronization                        |

### Postmark synchronization

Postmark webhooks project provider state into D1: delivery updates message
state, and broadcast subscription changes maintain the suppression mirror.
Only a recipient-originated unsubscribe changes local Follow Topics intent;
administrative reactivation affects deliverability only. Mailchimp handles the
OWID Brief's own unsubscribe links and remains authoritative for its state.

Detailed bounce diagnostics remain in Postmark rather than being duplicated in
D1; D1 only stores the operational state needed by this feature.

Postmark webhook delivery is at least once, so handlers must tolerate retries. The
`postmark_webhook_receipts` table is a shared idempotency ledger, not an event
history. Its keys identify webhook events rather than messages because several
event types may legitimately refer to the same Postmark `MessageID`, while some
subscription changes have no message ID. Each event's domain changes and its
receipt are committed atomically, with the receipt last, so a failed attempt can
be retried safely.

A fast Delivery webhook can arrive before the sender has stored Postmark's
message ID. The handler leaves that event unacknowledged so Postmark retries it
after the message row exists.

Postmark does not sign webhooks. Configure HTTP Basic Authentication and enable
Delivery and Subscription Change for the broadcast message stream.

### Sending and failure recovery

`yarn sendEmailNotifications <daily|weekly>` runs outside Cloudflare. It reads
eligible subscribers from D1, selects newly published content from MySQL, sends
through Postmark, and records enough message metadata to correlate later
webhooks.

The suppression mirror normally keeps undeliverable addresses out of a run. An
"inactive recipient" response from Postmark therefore indicates that the mirror
has drifted, usually because a webhook was missed. The sender continues with
other recipients but fails the run and reports the discrepancy to Sentry so the
Postmark suppression list can be reconciled with D1.

Useful development options:

- `--local` uses the local Wrangler D1 database.
- `--dry-run` renders messages to `.email-notifications-preview/` without
  sending them.

### Configuration and local development

The D1 binding is `EMAIL_NOTIFICATIONS_DB`; migrations live in
`d1/email-notifications/migrations`. Apply them locally with:

```bash
npx wrangler d1 migrations apply owid-email-notifications-staging --local
```

Run the Functions server alongside the site with:

```bash
yarn startLocalCloudflareFunctions
```

To inspect outgoing email locally, run `yarn postmarkCatcher` and point
`POSTMARK_API_BASE_URL` at `http://localhost:8025`. A
`POSTMARK_SERVER_TOKEN` value is still required because missing production
configuration must fail loudly.

The OWID Brief integration likewise requires `MAILCHIMP_API_KEY`.

## `/deleted/:slug`

This route is used to handle deleted pages. They are fully baked we just want them to return a 404 status code instead of a 200.

## `/donation/donate`

This route is used to create a Stripe Checkout session for a donation.

When a user clicks the Donate button on our donate page, they send a request to this function, which verifies that they've passed the CAPTCHA challenge and validates their donation parameters (amount, interval, etc.).

If all goes well, this function will respond with the URL of a Stripe Checkout form, where the donor's browser will be redirected to. From there, Stripe deals with the donation – collecting card & address info. Stripe has success and cancel URLs configured to redirect users after completion.

```mermaid
sequenceDiagram
    box Purple Donor flow
    participant Donor
    participant Donation Form
    participant Turnstile
    participant Cloud Functions
    participant Stripe Checkout
    participant "Thank you" page
    end
    box Green Udate public donors list
    participant Lars
    participant Donors sheet
    participant Valerie
    participant Wordpress
    end
    Donor ->>+ Donation Form: Visits
    Donation Form ->> Donation Form: Activates donate button
    Donor ->> Donation Form: Fills in and submits
    Donation Form ->> Donation Form: Validates submission
    break when donation parameters invalid
    Donation Form -->> Donor: Show error
    end
    Donation Form ->>+ Turnstile: is human?
    Turnstile -->>- Donation Form: yes
    break when bot suspected
    Turnstile -->> Donor: show challenge
    end
    Donation Form ->>+ Cloud Functions: submits
    Cloud Functions ->> Turnstile: is token valid?
    Turnstile -->> Cloud Functions: yes
    break when token invalid or donation parameters invalid
    Cloud Functions -->> Donor: Show error
    end
    Cloud Functions ->> Stripe Checkout: Requests Stripe checkout session
    Stripe Checkout -->> Cloud Functions: Generates Stripe checkout session
    break when session creation failed
    Cloud Functions -->> Donor: Show error
    end
    Cloud Functions -->>- Donation Form: Send session URL
    Donation Form ->>- Stripe Checkout: Redirects
    Donor ->> Stripe Checkout: Proceeds with payment
    Stripe Checkout -->> Cloud Functions: Confirms payment
    Note over Cloud Functions, Stripe Checkout: A private Slack channel is notified via a <br>Slack app integration
    Cloud Functions ->> Donor: Sends confirmation email via Mailgun
    Note over Donor, Cloud Functions: A bcc is sent to donate@ourworldindata.org
    Stripe Checkout ->> "Thank you" page: Redirects
    Note right of "Thank you" page: A few weeks/months later
    Lars ->> Donors sheet: ✍️ Exports new donors
    Valerie ->> Donors sheet: ✍️  Edits/Deletes donors
    Valerie ->> Wordpress: ✍️  Pastes updated donors list
```

### Development

0. _Follow steps 1 and 2 in the "Development" section to start the functions development server._

The route is available locally at `http://localhost:8788/donation/donate`.

1. Go to `http://localhost:3030/donate` and fill in the form. You should be redirected to a Stripe Checkout page. You should use the Stripe VISA test card saved in 1Password (or any other test payment method from https://stripe.com/docs/testing) to complete the donation. Do not use a real card.

## `/donation/thank-you`

This route is used to handle incoming Stripe webhook `checkout.session.completed` events.

This webhook event is fired by Stripe when a user completes a donation on the Stripe checkout page.

This webhook is registered for production in the Stripe dashboard, at https://dashboard.stripe.com/webhooks. For local development, the webhook is registered using the Stripe CLI (see below).

### Stripe

In order to test the webhook function locally, you can use the Stripe CLI to listen to incoming events and forward them to your functions development server.

0. _Follow steps 1 and 2 in the "Development" section to start the functions development server._

1. Install Stripe CLI:
   https://stripe.com/docs/stripe-cli#install

2. Register a temporary webhook using the Stripe CLI (runs in test mode by default):

```sh
STRIPE_API_KEY=xxx stripe listen --latest --forward-to localhost:8788/donation/thank-you
```

- replace `xxx` with the value of `STRIPE_API_KEY (dev)` in 1password. Alternatively, if you have access to the Stripe dashboard, you can forgo the `STRIPE_API_KEY=xxx` part and let `stripe listen ...` guide you through a one-time login process.
- `--latest` is required when development code uses a more recent API version than the one set in the Stripe dashboard (which `stripe listen` will default to).

3. Copy the webhook secret into `STRIPE_WEBHOOK_SECRET` variable in your `.dev.vars` and then restart the development server. This secret is shown when you ran `stripe listen`, and is stable across restarts.

4. Make a test donation through http://localhost:3030/donate. You should see the event logged in the terminal where you ran `stripe listen`.

Alternatively, you can trigger a test event from the CLI.

```sh
stripe trigger checkout.session.completed
```

Note: this will send the `checkout.session.completed` event expected in `/donation/thank-you`. However, I didn't manage to add metadata with `--add checkout.session:metadata.name="John Doe" --add checkout.session:metadata.showOnList=true` to perform a full test.

### Mailchimp

The thank-you webhook can subscribe donors to a Mailchimp newsletter list. To test this functionality:

1. Set up the following environment variables in your `.dev.vars`:
    - `MAILCHIMP_API_KEY`: You can find this in 1Password.

2. Run the Stripe client as described in the preceding section.

3. When testing a donation, make sure to check the "Subscribe to donor newsletter" option on the donation form.

4. After completing the donation, check the Mailchimp list to verify that the donor was subscribed successfully.

Note: The integration uses Mailchimp's MD5 hash of the subscriber's email address as the unique identifier. If a subscriber already exists in the list, their status will be updated to "subscribed" if they were previously unsubscribed.

### Testing on Cloudflare previews

The webhook registered in the Stripe dashboard is configured to send test events to https://donate.owid.pages.dev/donation/thank-you.

There is however a [Cloudflare Access rule restricting access to \*.owid.pages.dev](https://one.dash.cloudflare.com/078fcdfed9955087315dd86792e71a7e/access/apps/edit/d8c658c3-fd20-477e-ac20-e7ed7fd656de?tab=overview), so the Stripe webhook invocation will hit the Google Auth page instead of the function. To test the webhook on a Cloudflare preview, you need to temporarily disable the Cloudflare Access rule (the easiest is to change the rule to an unused subdomain, e.g. `temp.owid.pages.dev`).

## `/grapher/:slug`

Our grapher pages are (slightly) dynamic!
They're still driven by a statically rendered page, but to make dynamic thumbnails work, we need to inject the query params into the `<meta property="og:image">` [^1] and `<meta property="twitter:image">` [^2] tags.

So, for example, if a request is coming in for `/grapher/population?tab=chart&time=1999..2023`, then we need to reflect these query params in the tags for social media preview images, too, and would put something like `<meta property="og:image" content="/grapher/population.png?imPreset=og&tab=chart&time=1999..2023">` so that social media posts will then show the preview for the exact chart configuration.

For detailed API documentation, including all parameters, response schemas, and examples, see [chart-api.openapi.yaml](../docs/chart-api.openapi.yaml).

## `/grapher/:slug.png` and `/grapher/:slug.svg`

This route is where the actual thumbnail magic happens 🙌🏻✨
The deprecated `/grapher/thumbnail/:slug` route 301-redirects here through the baked `_redirects` file (see `baker/redirects.ts`), keeping the query string.

It can:

- Generate _png_ and _svg_ previews
- Render _png_ exports using our custom fonts, Lato and Playfair
- Render a preview according to all its query parameters
- Customize the image output a bunch using various options (see below)

We (plan to) use these for social media previews, such that the social media user will see the exact chart that is shared, for example with a `?tab=chart&country=IND~CHN&time=2000`.
We cannot possibly create static previews for all possible combinations, but we can generate them dynamically on the fly as they are being shared.

### How it works

When a request to `/grapher/:slug.png` comes in, the following steps are performed:

1. Fetch the grapher page `/grapher/:slug` and extract the grapher config using the `// EMBEDDED_JSON` trickery.
2. Instantiate the grapher (the whole `@ourworldindata/grapher` module is bundled together with the worker).
3. Let grapher fetch its data files.
4. (Optional) If the grapher config references Details on Demand and DoDs are to be rendered, additionally fetch https://ourworldindata.org/dods.json.
5. Render to static svg.

#### Conversion to png

If the output file is supposed to be a _png_ file, then we additionally convert it:

We use [svg2png-wasm](https://github.com/ssssota/svg2png-wasm/tree/main) for conversion to png, which is a WebAssembly tool written in Rust that then uses [resvg](https://crates.io/crates/resvg) for the actual conversion.
Crucially, and unlike [resvg-wasm](https://www.npmjs.com/package/@resvg/resvg-wasm) at the time of writing, `svg2png-wasm` also supports text rendering using custom fonts!

You can find these fonts in the `fonts/` directory here; note however that these need to be TrueType (ttf) fonts. The font files are also packed into the bundle and are as such locally available in the deployed Cloudflare Worker.

### Options

Image params start with `im`. The route parses them with `parseImageRequest` from `@ourworldindata/grapher` and answers 400 for an invalid or contradictory request. Unrecognised `im*` params are ignored. [chart-api.openapi.yaml](../docs/chart-api.openapi.yaml) documents every param and the combinations that fail.

Each picture combines a variant, a label mode and a size:

| URL                                                                       | Picture                                                                         |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `/grapher/population.png`                                                 | The captioned chart at 850×600                                                  |
| `/grapher/population.png?imPreset=og`                                     | The captioned chart at 1200×628 for Open Graph, as in the page's `og:image` tag |
| `/grapher/population.png?imVariant=uncaptioned&imWidth=1200&imHeight=800` | The chart without title, subtitle or footer                                     |
| `/grapher/population.png?imVariant=simplified`                            | The search thumbnail, laid out at 300×160 and rendered at 1200×640              |
| `/grapher/population.png?imVariant=simplified&imLabels=values`            | The thumbnail next to a data table, with values and no legend                   |
| `/grapher/population.png?imVariant=simplified&imLabels=names`             | The thumbnail with names, and no values or legend                               |
| `/grapher/population.png?imVariant=simplified&imLabels=none`              | The thumbnail with no text at all                                               |

`imType` and `imMinimal` still work as deprecated aliases, so URLs cached by social sites and search engines keep rendering. `nocache` skips the Cloudflare cache, both reading and writing.

In addition, all grapher URL options can be included as query parameters, e.g. `?time=1850..latest&tab=map&region=Asia`.

[^1]: For OpenGraph; this one is being used by Facebook, LinkedIn, Slack, WhatsApp, Signal, etc.

[^2]: For Twitter.
