# Data perspectives (beta)

A **perspective** is a titled view of a data page's chart, such as "Where do people live longest today?" on the life expectancy map. Choosing one redraws the live chart. The beta tests, on a few data pages, whether perspectives help first-time visitors who look at a chart and don't know what to do with it.

It is an experiment (`data-perspectives-v1`), assigned per visitor within each page, on desktop only.

## The four arms

| Arm                  | Panel of perspectives next to the chart | The chart opens on                          |
| -------------------- | --------------------------------------- | ------------------------------------------- |
| `control`            | No                                      | Its usual default view                      |
| `panel`              | Yes                                     | Its usual default view                      |
| `lead-default`       | No                                      | The page's lead perspective                 |
| `panel-lead-default` | Yes                                     | The lead perspective, selected in the panel |

- The lead view is applied only when the URL carries no chart settings, so a shared link keeps its view.
- Below desktop width (960px and under) every arm behaves as control.

## How an arm reaches the page

Data pages are baked once for everyone, so the same markup is baked for every arm:

1. The experiments middleware (`functions/_common/experiments.ts`) assigns the arm, stores it in a cookie and adds `exp-data-perspectives-v1--<arm>` to `<body>`.
2. `DataPerspectives.scss` shows the panel when it sees a panel arm's class. Without one, the wrapper is `display: contents` and the panel is hidden, so the page lays out exactly as one without perspectives. Nothing shifts when the page hydrates.
3. In the browser, `DataPerspectives.tsx` reads the arm from `<body>`, draws the visitor's entries and, in the lead arms, hands the chart the lead view before it is created.

The panel's entries render in the browser only, because they depend on the visitor's draw.

## What a visitor sees

- **Entries:** the perspectives plus a "Default view" entry. An entry is pressed while the chart shows its view; when the visitor changes the chart themselves, no entry is pressed.
- **Order:** shuffled once per visitor and kept on refresh, so a perspective's pull can be told apart from its position. In the lead arms the lead comes first.
- **Titles:** each perspective has a question title and a claim title. A visitor sees one of them per perspective, and every panel mixes the two styles.
- **More perspectives than fit:** a page may have more than five; each visitor then sees a stable draw of five.
- **Article link:** after a visitor chooses a perspective, a link to the page's article appears.

The draw is seeded by a random number kept in the browser's `localStorage` (`drawPerspectives.ts`). It is never sent anywhere; only the resulting order and title styles are logged.

## Adding, changing or dropping a page

1. Edit `DATA_PERSPECTIVES_BETA_SLUGS` in `packages/@ourworldindata/utils/src/experiments/constants.ts`.
2. Edit the page's entry in `perspectivePages.ts`.

Writing a perspective's `config`: set the view up on the live chart and copy the query string. Keep ids short (12 characters at most) and stable, since they are logged.

Two things only show up on the running page, so check each new perspective there:

- Its thumbnail and view look right.
- It isn't the same view as the default or another perspective. The browser console warns about this outside production.

A perspective is one view today. Everything reads it through `getPerspectiveView`, so turning a perspective into several steps later changes that function and the type, not its callers.

## Launching

The experiment has no paths until `DATA_PERSPECTIVES_BETA_IS_LIVE` (same constants file) is `true`, so before launch nobody is assigned an arm.

It is a switch and not a 100% control arm on purpose: an arm cookie lasts until the experiment expires, so visitors assigned to control before launch would stay in control and skew the split.

To launch: replace the placeholder text, remove `isPlaceholder` from each page, set the switch, and rebake. A test fails if the switch is on while a listed page has no perspectives or still has placeholder text.

## Previewing on staging and local dev

Outside production these URL parameters work on any beta page. A choice sticks for the browser tab, because Grapher drops unknown parameters from the URL once the chart is ready.

| Parameter                 | Values                                                          |
| ------------------------- | --------------------------------------------------------------- |
| `perspectivesArm`         | `control`, `panel`, `lead-default`, `panel-lead-default`, `off` |
| `perspectivesLayout`      | `sidebar` (default), `strip` (a row of cards above the chart)   |
| `perspectivesArticleLink` | `inline` (default, below the chosen entry), `footer`, `banner`  |

`off`, or any unknown value, clears a choice. The strip layout and the three article-link designs exist to compare designs before launch; production always uses the defaults.

Local dev has no experiments middleware, so there an arm only shows with `perspectivesArm`.

## Analytics

Three events, all `owid.site_click`, with everything the analysis needs in `eventTarget`:

| `eventAction`                    | `eventTarget`                                           | When                                       |
| -------------------------------- | ------------------------------------------------------- | ------------------------------------------ |
| `data_perspectives_shown`        | The entries in order, e.g. `default:-\|sweden:q\|map:c` | Once per page view, when the panel is seen |
| `data_perspective_click`         | `<id>:<style>:<position>`, e.g. `sweden:q:3`            | An entry is chosen                         |
| `data_perspective_article_click` | `<perspective id>:<link design>`, e.g. `sweden:inline`  | The article link is followed               |

- Style is `q` (question), `c` (claim) or `-` (the default view). Position counts from 1 and includes the default view.
- The visitor's arm is on every event of the page view through the experiment params, as for any experiment.
- Choosing a perspective fires no Grapher event, so what a visitor did after a tap can be read from the order of events.
- `eventContext` repeats the page, arm and layout as JSON. It only reaches GA4 if the tag manager forwards it for site clicks, so don't rely on it.

## Files

| File                                | What it holds                                                   |
| ----------------------------------- | --------------------------------------------------------------- |
| `perspectivePages.ts`               | The perspectives of each beta page, and their types             |
| `drawPerspectives.ts`               | A visitor's draw: which perspectives, their order, their titles |
| `perspectivesArm.ts`                | Reading the arm and the preview parameters                      |
| `perspectiveViews.ts`               | Applying a view to the chart and comparing views                |
| `DataPerspectives.tsx`              | The wrapper around the chart: arm, selection, tracking          |
| `PerspectivesPanel.tsx`             | The list of entries                                             |
| `PerspectivesArticleLink.tsx`       | The link to the article                                         |
| `DataPerspectivesPreviewScript.tsx` | The inline script behind the preview parameters                 |

It started from the prototype in [#7335](https://github.com/owid/owid-grapher/pull/7335).
