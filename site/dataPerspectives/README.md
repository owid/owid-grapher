# Data perspectives (beta)

A **perspective** is a titled view of a data page's chart, such as "Where do people live longest today?" on the life expectancy map. Choosing one redraws the live chart. The beta tests, on a few data pages, whether perspectives help first-time visitors who look at a chart and don't know what to do with it.

It is an experiment (`data-perspectives-v1`), assigned per visitor within each page, on wide screens only.

## The four arms

| Arm                  | Panel of perspectives next to the chart | The chart opens on                        |
| -------------------- | --------------------------------------- | ----------------------------------------- |
| `control`            | No                                      | Its usual default view                    |
| `panel`              | Yes                                     | Its usual default view                    |
| `lead-default`       | No                                      | The page's lead perspective               |
| `panel-lead-default` | Yes                                     | The lead perspective, chosen in the panel |

- The lead view is applied only when the URL carries no chart settings, so a shared link keeps its view.
- Below 1248px wide, every arm behaves as control. From that width up, the chart next to the panel is still wide enough (over 940px) for Grapher's always-open entity selector.

## How an arm reaches the page

Data pages are baked once for everyone, so the same markup is baked for every arm:

1. The experiments middleware (`functions/_common/experiments.ts`) assigns the arm, stores it in a cookie and adds `exp-data-perspectives-v1--<arm>` to `<body>`.
2. `DataPerspectives.scss` shows the heading and panel when it sees a panel arm's class. Without one, the wrapper is `display: contents` and they are hidden, so the page lays out exactly as one without perspectives. Nothing shifts when the page hydrates.
3. In the browser, `DataPerspectives.tsx` reads the arm from `<body>`, draws the visitor's entries and, in the lead arms, hands the chart the lead view before it is created.

The panel's entries render in the browser only, because they depend on the visitor's draw.

## What a visitor sees

- **Panel:** a heading ("Try these views") with the Beta flag, the list of entries, and a footer that stays in place while the list scrolls.
- **Entries:** an entry is pressed while the chart shows its view. When the visitor changes the chart themselves, no entry is pressed. An entry chosen while the chart is still loading is applied as soon as the chart is ready.
- **Going back:** once a visitor has chosen a perspective, "Back to previous view" in the footer (or pressing the chosen entry again) returns to the view they had before: their own view if they had set one up, otherwise the chart's default. A chart that opens on the lead perspective has no previous view, so there the button only appears after a choice.
- **Order:** shuffled once per visitor and kept on refresh, so a perspective's pull can be told apart from its position. In the lead arms the lead comes first.
- **Titles:** each perspective has a question title and a claim title. A visitor sees one of them per perspective, and every batch of five mixes the two styles.
- **More perspectives:** the panel opens with five entries. "Show more views" reveals the next five, until the page runs out. Each visitor sees at most twenty (`MAX_PERSPECTIVES_SHOWN`); the limit is set high while the perspectives are being written, so that every one can be seen and reviewed. Lower it before launch if a page should only show a draw.
- **Related charts:** a link in the footer jumps to the page's related charts, for visitors who find nothing in the list.
- **Next step:** after a visitor chooses a perspective, a link to that perspective's article ("Go deeper") appears below it, indented under the entry.
- **Collapsing:** a button in the heading collapses the panel to a rail the height of the chart; pressing the rail brings it back. It is not remembered across page views.
- **Beta flag:** next to the heading; on hover or focus it explains that this is an experiment and links to the feedback page.

With the panel, Grapher's entity selector on the chart's other side gets a matching collapse button; "Edit countries and regions" brings it back. This is a Grapher option (`isEntitySelectorPanelCollapsible`) that is off everywhere else, so the control arm and other pages are unchanged.

The draw is seeded by a random number kept in the browser's `localStorage` (`drawPerspectives.ts`). It is never sent anywhere; only the resulting order and title styles are logged.

## Adding, changing or dropping a page

1. Edit `DATA_PERSPECTIVES_BETA_SLUGS` in `packages/@ourworldindata/utils/src/experiments/constants.ts`.
2. Edit the page's entry in `perspectivePagesData.ts`.

All twelve pages have drafted perspectives: ten on most, seven on the natural disasters page (all its chart supports), and more on the fertility rate and life expectancy pages, which also carry perspectives written up from a list of staff ideas. They were drafted with an LLM against each chart's data, then re-checked by an independent review that recomputed every claim, and every view was clicked through on the page. No author has signed them off yet: each page keeps `isPlaceholder: true` until one has.

Writing a perspective:

- **`config`:** set the view up on the live chart and copy the query string.
- **`id`:** short (12 characters at most) and stable, since it is logged.
- **`article`:** give perspectives different articles where we have them. If every perspective links to the page's one article, the link says nothing about the perspective just chosen. The best target is a data insight built on the same view (`slug: "data-insights/<slug>"`); a loose match is worse than none, since the page's article is used then.

Two things only show up on the running page, so check each new perspective there:

- Its thumbnail and view look right.
- It isn't the same view as the chart's default or another perspective. The browser console warns about both outside production.

A perspective is one view today. Everything reads it through `getPerspectiveView`, so turning a perspective into several steps later changes that function and the type, not its callers.

## Launching

The experiment has no paths until `DATA_PERSPECTIVES_BETA_IS_LIVE` (same constants file) is `true`, so before launch nobody is assigned an arm.

It is a switch and not a 100% control arm on purpose: an arm cookie lasts until the experiment expires, so visitors assigned to control before launch would stay in control and skew the split.

To launch: replace the placeholder text, remove `isPlaceholder` from each page, set the switch, and rebake. A test fails if the switch is on while a listed page has no perspectives or still has placeholder text.

## Previewing on staging and local dev

Outside production these URL parameters work on any beta page. A choice sticks for the browser tab and stays in the address bar, so the link can be copied and shared. `off`, or any unknown value, clears a choice.

The arms only take effect in a window at least 1248px wide; in a narrower one, a previewed arm shows a note saying so.

| Parameter                | Values                                                                           |
| ------------------------ | -------------------------------------------------------------------------------- |
| `perspectivesArm`        | `control`, `panel`, `lead-default`, `panel-lead-default`                         |
| `perspectivesNextStep`   | `in-dp` (default), `in-dp-detail`, `below-list`, `below-chart`, `static`, `none` |
| `perspectivesThumbnails` | `side` (default), `stacked`, `none`                                              |
| `perspectivesLayout`     | `sidebar` (default), `strip` (a row of cards above the chart)                    |

- **Next step:** `in-dp` puts the chosen perspective's article link right below it; `in-dp-detail` adds the article's authors and excerpt; `below-list` and `below-chart` move the same link; `static` always shows the page's article at the end of the panel; `none` shows no link.
- **Thumbnails:** `side` is a small thumbnail next to the title; `stacked` puts the title above a thumbnail the size of those in the all-charts block (158 x 84), which makes the list scroll; `none` shows titles only.

These exist to compare designs before launch; production always uses the defaults. Local dev has no experiments middleware, so there an arm only shows with `perspectivesArm`.

## Analytics

All events are `owid.site_click` with `eventAction` `data_perspectives_<name>`, and everything the analysis needs is in `eventTarget`:

| Name                 | `eventTarget`                                          | When                                                           |
| -------------------- | ------------------------------------------------------ | -------------------------------------------------------------- |
| `eligible`           | The arm                                                | Once per page view, in every arm, if the screen is wide enough |
| `shown`              | The first five entries in order, e.g. `china:q\|map:c` | Once per page view, when the panel is seen                     |
| `more`               | The entries revealed, in the same form                 | "Show more views" is pressed                                   |
| `click`              | `<id>:<style>:<position>`, e.g. `china:q:3`            | A perspective is chosen                                        |
| `undo`               | `<id>:<toggle or button>`                              | The visitor goes back to their previous view                   |
| `article_click`      | `<id, or - if none>:<next-step design>`                | The next-step link is followed                                 |
| `related_click`      | The number of entries on show                          | The link to related charts is followed                         |
| `collapse`, `expand` | `panel`                                                | The panel is collapsed or brought back                         |

- **Compare arms on `eligible` page views.** It is logged in control too, so every arm is measured on visitors whose screen could have shown the panel.
- Style is `q` (question) or `c` (claim). Position counts from 1.
- The visitor's arm is on every event of the page view through the experiment params, as for any experiment.
- Choosing a perspective fires no Grapher event, so what a visitor did after a tap can be read from the order of events.
- Collapsing Grapher's entity selector is logged by Grapher, as entity selector events `collapse` and `expand`.

## Thumbnails

Thumbnails are requested with `imType=thumbnail&imMinimal=1`, which production serves today. The all-charts block (owid-grapher#7785, on top of #7769) introduces typed image requests: it uses the simplified variant with entity names only and a larger font, and adds a text-free mode. Once that lands, build the URL from a shared request the same way, so equivalent thumbnails share a cache entry.

## Ideas noted, not built

- **Readers save their own perspectives:** a "+ Save this view" entry that keeps a view in the browser only, clearly not saved to our site.
- **A drawer on narrower screens**, like Grapher's entity selector drawer. Left out: it puts the perspectives behind a click, which is what the beta is testing they don't need.
- **Richer next step:** the article's image with its title. (Authors and excerpt can be previewed with `perspectivesNextStep=in-dp-detail`; for launch they would come from the article at bake time, not be typed in `perspectivePages.ts`.)
- **Remembering a collapsed panel** across page views.

## Files

| File                                | What it holds                                                   |
| ----------------------------------- | --------------------------------------------------------------- |
| `perspectivePages.ts`               | The format of a page's perspectives, and how to read them       |
| `perspectivePagesData.ts`           | The perspectives of each beta page, and the articles they link  |
| `drawPerspectives.ts`               | A visitor's draw: which perspectives, their order, their titles |
| `perspectivesArm.ts`                | Reading the arm and the preview parameters                      |
| `perspectiveViews.ts`               | Applying a view to the chart and comparing views                |
| `DataPerspectives.tsx`              | The wrapper around the chart: arm, selection, undo, tracking    |
| `PerspectivesPanel.tsx`             | The list of entries                                             |
| `PerspectivesNextStep.tsx`          | The link to the article                                         |
| `PerspectivesBetaFlag.tsx`          | The Beta flag and its tooltip                                   |
| `DataPerspectivesPreviewScript.tsx` | The inline script behind the preview parameters                 |

It started from the prototype in [#7335](https://github.com/owid/owid-grapher/pull/7335).
