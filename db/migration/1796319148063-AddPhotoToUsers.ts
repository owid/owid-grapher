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
 * A user's photo is the filename of an image on the Images page. Data pages
 * show it beside the datasets the user manages when they have no author page
 * photo. Until now those photos came from the team page, so this copies them
 * over for the users without an author page photo.
 */
export class AddPhotoToUsers1796319148063 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`-- sql
            ALTER TABLE users ADD COLUMN photo VARCHAR(255) NULL`)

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
                WHERE NOT EXISTS (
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
                    `UPDATE users SET photo = ? WHERE id = ?`,
                    [photo, user.id]
                )
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE users DROP COLUMN photo`)
    }
}
