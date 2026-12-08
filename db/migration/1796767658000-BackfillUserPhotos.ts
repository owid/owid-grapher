import { MigrationInterface, QueryRunner } from "typeorm"

interface TeamPagePerson {
    name: string
    image: string
}

/** "Dr. Mojmír Vinkler" and "Mojmir Vinkler" → "mojmir vinkler" */
const normalizeName = (name: string): string =>
    name
        .replace(/^(Dr\.|Professor)\s+/, "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase()

/** The name and image of every person block, however deeply nested */
function findPeople(
    node: unknown,
    people: TeamPagePerson[] = []
): TeamPagePerson[] {
    if (Array.isArray(node)) {
        for (const child of node) findPeople(child, people)
    } else if (node && typeof node === "object") {
        const { type, name, image } = node as Record<string, unknown>
        if (type === "person" && typeof name === "string" && image)
            people.push({ name, image: String(image) })
        for (const child of Object.values(node)) findPeople(child, people)
    }
    return people
}

/**
 * Until AddPhotoToUsers1796319148063, data pages took the photos of data
 * managers without an author page photo from the team page. This copies those
 * photos to the users they belong to, so the same people keep the same photo.
 *
 * Only fills NULLs, so a photo set in the admin since the column was added
 * wins, and running it twice changes nothing. A photo cleared in the admin is
 * NULL too, so where AddPhotoToUsers ran first (staging), this refills it.
 */
export class BackfillUserPhotos1796767658000 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        const [teamPage] = await queryRunner.query(`-- sql
            SELECT content->'$.body' AS body
            FROM posts_gdocs
            WHERE type = 'about-page' AND slug = 'team' AND published = 1`)
        if (!teamPage?.body) return
        const body: unknown =
            typeof teamPage.body === "string"
                ? JSON.parse(teamPage.body)
                : teamPage.body
        const photosByName = new Map(
            findPeople(body).map((person) => [
                normalizeName(person.name),
                person.image,
            ])
        )

        const usersWithoutAuthorPagePhoto: { id: number; fullName: string }[] =
            await queryRunner.query(`-- sql
                SELECT u.id, u.fullName
                FROM users u
                WHERE u.photo IS NULL
                AND NOT EXISTS (
                    SELECT 1 FROM posts_gdocs g
                    WHERE g.type = 'author'
                    AND g.published = 1
                    AND g.content->>'$.title' = u.fullName
                    AND COALESCE(g.content->>'$."featured-image"', '') != ''
                )`)
        for (const user of usersWithoutAuthorPagePhoto) {
            const photo = photosByName.get(normalizeName(user.fullName))
            if (photo)
                await queryRunner.query(
                    `-- sql
                    UPDATE users SET photo = ?, updatedAt = updatedAt WHERE id = ?`,
                    [photo, user.id]
                )
        }
    }

    public async down(): Promise<void> {
        // The photos go with the column, which AddPhotoToUsers drops
    }
}
