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
// automatic updates, which have no PR. Multi-dims last touched by a grapher
// migration rather than by a person are left out.
//
// Only fills NULLs, so values set since the columns were added win, and keeps
// updatedAt as it is.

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

// [multi-dim id, lastEditedByUserId]
const LAST_EDITED: [number, number][] = [
    [1470, 59], // energy-prices
    [1471, 74], // covid-cases
    [1472, 74], // covid-deaths
    [1473, 74], // covid-hospital
    [1474, 74], // covid-vax
    [1475, 74], // covid-xm
    [1476, 74], // covid-covax
    [1477, 74], // covid-models
    [1478, 74], // covid-xm-models
    [1479, 74], // covid-cases-tests
    [1480, 74], // covid-mobility
    [1634, 52], // air-pollution
    [1827, 79], // migration-origin-destination
    [2150, 62], // conflict-since-1800-mars
    [2389, 79], // (no slug)
    [2390, 79], // vaccination-coverage-who-unicef
    [2392, 79], // conflict-since-1946-ucdp-prio
    [2404, 79], // conflict-since-1989-ucdp
    [2478, 52], // (no slug)
    [2523, 52], // (no slug)
    [2713, 47], // school-enrolment
    [2729, 52], // years-of-schooling
    [2857, 52], // (no slug)
    [2875, 47], // school-completion
    [3002, 47], // education-spending
    [3175, 47], // literacy
    [3372, 79], // academic-performance
    [3402, 47], // children-not-in-school
    [3407, 47], // learning-outcomes
    [3786, 47], // female-teachers
    [3792, 47], // qualified-and-trained-teachers
    [5238, 79], // religious-composition
    [5324, 52], // (no slug)
    [5874, 58], // minerals
    [5887, 79], // ilo-national-vs-modeled-data
    [6362, 59], // plastic-waste-generation
    [6363, 59], // plastic-pollution
    [6450, 79], // labor-force-participation-rate
    [6490, 46], // plastic-waste-trade
    [6492, 79], // plastic-entering-ocean
    [6671, 59], // gini-coefficient-wb
    [6672, 59], // palma-ratio-wb
    [6673, 79], // incomes-across-distribution-wb
    [6674, 52], // poverty
    [6675, 59], // gini-coefficient-lis
    [6676, 59], // relative-poverty-lis
    [6677, 59], // incomes-across-distribution-lis
    [6678, 59], // palma-ratio-wid
    [6679, 59], // gini-coefficient-wid
    [6680, 79], // incomes-of-the-richest
    [6915, 58], // (no slug)
    [7314, 52], // ihme-deaths-air-pollution
    [7588, 58], // fertilizer-use
    [8175, 52], // population-and-demography
    [8189, 79], // natural-disasters-economic-damages
    [8190, 79], // natural-disasters-deaths
    [8191, 79], // natural-disasters-people-affected
    [8547, 74], // covid-mdim
    [9062, 59], // wealth-share-richest
    [9215, 62], // children-in-hazardous-work
    [9216, 62], // child-labor
    [10267, 58], // fossil-fuels
    [10268, 58], // energy-mix
    [10269, 58], // electricity-mix
    [10394, 79], // migrant-populations
    [10395, 52], // asylum-seekers-and-refugees
    [10396, 49], // net-migration-metrics
    [10397, 79], // remittances
    [10398, 52], // internal-displacement
    [13133, 14], // (no slug)
    [13640, 46], // ways-of-dealing-with-anxiety-depression
    [13643, 46], // prevalence-of-mental-disorders
    [13656, 46], // mental-health-prevalence-by-sex
    [13661, 46], // mental-disorders-prevalence-by-age
    [13873, 52], // impacts-of-energy-sources
    [13888, 52], // fish-stocks
    [13889, 79], // countries-in-conflict-data
    [13902, 58], // food-prices
    [13905, 58], // fertilizers
    [13938, 58], // animal-welfare
    [13967, 46], // plastic-waste-and-pollution
    [13968, 52], // water-and-sanitation
    [13987, 79], // conflict-data-source
    [13988, 79], // conflict-data
    [13991, 58], // climate-change
    [14028, 62], // inequality-lis
    [14036, 62], // incomes-across-distribution-lis-explorer
    [14037, 62], // poverty-lis
    [14068, 58], // global-food
    [14105, 79], // adult-obesity
    [14106, 58], // crop-yields
    [14109, 52], // (no slug)
    [14110, 52], // (no slug)
    [14111, 52], // (no slug)
    [14112, 74], // (no slug)
    [14113, 74], // (no slug)
    [14114, 52], // (no slug)
    [14115, 52], // (no slug)
    [14116, 74], // (no slug)
    [14117, 52], // (no slug)
    [14118, 52], // (no slug)
    [14119, 79], // (no slug)
    [14120, 74], // covid
    [14121, 52], // habitat-loss
    [14211, 58], // chickens-killed-for-eggs
    [14240, 52], // monkeypox
    [14289, 52], // food-footprints
    [14300, 59], // democracy
    [14312, 14], // births-fertility-national-vs-un
    [14313, 59], // notable-ai-models
    [14344, 58], // co2
    [14345, 74], // influenza
    [14367, 74], // global-health
    [14390, 79], // drinking-water
    [14393, 79], // sanitation
    [14394, 79], // handwashing-facilities
    [14426, 52], // ipcc-scenarios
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
        for (const [id, lastEditedByUserId] of LAST_EDITED) {
            await queryRunner.query(
                `-- sql
                UPDATE multi_dim_data_pages
                SET lastEditedByUserId = ?, updatedAt = updatedAt
                WHERE id = ? AND lastEditedByUserId IS NULL`,
                [lastEditedByUserId, id]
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
        for (const [id, lastEditedByUserId] of LAST_EDITED) {
            await queryRunner.query(
                `-- sql
                UPDATE multi_dim_data_pages
                SET lastEditedByUserId = NULL, updatedAt = updatedAt
                WHERE id = ? AND lastEditedByUserId = ?`,
                [id, lastEditedByUserId]
            )
        }
    }
}
