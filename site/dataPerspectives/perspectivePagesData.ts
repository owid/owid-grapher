import {
    type PerspectiveArticle,
    type PerspectivePage,
} from "./perspectivePages.js"

// Articles the perspectives link to, with the title, authors and excerpt our
// site shows for them
const ARTICLES = {
    "a-history-of-global-living-conditions": {
        slug: "a-history-of-global-living-conditions",
        title: "The short history of global living conditions and why it matters that we know it",
        authors: ["Max Roser"],
        excerpt:
            "Very few think the world is making progress. In this article, we look at the history of global living conditions and show that the world has made immense progress in important aspects.",
    },
    "africa-yields-problem": {
        slug: "africa-yields-problem",
        title: "Increasing agricultural productivity across Sub-Saharan Africa is one of the most important problems this century",
        authors: ["Hannah Ritchie"],
        excerpt:
            "Agricultural productivity across Sub-Saharan Africa needs to improve to reduce hunger, poverty, and the destruction of biodiversity.",
    },
    "agricultural-productivity-crucial": {
        slug: "agricultural-productivity-crucial",
        title: "Why is improving agricultural productivity crucial to ending global hunger and protecting the world’s wildlife?",
        authors: ["Max Roser"],
        excerpt:
            "A future in which humanity produces more food on less land is not inevitable, but possible.",
    },
    "art-lives-saved": {
        slug: "art-lives-saved",
        title: "Antiretroviral therapy has saved millions of lives from AIDS and could save more",
        authors: ["Bernadeta Dadonaite"],
        excerpt:
            "Since the late 1980s, antiretroviral therapy has already saved millions of lives from HIV/AIDS. But millions of people with HIV still aren’t getting this life-saving treatment.",
    },
    "baby-boom-seven-charts": {
        slug: "baby-boom-seven-charts",
        title: "The baby boom in seven charts",
        authors: ["Saloni Dattani", "Lucas Rodés-Guirao"],
        excerpt:
            "The baby boom reshaped family life and drove population growth in many countries. In this article, we explore the key patterns in seven charts.",
    },
    "better-learning": {
        slug: "better-learning",
        title: "Millions of children learn only very little. How can the world provide a better education to the next generation?",
        authors: ["Max Roser"],
        excerpt:
            "Research suggests that many children — especially in the world’s poorest countries — learn only very little in school. What can we do to improve this?",
    },
    books: {
        slug: "books",
        title: "Books",
        authors: ["Max Roser", "Hannah Ritchie"],
        excerpt:
            "Books have been at the center of science and the arts for centuries. How has the production and sales of books changed over time?",
    },
    "cheap-renewables-growth": {
        slug: "cheap-renewables-growth",
        title: "Why did renewables become so cheap so fast?",
        authors: ["Max Roser"],
        excerpt:
            "In most places, power from new renewables is now cheaper than new fossil fuels.",
    },
    "children-not-in-school": {
        slug: "children-not-in-school",
        title: "Access to basic education: almost 60 million children of primary school age are not in school",
        authors: ["Max Roser"],
        excerpt:
            "The world has made a lot of progress in recent generations, but millions of children are still not in school.",
    },
    "conflict-deaths-breakdown": {
        slug: "conflict-deaths-breakdown",
        title: "Millions have died in conflicts since the Cold War; most of them in Africa and intrastate conflicts",
        authors: ["Bastian Herre"],
        excerpt:
            "Deaths in the Middle East and deaths from violence targeting civilians have also been common.",
    },
    "demographic-transition": {
        slug: "demographic-transition",
        title: "Demographic transition: Why is rapid population growth a temporary phenomenon?",
        authors: ["Max Roser"],
        excerpt:
            "Death rates fall first, then fertility rates, leading to a slowdown in population growth.",
    },
    "disaster-database-limitations": {
        slug: "disaster-database-limitations",
        title: "Is the number of natural disasters increasing?",
        authors: ["Hannah Ritchie", "Pablo Rosado"],
        excerpt:
            "A deep dive into missing data and the limitations of disaster databases.",
    },
    "does-population-growth-lead-to-hunger-and-famine": {
        slug: "does-population-growth-lead-to-hunger-and-famine",
        title: "Does population growth lead to hunger and famine?",
        authors: ["Joe Hasell"],
        excerpt:
            "Many countries with high population growth have recently managed to substantially decrease levels of hunger.",
    },
    "end-progress-extreme-poverty": {
        slug: "end-progress-extreme-poverty",
        title: "The end of progress against extreme poverty?",
        authors: ["Max Roser"],
        excerpt:
            "In the last three decades, the world has made progress against extreme poverty faster than ever before. But unless the poorest economies start growing, this period of progress against the worst form of poverty is over.",
    },
    famines: {
        slug: "famines",
        title: "Famines",
        authors: [
            "Bastian Herre",
            "Veronika Samborska",
            "Joe Hasell",
            "Max Roser",
        ],
        excerpt:
            "In many parts of the world famines have been common in the past. What causes famines? How can famines be averted?",
    },
    "fertility-rate": {
        slug: "fertility-rate",
        title: "Fertility Rate",
        authors: ["Saloni Dattani", "Lucas Rodés-Guirao", "Max Roser"],
        excerpt:
            "Explore changing patterns in fertility worldwide, from birth rates to parental ages, twinning rates, reproductive technologies, and more.",
    },
    "food-supply": {
        slug: "food-supply",
        title: "Food Supply",
        authors: ["Max Roser", "Hannah Ritchie", "Pablo Rosado"],
        excerpt:
            "How has the availability of food changed over time? How does food supply vary across the world today?",
    },
    "global-decline-fertility-rate": {
        slug: "global-decline-fertility-rate",
        title: "The global decline of the fertility rate",
        authors: ["Max Roser"],
        excerpt:
            "The total fertility rate has halved in sixty years — what are the causes of the decline?",
    },
    "global-economic-inequality-introduction": {
        slug: "global-economic-inequality-introduction",
        title: "Global economic inequality: what matters most for your living conditions is not who you are, but where you are",
        authors: ["Max Roser"],
        excerpt:
            "How much does it matter to be born into a productive, industrialized economy?",
    },
    "global-fertility-has-halved": {
        slug: "global-fertility-has-halved",
        title: "Until the late 1960s, the total fertility rate was five — since then, it has halved",
        authors: ["Max Roser"],
        excerpt:
            "In the past fifty years, the total fertility rate has steeply declined as a result of women’s empowerment, declining child mortality, and the rising cost of bringing up children.",
    },
    "hiv-aids": {
        slug: "hiv-aids",
        title: "HIV / AIDS",
        authors: ["Max Roser", "Hannah Ritchie"],
        excerpt:
            "A global epidemic and the leading cause of death in some countries.",
    },
    "homicide-data-how-sources-differ-and-when-to-use-which-one": {
        slug: "homicide-data-how-sources-differ-and-when-to-use-which-one",
        title: "Homicide data: how sources differ and when to use which one",
        authors: ["Bastian Herre", "Fiona Spooner"],
        excerpt:
            "There are several ways to measure homicides. What approaches do different sources take? And when is which approach best?",
    },
    homicides: {
        slug: "homicides",
        title: "Homicides",
        authors: [
            "Bastian Herre",
            "Fiona Spooner",
            "Hannah Ritchie",
            "Max Roser",
        ],
        excerpt:
            "How common are homicides? How does this differ across countries? And how is this changing over time? Explore global data on homicides.",
    },
    "how-is-literacy-measured": {
        slug: "how-is-literacy-measured",
        title: "How is literacy measured?",
        authors: ["Esteban Ortiz-Ospina", "Diana Beltekian"],
        excerpt:
            "An overview of how literacy is defined, and how estimates compare to other measures of educational achievement.",
    },
    "how-urban-is-the-world": {
        slug: "how-urban-is-the-world",
        title: "How urban is the world?",
        authors: ["Hannah Ritchie"],
        excerpt:
            "More than half of the world live in urban areas, and this will continue to grow.",
    },
    "human-development-index": {
        slug: "human-development-index",
        title: "The Human Development Index and related indices: what they are and what we can learn from them",
        authors: ["Bastian Herre", "Pablo Arriagada"],
        excerpt:
            "Researchers have developed several indices that aim to capture human development. How do they work?",
    },
    internet: {
        slug: "internet",
        title: "Internet",
        authors: [
            "Hannah Ritchie",
            "Edouard Mathieu",
            "Max Roser",
            "Esteban Ortiz-Ospina",
        ],
        excerpt:
            "More than half of the world is online, but the Internet is still young.",
    },
    "internet-history-just-begun": {
        slug: "internet-history-just-begun",
        title: "The Internet's history has just begun",
        authors: ["Max Roser"],
        excerpt:
            "The Internet has already changed the world, but the big changes it will bring still lie ahead.",
    },
    "its-not-just-about-child-mortality-life-expectancy-improved-at-all-ages": {
        slug: "its-not-just-about-child-mortality-life-expectancy-improved-at-all-ages",
        title: "It’s not just about child mortality; life expectancy increased at all ages",
        authors: ["Max Roser"],
        excerpt:
            "It’s often argued that life expectancy across the world has only increased because child mortality has fallen. But this is untrue. The data shows that life expectancy has increased at all ages.",
    },
    "key-charts-understand-covid-pandemic": {
        slug: "key-charts-understand-covid-pandemic",
        title: "17 key charts to understand the COVID-19 pandemic",
        authors: ["Saloni Dattani", "Lucas Rodés-Guirao"],
        excerpt:
            "The pandemic has resulted in over twenty million deaths. In this article, we review the key insights from global data on COVID-19.",
    },
    "learning-curve": {
        slug: "learning-curve",
        title: "Learning curves: What does it mean for a technology to follow Wright’s Law?",
        authors: ["Max Roser"],
        excerpt:
            "Technologies that follow Wright’s Law get cheaper at a consistent rate, as the cumulative production of that technology increases.",
    },
    "life-expectancy-globally": {
        slug: "life-expectancy-globally",
        title: "Twice as long — life expectancy around the world",
        authors: ["Max Roser"],
        excerpt:
            "Life expectancy has doubled over the last two centuries around the world. How has this happened?",
    },
    "life-expectancy-how-is-it-calculated-and-how-should-it-be-interpreted": {
        slug: "life-expectancy-how-is-it-calculated-and-how-should-it-be-interpreted",
        title: "Life expectancy: what does this actually mean?",
        authors: ["Esteban Ortiz-Ospina"],
        excerpt:
            "How is life expectancy calculated, and what does it mean? What’s the difference between period and cohort life expectancy?",
    },
    literacy: {
        slug: "literacy",
        title: "Literacy",
        authors: ["Max Roser", "Esteban Ortiz-Ospina"],
        excerpt:
            "Being able to read and write opens up the world of education and knowledge.\nWhen and why did more people become literate? How can progress continue?",
    },
    "most-densely-populated-countries": {
        slug: "most-densely-populated-countries",
        title: "Which countries are most densely populated?",
        authors: ["Hannah Ritchie", "Edouard Mathieu"],
        excerpt:
            "To understand people’s geographical distribution, we need to look at population density. How does this vary across the world?",
    },
    "natural-disasters": {
        slug: "natural-disasters",
        title: "Natural Disasters",
        authors: ["Hannah Ritchie", "Pablo Rosado", "Max Roser"],
        excerpt:
            "How many people die from disasters, and how are the impacts of disasters changing over time?",
    },
    "number-without-electricity": {
        slug: "number-without-electricity",
        title: "The number of people without electricity more than halved over the last 20 years",
        authors: ["Hannah Ritchie"],
        excerpt:
            "The world has made significant progress on improving electricity access.",
    },
    "part-one-how-many-people-die-from-extreme-temperatures-and-how-could-this-change-in-the-future":
        {
            slug: "part-one-how-many-people-die-from-extreme-temperatures-and-how-could-this-change-in-the-future",
            title: "How many people die from extreme temperatures, and how this could change in the future: Part one",
            authors: ["Hannah Ritchie"],
            excerpt:
                "Cold deaths vastly outnumber heat-related ones, but mostly due to “moderate” rather than extremely cold conditions.",
        },
    "population-growth-over-time": {
        slug: "population-growth-over-time",
        title: "How has world population growth changed over time?",
        authors: ["Max Roser", "Hannah Ritchie", "Veronika Samborska"],
        excerpt:
            "The world population has increased rapidly in recent centuries. But this is slowing.",
    },
    "population-sources": {
        slug: "population-sources",
        title: "What are the sources for Our World in Data's population estimates?",
        authors: ["Edouard Mathieu", "Lucas Rodés-Guirao"],
        excerpt:
            "Our team builds and maintains a long-run dataset on population by country, region, and for the world, based on three key sources.",
    },
    "region-population-2100": {
        slug: "region-population-2100",
        title: "More than 8 out of 10 people in the world will live in Asia or Africa by 2100",
        authors: ["Hannah Ritchie"],
        excerpt:
            "Most of the world’s population growth over the next century is expected to come from Africa.",
    },
    "renewable-energy": {
        slug: "renewable-energy",
        title: "Renewable Energy",
        authors: ["Hannah Ritchie", "Max Roser", "Pablo Rosado"],
        excerpt:
            "Renewable energy sources are growing quickly and will play a vital role in tackling climate change.",
    },
    "scale-for-electricity": {
        slug: "scale-for-electricity",
        title: "A sense of units and scale for electrical energy production and consumption",
        authors: ["Hannah Ritchie", "Max Roser"],
        excerpt:
            "How does the electricity output of different sources compare?",
    },
    smoking: {
        slug: "smoking",
        title: "Smoking",
        authors: ["Hannah Ritchie", "Max Roser"],
        excerpt:
            "Tobacco smoking is one of the world’s largest health problems today.",
    },
    "smoking-big-problem-in-brief": {
        slug: "smoking-big-problem-in-brief",
        title: "Smoking: How large of a global problem is it? And how can we make progress against it?",
        authors: ["Max Roser"],
        excerpt:
            "Every year, around eight million people die prematurely as a result of smoking. But there are things we can do to prevent this.",
    },
    "south-koreas-population-is-set-to-shrink-what-would-it-take-to-stop-the-decline":
        {
            slug: "south-koreas-population-is-set-to-shrink-what-would-it-take-to-stop-the-decline",
            title: "South Korea’s population is set to shrink: what would it take to stop the decline?",
            authors: ["Hannah Ritchie", "Sophia Mersmann", "Daniel Bachler"],
            excerpt:
                "How much would fertility rates, life expectancy, or migration rates need to change to stop the population from shrinking?",
        },
    "the-worlds-deadliest-earthquakes": {
        slug: "the-worlds-deadliest-earthquakes",
        title: "What were the world's deadliest earthquakes?",
        authors: ["Hannah Ritchie"],
    },
    "total-fertility-rate-births-per-woman": {
        slug: "total-fertility-rate-births-per-woman",
        title: "Why the total fertility rate doesn’t necessarily tell us the number of births women eventually have",
        authors: ["Saloni Dattani", "Lucas Rodés-Guirao"],
        excerpt:
            "The fertility rate is commonly confused with the eventual number of births per woman. This can result in misinterpreting the impact of policies and trends over time.",
    },
    "ukraine-war": {
        slug: "ukraine-war",
        title: "War in Ukraine",
        authors: [
            "Hannah Ritchie",
            "Edouard Mathieu",
            "Max Roser",
            "Bastian Herre",
            "Joe Hasell",
            "Esteban Ortiz-Ospina",
            "Bobbie Macdonald",
            "Fiona Spooner",
            "Pablo Rosado",
        ],
        excerpt:
            "Explore our data and resources which are relevant context for the war in Ukraine.",
    },
    "undernourishment-definition": {
        slug: "undernourishment-definition",
        title: "What is undernourishment and how is it measured?",
        authors: ["Hannah Ritchie"],
        excerpt: "How do we measure the prevalence of hunger across the world?",
    },
    urbanization: {
        slug: "urbanization",
        title: "Urbanization",
        authors: [
            "Esteban Ortiz-Ospina",
            "Veronika Samborska",
            "Hannah Ritchie",
            "Max Roser",
        ],
        excerpt:
            "Around 80% of the world’s population lives in cities, towns, and suburbs rather than rural settlements. How has this changed, and what does urbanization look like across the world today?",
    },
    "us-crime-rates": {
        slug: "us-crime-rates",
        title: "How have crime rates in the United States changed over the last 50 years?",
        authors: ["Hannah Ritchie", "Fiona Spooner"],
        excerpt:
            "Both violent and property crime are far below their 1990s peak, but some crimes see periodic rises.",
    },
    "us-life-expectancy-low": {
        slug: "us-life-expectancy-low",
        title: "Why is life expectancy in the US lower than in other rich countries?",
        authors: ["Max Roser"],
        excerpt:
            "Americans have a lower life expectancy than people in other rich countries despite paying much more for healthcare. What factors may explain this?",
    },
    "which-countries-have-already-passed-peak-population-and-when-will-the-rest-do-so":
        {
            slug: "which-countries-have-already-passed-peak-population-and-when-will-the-rest-do-so",
            title: "Which countries have already passed peak population, and when will the rest do so?",
            authors: [
                "Hannah Ritchie",
                "Edouard Mathieu",
                "Lucas Rodés-Guirao",
            ],
            excerpt:
                "Falling fertility rates have created a unique scenario in human history: many countries are experiencing structural population decline.",
        },
    "which-countries-smoke-most": {
        slug: "which-countries-smoke-most",
        title: "In which countries do people smoke the most?",
        authors: ["Hannah Ritchie"],
        excerpt:
            "One-in-five (20%) of adults in the world smoke tobacco. But where in the world is smoking most common?",
    },
    wildfires: {
        slug: "wildfires",
        title: "Wildfires",
        authors: ["Veronika Samborska", "Hannah Ritchie", "Pablo Rosado"],
        excerpt:
            "Explore global and country-level data on the extent of wildfires and how they’ve changed over time.",
    },
    "world-bank-income-groups-explained": {
        slug: "world-bank-income-groups-explained",
        title: "How does the World Bank classify countries by income?",
        authors: ["Bertha Rohenkohl", "Pablo Arriagada"],
        excerpt:
            "The World Bank classifies countries into four income groups based on average income per person. This article explains how these groups are defined.",
    },
    "world-population-cartogram": {
        slug: "world-population-cartogram",
        title: "The map we need if we want to think about how global living conditions are changing",
        authors: ["Max Roser"],
        excerpt:
            "What would the world look like if each country's area was in proportion to its population?",
    },
    "world-population-growth-past-future": {
        slug: "world-population-growth-past-future",
        title: "Two centuries of rapid global population growth will come to an end",
        authors: ["Max Roser", "Hannah Ritchie", "Veronika Samborska"],
        excerpt:
            "Global population grew rapidly over the past century, but this period of fast growth is coming to an end.",
    },
    "worlds-energy-problem": {
        slug: "worlds-energy-problem",
        title: "The world’s energy problem",
        authors: ["Max Roser"],
        excerpt:
            "The world faces two energy problems: most of our energy still produces greenhouse gas emissions, and hundreds of millions lack access to energy.",
    },
    "yields-vs-land-use-how-has-the-world-produced-enough-food-for-a-growing-population":
        {
            slug: "yields-vs-land-use-how-has-the-world-produced-enough-food-for-a-growing-population",
            title: "Yields vs. land use: how the Green Revolution enabled us to feed a growing population",
            authors: ["Hannah Ritchie"],
            excerpt:
                "Crop yields across the world have increased dramatically over the last half-century. But has this kept up with a growing population?",
        },
} satisfies Record<string, PerspectiveArticle>

/**
 * The perspectives of each beta page. See perspectivePages.ts for the format
 * and README.md for how to add a page.
 *
 * EVERY PAGE BELOW IS A DRAFT. The views and titles were drafted with an LLM
 * and checked against the data, but no author has signed them off, which is
 * what `isPlaceholder` records: a test stops the beta from going live while a
 * listed page still has it.
 */
export const perspectivePages: PerspectivePage[] = [
    {
        slug: "population-density",
        isPlaceholder: true,
        leadPerspectiveId: "then-now",
        article: ARTICLES["most-densely-populated-countries"],
        perspectives: [
            {
                id: "then-now",
                questionTitle:
                    "How has population density changed around the world since 1950?",
                claimTitle:
                    "Almost every country was more densely populated in 2023 than in 1950",
                config: { tab: "map", time: "1950..2023" },
                article: ARTICLES["world-population-growth-past-future"],
            },
            {
                id: "continents",
                questionTitle: "Which continent is the most densely populated?",
                claimTitle:
                    "Asia has around 150 people per km², three times as many as Africa",
                config: {
                    tab: "discrete-bar",
                    time: "2023",
                    country:
                        "OWID_ASI~OWID_AFR~OWID_EUR~OWID_NAM~OWID_SAM~OWID_OCE",
                },
                article: ARTICLES["world-population-cartogram"],
            },
            {
                id: "asia",
                questionTitle:
                    "How does population density differ across Asia?",
                claimTitle:
                    "Asia has some of the most and least densely populated countries in the world",
                config: { tab: "map", time: "2023", region: "Asia" },
            },
            {
                id: "long-run",
                questionTitle:
                    "How has the world's population density changed since 10,000 BCE?",
                claimTitle:
                    "For thousands of years the world had fewer than 10 people per km²; now it has 62",
                config: {
                    tab: "line",
                    time: "earliest..2023",
                    country: "~OWID_WRL",
                },
                article: ARTICLES["population-growth-over-time"],
            },
            {
                id: "year-0",
                questionTitle:
                    "Where did people live most densely two thousand years ago?",
                claimTitle:
                    "2,000 years ago, Italy and India were among the most densely populated places",
                config: { tab: "map", time: "0" },
                article: ARTICLES["population-sources"],
            },
            {
                id: "africa-eur",
                questionTitle: "Is Africa or Europe more densely populated?",
                claimTitle:
                    "Africa has been more densely populated than Europe since 2008",
                config: {
                    tab: "line",
                    time: "1950..2023",
                    country: "OWID_AFR~OWID_EUR",
                },
                article: ARTICLES["demographic-transition"],
            },
            {
                id: "largest",
                questionTitle:
                    "How densely populated are the world's most populous countries?",
                claimTitle:
                    "Among the eight most populous countries, Bangladesh is by far the densest",
                config: {
                    tab: "discrete-bar",
                    time: "2023",
                    country: "IND~CHN~USA~IDN~PAK~NGA~BRA~BGD",
                },
            },
            {
                id: "cities",
                questionTitle:
                    "Which countries or territories are the most densely populated?",
                claimTitle:
                    "Macao and Monaco have the highest population density of any country or territory",
                config: {
                    tab: "discrete-bar",
                    time: "2023",
                    country: "MAC~MCO~SGP~HKG~BGD~IND~OWID_WRL",
                },
                article: ARTICLES["most-densely-populated-countries"],
            },
            {
                id: "ukraine",
                questionTitle:
                    "How has Ukraine's population density changed since 1990?",
                claimTitle:
                    "Ukraine's population density fell slowly for decades, then sharply from 2022",
                config: { tab: "line", time: "1990..2023", country: "~UKR" },
                article: ARTICLES["ukraine-war"],
            },
            {
                id: "un-2100",
                questionTitle:
                    "How might population density change by 2100, according to UN projections?",
                claimTitle:
                    "The UN projects Africa's population density to more than double by 2100",
                config: {
                    tab: "line",
                    time: "2023..2100",
                    country: "OWID_AFR~OWID_ASI~OWID_EUR",
                },
                article: ARTICLES["region-population-2100"],
            },
        ],
    },
    {
        slug: "human-development-index",
        isPlaceholder: true,
        leadPerspectiveId: "map-1990",
        article: ARTICLES["human-development-index"],
        perspectives: [
            {
                id: "map-1990",
                questionTitle:
                    "What did the map of human development look like in 1990, compared with today?",
                claimTitle:
                    "No country had an HDI above 0.9 in 1990; by 2023, much of the rich world did",
                config: { tab: "map", time: "1990..latest" },
                article: ARTICLES["a-history-of-global-living-conditions"],
            },
            {
                id: "ranking",
                questionTitle:
                    "Which countries rank highest and lowest on the Human Development Index?",
                claimTitle:
                    "Almost all of the countries with the lowest HDI are in Africa",
                config: {
                    tab: "marimekko",
                    country: "USA~DEU~JPN~CHN~BRA~IND~NGA~ETH",
                },
                article: ARTICLES["global-economic-inequality-introduction"],
            },
            {
                id: "regions",
                questionTitle:
                    "How does human development compare across the world's regions?",
                claimTitle:
                    "Europe has the highest HDI of any world region, and Africa the lowest",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country:
                        "Europe~North America~Oceania~South America~Asia~Africa~OWID_WRL",
                },
            },
            {
                id: "world",
                questionTitle:
                    "Has human development improved for the world as a whole?",
                claimTitle:
                    "The world's HDI rose every year from 1990 to 2019, then stalled in 2020 and 2021",
                config: {
                    tab: "line",
                    time: "1990..latest",
                    country: "~OWID_WRL",
                },
            },
            {
                id: "gap",
                questionTitle:
                    "Are the regions with the lowest HDI catching up with the rest of the world?",
                claimTitle:
                    "South Asia has closed in on the world average; sub-Saharan Africa barely has",
                config: {
                    tab: "line",
                    time: "1990..latest",
                    country:
                        "OWID_WRL~South Asia (UNDP)~Sub-Saharan Africa (UNDP)",
                },
                article: ARTICLES["end-progress-extreme-poverty"],
            },
            {
                id: "largest",
                questionTitle:
                    "How has the HDI changed in the world's most populous countries since 1990?",
                claimTitle:
                    "Among the most populous countries, China's HDI has risen the most since 1990",
                config: {
                    tab: "slope",
                    time: "1990..latest",
                    country: "CHN~IND~USA~IDN~PAK~NGA~BRA~BGD",
                },
            },
            {
                id: "africa",
                questionTitle:
                    "How has human development changed across Africa since 2000?",
                claimTitle:
                    "Many African countries had an HDI below 0.4 in 2000; by 2023, only one did",
                config: { tab: "map", time: "2000..latest", region: "Africa" },
            },
            {
                id: "covid",
                questionTitle:
                    "What happened to human development during the COVID-19 pandemic?",
                claimTitle:
                    "The HDI fell in the US, Mexico, and the Philippines in 2020–21, then recovered",
                config: {
                    tab: "line",
                    time: "2015..latest",
                    country: "USA~MEX~PHL",
                },
                article: ARTICLES["key-charts-understand-covid-pandemic"],
            },
            {
                id: "hiv",
                questionTitle:
                    "How did the HIV/AIDS epidemic affect human development in southern Africa?",
                claimTitle:
                    "In southern Africa, the HDI fell during the HIV/AIDS epidemic, then recovered",
                config: {
                    tab: "line",
                    time: "1990..latest",
                    country: "ZAF~NAM~SWZ~LSO",
                },
                article: ARTICLES["art-lives-saved"],
            },
            {
                id: "syria",
                questionTitle:
                    "What happened to human development in Syria after the civil war began?",
                claimTitle:
                    "Syria's HDI fell after civil war began in 2011 and has not recovered",
                config: { tab: "line", time: "1990..latest", country: "~SYR" },
                article: ARTICLES["conflict-deaths-breakdown"],
            },
        ],
    },
    {
        slug: "life-expectancy",
        isPlaceholder: true,
        leadPerspectiveId: "map",
        article:
            ARTICLES[
                "life-expectancy-how-is-it-calculated-and-how-should-it-be-interpreted"
            ],
        perspectives: [
            {
                id: "map",
                questionTitle: "Where is life expectancy highest and lowest?",
                claimTitle:
                    "Life expectancy still differs by decades between countries",
                config: { tab: "map" },
                article: ARTICLES["life-expectancy-globally"],
            },
            {
                id: "map-1950",
                questionTitle: "How has the map changed since 1950?",
                claimTitle:
                    "Life expectancy in every country in 1950 and in 2023",
                config: { tab: "map", time: "1950..latest" },
            },
            {
                id: "africa",
                questionTitle:
                    "How has life expectancy changed across Africa since 2000?",
                claimTitle:
                    "Life expectancy rose in almost every African country between 2000 and 2023",
                config: { tab: "map", time: "2000..latest", region: "Africa" },
                article: ARTICLES["art-lives-saved"],
            },
            {
                id: "continents",
                questionTitle: "How do the world's regions compare today?",
                claimTitle:
                    "In 2023, life expectancy in Africa was 15 years lower than in Europe",
                config: { tab: "discrete-bar", time: "latest" },
            },
            {
                id: "income",
                questionTitle:
                    "Is the gap between rich and poor countries closing?",
                claimTitle:
                    "The gap between high- and low-income countries has narrowed by 14 years since 1950",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "High-income countries~Low-income countries",
                },
                article: ARTICLES["global-economic-inequality-introduction"],
            },
            {
                id: "uk",
                questionTitle:
                    "How long did people in the UK live over the last five centuries?",
                claimTitle:
                    "Life expectancy in the UK stayed below 45 from the 1500s until the 1880s",
                config: {
                    tab: "line",
                    time: "earliest..latest",
                    country: "~GBR",
                },
                article:
                    ARTICLES[
                        "its-not-just-about-child-mortality-life-expectancy-improved-at-all-ages"
                    ],
            },
            {
                id: "china",
                questionTitle:
                    "What happened to life expectancy in China around 1960?",
                claimTitle:
                    "Life expectancy in China fell by 15 years during the Great Leap Forward famine",
                config: { tab: "line", time: "1950..1980", country: "~CHN" },
                article: ARTICLES["famines"],
            },
            {
                id: "hiv",
                questionTitle:
                    "How did HIV/AIDS change life expectancy in southern Africa?",
                claimTitle:
                    "Life expectancy fell in southern Africa during the HIV/AIDS epidemic, then recovered",
                config: {
                    tab: "line",
                    time: "1980..latest",
                    country: "BWA~ZAF~SWZ~ZWE",
                },
                article: ARTICLES["hiv-aids"],
            },
            {
                id: "world",
                questionTitle:
                    "How much has life expectancy risen worldwide since 1900?",
                claimTitle:
                    "Life expectancy worldwide has more than doubled since 1900",
                config: {
                    tab: "line",
                    time: "1900..latest",
                    country: "~OWID_WRL",
                },
            },
            {
                id: "us-rich",
                questionTitle:
                    "How does life expectancy in the US compare with other rich countries?",
                claimTitle:
                    "People in the US live shorter lives than in other rich countries",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country: "USA~GBR~DEU~CAN~FRA~ITA~ESP~SWE~AUS~JPN",
                },
                article: ARTICLES["us-life-expectancy-low"],
            },
        ],
    },
    {
        slug: "children-born-per-woman",
        isPlaceholder: true,
        leadPerspectiveId: "map-today",
        article: ARTICLES["fertility-rate"],
        perspectives: [
            {
                id: "map-today",
                questionTitle:
                    "Where in the world are fertility rates highest and lowest?",
                claimTitle:
                    "Fertility is highest in sub-Saharan Africa and below two in much of the world",
                config: { tab: "map" },
                article: ARTICLES["total-fertility-rate-births-per-woman"],
            },
            {
                id: "largest",
                questionTitle:
                    "How do fertility rates compare in the world's most populous countries?",
                claimTitle:
                    "Fertility ranges from 1 in China to 4.5 in Nigeria among the largest countries",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country: "CHN~IND~USA~IDN~PAK~NGA~BRA~BGD",
                },
                article:
                    ARTICLES[
                        "which-countries-have-already-passed-peak-population-and-when-will-the-rest-do-so"
                    ],
            },
            {
                id: "map-1950",
                questionTitle:
                    "What did the world map of fertility rates look like in 1950?",
                claimTitle:
                    "In 1950, most countries had fertility rates above five; in 2023, only a few did",
                config: { tab: "map", time: "1950..latest" },
                article: ARTICLES["global-decline-fertility-rate"],
            },
            {
                id: "world",
                questionTitle:
                    "How has the global fertility rate changed since 1950?",
                claimTitle:
                    "The global fertility rate has more than halved since 1950",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "~OWID_WRL",
                },
                article: ARTICLES["global-fertility-has-halved"],
            },
            {
                id: "income",
                questionTitle:
                    "Is the gap in fertility rates between rich and poor countries closing?",
                claimTitle:
                    "Since the 1980s, the fertility gap between rich and poor countries has narrowed",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country:
                        "High-income countries~Upper-middle-income countries~Lower-middle-income countries~Low-income countries",
                },
            },
            {
                id: "africa",
                questionTitle: "Are fertility rates falling in Africa?",
                claimTitle:
                    "Across Africa, fertility has fallen since 1990 but often remains above four",
                config: { tab: "map", time: "1990..latest", region: "Africa" },
                article: ARTICLES["region-population-2100"],
            },
            {
                id: "brazil-us",
                questionTitle:
                    "How does Brazil's fertility rate compare with that of the United States?",
                claimTitle:
                    "Brazil's fertility rate was twice the US rate in 1950; today they are the same",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "BRA~USA",
                },
            },
            {
                id: "s-korea",
                questionTitle:
                    "How far has South Korea's fertility rate fallen since the 1950s?",
                claimTitle:
                    "South Korea's fertility rate fell from six births per woman in the 1950s to 0.72",
                config: { tab: "line", time: "1950..latest", country: "~KOR" },
                article:
                    ARTICLES[
                        "south-koreas-population-is-set-to-shrink-what-would-it-take-to-stop-the-decline"
                    ],
            },
            {
                id: "sweden",
                questionTitle:
                    "When did Sweden's fertility rate first fall below two births per woman?",
                claimTitle:
                    "Sweden's fertility rate fell from four in 1900 to below two by 1930",
                config: {
                    tab: "line",
                    time: "earliest..latest",
                    country: "~SWE",
                },
                article: ARTICLES["demographic-transition"],
            },
            {
                id: "baby-boom",
                questionTitle:
                    "How much did the US fertility rate rise during the baby boom?",
                claimTitle:
                    "The US fertility rate rose from 2 in the 1930s to over 3.5 in the late 1950s",
                config: { tab: "line", time: "1933..1980", country: "~USA" },
                article: ARTICLES["baby-boom-seven-charts"],
            },
        ],
    },
    {
        slug: "share-of-population-urban",
        isPlaceholder: true,
        leadPerspectiveId: "then-now",
        article: ARTICLES["urbanization"],
        perspectives: [
            {
                id: "then-now",
                questionTitle:
                    "Which countries were mostly urban in 1950, and which are today?",
                claimTitle:
                    "In 1950, most countries were mostly rural; by 2025, most were mostly urban",
                config: { tab: "map", time: "1950..latest" },
                article: ARTICLES["how-urban-is-the-world"],
            },
            {
                id: "world",
                questionTitle:
                    "What share of the world's population lives in urban areas?",
                claimTitle:
                    "The share of the world's people living in urban areas has doubled since 1950",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "~OWID_WRL",
                },
                article: ARTICLES["how-urban-is-the-world"],
            },
            {
                id: "regions",
                questionTitle:
                    "Which world regions are the most and least urban?",
                claimTitle:
                    "Africa is the only region where most people still live in rural areas",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country:
                        "Africa~Asia~Europe~Latin America and the Caribbean (UN)~Northern America (UN M49)~Oceania",
                },
            },
            {
                id: "income-gap",
                questionTitle:
                    "Are low-income countries catching up with high-income ones in urbanization?",
                claimTitle:
                    "Low-income countries are less urban now than high-income ones were in 1950",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "High-income countries~Low-income countries",
                },
                article: ARTICLES["world-bank-income-groups-explained"],
            },
            {
                id: "latam-europe",
                questionTitle:
                    "Is Latin America more or less urban than Europe?",
                claimTitle:
                    "Latin America was less urban than Europe in 1950; today it is more urban",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "Latin America and the Caribbean (UN)~Europe",
                },
            },
            {
                id: "africa",
                questionTitle:
                    "How much more urban has Africa become since 1950?",
                claimTitle:
                    "In 1950, no African country was mostly urban; today, many are",
                config: { tab: "map", time: "1950..latest", region: "Africa" },
            },
            {
                id: "largest",
                questionTitle:
                    "How urban are the world's most populous countries?",
                claimTitle:
                    "By their own definitions, India, Pakistan, and Bangladesh are still mostly rural",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country: "IND~CHN~USA~IDN~PAK~NGA~BRA~BGD",
                },
                article: ARTICLES["how-urban-is-the-world"],
            },
            {
                id: "china-india",
                questionTitle:
                    "Which has urbanized faster since 1950: China or India?",
                claimTitle:
                    "China and India were similarly urban until 1990; China is now far ahead",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "CHN~IND",
                },
            },
            {
                id: "korea-uk",
                questionTitle:
                    "How long did South Korea take to become as urban as the UK?",
                claimTitle:
                    "South Korea was about 20% urban in 1950; by 2000 it had caught up with the UK",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "KOR~GBR",
                },
            },
            {
                id: "cambodia",
                questionTitle:
                    "What happened to Cambodia's cities under the Khmer Rouge?",
                claimTitle:
                    "Cambodia's urban share fell from 33% to 5% as the Khmer Rouge emptied the cities",
                config: { tab: "line", time: "1960..1990", country: "~KHM" },
            },
        ],
    },
    {
        slug: "share-of-individuals-using-the-internet",
        isPlaceholder: true,
        leadPerspectiveId: "map-2000",
        article: ARTICLES["internet"],
        perspectives: [
            {
                id: "map-2000",
                questionTitle:
                    "How has Internet use changed around the world since 2000?",
                claimTitle:
                    "Most countries had under 10% of people online in 2000; most now have over half",
                config: { time: "2000..latest" },
            },
            {
                id: "world",
                questionTitle:
                    "What share of the world's population uses the Internet?",
                claimTitle:
                    "The share of the world's population online rose from 16% in 2005 to 74% in 2025",
                config: { tab: "line", country: "~OWID_WRL" },
                article: ARTICLES["internet-history-just-begun"],
            },
            {
                id: "regions",
                questionTitle:
                    "In which world regions are most people now online?",
                claimTitle:
                    "Most people are now online in every world region except sub-Saharan Africa",
                config: { tab: "slope", time: "2005..latest" },
            },
            {
                id: "income",
                questionTitle:
                    "How does Internet use differ between rich and poor countries?",
                claimTitle:
                    "In low-income countries, fewer than one in four people use the Internet",
                config: {
                    tab: "discrete-bar",
                    country:
                        "High-income countries~Upper-middle-income countries~Lower-middle-income countries~Low-income countries",
                },
            },
            {
                id: "sa-ssa",
                questionTitle:
                    "Has Internet use grown faster in South Asia or in sub-Saharan Africa?",
                claimTitle:
                    "South Asia kept pace with sub-Saharan Africa until 2018, then pulled far ahead",
                config: {
                    tab: "line",
                    country: "South Asia (WB)~Sub-Saharan Africa (WB)",
                },
            },
            {
                id: "africa",
                questionTitle:
                    "Where in Africa are the most and the fewest people online?",
                claimTitle:
                    "In most African countries, fewer than half of people use the Internet",
                config: { region: "Africa" },
            },
            {
                id: "europe",
                questionTitle:
                    "How has Internet use changed across Europe since 2005?",
                claimTitle:
                    "Most European countries were under half online in 2005; all are now above 70%",
                config: { region: "Europe", time: "2005..latest" },
            },
            {
                id: "largest",
                questionTitle:
                    "What share of people are online in the world's most populous countries?",
                claimTitle:
                    "Among the most populous countries, Internet use ranges from 22% to 95%",
                config: {
                    tab: "discrete-bar",
                    country: "IND~CHN~USA~IDN~PAK~NGA~BRA~BGD~RUS~ETH",
                },
            },
            {
                id: "us-cn-in",
                questionTitle:
                    "When did the Internet reach most people in the US, China, and India?",
                claimTitle:
                    "Most people were online in the US by 2002, in China by 2015, and in India by 2022",
                config: { tab: "line", country: "USA~CHN~IND" },
            },
            {
                id: "top-2000",
                questionTitle:
                    "Which countries had the most people online in 2000?",
                claimTitle:
                    "In 2000, only Norway and Canada had more than half of their population online",
                config: {
                    tab: "discrete-bar",
                    time: "2000",
                    country: "NOR~CAN~NZL~CHE~AUS~SWE~KOR~ISL~NLD~USA",
                },
            },
        ],
    },
    {
        slug: "share-of-adults-who-smoke",
        isPlaceholder: true,
        leadPerspectiveId: "maps-2000",
        article: ARTICLES["smoking"],
        perspectives: [
            {
                id: "maps-2000",
                questionTitle:
                    "How has tobacco use changed around the world since 2000?",
                claimTitle:
                    "Tobacco use was more common in most countries in 2000 than in 2024",
                config: { time: "2000..latest" },
            },
            {
                id: "world",
                questionTitle: "Is tobacco use rising or falling worldwide?",
                claimTitle:
                    "Worldwide, tobacco use has fallen from 35% of adults to 20% since 2000",
                config: { tab: "line", country: "~OWID_WRL" },
                article: ARTICLES["smoking-big-problem-in-brief"],
            },
            {
                id: "continents",
                questionTitle:
                    "On which continents is tobacco use most and least common?",
                claimTitle:
                    "Tobacco use is about twice as common in Europe and Asia as in Africa",
                config: {
                    tab: "discrete-bar",
                    country:
                        "Europe~Asia~Africa~North America~South America~Oceania",
                },
                article: ARTICLES["which-countries-smoke-most"],
            },
            {
                id: "income",
                questionTitle:
                    "Is tobacco use more common in richer or poorer countries?",
                claimTitle:
                    "Tobacco use is now about equally common in high- and middle-income countries",
                config: {
                    tab: "line",
                    country:
                        "High-income countries~Upper-middle-income countries~Lower-middle-income countries~Low-income countries",
                },
            },
            {
                id: "largest",
                questionTitle:
                    "How has tobacco use changed in the world's most populous countries?",
                claimTitle:
                    "Tobacco use fell in all of the most populous countries, most of all in India",
                config: {
                    tab: "dumbbell",
                    time: "2000..latest",
                    country: "IND~CHN~USA~IDN~PAK~NGA~BRA~BGD~RUS~MEX",
                },
            },
            {
                id: "india-china",
                questionTitle:
                    "How does tobacco use in India compare with China?",
                claimTitle:
                    "Tobacco use in India was twice China's rate in 2000; the gap has now closed",
                config: { tab: "line", country: "IND~CHN" },
            },
            {
                id: "us-rich",
                questionTitle:
                    "How does tobacco use in the US compare with other rich countries?",
                claimTitle:
                    "Tobacco use is less common in the US than in France, Germany, Italy, or Spain",
                config: {
                    tab: "discrete-bar",
                    country: "USA~GBR~DEU~CAN~FRA~ITA~ESP~JPN~AUS~SWE",
                },
            },
            {
                id: "europe-map",
                questionTitle: "Where in Europe is tobacco use most common?",
                claimTitle:
                    "Tobacco use in Europe is highest in the Balkans and lowest in the northwest",
                config: { region: "Europe" },
                article: ARTICLES["which-countries-smoke-most"],
            },
            {
                id: "uk-france",
                questionTitle:
                    "How has tobacco use changed in the UK and France since 2000?",
                claimTitle:
                    "Tobacco use fell by two-thirds in the UK but barely changed in France",
                config: { tab: "line", country: "GBR~FRA" },
            },
            {
                id: "rising",
                questionTitle:
                    "Has tobacco use fallen in every country since 2000?",
                claimTitle:
                    "Tobacco use has risen in Lebanon and Egypt while falling worldwide",
                config: { tab: "line", country: "LBN~EGY~OWID_WRL" },
            },
        ],
    },
    {
        slug: "cross-country-literacy-rates",
        isPlaceholder: true,
        leadPerspectiveId: "world",
        article: ARTICLES["literacy"],
        perspectives: [
            {
                id: "map-now",
                questionTitle:
                    "Where in the world are literacy rates lowest today?",
                claimTitle:
                    "Literacy is below 50% in Afghanistan and parts of West and Central Africa",
                config: { tab: "map" },
                article: ARTICLES["children-not-in-school"],
            },
            {
                id: "income",
                questionTitle:
                    "How far apart are literacy rates in rich and poor countries?",
                claimTitle:
                    "In 2020, literacy was 98% in high-income countries and 62% in low-income countries",
                config: {
                    tab: "discrete-bar",
                    time: "2020",
                    country:
                        "High-income countries~Upper-middle-income countries~Lower-middle-income countries~Low-income countries",
                },
                article: ARTICLES["better-learning"],
            },
            {
                id: "largest",
                questionTitle:
                    "How do literacy rates compare in the world's most populous countries?",
                claimTitle:
                    "About 6 in 10 adults can read in Pakistan and Ethiopia; in China, 97% can",
                config: {
                    tab: "discrete-bar",
                    country: "CHN~IND~IDN~PAK~NGA~BRA~BGD~RUS~ETH~MEX",
                },
            },
            {
                id: "world",
                questionTitle:
                    "How has the share of adults who can read changed over two centuries?",
                claimTitle:
                    "The share of adults worldwide who can read rose from 12% in 1820 to 88% in 2024",
                config: {
                    tab: "line",
                    time: "1820..latest",
                    country: "~OWID_WRL",
                },
                article: ARTICLES["a-history-of-global-living-conditions"],
            },
            {
                id: "map-1950",
                questionTitle:
                    "Where could most adults read and write in 1950?",
                claimTitle:
                    "In 1950, fewer than half of adults could read in most of Africa and South Asia",
                config: { tab: "map", time: "1950" },
                article: ARTICLES["how-is-literacy-measured"],
            },
            {
                id: "africa",
                questionTitle:
                    "How has literacy changed across Africa since 1950?",
                claimTitle:
                    "Almost all of Africa was below 50% literacy in 1950; most of it is now above",
                config: { tab: "map", time: "1950..latest", region: "Africa" },
            },
            {
                id: "regions",
                questionTitle:
                    "Has literacy risen faster in South Asia or sub-Saharan Africa since 1985?",
                claimTitle:
                    "South Asia was behind sub-Saharan Africa on literacy in 1985 and is now ahead",
                config: {
                    tab: "line",
                    time: "1985..latest",
                    country: "South Asia (WB)~Sub-Saharan Africa (WB)",
                },
            },
            {
                id: "south-asia",
                questionTitle:
                    "How has literacy changed in India, Pakistan, and Bangladesh since 1981?",
                claimTitle:
                    "Bangladesh has caught up with India on literacy, while Pakistan remains below 60%",
                config: {
                    tab: "line",
                    time: "1981..latest",
                    country: "BGD~IND~PAK",
                },
            },
            {
                id: "turkey",
                questionTitle:
                    "How has literacy in Turkey changed since the 1920s?",
                claimTitle:
                    "In Turkey, literacy rose from 8% in 1927 to 97% in 2021",
                config: { tab: "line", time: "1927..latest", country: "~TUR" },
            },
            {
                id: "europe-1750",
                questionTitle:
                    "Where in Europe did literacy spread first between 1475 and 1750?",
                claimTitle:
                    "By 1750, an estimated 85% of Dutch adults could read, compared with 8% in Spain",
                config: {
                    tab: "line",
                    time: "1475..1750",
                    country: "NLD~GBR~SWE~DEU~ITA~ESP",
                },
                article: ARTICLES["books"],
            },
        ],
    },
    {
        slug: "homicide-rate-unodc",
        isPlaceholder: true,
        leadPerspectiveId: "regions-bar",
        article: ARTICLES["homicides"],
        perspectives: [
            {
                id: "regions-bar",
                questionTitle:
                    "Which world regions have the highest and lowest homicide rates?",
                claimTitle:
                    "The homicide rate in the Americas is seven times the rate in Asia",
                config: {
                    tab: "discrete-bar",
                    country:
                        "OWID_WRL~Africa (UN)~Americas (UN)~Asia (UN)~Europe (UN)~Oceania (UN)",
                },
                article:
                    ARTICLES[
                        "homicide-data-how-sources-differ-and-when-to-use-which-one"
                    ],
            },
            {
                id: "map-2000",
                questionTitle:
                    "How have homicide rates changed around the world since 2000?",
                claimTitle:
                    "Homicide rates fell across most of Europe and Asia between 2000 and 2024",
                config: { tab: "map", time: "2000..latest" },
            },
            {
                id: "world",
                questionTitle: "Is the global homicide rate rising or falling?",
                claimTitle:
                    "The global homicide rate fell by a quarter between 2000 and 2024",
                config: {
                    tab: "line",
                    time: "2000..latest",
                    country: "~OWID_WRL",
                },
            },
            {
                id: "eur-amer",
                questionTitle:
                    "How have homicide rates changed in Europe and the Americas since 2000?",
                claimTitle:
                    "Since 2000, homicide rates fell by two-thirds in Europe but little in the Americas",
                config: {
                    tab: "line",
                    time: "2000..latest",
                    country: "Europe (UN)~Americas (UN)",
                },
            },
            {
                id: "n-america",
                questionTitle:
                    "How do homicide rates differ between Canada, the US, and Mexico?",
                claimTitle:
                    "Homicide rates rise from Canada to the United States to Mexico",
                config: { tab: "map", region: "NorthAmerica" },
            },
            {
                id: "us-rich",
                questionTitle:
                    "How does the US homicide rate compare with other rich countries?",
                claimTitle:
                    "The US homicide rate is several times higher than in other rich countries",
                config: {
                    tab: "discrete-bar",
                    time: "2023",
                    country: "USA~CAN~FRA~DEU~ITA~ESP~SWE~AUS~JPN~KOR",
                },
                article: ARTICLES["us-crime-rates"],
            },
            {
                id: "latam",
                questionTitle:
                    "Where in Latin America have homicide rates fallen or risen since 2000?",
                claimTitle:
                    "Since 2000, homicide rates fell in Colombia but rose in Mexico and Ecuador",
                config: {
                    tab: "dumbbell",
                    time: "2000..latest",
                    country: "COL~BRA~MEX~VEN~ECU~SLV~HND",
                },
            },
            {
                id: "salvador",
                questionTitle:
                    "How has El Salvador's homicide rate changed since the 1990s?",
                claimTitle:
                    "El Salvador's homicide rate fell from above 100 in 2015 to below 10 in 2022",
                config: { tab: "line", country: "~SLV" },
            },
            {
                id: "russia",
                questionTitle:
                    "How did Russia's homicide rate change after the Soviet Union dissolved?",
                claimTitle:
                    "Russia's homicide rate more than doubled in the early 1990s and fell after 2002",
                config: { tab: "line", country: "~RUS" },
            },
            {
                id: "s-africa",
                questionTitle:
                    "How has South Africa's homicide rate changed since 1994?",
                claimTitle:
                    "South Africa's homicide rate halved between 1995 and 2011, then rose again",
                config: { tab: "line", country: "~ZAF" },
            },
        ],
    },
    {
        slug: "daily-per-capita-caloric-supply",
        isPlaceholder: true,
        leadPerspectiveId: "map-today",
        article: ARTICLES["food-supply"],
        perspectives: [
            {
                id: "map-today",
                questionTitle:
                    "Where in the world is the food supply per person largest and smallest?",
                claimTitle:
                    "Food supply per person is highest in North America and Europe, lowest in Africa",
                config: { tab: "map" },
                article: ARTICLES["undernourishment-definition"],
            },
            {
                id: "g7-world",
                questionTitle:
                    "How does the food supply per person compare across the G7 countries?",
                claimTitle:
                    "Japan is the only G7 country with less food per person than the world average",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country: "USA~ITA~CAN~DEU~GBR~FRA~JPN~OWID_WRL",
                },
            },
            {
                id: "africa-map",
                questionTitle:
                    "Where in Africa is the food supply per person largest and smallest?",
                claimTitle:
                    "Within Africa, food supply per person is highest in the north",
                config: { tab: "map", region: "Africa" },
                article: ARTICLES["africa-yields-problem"],
            },
            {
                id: "world",
                questionTitle:
                    "How has the world's food supply per person changed since 1961?",
                claimTitle:
                    "The world's food supply per person has risen by more than a third since 1961",
                config: {
                    tab: "line",
                    time: "1961..latest",
                    country: "~OWID_WRL",
                },
                article:
                    ARTICLES[
                        "yields-vs-land-use-how-has-the-world-produced-enough-food-for-a-growing-population"
                    ],
            },
            {
                id: "income-gap",
                questionTitle:
                    "Is the food supply gap between rich and poor countries closing?",
                claimTitle:
                    "The food supply gap between high- and low-income countries has grown since 1961",
                config: {
                    tab: "line",
                    time: "1961..latest",
                    country: "High-income countries~Low-income countries",
                },
                article: ARTICLES["agricultural-productivity-crucial"],
            },
            {
                id: "asia-maps",
                questionTitle:
                    "How has the food supply per person changed across Asia since 1961?",
                claimTitle:
                    "Food supply per person has risen in almost every Asian country since 1961",
                config: { tab: "map", time: "1961..latest", region: "Asia" },
                article:
                    ARTICLES[
                        "does-population-growth-lead-to-hunger-and-famine"
                    ],
            },
            {
                id: "china-india",
                questionTitle:
                    "How does China's food supply per person compare with India's over time?",
                claimTitle:
                    "China's food supply per person was below India's in 1961; today it is far higher",
                config: {
                    tab: "line",
                    time: "1961..latest",
                    country: "CHN~IND",
                },
            },
            {
                id: "koreas",
                questionTitle:
                    "How has the food supply per person changed in North and South Korea?",
                claimTitle:
                    "Food supply per person rose in South Korea but changed little in North Korea",
                config: {
                    tab: "line",
                    time: "1961..latest",
                    country: "PRK~KOR",
                },
                article: ARTICLES["famines"],
            },
            {
                id: "venezuela",
                questionTitle:
                    "What happened to Venezuela's food supply during its economic crisis?",
                claimTitle:
                    "Venezuela's food supply fell by more than a fifth after 2014, then recovered",
                config: { tab: "line", time: "2000..latest", country: "~VEN" },
            },
            {
                id: "france-long",
                questionTitle:
                    "How has France's food supply per person changed over three centuries?",
                claimTitle:
                    "France's food supply rose from under 2,000 to over 3,000 kcal in the 1800s",
                config: {
                    tab: "line",
                    time: "earliest..latest",
                    country: "~FRA",
                },
            },
        ],
    },
    {
        slug: "number-of-natural-disaster-events",
        isPlaceholder: true,
        leadPerspectiveId: "types-2024",
        article: ARTICLES["disaster-database-limitations"],
        perspectives: [
            {
                id: "types-2024",
                questionTitle:
                    "Which types of natural disaster are reported most often?",
                claimTitle:
                    "Extreme weather and floods were by far the most reported disasters in 2024",
                config: {
                    tab: "discrete-bar",
                    time: "2024",
                    country:
                        "Drought~Earthquake~Extreme temperature~Extreme weather~Flood~Landslide~Volcanic activity~Wildfire",
                },
                article: ARTICLES["natural-disasters"],
            },
            {
                id: "since-2000",
                questionTitle:
                    "Has the number of reported disasters kept rising since 2000?",
                claimTitle:
                    "The number of reported disasters has fluctuated around 400 a year since 2000",
                config: { time: "2000..latest" },
                article: ARTICLES["disaster-database-limitations"],
            },
            {
                id: "rise-1960",
                questionTitle:
                    "How much did the number of recorded disasters rise between 1960 and 2000?",
                claimTitle:
                    "Recorded disasters rose roughly tenfold from 1960 to 2000 as reporting improved",
                config: { time: "1960..2000" },
                article: ARTICLES["disaster-database-limitations"],
            },
            {
                id: "each-type",
                questionTitle:
                    "How have reports of each type of disaster changed since 1900?",
                claimTitle:
                    "Reports of every type of disaster rose over the 20th century",
                config: {
                    facet: "entity",
                    uniformYAxis: "0",
                    country:
                        "Drought~Earthquake~Extreme temperature~Extreme weather~Flood~Landslide~Volcanic activity~Wildfire",
                },
            },
            {
                id: "pre-1950",
                questionTitle:
                    "Were more earthquakes or floods recorded in the early 20th century?",
                claimTitle:
                    "Before 1950, more earthquakes than floods were recorded in most years",
                config: { time: "1900..1949", country: "Earthquake~Flood" },
                article: ARTICLES["disaster-database-limitations"],
            },
            {
                id: "earthquakes",
                questionTitle:
                    "How has the number of reported earthquakes changed since 1900?",
                claimTitle:
                    "Reported earthquakes rose until the 1990s and have leveled off since",
                config: { country: "~Earthquake" },
                article: ARTICLES["the-worlds-deadliest-earthquakes"],
            },
            {
                id: "flood-storm",
                questionTitle:
                    "Which is reported more often: floods or extreme weather?",
                claimTitle:
                    "Reported floods outnumbered extreme weather events from the mid-1990s until 2023",
                config: {
                    time: "1980..latest",
                    country: "Flood~Extreme weather",
                },
            },
            {
                id: "heat-cold",
                questionTitle:
                    "How often are heat waves and cold spells recorded as disasters?",
                claimTitle:
                    "Before 1990, fewer than ten extreme temperature events were recorded each year",
                config: {
                    time: "1960..latest",
                    country: "~Extreme temperature",
                },
                article:
                    ARTICLES[
                        "part-one-how-many-people-die-from-extreme-temperatures-and-how-could-this-change-in-the-future"
                    ],
            },
            {
                id: "droughts",
                questionTitle: "In which year were the most droughts reported?",
                claimTitle:
                    "More droughts were reported in 1983 than in any other year",
                config: { time: "1960..latest", country: "~Drought" },
            },
            {
                id: "wildfires",
                questionTitle:
                    "How many wildfires are reported as disasters each year?",
                claimTitle:
                    "The most wildfires were reported in 2000 and in 2025",
                config: { time: "1980..latest", country: "~Wildfire" },
                article: ARTICLES["wildfires"],
            },
        ],
    },
    {
        slug: "installed-solar-pv-capacity",
        isPlaceholder: true,
        leadPerspectiveId: "map",
        article: ARTICLES["renewable-energy"],
        perspectives: [
            {
                id: "map",
                questionTitle:
                    "Which countries have the most solar capacity installed?",
                claimTitle:
                    "Only China and the United States have more than 200 gigawatts of solar capacity",
                config: { tab: "map" },
            },
            {
                id: "china-half",
                questionTitle:
                    "How much of the world's solar capacity is in China?",
                claimTitle: "Half of the world's solar capacity is in China",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country: "OWID_WRL~CHN",
                },
            },
            {
                id: "after-china",
                questionTitle:
                    "Which countries have the most solar capacity after China?",
                claimTitle:
                    "After China, the United States, India, and Germany have the most solar capacity",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country: "USA~IND~DEU~JPN~BRA~ESP~AUS~ITA~KOR~FRA",
                },
                article: ARTICLES["scale-for-electricity"],
            },
            {
                id: "world-log",
                questionTitle:
                    "How long did it take world solar capacity to grow from 100 to 1,000 gigawatts?",
                claimTitle:
                    "World solar capacity passed 100 gigawatts in 2012 and 1,000 gigawatts in 2022",
                config: {
                    tab: "line",
                    time: "earliest..latest",
                    country: "~OWID_WRL",
                    yScale: "log",
                },
                article: ARTICLES["learning-curve"],
            },
            {
                id: "map-2010-25",
                questionTitle:
                    "How has the map of solar capacity changed since 2010?",
                claimTitle:
                    "Only Germany had more than 10 GW of solar in 2010; by 2025, over 20 countries did",
                config: { tab: "map", time: "2010..latest" },
                article: ARTICLES["cheap-renewables-growth"],
            },
            {
                id: "leaders",
                questionTitle:
                    "Which country had the most solar capacity before China took the lead?",
                claimTitle:
                    "Germany had the most solar capacity for a decade, until China passed it in 2015",
                config: {
                    tab: "line",
                    time: "2000..2016",
                    country: "DEU~CHN~JPN~USA",
                },
            },
            {
                id: "india-third",
                questionTitle:
                    "How does India's solar capacity compare with Japan's and Germany's?",
                claimTitle:
                    "Since 2024, India has had more solar capacity than both Japan and Germany",
                config: {
                    tab: "line",
                    time: "2015..latest",
                    country: "IND~JPN~DEU",
                },
            },
            {
                id: "spain-italy",
                questionTitle:
                    "What happened to solar installations in Spain and Italy after their early booms?",
                claimTitle:
                    "Solar installations stalled in Spain and Italy in the 2010s, then took off again",
                config: {
                    tab: "line",
                    time: "2005..latest",
                    country: "ESP~ITA",
                },
            },
            {
                id: "income",
                questionTitle:
                    "How much solar capacity do rich and poor countries have?",
                claimTitle:
                    "Low-income countries have 4 gigawatts of solar; high-income countries have 851",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country:
                        "High-income countries~Upper-middle-income countries~Lower-middle-income countries~Low-income countries",
                },
                article: ARTICLES["worlds-energy-problem"],
            },
            {
                id: "africa",
                questionTitle:
                    "Which African countries have the most solar capacity?",
                claimTitle:
                    "In Africa, only South Africa, Egypt, and Morocco have over 1 gigawatt of solar",
                config: { tab: "map", region: "Africa" },
                article: ARTICLES["number-without-electricity"],
            },
        ],
    },
]
