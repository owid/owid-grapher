import { MigrationInterface, QueryRunner } from "typeorm"

// Fills in who published and who last edited the multi-dims that existed
// before AddAuthorshipToMultiDimDataPages1796676717505, which left them NULL.
//
// Published: publishing in the admin requests a content deploy, whose message
// reads "Publishing multidimensional chart <slug> (by <person>)". Each row is
// the last unpublished → published transition found in those messages, kept
// for pages unpublished since, as the admin does.
//
// Last edited: whatever last set updatedAt. Either a publish in the admin, or
// a push from an ETL deploy, credited as the ETL now credits its pushes: to
// the author of the PR that the deploy shipped, or to "ETL" (user 74) for
// automatic updates, which have no PR. Where a grapher migration last touched
// the row, the last person to change the multi-dim's ETL step.
//
// Only fills NULLs, so values set since the columns were added win, and keeps
// updatedAt as it is. An editor is only credited, and on rollback only
// cleared, while updatedAt is still the one it was inferred from: any edit
// since then has its own editor.

// [multi-dim id, publishedAt (UTC), publishedByUserId]
const PUBLISHED: [number, string, number][] = [
    [1634, "2026-11-26 13:53:44", 52], // air-pollution
    [1827, "2026-10-20 13:26:55", 79], // migration-origin-destination
    [2390, "2025-09-15 12:03:08", 77], // vaccination-coverage-who-unicef
    [2713, "2025-09-02 09:02:02", 72], // school-enrolment
    [2729, "2025-09-02 09:16:11", 72], // years-of-schooling
    [2875, "2025-09-02 12:41:12", 72], // school-completion
    [3002, "2025-09-02 12:30:15", 72], // education-spending
    [3175, "2025-09-02 09:16:11", 72], // literacy
    [3372, "2025-09-02 12:41:12", 72], // academic-performance
    [3402, "2025-09-02 12:30:15", 72], // children-not-in-school
    [3407, "2025-09-02 12:41:12", 72], // learning-outcomes
    [3786, "2025-09-02 12:41:12", 72], // female-teachers
    [3792, "2025-09-02 13:43:22", 72], // qualified-and-trained-teachers
    [5238, "2025-11-20 18:43:25", 52], // religious-composition
    [5874, "2026-11-14 15:41:59", 52], // minerals
    [5887, "2026-02-23 19:19:46", 62], // ilo-national-vs-modeled-data
    [6362, "2026-01-27 11:06:19", 72], // plastic-waste-generation
    [6363, "2026-01-27 10:59:29", 72], // plastic-pollution
    [6450, "2026-02-23 19:19:46", 62], // labor-force-participation-rate
    [6490, "2026-01-30 14:08:31", 72], // plastic-waste-trade
    [6492, "2026-01-30 14:08:31", 72], // plastic-entering-ocean
    [6671, "2026-07-22 15:32:18", 62], // gini-coefficient-wb
    [6672, "2026-07-22 15:32:18", 62], // palma-ratio-wb
    [6673, "2026-07-22 15:32:18", 62], // incomes-across-distribution-wb
    [6675, "2026-07-22 15:21:48", 62], // gini-coefficient-lis
    [6676, "2026-07-22 15:32:18", 62], // relative-poverty-lis (unpublished since)
    [6677, "2026-07-22 15:32:18", 62], // incomes-across-distribution-lis
    [6678, "2026-07-22 15:32:18", 62], // palma-ratio-wid
    [6679, "2026-07-22 15:32:18", 62], // gini-coefficient-wid
    [6680, "2026-07-22 15:32:18", 62], // incomes-of-the-richest
    [7314, "2026-03-25 17:23:52", 79], // ihme-deaths-air-pollution
    [7588, "2026-04-07 16:48:59", 46], // fertilizer-use
    [8175, "2026-11-24 17:34:10", 52], // population-and-demography
    [8189, "2026-05-06 13:03:45", 58], // natural-disasters-economic-damages
    [8190, "2026-05-06 13:03:45", 58], // natural-disasters-deaths
    [8191, "2026-05-06 13:03:45", 58], // natural-disasters-people-affected
    [9062, "2026-07-22 15:32:18", 62], // wealth-share-richest
    [10267, "2026-08-07 08:09:06", 58], // fossil-fuels
    [10268, "2026-08-07 08:09:06", 58], // energy-mix
    [10269, "2026-08-07 08:09:06", 58], // electricity-mix
    [10394, "2026-08-13 13:49:37", 79], // migrant-populations
    [10395, "2026-08-13 13:49:37", 79], // asylum-seekers-and-refugees
    [10396, "2026-08-13 13:38:20", 79], // net-migration-metrics
    [10397, "2026-08-13 13:49:37", 79], // remittances
    [10398, "2026-08-13 13:38:20", 79], // internal-displacement
    [13640, "2026-10-27 12:29:53", 14], // ways-of-dealing-with-anxiety-depression
    [13643, "2026-10-27 15:19:15", 14], // prevalence-of-mental-disorders
    [13656, "2026-10-28 12:34:14", 14], // mental-health-prevalence-by-sex
    [13661, "2026-10-28 15:56:02", 14], // mental-disorders-prevalence-by-age
    [13873, "2026-11-11 00:35:22", 52], // impacts-of-energy-sources
    [13888, "2026-11-11 18:09:11", 52], // fish-stocks
    [13889, "2026-11-11 22:09:13", 52], // countries-in-conflict-data
    [13902, "2026-11-12 17:02:19", 52], // food-prices
    [13905, "2026-11-12 21:04:20", 52], // fertilizers
    [13938, "2026-11-14 21:11:19", 52], // animal-welfare
    [13967, "2026-11-16 13:49:08", 52], // plastic-waste-and-pollution
    [13987, "2026-11-17 15:20:08", 52], // conflict-data-source
    [13988, "2026-11-17 15:24:35", 52], // conflict-data
    [13991, "2026-11-17 21:41:56", 52], // climate-change
    [14028, "2026-11-18 14:40:58", 52], // inequality-lis
    [14036, "2026-11-18 20:07:53", 52], // incomes-across-distribution-lis-explorer
    [14037, "2026-11-18 20:27:22", 52], // poverty-lis
    [14068, "2026-11-20 16:06:39", 52], // global-food
    [14105, "2026-11-23 12:39:03", 14], // adult-obesity
    [14106, "2026-11-23 15:38:04", 52], // crop-yields
    [14120, "2026-11-24 17:24:02", 52], // covid
    [14121, "2026-11-23 17:49:32", 52], // habitat-loss
    [14211, "2026-11-26 12:42:57", 46], // chickens-killed-for-eggs
    [14240, "2026-11-25 23:33:44", 52], // monkeypox
    [14289, "2026-11-26 14:26:51", 52], // food-footprints
    [14300, "2026-11-26 18:00:51", 52], // democracy
    [14313, "2026-11-27 10:41:10", 46], // notable-ai-models
    [14344, "2026-11-30 16:30:40", 52], // co2
    [14345, "2026-11-30 16:50:38", 52], // influenza
    [14367, "2026-12-03 23:11:58", 52], // global-health
    [14390, "2026-12-02 15:42:22", 79], // drinking-water
    [14393, "2026-12-02 15:42:22", 79], // sanitation
    [14394, "2026-12-02 15:42:22", 79], // handwashing-facilities
    [14426, "2026-12-03 22:28:46", 52], // ipcc-scenarios
]

// [multi-dim id, lastEditedByUserId, updatedAt it was inferred from (UTC)]
const LAST_EDITED: [number, number, string][] = [
    [2, 52, "2026-01-08 10:39:36"], // covid-boosters
    [10, 52, "2026-01-08 10:39:36"], // covid-vax-breakdowns
    [1469, 74, "2025-07-24 06:33:22"], // causes-of-death
    [1470, 59, "2026-10-19 21:04:01"], // energy-prices
    [1471, 74, "2026-11-23 06:36:19"], // covid-cases
    [1472, 74, "2026-11-23 06:36:19"], // covid-deaths
    [1473, 74, "2026-11-23 06:36:20"], // covid-hospital
    [1474, 74, "2026-11-23 06:36:20"], // covid-vax
    [1475, 74, "2026-11-23 06:36:21"], // covid-xm
    [1476, 74, "2026-11-23 06:36:21"], // covid-covax
    [1477, 74, "2026-11-23 06:36:22"], // covid-models
    [1478, 74, "2026-11-23 06:36:22"], // covid-xm-models
    [1479, 74, "2026-11-23 06:36:23"], // covid-cases-tests
    [1480, 74, "2026-11-23 06:36:24"], // covid-mobility
    [1631, 52, "2025-05-13 00:27:00"], // (no slug)
    [1634, 52, "2026-11-26 13:53:44"], // air-pollution
    [1827, 79, "2026-11-23 23:31:13"], // migration-origin-destination
    [1969, 52, "2025-05-13 00:27:00"], // (no slug)
    [2138, 52, "2025-05-13 00:27:11"], // (no slug)
    [2150, 62, "2026-11-10 10:31:36"], // conflict-since-1800-mars
    [2389, 79, "2026-10-09 12:37:12"], // (no slug)
    [2390, 79, "2026-11-23 23:31:28"], // vaccination-coverage-who-unicef
    [2392, 79, "2026-11-23 23:31:42"], // conflict-since-1946-ucdp-prio
    [2404, 79, "2026-11-23 23:31:40"], // conflict-since-1989-ucdp
    [2478, 52, "2026-08-18 18:55:46"], // (no slug)
    [2523, 52, "2026-08-18 18:55:08"], // (no slug)
    [2713, 47, "2026-11-26 05:19:50"], // school-enrolment
    [2729, 52, "2026-12-07 23:08:01"], // years-of-schooling
    [2856, 52, "2026-07-21 12:55:19"], // dummy
    [2857, 52, "2026-08-18 18:55:44"], // (no slug)
    [2875, 47, "2026-11-26 05:19:41"], // school-completion
    [3002, 47, "2026-11-26 05:19:50"], // education-spending
    [3175, 47, "2026-11-26 05:19:41"], // literacy
    [3372, 79, "2026-11-17 12:33:33"], // academic-performance
    [3402, 47, "2026-11-26 05:19:54"], // children-not-in-school
    [3407, 47, "2026-11-26 05:19:42"], // learning-outcomes
    [3786, 47, "2026-11-26 05:19:53"], // female-teachers
    [3792, 47, "2026-11-26 05:19:44"], // qualified-and-trained-teachers
    [5238, 79, "2026-11-23 23:30:45"], // religious-composition
    [5324, 52, "2026-08-18 18:55:02"], // (no slug)
    [5362, 62, "2026-07-21 12:55:19"], // ilo-national-vs-modeled
    [5874, 58, "2026-12-07 10:11:42"], // minerals
    [5887, 79, "2026-11-23 23:30:36"], // ilo-national-vs-modeled-data
    [6362, 59, "2026-10-19 21:02:41"], // plastic-waste-generation
    [6363, 59, "2026-10-19 21:02:45"], // plastic-pollution
    [6450, 79, "2026-11-23 23:30:31"], // labor-force-participation-rate
    [6490, 46, "2026-12-05 22:56:34"], // plastic-waste-trade
    [6492, 79, "2026-11-23 23:31:13"], // plastic-entering-ocean
    [6671, 59, "2026-11-18 14:56:58"], // gini-coefficient-wb
    [6672, 59, "2026-11-18 14:56:58"], // palma-ratio-wb
    [6673, 79, "2026-11-23 23:30:40"], // incomes-across-distribution-wb
    [6674, 52, "2026-11-30 16:53:00"], // poverty
    [6675, 59, "2026-10-19 21:03:12"], // gini-coefficient-lis
    [6676, 59, "2026-10-19 21:03:16"], // relative-poverty-lis
    [6677, 59, "2026-10-19 21:03:11"], // incomes-across-distribution-lis
    [6678, 59, "2026-10-19 21:02:48"], // palma-ratio-wid
    [6679, 59, "2026-10-19 21:02:49"], // gini-coefficient-wid
    [6680, 79, "2026-11-23 23:30:19"], // incomes-of-the-richest
    [6915, 58, "2026-08-26 19:10:22"], // (no slug)
    [7314, 52, "2026-12-03 13:30:04"], // ihme-deaths-air-pollution
    [7588, 58, "2026-11-26 08:16:44"], // fertilizer-use
    [8175, 52, "2026-11-24 17:34:10"], // population-and-demography
    [8189, 79, "2026-11-23 23:31:19"], // natural-disasters-economic-damages
    [8190, 79, "2026-11-23 23:31:23"], // natural-disasters-deaths
    [8191, 79, "2026-11-23 23:31:23"], // natural-disasters-people-affected
    [8547, 74, "2026-11-23 06:36:24"], // covid-mdim
    [9062, 59, "2026-10-19 21:02:48"], // wealth-share-richest
    [9215, 62, "2026-11-13 11:11:23"], // children-in-hazardous-work
    [9216, 62, "2026-11-13 11:11:22"], // child-labor
    [10267, 58, "2026-11-26 14:03:09"], // fossil-fuels
    [10268, 58, "2026-11-26 14:03:14"], // energy-mix
    [10269, 58, "2026-11-26 14:03:17"], // electricity-mix
    [10394, 79, "2026-11-23 23:30:15"], // migrant-populations
    [10395, 52, "2026-11-25 19:41:44"], // asylum-seekers-and-refugees
    [10396, 49, "2026-11-10 14:06:19"], // net-migration-metrics
    [10397, 79, "2026-11-23 23:30:31"], // remittances
    [10398, 52, "2026-11-25 19:41:44"], // internal-displacement
    [13133, 14, "2026-10-14 13:58:55"], // (no slug)
    [13640, 46, "2026-11-10 18:14:14"], // ways-of-dealing-with-anxiety-depression
    [13643, 46, "2026-11-10 18:14:18"], // prevalence-of-mental-disorders
    [13656, 46, "2026-11-10 18:14:08"], // mental-health-prevalence-by-sex
    [13661, 46, "2026-11-10 18:14:11"], // mental-disorders-prevalence-by-age
    [13873, 52, "2026-11-12 22:17:11"], // impacts-of-energy-sources
    [13888, 52, "2026-11-12 22:17:12"], // fish-stocks
    [13889, 79, "2026-11-23 23:31:26"], // countries-in-conflict-data
    [13902, 58, "2026-12-07 10:11:23"], // food-prices
    [13905, 58, "2026-11-26 08:16:43"], // fertilizers
    [13938, 58, "2026-12-07 10:11:32"], // animal-welfare
    [13967, 46, "2026-12-05 22:56:35"], // plastic-waste-and-pollution
    [13968, 52, "2026-11-16 17:11:04"], // water-and-sanitation
    [13987, 79, "2026-11-23 23:32:17"], // conflict-data-source
    [13988, 79, "2026-11-23 23:32:42"], // conflict-data
    [13991, 58, "2026-12-07 10:11:23"], // climate-change
    [14028, 62, "2026-11-24 15:02:21"], // inequality-lis
    [14036, 62, "2026-11-24 15:02:37"], // incomes-across-distribution-lis-explorer
    [14037, 62, "2026-11-24 15:02:40"], // poverty-lis
    [14068, 58, "2026-11-26 08:18:54"], // global-food
    [14105, 79, "2026-11-23 23:30:41"], // adult-obesity
    [14106, 58, "2026-12-07 10:11:47"], // crop-yields
    [14109, 52, "2026-11-23 17:34:57"], // (no slug)
    [14110, 52, "2026-11-23 17:34:57"], // (no slug)
    [14111, 52, "2026-11-23 17:34:57"], // (no slug)
    [14112, 74, "2026-12-07 06:38:14"], // (no slug)
    [14113, 74, "2026-12-08 06:34:11"], // (no slug)
    [14114, 52, "2026-11-23 17:34:57"], // (no slug)
    [14115, 52, "2026-11-23 17:34:57"], // (no slug)
    [14116, 74, "2026-12-07 06:38:13"], // (no slug)
    [14117, 52, "2026-11-23 17:34:58"], // (no slug)
    [14118, 52, "2026-11-23 17:34:58"], // (no slug)
    [14119, 79, "2026-11-23 23:30:47"], // (no slug)
    [14120, 74, "2026-12-08 06:35:33"], // covid
    [14121, 52, "2026-11-23 17:49:32"], // habitat-loss
    [14211, 58, "2026-12-07 10:11:27"], // chickens-killed-for-eggs
    [14240, 52, "2026-11-25 23:33:44"], // monkeypox
    [14289, 52, "2026-11-26 17:30:28"], // food-footprints
    [14300, 59, "2026-12-07 13:27:17"], // democracy
    [14312, 14, "2026-11-27 15:49:41"], // births-fertility-national-vs-un
    [14313, 59, "2026-12-07 13:21:14"], // notable-ai-models
    [14344, 58, "2026-12-07 10:11:34"], // co2
    [14345, 74, "2026-12-08 06:34:29"], // influenza
    [14367, 74, "2026-12-08 06:37:16"], // global-health
    [14390, 79, "2026-12-04 10:55:23"], // drinking-water
    [14393, 79, "2026-12-04 10:55:23"], // sanitation
    [14394, 79, "2026-12-02 16:17:08"], // handwashing-facilities
    [14426, 52, "2026-12-03 22:28:46"], // ipcc-scenarios
]

export class BackfillMultiDimAuthorship1796735665244 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        for (const [id, publishedAt, publishedByUserId] of PUBLISHED) {
            await queryRunner.query(
                `-- sql
                UPDATE multi_dim_data_pages
                SET publishedAt = ?, publishedByUserId = ?, updatedAt = updatedAt
                WHERE id = ? AND publishedAt IS NULL AND publishedByUserId IS NULL`,
                [publishedAt, publishedByUserId, id]
            )
        }
        for (const [id, lastEditedByUserId, updatedAt] of LAST_EDITED) {
            await queryRunner.query(
                `-- sql
                UPDATE multi_dim_data_pages
                SET lastEditedByUserId = ?, updatedAt = updatedAt
                WHERE id = ? AND lastEditedByUserId IS NULL AND updatedAt = ?`,
                [lastEditedByUserId, id, updatedAt]
            )
        }
    }

    // Clears only what still holds the backfilled values
    public async down(queryRunner: QueryRunner): Promise<void> {
        for (const [id, publishedAt, publishedByUserId] of PUBLISHED) {
            await queryRunner.query(
                `-- sql
                UPDATE multi_dim_data_pages
                SET publishedAt = NULL, publishedByUserId = NULL, updatedAt = updatedAt
                WHERE id = ? AND publishedAt = ? AND publishedByUserId = ?`,
                [id, publishedAt, publishedByUserId]
            )
        }
        for (const [id, lastEditedByUserId, updatedAt] of LAST_EDITED) {
            await queryRunner.query(
                `-- sql
                UPDATE multi_dim_data_pages
                SET lastEditedByUserId = NULL, updatedAt = updatedAt
                WHERE id = ? AND lastEditedByUserId = ? AND updatedAt = ?`,
                [id, lastEditedByUserId, updatedAt]
            )
        }
    }
}
