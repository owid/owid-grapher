# Analytics events

The site sends custom events to Google Analytics 4 (GA4): a chart scrolled into
view, a click on a download button, a search, and so on. This page says how an
event gets from the visitor's browser to a row in GA4, where each event is
described, and how to debug Google Tag Manager (GTM), which sits in between.

## Where events are described

Every event is described in
[`analyticsTypes.ts`](../packages/@ourworldindata/types/src/analyticsTypes/analyticsTypes.ts):

- **`EventCategory`** lists the name of every event, e.g. `owid.grapher_click`.
- **`EventParamsMap`** pairs each event with its params type, e.g.
  `GrapherClickParams`.
- **The params type** holds everything about the event. Its doc comment says
  what the event is and when it fires, its fields are the parameters sent with
  the event, and four tags give its history:
    - `@since YYYY-MM`: when did the code start sending it under this name?
      GA4 has no rows with this name before then, which means "not tracked
      under this name yet", not "nobody did this". If no rows arrived for a
      while after that, a `@change` line says so.
    - `@formerly <old name> YYYY-MM to YYYY-MM`: under which other name was it
      sent, and when? One line per old name.
    - `@change YYYY-MM <text>`: when did the meaning of rows change (a wrong
      value sent for a while, a new field, a change in where the event fires)?
      Read these before comparing rows across that month.
    - `@deprecated YYYY-MM <text>`: when did it stop, and what replaced it?
- **`RetiredEventCategory`** lists the events that are no longer sent. Their
  params types, marked `@deprecated`, sit at the end of the event types, and
  `EventParamsMap` pairs them with their names like live events. `GAEvent`,
  the type `logToGA` accepts, leaves them out, so the compiler rejects sending
  one. A renamed event is not retired: its old name is only in `@formerly`.
- **`eventAction`**, on the events that have one, is typed as the list of
  every value it can take.

Each tag is on one line and regular enough for a script to extract, e.g.
`@formerly (\S+) (\d{4}-\d{2}) to (\d{4}-\d{2})`. Months are when the change
was merged; the first rows can come a little later.

Text parameters longer than 100 characters arrive cut off in GA4.

Rows can also carry parameters their event never sent. GTM keeps every value
pushed on the page and sends it again with later events that don't overwrite
it (see [what `_clear` does](#how-gtm-reads-the-data-layer-and-what-_clear-does)).
For example, about half of the `owid.site_click` rows have a `grapherPath` left
over from an earlier chart event. So only read the parameters that the event's
params type lists.

## How an event reaches GA4

1. **The page calls `logToGA`** (`GrapherAnalytics.ts`, extended by
   `site/SiteAnalytics.ts`), through one of the `log…` methods. It pushes the
   event, with its name in the `event` field, onto `window.dataLayer`. Most clicks
   don't call it directly. Any element with a `data-track-note` attribute is
   tracked by one listener for the whole page (`startClickTracking`), so to find
   where a click comes from, search for the attribute value, not a log call.
2. **GTM reads the data layer** and forwards the event to GA4, with the
   parameters its container is set up to forward (see below).
3. **GA4 stores the event** as one row in its raw events table.

### How GTM gets onto a page

`site/Head.tsx` (`GTMScriptTags`) renders the GTM snippet **at bake time** if
`GOOGLE_TAG_MANAGER_ID` is set in the environment doing the bake. If it's
unset (the default outside production), pages are baked **without any GTM
snippet**. The production container is `GTM-N2D4V8S`.

Staging bakes deliberately leave it unset so staging/crawler traffic doesn't
pollute production GA4. (The related `CLOUDFLARE_GOOGLE_ANALYTICS_SAMPLING_RATE:
"0"` override in `wrangler.jsonc` only silences the _server-side_
`cf_function_invocation` events — it has nothing to do with the GTM snippet.)

### How GTM reads the data layer, and what `_clear` does

`window.dataLayer` is just a message queue. GTM folds each pushed object into
its internal persistent key→value store (the "data model"); tags and Data
Layer Variables read from the model, never from the array.

By default, arrays/objects in a push are recursively merged into the model's
existing values. `_clear: true` switches the keys **in that same push** to
overwrite instead of merge. It does **not** remove other keys from the model,
and does not reset it: values pushed earlier (e.g. a page-load push) survive
every later `_clear` push, and a stale key from a previous event survives
events that omit it. Verified against the live container in
[PR #6791](https://github.com/owid/owid-grapher/pull/6791#discussion_r3620246248);
background: [Simo Ahava, Two Simple Data Model Tricks](https://www.simoahava.com/analytics/two-simple-data-model-tricks/).

## Adding an event or a parameter

Add the event to `EventCategory`; `yarn typecheck` then asks for its params
type in `EventParamsMap`. Give that type a description and a `@since` tag.

**Register every new parameter in Google Tag Manager.** A parameter that is not
registered in the
[GTM container](https://tagmanager.google.com/#/container/accounts/4702630479/containers/12712743)
is not collected by GA4, even though the page sends it. Registering means
adding a Data Layer Variable for it and mapping it onto the GA4 tag that
forwards the event.

A parameter you register also goes out before the visitor accepts cookies.
Consent starts as denied (`site/Head.tsx`), but GA4 tags still send hits in that
state, just without a cookie. To hold a tag back until the visitor says yes, make
it require `analytics_storage` consent in GTM. That can only be set in GTM, not
in our code. None of our GA4
tags require it, so every parameter goes out before consent. For `asn` and
`as_org`, that was a deliberate choice, made in
[PR #6791](https://github.com/owid/owid-grapher/pull/6791#discussion_r3751166526).
`verified_bot_category` goes out too, but it only names the kind of bot making
the request, such as a search engine crawler, so it says nothing about who the
visitor is.

GA4 cuts text parameters at 100 characters, so send separate typed parameters
rather than JSON in one: `searchQuery` and `searchTopics` beat
`eventContext: JSON.stringify({ query, topics })`.

## Changing or removing an event

- When you change what an event sends or where it fires, add a dated `@change`
  line to its params type in the same PR. Keep it to one line, in plain words,
  and link related events with `{@link OtherParams}`.
- When you rename an event, set `@since` to the month of the rename and add a
  `@formerly` line with the old name and the months it was sent.
- When you remove an event, retire it, don't delete it: rows sent in the past
  still need explaining. Move its name from `EventCategory` to
  `RetiredEventCategory`, move its entry to the retired part of
  `EventParamsMap`, and move its params type to the retired section with a
  `@deprecated YYYY-MM` line.
- When an event stops sending one of its values, such as a track note whose
  button was removed, delete the value from the list and add a `@change` line
  to the event that names it. Don't keep it in the list marked `@deprecated`:
  TypeScript ignores `@deprecated` on one value of a union, so code could
  still send it.

## Debugging

Quick console checks on any page with GTM:

```js
google_tag_manager["GTM-N2D4V8S"].dataLayer.get("asn") // current model value
dataLayer.push({ event: "GAEvent", eventAction: "test", _clear: true })
```

### Tag Assistant on a staging server

1. **Get GTM onto the staging bake.** Push a temporary commit to your branch
   that falls back to the production container in `settings/clientSettings.mts`
   (`process.env.GOOGLE_TAG_MANAGER_ID ?? "GTM-N2D4V8S"`), clearly marked
   "remove before merge", and wait ~10 min for the rebake. Test hits land in
   production GA4 but are identifiable by the staging hostname and stop when
   the commit is reverted.
2. **Start the preview from the GTM UI**, not from tagassistant.google.com:
   [tagmanager.google.com](https://tagmanager.google.com/) → container →
   **Preview** → enter the staging URL. Standalone Tag Assistant can detect
   the tags but will say the container "is not enabled for debugging".
   GTM Preview serves your **unsaved workspace draft**, so you can build and
   test variable/tag wiring without publishing anything. (Publishing the
   container affects production — coordinate that.)
3. **Consent starts denied** (`site/Head.tsx` consent defaults), so GA4 sends
   cookieless pings until you accept the cookie banner in the debug window.

Failure modes, in the order you'll hit them:

- **"No debuggable Google tags" / connection timeout** — the page has no GTM
  snippet (see step 1), or your ad blocker is eating `gtm.js`.
- **"Google tag: GTM-… not found"** — the debug window loaded but `gtm.js` was
  blocked: check DevTools → Network for `ERR_BLOCKED_BY_CLIENT` (that error is
  always caused by a browser extension). A blocked
  `static.cloudflareinsights.com/beacon.min.js` is unrelated noise — filter
  for `gtm`. Note that `pages.dev` is on the Public Suffix List, so per-site
  blocker exemptions must be set on the exact `<branch>.owid.pages.dev` site,
  ideally from inside the debug window. When in doubt, use incognito with only
  the Tag Assistant Companion extension enabled.
- **Handshake timeouts despite gtm.js loading** — install the
  [Tag Assistant Companion](https://chromewebstore.google.com/detail/tag-assistant-companion/jmekfmbnaedfebfnmakmokmlfpblbfdm)
  extension; with third-party cookies restricted, the debug window handshake
  often fails without it.
