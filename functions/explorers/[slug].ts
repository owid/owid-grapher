import { Env } from "../_common/env.js"
import { getRedirectForExplorerUrl } from "../_common/redirectTools.js"
import { createRouter } from "../_common/router.js"

// Explorers are retired, but their URLs still redirect to the multi-dims that
// replaced them.
//
// An explorer redirect can be conditional on the incoming query params, AND we can't use the "put it into _redirects for one week" approach we do for other redirects, because we need to handle query params always.
// So instead, we check for redirects _for every incoming request_, unlike what we do for charts where we only check when the initial request is 404-ing.
const router = createRouter<[URL, Env]>()
router.get(
    "/explorers/:slug",
    async (_request, url, env) =>
        (await getRedirectForExplorerUrl(env, url)) ??
        // Nothing is baked under /explorers/ any more, so this is the static 404 page
        env.ASSETS.fetch(url, { redirect: "manual" })
)

export const onRequest: PagesFunction<Env> = async ({ request, env }) =>
    router.fetch(request, new URL(request.url), env)
