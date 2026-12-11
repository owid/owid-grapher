import { MinimalTagWithMetadata, TagGraphRole } from "@ourworldindata/types"

export type { MinimalTagWithMetadata } from "@ourworldindata/types"

/** What an area or orphan tag's colour and icon mean, for their hover text */
export const TAG_GRAPH_ROLE_DESCRIPTIONS = {
    area: "Top-level area used in site navigation",
    orphan: "Orphan tag that is not part of the tag graph",
} as const

export function getTagGraphRolesById(
    tags: readonly MinimalTagWithMetadata[]
): ReadonlyMap<number, TagGraphRole> {
    return new Map(tags.map((tag) => [tag.id, tag.tagGraphRole]))
}

export function getTagGraphRoleById(
    rolesById: ReadonlyMap<number, TagGraphRole>,
    tagId: number
): TagGraphRole {
    const role = rolesById.get(tagId)
    if (!role) throw new Error(`Tag graph role not found for tag ${tagId}`)
    return role
}
