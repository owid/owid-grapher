import * as _ from "lodash-es"
import * as z from "zod"
import { latestGrapherSchema } from "../../../db/grapherConfigValidation.js"

/** Config keys that the server owns */
const SERVER_MANAGED_KEYS = ["$schema", "id", "version", "isPublished"]

export const configProperties = _.omit(
    latestGrapherSchema.properties,
    SERVER_MANAGED_KEYS
)
export const configKeys = Object.keys(configProperties)

/** (Part of) a chart config, as an agent sends it */
export const configPatch = z
    .record(z.string(), z.unknown())
    .refine(
        (patch) => !SERVER_MANAGED_KEYS.some((key) => key in patch),
        `must not contain ${SERVER_MANAGED_KEYS.join(", ")}`
    )

/** RFC 7386 JSON merge patch: objects merge, `null` removes, the rest replaces */
export function applyMergePatch(target: unknown, patch: unknown): unknown {
    if (!_.isPlainObject(patch)) return patch
    const result: Record<string, unknown> = _.isPlainObject(target)
        ? { ...(target as Record<string, unknown>) }
        : {}
    for (const [key, value] of Object.entries(
        patch as Record<string, unknown>
    )) {
        if (value === null) delete result[key]
        else result[key] = applyMergePatch(result[key], value)
    }
    return result
}

/** The schema of the given config properties, with the `$defs` they refer to */
export function configSchemaFor(keys: string[]): Record<string, unknown> {
    const properties = _.pick(configProperties, keys)
    const allDefs = (latestGrapherSchema.$defs ?? {}) as Record<string, unknown>
    const defs: Record<string, unknown> = {}
    const addReferencedDefs = (schema: unknown): void => {
        const refs = JSON.stringify(schema).matchAll(/"#\/\$defs\/([^"/]+)/g)
        for (const [, name] of refs) {
            if (name in defs) continue
            defs[name] = allDefs[name]
            addReferencedDefs(allDefs[name])
        }
    }
    addReferencedDefs(properties)
    return { properties, $defs: defs }
}
