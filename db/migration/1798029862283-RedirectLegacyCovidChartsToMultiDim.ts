import { MigrationInterface, QueryRunner } from "typeorm"

// Early COVID charts that were replaced by views of the COVID data explorer.
// Their pages used to be baked from the explorer itself. The explorer is now a
// multi-dim, so send each one to the multi-dim view that shows the same metric.
const SOURCE_SLUGS_BY_TARGET_QUERY: [string, string[]][] = [
    [
        "metric=cases&interval=cum&relative=absolute&country=~OWID_WRL&zoomToSelection=true&hideControls=true",
        [
            "total-cases-covid-19",
            "total-confirmed-cases-of-covid-19",
            "total-cases-covid-19-who",
        ],
    ],
    [
        "metric=cases&interval=daily_new&relative=absolute&country=~OWID_WRL&zoomToSelection=true&hideControls=true",
        [
            "daily-cases-covid-19",
            "daily-new-confirmed-cases-of-covid-19",
            "daily-cases-covid-19-who",
        ],
    ],
    [
        "metric=deaths&interval=cum&relative=absolute&country=~OWID_WRL&zoomToSelection=true&hideControls=true",
        ["total-deaths-covid-19", "total-deaths-covid-19-who"],
    ],
    [
        "metric=deaths&interval=daily_new&relative=absolute&country=~OWID_WRL&zoomToSelection=true&hideControls=true",
        [
            "daily-deaths-covid-19",
            "daily-new-confirmed-deaths-due-to-covid-19",
            "daily-deaths-covid-19-who",
        ],
    ],
    [
        "metric=cases&interval=cum&relative=relative&yScale=log&zoomToSelection=true&hideControls=true",
        ["covid-confirmed-cases-per-million-since-1-per-million"],
    ],
    [
        "metric=deaths&interval=cum&relative=absolute&yScale=log&zoomToSelection=true&hideControls=true",
        [
            "covid-confirmed-deaths-since-5th-death",
            "covid-confirmed-deaths-since-10th-death",
        ],
    ],
    [
        "metric=cases&interval=cum&relative=absolute&yScale=log&zoomToSelection=true&hideControls=true",
        [
            "covid-confirmed-cases-since-100th-case",
            "covid-tests-since-100th-case",
        ],
    ],
    [
        "metric=cfr&interval=cum&relative=absolute&time=2020-03-14..&country=OWID_WRL~USA~ITA~BRA~ESP~SWE~DEU~IND~IRN&zoomToSelection=true&hideControls=true",
        ["case-fatality-rate-covid-19", "coronavirus-cfr"],
    ],
    [
        "metric=deaths&interval=cum&relative=relative&yScale=log&zoomToSelection=true&hideControls=true",
        ["covid-deaths-days-since-per-million"],
    ],
    [
        "metric=cases&interval=daily_new&relative=absolute&yScale=log&zoomToSelection=true&hideControls=true",
        [
            "covid-confirmed-daily-cases-epidemiological-trajectory",
            "covid-confirmed-daily-cases-since-100th-case",
        ],
    ],
    [
        "metric=deaths&interval=daily_new&relative=absolute&yScale=log&zoomToSelection=true&hideControls=true",
        ["covid-confirmed-daily-deaths-epidemiological-trajectory"],
    ],
    [
        "metric=deaths&interval=daily_new&relative=relative&yScale=log&zoomToSelection=true&hideControls=true",
        ["covid-daily-deaths-trajectory-per-million"],
    ],
    [
        "metric=cases&interval=daily_new&relative=relative&yScale=log&zoomToSelection=true&hideControls=true",
        ["covid-daily-cases-trajectory-per-million"],
    ],
    [
        "metric=tests&interval=cum&relative=relative&yScale=log&zoomToSelection=true&hideControls=true",
        ["total-tests-per-thousand-since-per-cap-death-threshold"],
    ],
    [
        "metric=cases&interval=cum&relative=relative&tab=map&country=GBR~USA~ESP~ITA~BRA~IND~KOR&zoomToSelection=true&hideControls=true",
        ["total-confirmed-cases-of-covid-19-per-million-people"],
    ],
    [
        "metric=cases&interval=daily_new&relative=relative&tab=map&country=GBR~USA~ESP~ITA~BRA~IND~KOR&zoomToSelection=true&hideControls=true",
        ["new-covid-cases-per-million"],
    ],
    [
        "metric=deaths&interval=cum&relative=relative&tab=map&country=GBR~USA~ESP~ITA~BRA~IND~KOR&zoomToSelection=true&hideControls=true",
        ["total-covid-deaths-per-million"],
    ],
    [
        "metric=deaths&interval=daily_new&relative=relative&tab=map&country=GBR~USA~ESP~ITA~BRA~IND~KOR&zoomToSelection=true&hideControls=true",
        ["new-covid-deaths-per-million"],
    ],
    [
        "metric=deaths&interval=daily_new&relative=relative&country=USA~GBR~ITA~DEU~KOR~ZAF~BRA&zoomToSelection=true&hideControls=true",
        ["daily-covid-deaths-per-million-7-day-average"],
    ],
    [
        "metric=cases&interval=avg_7d&relative=absolute&yScale=log&time=2020-02-22..latest&zoomToSelection=true&hideControls=true",
        ["daily-new-confirmed-cases-of-covid-19-tests-per-case"],
    ],
    [
        "metric=cases&interval=avg_7d&relative=relative&yScale=log&time=2020-02-22..latest&zoomToSelection=true&hideControls=true",
        ["daily-new-confirmed-cases-of-covid-19-per-million-tests-per-case"],
    ],
    [
        "metric=cases&interval=avg_7d&relative=absolute&time=2020-10-16..latest&country=USA~IND~GBR~DEU~BRA~MEX&zoomToSelection=true&hideControls=true",
        [
            "daily-covid-cases-7-day",
            "daily-covid-cases-7-day-average",
            "daily-covid-cases-3-day-average",
        ],
    ],
    [
        "metric=cases&interval=avg_7d&relative=relative&time=2020-03-01..latest&country=MEX~IND~USA~ITA~BRA~GBR~FRA~ESP&zoomToSelection=true&hideControls=true",
        ["daily-covid-cases-per-million-three-day-avg"],
    ],
    [
        "metric=deaths&interval=avg_7d&relative=relative&time=2020-03-01..latest&country=MEX~IND~USA~ITA~BRA~GBR~FRA~ESP&zoomToSelection=true&hideControls=true",
        ["daily-covid-deaths-per-million-3-day-avg"],
    ],
]

const REDIRECTS = SOURCE_SLUGS_BY_TARGET_QUERY.flatMap(([query, slugs]) =>
    slugs.map((slug) => ({
        source: `/grapher/${slug}`,
        target: `/grapher/covid?${query}`,
    }))
)

export class RedirectLegacyCovidChartsToMultiDim1798029862283 implements MigrationInterface {
    public async up(queryRunner: QueryRunner): Promise<void> {
        for (const { source, target } of REDIRECTS) {
            // A few of these charts already have a redirect. Keep it.
            await queryRunner.query(
                `-- sql
                INSERT INTO redirects (source, target)
                SELECT ?, ?
                WHERE NOT EXISTS (
                    SELECT 1 FROM redirects WHERE source = ?
                )`,
                [source, target, source]
            )
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        for (const { source, target } of REDIRECTS) {
            await queryRunner.query(
                "DELETE FROM redirects WHERE source = ? AND target = ?",
                [source, target]
            )
        }
    }
}
