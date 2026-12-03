import { describe, expect, it } from "vitest"
import { LinkedAuthor } from "@ourworldindata/types"
import { fillInFromUserPhotos } from "./DatapageHelpers.js"

const updatedAt = new Date("2026-10-01")

const author = (
    name: string,
    slug: string,
    featuredImage: string | null
): LinkedAuthor => ({ name, slug, featuredImage, updatedAt })

const userPhotos = [
    { fullName: "Mojmir Vinkler", photo: "MojmirVinkler.jpg", updatedAt },
    { fullName: "Bastian Herre", photo: "BastianHerre.jpg", updatedAt },
]

describe(fillInFromUserPhotos, () => {
    it("keeps author page photos as they are", () => {
        const authors = [author("Fiona Spooner", "fiona-spooner", "fiona.jpg")]

        expect(
            fillInFromUserPhotos(authors, ["Fiona Spooner"], userPhotos)
        ).toEqual(authors)
    })

    it("adds the user's photo for someone with no author page, matching across accents and linking them to the team page", () => {
        expect(
            fillInFromUserPhotos([], ["Mojmír Vinkler"], userPhotos)
        ).toEqual([author("Mojmír Vinkler", "", "MojmirVinkler.jpg")])
    })

    it("fills a photo-less author page from the user's photo, matching across titles", () => {
        expect(
            fillInFromUserPhotos(
                [author("Dr. Bastian Herre", "bastian-herre", null)],
                ["Dr. Bastian Herre"],
                userPhotos
            )
        ).toEqual([
            author("Dr. Bastian Herre", "bastian-herre", "BastianHerre.jpg"),
        ])
    })

    it("leaves out people with neither, so they show initials", () => {
        expect(fillInFromUserPhotos([], ["Lars Yencken"], userPhotos)).toEqual(
            []
        )
    })
})
