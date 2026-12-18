An accordion collection of "key indicators" — datapage-linked charts
with a title, text summary, and source. Shown on the homepage. Each
`key-indicator` is an entry in the `[.+indicators]` section, not a
standalone component.

```archie
{.key-indicator-collection}
[.+indicators]
{.key-indicator}
datapageUrl: https://ourworldindata.org/grapher/child-mortality?time=earliest..latest
title: What share of children die before their fifth birthday?
source: Long-run estimates combining data from UN & Gapminder
[.+text]
What could be more tragic than the death of a young child? Child mortality, the death of children under the age of five, is still <a href="https://ourworldindata.org/much-better-awful-can-be-better">extremely common</a> in our world today.
The historical data makes clear that it doesn’t have to be this way: it <a href="https://ourworldindata.org/child-mortality-big-problem-in-brief">is possible</a> for societies to protect their children and reduce child mortality to very low rates. For child mortality to reach low levels, many things have to go right at the same time: <a href="https://ourworldindata.org/financing-healthcare">good healthcare</a>, <a href="https://ourworldindata.org/hunger-and-undernourishment">good nutrition</a>, <a href="https://ourworldindata.org/clean-water-sanitation">clean water and sanitation</a>, <a href="https://ourworldindata.org/maternal-mortality">maternal health</a>, and high <a href="https://ourworldindata.org/economic-growth">living standards</a>. We can, therefore, think of <a href="https://ourworldindata.org/child-mortality">child mortality</a> as a proxy indicator of a country’s living conditions.
The chart shows our long-run data on child mortality, which allows you to see how child mortality has changed in countries around the world.
[]
{}
{.key-indicator}
datapageUrl: https://ourworldindata.org/grapher/share-of-population-in-extreme-poverty
title: What share of the population lives in extreme poverty?
[.+text]
The UN sets the “International Poverty Line” as a worldwide comparable definition for extreme poverty. Extreme poverty is currently defined as living on less than $3 per day. This indicator, published by the World Bank, has successfully drawn attention to the terrible depths of poverty of the poorest people in the world.
Two centuries ago, <a href="https://ourworldindata.org/extreme-poverty-in-brief">the majority</a> of the world’s population was extremely poor. Back then, it was widely believed that widespread poverty was inevitable. This turned out to be wrong. Economic growth is possible and <a href="https://ourworldindata.org/what-is-economic-growth">makes it possible</a> for entire societies to leave the deep poverty of the past behind. Whether or not countries are leaving the worst poverty behind can be monitored by relying on this indicator.
[]
{}
{.key-indicator}
datapageUrl: https://ourworldindata.org/grapher/life-expectancy
title: How has people’s life expectancy changed over time?
source: Long-run estimates collated from multiple sources by Our World in Data
[.+text]
Across the world, people are living longer. In 1900, the global average life expectancy of a newborn was 32 years. By 2021, this had more than doubled to 71 years.
Big improvements were achieved by countries <a href="https://ourworldindata.org/life-expectancy-globally">around the world</a>. The chart shows that life expectancy has more than doubled in every region of the world. This improvement is not only due to declining child mortality; life expectancy increased <a href="https://ourworldindata.org/its-not-just-about-child-mortality-life-expectancy-improved-at-all-ages">at all ages</a>.
This visualization shows long-run estimates of life expectancy brought together by our team from several different data sources. It also shows that the <a href="https://ourworldindata.org/coronavirus">COVID-19 pandemic</a> led to reduced life expectancy worldwide.
[]
{}
{.key-indicator}
datapageUrl: https://ourworldindata.org/grapher/co-emissions-per-capita?tab=chart&country=USA~GBR~CHN~ZAF~PAN
title: How have CO₂ emissions per capita changed?
source: Long-run estimates from the Global Carbon Budget
[.+text]
The main source of carbon dioxide (CO<sub>2</sub>) emissions is the burning of fossil fuels. It is the primary <a href="https://ourworldindata.org/co2-and-greenhouse-gas-emissions">greenhouse gas</a> causing <a href="https://ourworldindata.org/grapher/climate-change">climate change</a>.
Globally, CO<sub>2</sub> emissions have remained at just below 5 tonnes per person for over a decade. Between countries, however, there are large differences, and while emissions are rapidly increasing in some countries, they are rapidly falling in others.
The source for this CO<sub>2</sub> data is the Global Carbon Budget, a dataset we update yearly as soon as it is published. In addition to these production-based emissions, they publish consumption-based emissions for the last three decades, which can be viewed in our <a href="https://ourworldindata.org/grapher/co2?accounting=consumption_based&count=per_capita&country=CHN~USA~IND~FRA&facet=none&fuel=na&gas=co2&relative_to_world=total">Greenhouse Gas Emissions Data Explorer</a>.
[]
{}
{.key-indicator}
datapageUrl: https://ourworldindata.org/grapher/gdp-per-capita-maddison-project-database
title: How do average incomes compare between countries around the world?
source: Long-run estimates from the Maddison Project Database
[.+text]
GDP per capita is a very comprehensive measure of people’s <a href="https://ourworldindata.org/what-is-economic-growth">average income</a>. This indicator reveals how large the inequality between people in different countries is. In the poorest countries, people live on less than $1,000 per year, while in rich countries, the average income is more than 50 times higher.
The data shown is sourced from the Maddison Project Database. Drawing together the careful work of hundreds of economic historians, the particular value of this data lies in the historical coverage it provides. This data makes clear that the vast majority of people in all countries <a href="https://ourworldindata.org/extreme-history-methods">were poor</a> in the past. It allows us to understand when and how the <a href="https://ourworldindata.org/economic-growth">economic growth</a> that made it possible <a href="https://ourworldindata.org/breaking-the-malthusian-trap">to leave</a> the deep poverty of the past behind was achieved.
[]
{}
{.key-indicator}
datapageUrl: https://ourworldindata.org/grapher/prevalence-of-undernourishment
title: What share of the population is suffering from hunger?
[.+text]
<a href="https://ourworldindata.org/hunger-and-undernourishment">Hunger</a> has been a severe problem for most of humanity throughout history. Growing enough food to feed one’s family was a constant struggle in daily life. Food shortages, malnutrition, and <a href="https://ourworldindata.org/famines">famines</a> were common around the world.
The UN’s Food and Agriculture Organization publishes global data on undernourishment, defined as not consuming enough calories to maintain a normal, active, healthy life. These minimum requirements vary by a person’s sex, weight, height, and activity levels. This is considered in these national and global estimates.
The world has made much progress in reducing global hunger in recent decades. But we are still far away from an end to hunger, as this indicator shows. Tragically, nearly one in ten people still do not get enough food to eat and in recent years — especially during the pandemic — hunger levels have increased.
[]
{}
{.key-indicator}
datapageUrl: https://ourworldindata.org/grapher/cross-country-literacy-rates?country=RUS~GBR~NLD~CRI~ISR~SGP~CHL~CHN~MAC~OWID_WRL~IND~TZA
title: When has literacy become a widespread skill?
source: Long-run estimates collated from multiple sources by Our World in Data
[.+text]
Literacy is a foundational skill. Children need to learn to read so that they can read to learn. When we fail to teach this foundational skill, people have fewer opportunities to lead the rich and interesting lives that a good education offers.
The historical data shows that only a very small share of the population, a tiny elite, was able to read and write. Over the course of the last few generations, literacy levels increased, but <a href="https://ourworldindata.org/better-learning">it remains</a> an important challenge for our time to provide this foundational skill to all.
At Our World in Data, <a href="https://ourworldindata.org/how-is-literacy-measured">we investigated</a> the strengths and shortcomings of the available data on literacy. Based on this work, our team brought together the long-run data shown in the chart by combining several different sources, including the World Bank, the CIA Factbook, and a range of research publications.
[]
{}
{.key-indicator}
datapageUrl: https://ourworldindata.org/grapher/share-of-the-population-with-access-to-electricity?time=latest
title: Where do people lack access to even the most basic electricity supply?
[.+text]
<a href="https://ourworldindata.org/light-at-night">Light at night</a> makes it possible to get together after sunset; <a href="https://ourworldindata.org/grapher/mobile-cellular-subscriptions-per-100-people">mobile phones</a> allow us to stay in touch with those far away; the refrigeration of food reduces food waste; and <a href="https://ourworldindata.org/grapher/technology-adoption-by-households-in-the-united-states">household appliances</a> free up time from household chores. Access to electricity improves people’s living conditions in many ways.
The World Bank data on the world map captures whether people have access to the <i><a href="https://ourworldindata.org/definition-electricity-access">most basic</a></i> electricity supply — just enough to provide basic lighting and charge a phone or power a radio for 4 hours per day.
It shows that, especially in several African countries, a large share of the population lacks the benefits that basic electricity offers. No radio and no light at night.
[]
{}
[]
{}
```

## When to use

- On the homepage to surface key indicator datapages (child
  mortality, extreme poverty, etc.).

## When NOT to use

- Elsewhere — use `{.chart}` or `{.pull-chart}` to highlight a single
  chart in an article.

## Properties

- `heading`: Not authored — the parser ignores it; the collection
  always shows the fixed "Explore our data" heading.
- `subtitle`: Not authored — the parser ignores it; the text under the
  heading is always "Featured data from our collection of N interactive
  charts", with the chart count filled in automatically.
- `button`: Not authored — the parser ignores it; a fixed "See all our
  data" button linking to the search page is always shown.
- `blocks`: The accordion entries, authored as an `[.+indicators]`
  section containing `{.key-indicator}` entries. Anything that isn't a key
  indicator is ignored with a warning, and the whole collection is
  dropped with a parse error unless it contains at least two valid key
  indicators.

## Indicator entries

The accordion header shows the indicator name and source. Expanding it
reveals the narrative title, text, and embedded chart. Each entry takes:

- `datapageUrl` (required): The Grapher datapage or single-indicator
  multi-dim view used for the chart, indicator name and “Explore the data”
  button. Include the view's dimensions in the URL or omit them for the
  default view. Query parameters such as `?time=earliest..latest` control
  the initial chart state.
- `title` (required): The narrative headline, phrased as the question the
  indicator answers.
- `[.+text]` (required): The narrative next to the chart, as rich-text
  paragraphs with links and formatting.
- `source` (optional): A short attribution after the indicator name.
  Defaults to the indicator's short attribution.
