// This is where server-side only, potentially sensitive settings enter from the environment
// DO NOT store sensitive strings in this file itself, as it is checked in to git!

import "./loadDotenv.mjs"

import path from "path"
import { execSync } from "child_process"
import findBaseDir from "./findBaseDir.mjs"
import fs from "fs"
import ini from "ini"
import os from "os"

const baseDir = findBaseDir(__dirname)
if (baseDir === undefined) throw new Error("could not locate base package.json")

import * as clientSettings from "./clientSettings.mjs"
import { getContainerName } from "./stagingHostname.js"
import { parseIntOrUndefined } from "@ourworldindata/utils"
import { PRODUCTION_CATALOG_URL } from "@ourworldindata/types"

const serverSettings = process.env ?? {}

/**
 * `STAGING=1` points the database at the current branch's staging server and
 * `STAGING=<branch>` at another branch's, so an admin running locally can be
 * driven against staging's data — code changes show up on save instead of
 * after a deploy and a bake. The same variable does the same thing in
 * owid/etl.
 */
function stagingBranch(): string | undefined {
    const staging = serverSettings.STAGING
    if (!staging || staging === "0") return undefined
    if (staging !== "1") return staging

    const branch = execSync("git rev-parse --abbrev-ref HEAD", {
        cwd: baseDir,
        encoding: "utf8",
    }).trim()
    if (branch === "master") {
        console.warn(
            "STAGING=1 on master — there is no staging server for it, using the local database"
        )
        return undefined
    }
    return branch
}

/**
 * Staging MySQL listens on Tailscale, so this needs no tunnel and no extra
 * credentials. It is read-write on a database other people may be testing
 * against, and every query pays the round trip — so it is somewhere to check
 * behaviour, not to measure performance.
 */
const staging = stagingBranch()
const stagingDb = staging
    ? {
          name: "owid",
          user: "owid",
          pass: "",
          host: getContainerName(staging),
          port: 3306,
      }
    : undefined

export const BASE_DIR: string = baseDir
export const ENV = clientSettings.ENV

export const ADMIN_SERVER_PORT: number = clientSettings.ADMIN_SERVER_PORT
export const ADMIN_SERVER_HOST: string = clientSettings.ADMIN_SERVER_HOST
export const DATA_API_FOR_ADMIN_UI: string | undefined =
    serverSettings.DATA_API_FOR_ADMIN_UI
/** OWID agents server (e.g. https://agents.owid.io). Unset: no agent drawer in the admin. */
export const AGENTS_SERVER_URL: string | undefined =
    serverSettings.AGENTS_SERVER_URL || undefined
export const BAKED_BASE_URL: string = clientSettings.BAKED_BASE_URL

export const ARCHIVE_BASE_URL: string | null = clientSettings.ARCHIVE_BASE_URL

export const WIKIPEDIA_ARCHIVE_BASE_URL: string | null =
    serverSettings.WIKIPEDIA_ARCHIVE_BASE_URL || null

export const CLOUDFLARE_IMAGES_URL = clientSettings.CLOUDFLARE_IMAGES_URL

export const VITE_PREVIEW: boolean = serverSettings.VITE_PREVIEW === "true"
// Where the admin server looks for built Vite assets, relative to the repo root
export const VITE_DIST_DIR: string = serverSettings.VITE_DIST_DIR || "dist"

export const ADMIN_BASE_URL: string = clientSettings.ADMIN_BASE_URL

export const BAKED_GRAPHER_URL: string =
    serverSettings.BAKED_GRAPHER_URL ?? `${BAKED_BASE_URL}/grapher`

export const FONTS_CSS_URL: string = clientSettings.FONTS_CSS_URL

export const BLOG_POSTS_PER_PAGE: number =
    parseIntOrUndefined(serverSettings.BLOG_POSTS_PER_PAGE) ?? 21
export const BLOG_SLUG: string = serverSettings.BLOG_SLUG ?? "latest"

export const GRAPHER_DB_NAME: string =
    stagingDb?.name ?? serverSettings.GRAPHER_DB_NAME ?? "owid"
export const GRAPHER_DB_USER: string =
    stagingDb?.user ?? serverSettings.GRAPHER_DB_USER ?? "root"
export const GRAPHER_DB_PASS: string =
    stagingDb?.pass ?? serverSettings.GRAPHER_DB_PASS ?? ""
export const GRAPHER_DB_HOST: string =
    stagingDb?.host ?? serverSettings.GRAPHER_DB_HOST ?? "localhost"
// The OWID stack uses 3307, but incase it's unset, assume user is running a local setup
export const GRAPHER_DB_PORT: number =
    stagingDb?.port ??
    parseIntOrUndefined(serverSettings.GRAPHER_DB_PORT) ??
    3306

export const GRAPHER_TEST_DB_NAME: string =
    serverSettings.GRAPHER_TEST_DB_NAME ?? "owid"
export const GRAPHER_TEST_DB_USER: string =
    serverSettings.GRAPHER_TEST_DB_USER ?? "root"
export const GRAPHER_TEST_DB_PASS: string =
    serverSettings.GRAPHER_TEST_DB_PASS ?? ""
export const GRAPHER_TEST_DB_HOST: string =
    serverSettings.GRAPHER_TEST_DB_HOST ?? "localhost"
// The OWID stack uses 3307, but incase it's unset, assume user is running a local setup
export const GRAPHER_TEST_DB_PORT: number =
    parseIntOrUndefined(serverSettings.GRAPHER_TEST_DB_PORT) ?? 3306

export const BAKED_SITE_DIR: string =
    serverSettings.BAKED_SITE_DIR ?? path.resolve(BASE_DIR, "bakedSite") // Where the static build output goes
export const ALGOLIA_SECRET_KEY: string =
    serverSettings.ALGOLIA_SECRET_KEY ?? ""
export const ALGOLIA_INDEXING: boolean =
    serverSettings.ALGOLIA_INDEXING === "true"
export const TURBOPUFFER_API_KEY: string =
    serverSettings.TURBOPUFFER_API_KEY ?? ""
// Lets indexToTurbopuffer write production's namespaces (baker/turbopuffer/readme.md)
export const TURBOPUFFER_INDEXING: boolean =
    serverSettings.TURBOPUFFER_INDEXING === "true"
// Gives each staging server its own namespaces (baker/turbopuffer/readme.md)
export const TURBOPUFFER_NAMESPACE_PREFIX: string =
    serverSettings.TURBOPUFFER_NAMESPACE_PREFIX ?? ""
// The regions the indexer writes by default, comma-separated: Frankfurt
// (aws-eu-central-1) alone when unset (parseTurbopufferRegions)
export const TURBOPUFFER_REGIONS: string =
    serverSettings.TURBOPUFFER_REGIONS ?? ""

export const UNCATEGORIZED_TAG_ID: number =
    parseIntOrUndefined(serverSettings.UNCATEGORIZED_TAG_ID) ?? 375

// Should the static site output be baked when relevant database items change
export const BAKE_ON_CHANGE: boolean = serverSettings.BAKE_ON_CHANGE === "true"
export const CLOUDFLARE_AUD: string = serverSettings.CLOUDFLARE_AUD ?? ""

// make and bash handle spaces in env variables differently.
// no quotes - wait-for-mysql.sh will break: "PRIVATE: command not found"
// quotes - wait-for-mysql.sh will work, but the variable will be double-quoted in node: '"-----BEGIN PRIVATE etc..."'
// escaped spaces - wait-for-mysql.sh will work, but the backslashes will exist in node: "-----BEGIN\ PRIVATE\ etc..."
export const GDOCS_PRIVATE_KEY: string = (
    serverSettings.GDOCS_PRIVATE_KEY ?? ""
)
    .replaceAll('"', "")
    .replaceAll("'", "")
export const GDOCS_CLIENT_EMAIL: string = clientSettings.GDOCS_CLIENT_EMAIL
/** Drive folder for gdoc migration test docs */
export const GDOCS_MIGRATION_TEST_FOLDER: string =
    serverSettings.GDOCS_MIGRATION_TEST_FOLDER ?? ""

export const GDOCS_DONATE_FAQS_DOCUMENT_ID: string =
    serverSettings.GDOCS_DONATE_FAQS_DOCUMENT_ID ?? ""

// Drive folder that POST /gdocs/archieml creates docs in when the request
// names none
export const GDOCS_EDIT_GDOC_FOLDER_ID: string =
    serverSettings.GDOCS_EDIT_GDOC_FOLDER_ID ?? ""

// Chart preview images in gdocs are fetched by Google's servers, so these must
// be publicly reachable. That's why they default to production in every
// environment: local dev and staging thumbnail URLs aren't reachable by Google
// (or, on staging, even by the server itself).
export const GDOCS_CHART_PREVIEW_GRAPHER_URL: string =
    serverSettings.GDOCS_CHART_PREVIEW_GRAPHER_URL ??
    "https://ourworldindata.org/grapher"
export const GDOCS_CHART_PREVIEW_EXPLORER_URL: string =
    serverSettings.GDOCS_CHART_PREVIEW_EXPLORER_URL ??
    "https://ourworldindata.org/explorers"

// Load R2 credentials from rclone config
let rcloneConfig: any = {}
const rcloneConfigPath = path.join(os.homedir(), ".config/rclone/rclone.conf")
if (fs.existsSync(rcloneConfigPath)) {
    rcloneConfig = ini.parse(fs.readFileSync(rcloneConfigPath, "utf-8"))
}

// extract R2 credentials from rclone config as defaults
export const R2_ENDPOINT: string =
    serverSettings.R2_ENDPOINT ||
    rcloneConfig["owid-r2"]?.endpoint ||
    "https://078fcdfed9955087315dd86792e71a7e.r2.cloudflarestorage.com"
export const R2_ACCESS_KEY_ID: string =
    serverSettings.R2_ACCESS_KEY_ID ||
    rcloneConfig["owid-r2"]?.access_key_id ||
    ""
export const R2_SECRET_ACCESS_KEY: string =
    serverSettings.R2_SECRET_ACCESS_KEY ||
    rcloneConfig["owid-r2"]?.secret_access_key ||
    ""
export const R2_REGION: string =
    serverSettings.R2_REGION || rcloneConfig["owid-r2"]?.region || "auto"

export const CLOUDFLARE_ACCOUNT_ID: string =
    serverSettings.CLOUDFLARE_ACCOUNT_ID || ""

export const CLOUDFLARE_IMAGES_API_KEY: string =
    serverSettings.CLOUDFLARE_IMAGES_API_KEY || ""

// Email notifications send job (baker/emailNotifications/). The subscriber
// data lives in a Cloudflare D1 database, which the job (running on our own
// infra) accesses remotely via the Cloudflare HTTP API.
// API token with D1 read/write permission for the email notifications
// database.
export const EMAIL_NOTIFICATIONS_CLOUDFLARE_API_TOKEN: string =
    serverSettings.EMAIL_NOTIFICATIONS_CLOUDFLARE_API_TOKEN || ""
export const EMAIL_NOTIFICATIONS_D1_DATABASE_ID: string =
    serverSettings.EMAIL_NOTIFICATIONS_D1_DATABASE_ID || ""
// Required when running an email-notification send outside dry-run mode.
export const POSTMARK_SERVER_TOKEN: string =
    serverSettings.POSTMARK_SERVER_TOKEN || ""
// Point this at the local Postmark catcher (yarn postmarkCatcher) to inspect
// emails during development without sending anything.
export const POSTMARK_API_BASE_URL: string =
    serverSettings.POSTMARK_API_BASE_URL || "https://api.postmarkapp.com"
// Only for moving the Mailchimp RSS newsletters to email notifications
// (baker/emailNotifications/mailchimpMigration).
export const MAILCHIMP_API_KEY: string = serverSettings.MAILCHIMP_API_KEY || ""

export const OWID_ASSETS_R2_ACCESS_KEY: string =
    serverSettings.OWID_ASSETS_R2_ACCESS_KEY || ""
export const OWID_ASSETS_R2_SECRET_KEY: string =
    serverSettings.OWID_ASSETS_R2_SECRET_KEY || ""
export const OWID_ASSETS_R2_BUCKET: string | undefined =
    serverSettings.OWID_ASSETS_R2_BUCKET

export const GRAPHER_CONFIG_R2_BUCKET: string | undefined =
    serverSettings.GRAPHER_CONFIG_R2_BUCKET
export const GRAPHER_CONFIG_R2_BUCKET_PATH: string | undefined =
    serverSettings.GRAPHER_CONFIG_R2_BUCKET_PATH

export const DATA_API_URL: string = clientSettings.DATA_API_URL
// Where the ETL of this environment publishes the files dataset pages are built
// from. Production publishes them to the catalog; a staging server sets its own
// folder, e.g. "https://api-staging.owid.io/staging-site-<branch>/v1/dataset-pages".
// Only the bake reads it, so it stays out of the client bundle.
export const DATASET_PAGES_URL: string =
    serverSettings.DATASET_PAGES_URL || PRODUCTION_CATALOG_URL
export const CATALOG_URL: string = clientSettings.CATALOG_URL

export const FEATURE_FLAGS = clientSettings.FEATURE_FLAGS

export const BUILDKITE_API_ACCESS_TOKEN: string =
    serverSettings.BUILDKITE_API_ACCESS_TOKEN ?? ""
export const BUILDKITE_DEPLOY_CONTENT_PIPELINE_SLUG: string =
    serverSettings.BUILDKITE_DEPLOY_CONTENT_PIPELINE_SLUG ||
    "owid-deploy-content-master"
export const BUILDKITE_BRANCH: string =
    serverSettings.BUILDKITE_BRANCH || "master"
export const BUILDKITE_DEPLOY_CONTENT_SLACK_CHANNEL: string =
    serverSettings.BUILDKITE_DEPLOY_CONTENT_SLACK_CHANNEL || "C06EWA0DK4H" // #content-updates

export const ANTHROPIC_API_KEY: string = serverSettings.ANTHROPIC_API_KEY ?? ""

export const SLACK_BOT_OAUTH_TOKEN: string =
    serverSettings.SLACK_BOT_OAUTH_TOKEN ?? ""

export const SLACK_ALGOLIA_INDEXING_CHANNEL_ID: string =
    serverSettings.SLACK_ALGOLIA_INDEXING_CHANNEL_ID ?? ""

export const SLACK_CONFIG_VALIDATION_CHANNEL_ID: string =
    serverSettings.SLACK_CONFIG_VALIDATION_CHANNEL_ID ?? "C5JJW19PS" // #developers-errors-server

export const LEGACY_WORDPRESS_IMAGE_URL: string =
    serverSettings.LEGACY_WORDPRESS_IMAGE_URL ??
    "https://assets.ourworldindata.org/uploads"

// search evaluation
export const SEARCH_EVAL_URL: string =
    "https://pub-ec761fe0df554b02bc605610f3296000.r2.dev"

export const FIGMA_API_KEY: string = process.env.FIGMA_API_KEY ?? ""

export const SVG_TESTER_REPO_PATH: string =
    serverSettings.SVG_TESTER_REPO_PATH ?? "../owid-grapher-svgs"
