import {
    type PerspectiveArticle,
    type PerspectivePage,
} from "./perspectivePages.js"

// The articles and data insights the perspectives link to, with the title,
// authors and excerpt our site shows for them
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
    "better-learning": {
        slug: "better-learning",
        title: "Millions of children learn only very little. How can the world provide a better education to the next generation?",
        authors: ["Max Roser"],
        excerpt:
            "Research suggests that many children — especially in the world’s poorest countries — learn only very little in school. What can we do to improve this?",
    },
    "cheap-renewables-growth": {
        slug: "cheap-renewables-growth",
        title: "Why did renewables become so cheap so fast?",
        authors: ["Max Roser"],
        excerpt:
            "In most places, power from new renewables is now cheaper than new fossil fuels.",
    },
    "data-insights/almost-three-quarters-of-the-world-regularly-uses-the-internet":
        {
            slug: "data-insights/almost-three-quarters-of-the-world-regularly-uses-the-internet",
            title: "Almost three-quarters of the world regularly uses the Internet",
            authors: ["Hannah Ritchie", "Pablo Arriagada"],
        },
    "data-insights/at-the-peak-of-the-hiv-epidemic-aids-caused-more-than-half-of-all-deaths-in-some-countries":
        {
            slug: "data-insights/at-the-peak-of-the-hiv-epidemic-aids-caused-more-than-half-of-all-deaths-in-some-countries",
            title: "At the peak of the HIV epidemic, AIDS caused more than half of all deaths in some countries",
            authors: ["Hannah Ritchie"],
        },
    "data-insights/chinas-fertility-rate-has-fallen-to-one-continuing-a-long-decline-that-began-before-and-continued-after-the-one-child-policy":
        {
            slug: "data-insights/chinas-fertility-rate-has-fallen-to-one-continuing-a-long-decline-that-began-before-and-continued-after-the-one-child-policy",
            title: "China’s fertility rate has fallen to one, continuing a long decline that began before and continued after the one-child policy",
            authors: ["Hannah Ritchie", "Edouard Mathieu"],
        },
    "data-insights/colombias-homicide-rate-has-more-than-halved-since-the-1990s":
        {
            slug: "data-insights/colombias-homicide-rate-has-more-than-halved-since-the-1990s",
            title: "Colombia’s homicide rate has more than halved since the 1990s",
            authors: ["Bastian Herre"],
        },
    "data-insights/differences-in-life-expectancy-across-the-world-are-extremely-large":
        {
            slug: "data-insights/differences-in-life-expectancy-across-the-world-are-extremely-large",
            title: "Differences in life expectancy across the world are extremely large",
            authors: ["Esteban Ortiz-Ospina"],
        },
    "data-insights/food-supplies-have-grown-even-faster-than-the-population-on-every-continent":
        {
            slug: "data-insights/food-supplies-have-grown-even-faster-than-the-population-on-every-continent",
            title: "On every continent, food supplies have grown faster than the population",
            authors: ["Pablo Rosado", "Max Roser"],
        },
    "data-insights/global-average-life-expectancy-has-more-than-doubled-since-1900":
        {
            slug: "data-insights/global-average-life-expectancy-has-more-than-doubled-since-1900",
            title: "Global average life expectancy has more than doubled since 1900",
            authors: ["Bastian Herre"],
        },
    "data-insights/homicide-rates-in-ecuador-have-increased-steeply-in-the-last-few-years":
        {
            slug: "data-insights/homicide-rates-in-ecuador-have-increased-steeply-in-the-last-few-years",
            title: "Homicide rates in Ecuador have increased steeply in the last few years",
            authors: [
                "Hannah Ritchie",
                "Fiona Spooner",
                "Esteban Ortiz-Ospina",
            ],
        },
    "data-insights/homicide-rates-in-italy-have-dropped-by-80-since-1990": {
        slug: "data-insights/homicide-rates-in-italy-have-dropped-by-80-since-1990",
        title: "Homicide rates in Italy have dropped by 80% since 1990",
        authors: ["Hannah Ritchie"],
    },
    "data-insights/in-2004-it-took-the-world-a-year-to-add-a-gigawatt-of-solar-power-now-it-takes-a-day":
        {
            slug: "data-insights/in-2004-it-took-the-world-a-year-to-add-a-gigawatt-of-solar-power-now-it-takes-a-day",
            title: "In 2004, it took the world a year to add a gigawatt of solar power — now it takes a day",
            authors: ["Charlie Giattino"],
        },
    "data-insights/in-the-1980s-youth-literacy-was-higher-in-sub-saharan-africa-than-in-south-asia-its-now-the-opposite":
        {
            slug: "data-insights/in-the-1980s-youth-literacy-was-higher-in-sub-saharan-africa-than-in-south-asia-its-now-the-opposite",
            title: "In the 1980s, youth literacy was higher in Sub-Saharan Africa than in South Asia; it’s now the opposite",
            authors: ["Hannah Ritchie"],
        },
    "data-insights/india-went-from-15-to-70-internet-access-in-a-decade-mostly-through-mobile-phones":
        {
            slug: "data-insights/india-went-from-15-to-70-internet-access-in-a-decade-mostly-through-mobile-phones",
            title: "India went from 15% to 70% Internet access in a decade, mostly through mobile phones",
            authors: ["Esteban Ortiz-Ospina"],
        },
    "data-insights/life-expectancy-in-africa-is-lower-than-on-other-continents":
        {
            slug: "data-insights/life-expectancy-in-africa-is-lower-than-on-other-continents",
            title: "Life expectancy in Africa is lower than on other continents",
            authors: ["Simon van Teutem"],
        },
    "data-insights/life-expectancy-is-returning-to-pre-pandemic-levels": {
        slug: "data-insights/life-expectancy-is-returning-to-pre-pandemic-levels",
        title: "Life expectancy is returning to pre-pandemic levels",
        authors: ["Hannah Ritchie", "Lucas Rodés-Guirao"],
    },
    "data-insights/most-of-the-increase-in-natural-disasters-in-the-late-20th-century-is-due-to-improved-reporting":
        {
            slug: "data-insights/most-of-the-increase-in-natural-disasters-in-the-late-20th-century-is-due-to-improved-reporting",
            title: "Most of the increase in natural disasters in the late 20th century is due to improved reporting",
            authors: ["Hannah Ritchie"],
        },
    "data-insights/since-2000-homicide-rates-have-dropped-sharply-in-europe-but-barely-changed-in-the-united-states":
        {
            slug: "data-insights/since-2000-homicide-rates-have-dropped-sharply-in-europe-but-barely-changed-in-the-united-states",
            title: "Since 2000, homicide rates have dropped sharply in Europe but barely changed in the United States",
            authors: ["Simon van Teutem"],
        },
    "data-insights/smoking-rates-vary-a-lot-across-western-europe": {
        slug: "data-insights/smoking-rates-vary-a-lot-across-western-europe",
        title: "Tobacco usage rates vary a lot across Western Europe",
        authors: ["Hannah Ritchie"],
    },
    "data-insights/solar-panel-prices-have-fallen-by-around-20-every-time-global-capacity-doubled":
        {
            slug: "data-insights/solar-panel-prices-have-fallen-by-around-20-every-time-global-capacity-doubled",
            title: "Solar panel prices have fallen by around 20% every time global capacity doubled",
            authors: ["Hannah Ritchie"],
        },
    "data-insights/the-baby-boom-saw-a-sharp-rise-in-the-fertility-rate-in-the-united-states":
        {
            slug: "data-insights/the-baby-boom-saw-a-sharp-rise-in-the-fertility-rate-in-the-united-states",
            title: "The “baby boom” saw a sharp rise in the fertility rate in the United States",
            authors: ["Charlie Giattino"],
        },
    "data-insights/the-rise-and-fall-of-smoking-in-rich-countries": {
        slug: "data-insights/the-rise-and-fall-of-smoking-in-rich-countries",
        title: "The rise and fall of smoking in rich countries",
        authors: ["Hannah Ritchie"],
    },
    "data-insights/the-syrian-civil-war-has-killed-hundreds-of-thousands-displaced-millions-and-caused-poor-health-and-widespread-poverty":
        {
            slug: "data-insights/the-syrian-civil-war-has-killed-hundreds-of-thousands-displaced-millions-and-caused-poor-health-and-widespread-poverty",
            title: "The Syrian civil war has killed hundreds of thousands, displaced millions, and caused poor health and widespread poverty",
            authors: ["Bastian Herre"],
        },
    "data-insights/tobacco-use-in-india-has-halved-this-century": {
        slug: "data-insights/tobacco-use-in-india-has-halved-this-century",
        title: "Tobacco use in India has halved this century",
        authors: ["Hannah Ritchie"],
    },
    "data-insights/two-centuries-ago-only-1-in-10-adults-could-read-today-its-almost-9-in-10":
        {
            slug: "data-insights/two-centuries-ago-only-1-in-10-adults-could-read-today-its-almost-9-in-10",
            title: "Two centuries ago, only 1 in 10 adults could read. Today, it’s almost 9 in 10",
            authors: ["Esteban Ortiz-Ospina"],
        },
    "data-insights/which-countries-have-fertility-rates-above-or-below-the-replacement-level":
        {
            slug: "data-insights/which-countries-have-fertility-rates-above-or-below-the-replacement-level",
            title: "Which countries have fertility rates above or below the “replacement level”?",
            authors: ["Hannah Ritchie", "Pablo Arriagada"],
        },
    "disaster-database-limitations": {
        slug: "disaster-database-limitations",
        title: "Is the number of natural disasters increasing?",
        authors: ["Hannah Ritchie", "Pablo Rosado"],
        excerpt:
            "A deep dive into missing data and the limitations of disaster databases.",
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
    "global-inequality-of-opportunity": {
        slug: "global-inequality-of-opportunity",
        title: "Global Inequality of Opportunity",
        authors: ["Max Roser"],
        excerpt:
            "Today’s global inequality of opportunity means that the good or bad luck of where you were born matters most for your living conditions. We look at how this chance factor is the strongest determinant of your standard of living, whether in life expectancy, income, or education.",
    },
    "hiv-aids": {
        slug: "hiv-aids",
        title: "HIV / AIDS",
        authors: ["Max Roser", "Hannah Ritchie"],
        excerpt:
            "A global epidemic and the leading cause of death in some countries.",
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
    "its-not-just-about-child-mortality-life-expectancy-improved-at-all-ages": {
        slug: "its-not-just-about-child-mortality-life-expectancy-improved-at-all-ages",
        title: "It’s not just about child mortality; life expectancy increased at all ages",
        authors: ["Max Roser"],
        excerpt:
            "It’s often argued that life expectancy across the world has only increased because child mortality has fallen. But this is untrue. The data shows that life expectancy has increased at all ages.",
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
    "population-growth-over-time": {
        slug: "population-growth-over-time",
        title: "How has world population growth changed over time?",
        authors: ["Max Roser", "Hannah Ritchie", "Veronika Samborska"],
        excerpt:
            "The world population has increased rapidly in recent centuries. But this is slowing.",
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
    "spanish-flu-largest-influenza-pandemic-in-history": {
        slug: "spanish-flu-largest-influenza-pandemic-in-history",
        title: "The Spanish flu: the global impact of the largest influenza pandemic in history",
        authors: ["Max Roser"],
        excerpt:
            "The Spanish flu pandemic had a devastating impact on the global population.",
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
    "us-life-expectancy-low": {
        slug: "us-life-expectancy-low",
        title: "Why is life expectancy in the US lower than in other rich countries?",
        authors: ["Max Roser"],
        excerpt:
            "Americans have a lower life expectancy than people in other rich countries despite paying much more for healthcare. What factors may explain this?",
    },
    "which-countries-smoke-most": {
        slug: "which-countries-smoke-most",
        title: "In which countries do people smoke the most?",
        authors: ["Hannah Ritchie"],
        excerpt:
            "One-in-five (20%) of adults in the world smoke tobacco. But where in the world is smoking most common?",
    },
    "world-population-growth-past-future": {
        slug: "world-population-growth-past-future",
        title: "Two centuries of rapid global population growth will come to an end",
        authors: ["Max Roser", "Hannah Ritchie", "Veronika Samborska"],
        excerpt:
            "Global population grew rapidly over the past century, but this period of fast growth is coming to an end.",
    },
} satisfies Record<string, PerspectiveArticle>

/**
 * The perspectives of each beta page. See perspectivePages.ts for the format
 * and README.md for how to add a page.
 *
 * EVERY PAGE BELOW IS A DRAFT. The views and titles were drafted with an LLM,
 * then independently re-checked against the data, but no author has signed
 * them off, which is what `isPlaceholder` records: a test stops the beta from
 * going live while a listed page still has it.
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
                questionTitle: "Where has population density risen since 1950?",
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
                    country: "MAC~MCO~SGP~HKG~BGD~OWID_WRL",
                },
                article: ARTICLES["most-densely-populated-countries"],
            },
            {
                id: "sparse",
                questionTitle:
                    "Which countries are the most sparsely populated?",
                claimTitle:
                    "Mongolia, Australia, and Canada each have fewer than five people per km²",
                config: {
                    tab: "discrete-bar",
                    time: "2023",
                    country: "GRL~MNG~AUS~NAM~ISL~CAN~RUS~OWID_WRL",
                },
                article: ARTICLES["most-densely-populated-countries"],
            },
            {
                id: "asia",
                questionTitle: "Where in Asia do people live most densely?",
                claimTitle:
                    "In Asia, Bangladesh has over 1,000 people per km²; Mongolia has about two",
                config: { tab: "map", time: "2023", region: "Asia" },
            },
            {
                id: "africa",
                questionTitle:
                    "How much does population density differ between African countries?",
                claimTitle:
                    "Nigeria has more than 200 people per km²; Libya and Namibia have fewer than five",
                config: { tab: "map", time: "2023", region: "Africa" },
            },
            {
                id: "eu-us",
                questionTitle:
                    "Is the European Union or the United States more densely populated?",
                claimTitle:
                    "The EU is about three times as densely populated as the United States",
                config: {
                    tab: "line",
                    time: "1950..2023",
                    country: "OWID_EU27~USA",
                },
            },
            {
                id: "long-run",
                questionTitle:
                    "How densely populated was the world thousands of years ago?",
                claimTitle:
                    "For thousands of years the world had fewer than 10 people per km²; now, over 60",
                config: {
                    tab: "line",
                    time: "earliest..2023",
                    country: "~OWID_WRL",
                },
                article: ARTICLES["population-growth-over-time"],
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
                    "No country scored above 0.9 on the Human Development Index in 1990; many do now",
                config: { tab: "map", time: "1990..latest" },
                article: ARTICLES["a-history-of-global-living-conditions"],
            },
            {
                id: "ranking",
                questionTitle:
                    "Which countries rank highest and lowest on the Human Development Index?",
                claimTitle:
                    "Almost all of the countries with the lowest human development are in Africa",
                config: { tab: "marimekko", country: "" },
                article: ARTICLES["global-economic-inequality-introduction"],
            },
            {
                id: "regions",
                questionTitle:
                    "How does human development compare across the world's regions?",
                claimTitle:
                    "Human development is highest in Europe and lowest, by a wide margin, in Africa",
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
                    "Global human development rose every year from 1990 until the pandemic",
                config: {
                    tab: "line",
                    time: "1990..latest",
                    country: "~OWID_WRL",
                },
            },
            {
                id: "gap",
                questionTitle:
                    "Are the regions with the lowest human development catching up with the world?",
                claimTitle:
                    "South Asia has closed in on the world average; sub-Saharan Africa barely has",
                config: {
                    tab: "line",
                    time: "1990..latest",
                    country:
                        "OWID_WRL~South Asia (UNDP)~Sub-Saharan Africa (UNDP)",
                },
            },
            {
                id: "largest",
                questionTitle:
                    "Which of the most populous countries has gained most in human development?",
                claimTitle:
                    "China's human development has risen the most of any large country since 1990",
                config: {
                    tab: "slope",
                    time: "1990..latest",
                    country: "CHN~IND~USA~IDN~PAK~NGA~BRA~BGD",
                },
            },
            {
                id: "us-overtaken",
                questionTitle:
                    "Has the United States kept up with other rich countries in human development?",
                claimTitle:
                    "Since 1990, many rich countries have overtaken the US in human development",
                config: {
                    tab: "slope",
                    time: "1990..latest",
                    country: "USA~NOR~DEU~AUS~IRL~GBR",
                },
            },
            {
                id: "africa",
                questionTitle:
                    "How has human development changed across Africa since 2000?",
                claimTitle:
                    "Many African countries scored below 0.4 on human development in 2000; few do now",
                config: { tab: "map", time: "2000..latest", region: "Africa" },
            },
            {
                id: "hiv",
                questionTitle:
                    "What happened to human development in southern Africa as HIV/AIDS spread?",
                claimTitle:
                    "Human development fell in southern Africa as HIV/AIDS spread, then recovered",
                config: {
                    tab: "line",
                    time: "1990..latest",
                    country: "ZAF~NAM~SWZ~LSO",
                },
                article:
                    ARTICLES[
                        "data-insights/at-the-peak-of-the-hiv-epidemic-aids-caused-more-than-half-of-all-deaths-in-some-countries"
                    ],
            },
            {
                id: "syria",
                questionTitle:
                    "What happened to human development in Syria after the civil war began?",
                claimTitle:
                    "Syria's human development fell after war began in 2011 and has not recovered",
                config: { tab: "line", time: "1990..latest", country: "~SYR" },
                article:
                    ARTICLES[
                        "data-insights/the-syrian-civil-war-has-killed-hundreds-of-thousands-displaced-millions-and-caused-poor-health-and-widespread-poverty"
                    ],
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
                    "Life expectancy in Japan is about 30 years higher than in Nigeria",
                config: { tab: "map" },
                article:
                    ARTICLES[
                        "data-insights/differences-in-life-expectancy-across-the-world-are-extremely-large"
                    ],
            },
            {
                id: "map-1950",
                questionTitle:
                    "Has life expectancy risen in every country since 1950?",
                claimTitle:
                    "Life expectancy is higher in every country than it was in 1950",
                config: { tab: "map", time: "1950..latest" },
                article: ARTICLES["life-expectancy-globally"],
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
                article:
                    ARTICLES[
                        "data-insights/global-average-life-expectancy-has-more-than-doubled-since-1900"
                    ],
            },
            {
                id: "uk",
                questionTitle:
                    "When did life expectancy in the UK start to rise?",
                claimTitle:
                    "Life expectancy in the UK was below 45 until the 1880s; now it is over 80",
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
                id: "flu-1918",
                questionTitle:
                    "What did the 1918 flu pandemic do to life expectancy?",
                claimTitle:
                    "The 1918 flu pandemic cut life expectancy by 12 years in Spain and 9 in Sweden",
                config: { tab: "line", time: "1910..1930", country: "ESP~SWE" },
                article:
                    ARTICLES[
                        "spanish-flu-largest-influenza-pandemic-in-history"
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
                    "Life expectancy in southern Africa fell sharply with HIV/AIDS, then recovered",
                config: {
                    tab: "line",
                    time: "1980..latest",
                    country: "BWA~ZAF~SWZ~ZWE",
                },
                article: ARTICLES["hiv-aids"],
            },
            {
                id: "africa",
                questionTitle:
                    "What has happened to life expectancy in Africa this century?",
                claimTitle:
                    "In 2000, life expectancy was below 55 in much of Africa; today, almost nowhere",
                config: { tab: "map", time: "2000..latest", region: "Africa" },
                article:
                    ARTICLES[
                        "data-insights/life-expectancy-in-africa-is-lower-than-on-other-continents"
                    ],
            },
            {
                id: "income",
                questionTitle:
                    "Is the gap between rich and poor countries closing?",
                claimTitle:
                    "The gap between rich and poor countries has narrowed but is still over 15 years",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "High-income countries~Low-income countries",
                },
                article: ARTICLES["global-inequality-of-opportunity"],
            },
            {
                id: "us-peers",
                questionTitle:
                    "How does life expectancy in the US compare with other rich countries?",
                claimTitle:
                    "Life expectancy in the US is two years below the high-income average",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country:
                        "USA~GBR~DEU~CAN~FRA~ITA~ESP~SWE~AUS~JPN~High-income countries",
                },
                article: ARTICLES["us-life-expectancy-low"],
            },
            {
                id: "covid",
                questionTitle:
                    "How far did the COVID-19 pandemic set back global life expectancy?",
                claimTitle:
                    "In 2021, global life expectancy fell back to its 2012 level",
                config: {
                    tab: "line",
                    time: "2000..latest",
                    country: "~OWID_WRL",
                },
                article:
                    ARTICLES[
                        "data-insights/life-expectancy-is-returning-to-pre-pandemic-levels"
                    ],
            },
            {
                id: "fastest",
                questionTitle:
                    "Where has life expectancy risen fastest since 2000?",
                claimTitle:
                    "Since 2000, life expectancy has risen by about 20 years in Malawi and Rwanda",
                config: {
                    tab: "line",
                    time: "2000..latest",
                    country: "MWI~RWA~ZMB~UGA~AGO~OWID_WRL",
                },
            },
            {
                id: "collapses",
                questionTitle:
                    "Which catastrophes cut life expectancy the most?",
                claimTitle:
                    "Life expectancy fell below 15 during Rwanda's genocide and Cambodia's Khmer Rouge",
                config: {
                    tab: "line",
                    time: "1930..latest",
                    country: "UKR~CHN~KHM~RWA~HTI",
                },
            },
            {
                id: "africa-eur",
                questionTitle:
                    "How far behind Europe is life expectancy in Africa?",
                claimTitle:
                    "Life expectancy in Africa today is where Europe's was in the early 1950s",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "OWID_AFR~OWID_EUR",
                },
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
                    "Almost every country with a fertility rate above four is in Africa",
                config: { tab: "map" },
                article:
                    ARTICLES[
                        "data-insights/which-countries-have-fertility-rates-above-or-below-the-replacement-level"
                    ],
            },
            {
                id: "largest",
                questionTitle:
                    "Which of the world's most populous countries still have high fertility?",
                claimTitle:
                    "Of the ten most populous countries, only Pakistan and Nigeria are well above two",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country: "IND~CHN~USA~IDN~PAK~NGA~BRA~BGD~RUS~MEX",
                },
            },
            {
                id: "map-1950",
                questionTitle:
                    "What did the world map of fertility rates look like in 1950?",
                claimTitle:
                    "In 1950, most countries had fertility rates above five; today, only a few do",
                config: { tab: "map", time: "1950..latest" },
                article: ARTICLES["global-decline-fertility-rate"],
            },
            {
                id: "world",
                questionTitle:
                    "What has happened to the global fertility rate since 1950?",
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
                    "Fertility rates across Africa have fallen since 1990, but many remain above four",
                config: { tab: "map", time: "1990..latest", region: "Africa" },
            },
            {
                id: "china",
                questionTitle: "When did China's fertility rate fall fastest?",
                claimTitle:
                    "China's fertility rate had more than halved before the one-child policy began",
                config: { tab: "line", time: "1950..latest", country: "~CHN" },
                article:
                    ARTICLES[
                        "data-insights/chinas-fertility-rate-has-fallen-to-one-continuing-a-long-decline-that-began-before-and-continued-after-the-one-child-policy"
                    ],
            },
            {
                id: "s-korea",
                questionTitle: "How low is South Korea's fertility rate?",
                claimTitle:
                    "South Korea's fertility rate has fallen from six births per woman to below one",
                config: { tab: "line", time: "1950..latest", country: "~KOR" },
                article:
                    ARTICLES[
                        "south-koreas-population-is-set-to-shrink-what-would-it-take-to-stop-the-decline"
                    ],
            },
            {
                id: "kazakhstan",
                questionTitle: "Do fertility rates ever go back up?",
                claimTitle:
                    "Kazakhstan's fertility rate fell below two by 2000, then rose back to three",
                config: { tab: "line", time: "1980..latest", country: "~KAZ" },
            },
            {
                id: "baby-boom",
                questionTitle:
                    "How much did the US fertility rate rise during the baby boom?",
                claimTitle:
                    "The US fertility rate rose from 2 in the 1930s to over 3.5 in the late 1950s",
                config: { tab: "line", time: "1933..1980", country: "~USA" },
                article:
                    ARTICLES[
                        "data-insights/the-baby-boom-saw-a-sharp-rise-in-the-fertility-rate-in-the-united-states"
                    ],
            },
            {
                id: "continents",
                questionTitle:
                    "Is fertility below the replacement level on every continent?",
                claimTitle:
                    "Every continent except Africa is at or below the replacement level of about 2.1",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country:
                        "OWID_AFR~OWID_ASI~OWID_EUR~OWID_NAM~OWID_SAM~OWID_OCE~OWID_WRL",
                },
                article:
                    ARTICLES[
                        "data-insights/which-countries-have-fertility-rates-above-or-below-the-replacement-level"
                    ],
            },
            {
                id: "india-us",
                questionTitle:
                    "How does India's fertility rate compare with the United States'?",
                claimTitle:
                    "India's fertility rate has fallen to 2.0, where the United States was in 2009",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "IND~USA",
                },
            },
            {
                id: "largest-5",
                questionTitle:
                    "How has fertility changed in the world's five most populous countries?",
                claimTitle:
                    "Fertility is about two or below in four of the five most populous countries",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "IND~CHN~USA~IDN~PAK",
                },
                article: ARTICLES["global-decline-fertility-rate"],
            },
            {
                id: "fast-2000",
                questionTitle: "Where has fertility fallen fastest since 2000?",
                claimTitle:
                    "In East Timor, fertility has fallen by more than three births since 2000",
                config: {
                    tab: "line",
                    time: "2000..latest",
                    country: "TLS~SSD~AFG~ETH~SLE",
                },
                article: ARTICLES["global-decline-fertility-rate"],
            },
            {
                id: "no-decline",
                questionTitle:
                    "Has fertility fallen in every country since 1950?",
                claimTitle:
                    "Fertility is lower than in 1950 everywhere except three central African countries",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "TCD~COD~CAF~OWID_WRL",
                },
            },
            {
                id: "below-one",
                questionTitle:
                    "Where is the fertility rate below one child per woman?",
                claimTitle:
                    "South Korea, Hong Kong and Macao have fertility rates below 0.75",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country: "MAC~HKG~KOR~TWN~SGP~PRI~UKR~CHN~JPN~OWID_WRL",
                },
                article:
                    ARTICLES[
                        "south-koreas-population-is-set-to-shrink-what-would-it-take-to-stop-the-decline"
                    ],
            },
            {
                id: "europe",
                questionTitle:
                    "When did Europe's fertility rate fall below the replacement level?",
                claimTitle:
                    "Europe's fertility rate fell below 2.1 in 1975 and has stayed below ever since",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "OWID_EUR~OWID_WRL",
                },
                article: ARTICLES["global-decline-fertility-rate"],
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
                    "In 1950, most countries were mostly rural; today, most are mostly urban",
                config: { tab: "map", time: "1950..latest" },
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
                    "Which African countries have become mostly urban since 1950?",
                claimTitle:
                    "In 1950, no African country was mostly urban; today, many are",
                config: { tab: "map", time: "1950..latest", region: "Africa" },
            },
            {
                id: "income-gap",
                questionTitle: "How fast are low-income countries urbanizing?",
                claimTitle:
                    "In low-income countries, the urban share has risen from 8% to 35% since 1950",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "High-income countries~Low-income countries",
                },
            },
            {
                id: "largest",
                questionTitle:
                    "How urban are the most populous countries, by their own definitions?",
                claimTitle:
                    "India counts 36% of its people as urban; Brazil counts 88%",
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
                    "When did China's urban share pull away from India's?",
                claimTitle:
                    "China and India were both about 26% urban in 1990; today China is at 66%",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "CHN~IND",
                },
            },
            {
                id: "korea-uk",
                questionTitle:
                    "How quickly did South Korea go from mostly rural to mostly urban?",
                claimTitle:
                    "South Korea went from 20% urban to 80% in 50 years; the UK was already there",
                config: {
                    tab: "line",
                    time: "1950..latest",
                    country: "KOR~GBR",
                },
            },
            {
                id: "russia",
                questionTitle:
                    "Did Russia keep urbanizing after the Soviet Union collapsed?",
                claimTitle:
                    "Russia's urban share rose from 45% to 74% by 1990 and has barely changed since",
                config: { tab: "line", time: "1950..latest", country: "~RUS" },
            },
            {
                id: "cambodia",
                questionTitle:
                    "What happened to Cambodia's cities under the Khmer Rouge?",
                claimTitle:
                    "Cambodia's urban share fell to 5% in 1975 as the Khmer Rouge emptied the cities",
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
                    "Where in the world were people online in 2000, and where are they today?",
                claimTitle:
                    "Most countries had under 10% of people online in 2000; most now have over half",
                config: { time: "2000..latest" },
            },
            {
                id: "world",
                questionTitle:
                    "What share of the world's population uses the Internet?",
                claimTitle:
                    "Almost three-quarters of the world's population now uses the Internet",
                config: { tab: "line", country: "~OWID_WRL" },
                article:
                    ARTICLES[
                        "data-insights/almost-three-quarters-of-the-world-regularly-uses-the-internet"
                    ],
            },
            {
                id: "regions",
                questionTitle:
                    "In which world regions are most people now online?",
                claimTitle:
                    "Most people are now online in every world region except sub-Saharan Africa",
                config: { tab: "slope", time: "2005..latest" },
                article:
                    ARTICLES[
                        "data-insights/almost-three-quarters-of-the-world-regularly-uses-the-internet"
                    ],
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
                    "Where in Europe were most people already online in 2005?",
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
                    "Most people were online in the US 20 years before India, with China in between",
                config: { tab: "line", country: "USA~CHN~IND" },
            },
            {
                id: "india",
                questionTitle:
                    "Is India catching up with the rest of the world on Internet use?",
                claimTitle:
                    "India went from 15% of people using the Internet to 70% in a decade",
                config: {
                    tab: "line",
                    country: "IND~OWID_WRL~OWID_HIC~OWID_LIC",
                    time: "2005..latest",
                },
                article:
                    ARTICLES[
                        "data-insights/india-went-from-15-to-70-internet-access-in-a-decade-mostly-through-mobile-phones"
                    ],
            },
            {
                id: "korea",
                questionTitle:
                    "How quickly did South Korea catch up with the US in Internet use?",
                claimTitle:
                    "South Korea went from 7% online to 57% in three years, overtaking the US",
                config: { tab: "line", country: "KOR~USA", time: "1995..2005" },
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
                questionTitle: "Where has tobacco use fallen since 2000?",
                claimTitle:
                    "Tobacco use has fallen in most countries since 2000",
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
                    "Tobacco use is about half as common in low-income countries as in richer ones",
                config: {
                    tab: "line",
                    country:
                        "High-income countries~Upper-middle-income countries~Lower-middle-income countries~Low-income countries",
                },
                article:
                    ARTICLES[
                        "data-insights/the-rise-and-fall-of-smoking-in-rich-countries"
                    ],
            },
            {
                id: "largest",
                questionTitle:
                    "In which of the world's most populous countries has tobacco use fallen most?",
                claimTitle:
                    "Tobacco use fell in all of the most populous countries, most of all in India",
                config: {
                    tab: "dumbbell",
                    time: "2000..latest",
                    country: "IND~CHN~USA~IDN~PAK~NGA~BRA~BGD~RUS~MEX~ETH",
                },
            },
            {
                id: "india-china",
                questionTitle:
                    "How does tobacco use in India compare with China?",
                claimTitle:
                    "Tobacco use has more than halved in India but fallen far less in China",
                config: { tab: "line", country: "IND~CHN" },
                article:
                    ARTICLES[
                        "data-insights/tobacco-use-in-india-has-halved-this-century"
                    ],
            },
            {
                id: "w-europe",
                questionTitle:
                    "How much does tobacco use vary across Western Europe?",
                claimTitle:
                    "Tobacco use is more than twice as common in France and Greece as in the UK",
                config: {
                    tab: "discrete-bar",
                    country:
                        "AUT~BEL~DNK~FIN~FRA~DEU~GRC~IRL~ITA~NLD~NOR~PRT~ESP~SWE~CHE~GBR",
                },
                article:
                    ARTICLES[
                        "data-insights/smoking-rates-vary-a-lot-across-western-europe"
                    ],
            },
            {
                id: "europe-map",
                questionTitle: "Where in Europe is tobacco use most common?",
                claimTitle:
                    "Tobacco use in Europe is highest in the Balkans and lowest in the northwest",
                config: { region: "Europe" },
            },
            {
                id: "africa-map",
                questionTitle: "Where in Africa is tobacco use least common?",
                claimTitle:
                    "In much of West Africa, fewer than one in ten adults use tobacco",
                config: { region: "Africa" },
            },
            {
                id: "rising",
                questionTitle:
                    "Has tobacco use fallen in every country since 2000?",
                claimTitle:
                    "Tobacco use has risen in Lebanon and Egypt while falling worldwide",
                config: {
                    tab: "dumbbell",
                    time: "2000..latest",
                    country: "LBN~EGY~OWID_WRL",
                },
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
            },
            {
                id: "income",
                questionTitle:
                    "How far apart are literacy rates in rich and poor countries?",
                claimTitle:
                    "In 2020, literacy was 98% in high-income and 62% in low-income countries",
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
                    "How do literacy rates compare in ten of the world's most populous countries?",
                claimTitle:
                    "Literacy is about 60% in Pakistan and Ethiopia, and 97% in China",
                config: {
                    tab: "discrete-bar",
                    country: "CHN~IND~IDN~PAK~NGA~BRA~BGD~RUS~ETH~MEX",
                },
            },
            {
                id: "world",
                questionTitle:
                    "How quickly did the world learn to read and write?",
                claimTitle:
                    "In 1820, about 1 in 8 adults could read and write; today, almost 9 in 10 can",
                config: {
                    tab: "line",
                    time: "1820..latest",
                    country: "~OWID_WRL",
                },
                article:
                    ARTICLES[
                        "data-insights/two-centuries-ago-only-1-in-10-adults-could-read-today-its-almost-9-in-10"
                    ],
            },
            {
                id: "map-1950",
                questionTitle:
                    "Where could most adults read and write in 1950?",
                claimTitle:
                    "In 1950, literacy was below 50% in most of Africa and Asia",
                config: { tab: "map", time: "1950" },
            },
            {
                id: "africa",
                questionTitle:
                    "How widespread was literacy in Africa in 1950, compared with today?",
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
                article:
                    ARTICLES[
                        "data-insights/in-the-1980s-youth-literacy-was-higher-in-sub-saharan-africa-than-in-south-asia-its-now-the-opposite"
                    ],
            },
            {
                id: "south-asia",
                questionTitle:
                    "Which has fallen behind on literacy: India, Pakistan, or Bangladesh?",
                claimTitle:
                    "Pakistan now trails India and Bangladesh on literacy by about 20 points",
                config: {
                    tab: "line",
                    time: "1981..latest",
                    country: "BGD~IND~PAK",
                },
            },
            {
                id: "s-europe",
                questionTitle:
                    "When did literacy become widespread in southern Europe?",
                claimTitle:
                    "In 1900, fewer than half of adults in Spain and Portugal were literate",
                config: {
                    tab: "line",
                    time: "1900..latest",
                    country: "PRT~ESP~ITA~GRC",
                },
            },
            {
                id: "europe-1750",
                questionTitle:
                    "Where in Europe did literacy spread first between 1475 and 1750?",
                claimTitle:
                    "By 1750, estimated literacy was 85% in the Netherlands and 8% in Spain",
                config: {
                    tab: "line",
                    time: "1475..1750",
                    country: "NLD~GBR~SWE~DEU~ITA~ESP",
                },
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
                    "Which world region has the highest homicide rate?",
                claimTitle:
                    "Latin America and the Caribbean has the highest homicide rate of any region",
                config: {
                    tab: "discrete-bar",
                    country:
                        "OWID_WRL~Latin America and the Caribbean (UN)~Africa (UN)~Northern America (UN)~Oceania (UN)~Europe (UN)~Asia (UN)",
                },
            },
            {
                id: "world",
                questionTitle: "Is the global homicide rate rising or falling?",
                claimTitle:
                    "The global homicide rate has fallen by a quarter since 2000",
                config: {
                    tab: "line",
                    time: "2000..latest",
                    country: "~OWID_WRL",
                },
            },
            {
                id: "map-2000",
                questionTitle: "Where have homicide rates fallen since 2000?",
                claimTitle:
                    "Since 2000, homicide rates have fallen across most of Europe and Asia",
                config: { tab: "map", time: "2000..latest" },
            },
            {
                id: "eur-us",
                questionTitle:
                    "Did homicide rates fall in both Europe and the United States after 2000?",
                claimTitle:
                    "Since 2000, the homicide rate has fallen sharply in Europe but not in the US",
                config: {
                    tab: "line",
                    time: "2000..latest",
                    country: "Europe (UN)~USA",
                },
                article:
                    ARTICLES[
                        "data-insights/since-2000-homicide-rates-have-dropped-sharply-in-europe-but-barely-changed-in-the-united-states"
                    ],
            },
            {
                id: "us-g7",
                questionTitle:
                    "How does the US homicide rate compare with other rich countries?",
                claimTitle:
                    "The US has the highest homicide rate in the G7, almost three times Canada's",
                config: {
                    tab: "discrete-bar",
                    country: "USA~CAN~GBR~FRA~DEU~ITA~JPN",
                },
                article: ARTICLES["us-life-expectancy-low"],
            },
            {
                id: "italy",
                questionTitle:
                    "How much has Italy's homicide rate fallen since 1990?",
                claimTitle:
                    "Italy's homicide rate has fallen by around 80% since 1990",
                config: { tab: "line", country: "~ITA" },
                article:
                    ARTICLES[
                        "data-insights/homicide-rates-in-italy-have-dropped-by-80-since-1990"
                    ],
            },
            {
                id: "russia",
                questionTitle:
                    "What happened to Russia's homicide rate after the Soviet Union dissolved?",
                claimTitle:
                    "Russia's homicide rate more than doubled in the early 1990s and fell after 2002",
                config: { tab: "line", country: "~RUS" },
            },
            {
                id: "latam",
                questionTitle:
                    "Have homicide rates fallen across Latin America since 2000?",
                claimTitle:
                    "Since 2000, homicide rates fell in Colombia but more than doubled in Mexico",
                config: {
                    tab: "dumbbell",
                    time: "2000..2023",
                    country: "COL~HND~BRA~GTM~MEX~ECU",
                },
                article:
                    ARTICLES[
                        "data-insights/colombias-homicide-rate-has-more-than-halved-since-the-1990s"
                    ],
            },
            {
                id: "ecuador",
                questionTitle:
                    "When did Ecuador's homicide rate begin to climb?",
                claimTitle:
                    "Ecuador's homicide rate rose more than fivefold between 2020 and 2023",
                config: { tab: "line", country: "~ECU" },
                article:
                    ARTICLES[
                        "data-insights/homicide-rates-in-ecuador-have-increased-steeply-in-the-last-few-years"
                    ],
            },
            {
                id: "s-africa",
                questionTitle:
                    "Has South Africa's homicide rate kept falling since the 1990s?",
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
                    "Food supply per person is highest in the US and Europe, lowest in much of Africa",
                config: { tab: "map" },
            },
            {
                id: "lowest",
                questionTitle:
                    "How much food is available per person in the countries with the least?",
                claimTitle:
                    "The smallest food supplies are around 2,000 kcal per person a day",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country: "YEM~MDG~LSO~ZMB~HTI~COD~IND~OWID_WRL~CHN~USA",
                },
                article: ARTICLES["undernourishment-definition"],
            },
            {
                id: "g7-world",
                questionTitle:
                    "Which G7 country has the smallest food supply per person?",
                claimTitle:
                    "Japan has the smallest food supply per person in the G7, near the world average",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country: "USA~ITA~CAN~DEU~GBR~FRA~JPN~OWID_WRL",
                },
            },
            {
                id: "world",
                questionTitle:
                    "Has the world's food supply kept up with its population?",
                claimTitle:
                    "The world's food supply per person has risen by more than a third since 1961",
                config: {
                    tab: "line",
                    time: "1961..latest",
                    country: "~OWID_WRL",
                },
                article:
                    ARTICLES[
                        "data-insights/food-supplies-have-grown-even-faster-than-the-population-on-every-continent"
                    ],
            },
            {
                id: "income-all",
                questionTitle:
                    "Is the food supply gap between rich and poor countries closing?",
                claimTitle:
                    "The food supply gap between high- and low-income countries has grown since 1961",
                config: {
                    tab: "line",
                    time: "1961..latest",
                    country:
                        "High-income countries~Upper-middle-income countries~Lower-middle-income countries~Low-income countries",
                },
                article: ARTICLES["africa-yields-problem"],
            },
            {
                id: "asia-maps",
                questionTitle:
                    "Has the food supply per person risen everywhere in Asia since 1961?",
                claimTitle:
                    "Food supply per person has risen in almost every Asian country since 1961",
                config: { tab: "map", time: "1961..latest", region: "Asia" },
            },
            {
                id: "china-india",
                questionTitle:
                    "Which has the larger food supply per person, China or India?",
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
                    "Have North and South Korea always differed in food supply per person?",
                claimTitle:
                    "Food supply per person rose in South Korea but changed little in North Korea",
                config: {
                    tab: "line",
                    time: "1961..latest",
                    country: "PRK~KOR",
                },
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
                id: "france-1800s",
                questionTitle:
                    "When did France's food supply per person climb above 3,000 kcal a day?",
                claimTitle:
                    "France's food supply rose from under 2,000 to over 3,000 kcal in the 1800s",
                config: {
                    tab: "line",
                    time: "earliest..1900",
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
                    "Why did recorded disasters rise tenfold between 1960 and 2000?",
                claimTitle:
                    "Recorded disasters rose roughly tenfold from 1960 to 2000 as reporting improved",
                config: { time: "1960..2000" },
                article:
                    ARTICLES[
                        "data-insights/most-of-the-increase-in-natural-disasters-in-the-late-20th-century-is-due-to-improved-reporting"
                    ],
            },
            {
                id: "each-type",
                questionTitle:
                    "Did reports rise for every type of natural disaster?",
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
                id: "earthquakes",
                questionTitle:
                    "Are more earthquakes reported today than a century ago?",
                claimTitle:
                    "Reported earthquakes rose until the 1990s and have leveled off since",
                config: { country: "~Earthquake" },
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
                questionTitle: "Where is the world's solar capacity?",
                claimTitle:
                    "Only China and the United States have more than 200 GW of solar capacity",
                config: { tab: "map" },
            },
            {
                id: "china-half",
                questionTitle:
                    "How much of the world's solar capacity is in China?",
                claimTitle:
                    "About half of the world's solar capacity is in China",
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
                    "The United States, India, and Germany have the most solar capacity after China",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country: "USA~IND~DEU~JPN~BRA~ESP~AUS~ITA~KOR~FRA",
                },
            },
            {
                id: "world-pace",
                questionTitle: "How fast is the world adding solar capacity?",
                claimTitle:
                    "The world added more solar capacity in 2023–2025 than in all the years before",
                config: { country: "~OWID_WRL" },
                article:
                    ARTICLES[
                        "data-insights/in-2004-it-took-the-world-a-year-to-add-a-gigawatt-of-solar-power-now-it-takes-a-day"
                    ],
            },
            {
                id: "world-log",
                questionTitle:
                    "How long did it take the world's solar capacity to grow tenfold?",
                claimTitle:
                    "World solar capacity grew tenfold between 2012 and 2022",
                config: {
                    tab: "line",
                    time: "earliest..latest",
                    country: "~OWID_WRL",
                    yScale: "log",
                },
                article:
                    ARTICLES[
                        "data-insights/solar-panel-prices-have-fallen-by-around-20-every-time-global-capacity-doubled"
                    ],
            },
            {
                id: "map-2010-25",
                questionTitle:
                    "Where was the world's solar capacity in 2010, and where is it now?",
                claimTitle:
                    "Only Germany had over 10 GW of solar in 2010; now countries on six continents do",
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
                    "How is solar capacity divided between rich and poor countries?",
                claimTitle:
                    "Low-income countries have almost none of the world's solar capacity",
                config: {
                    tab: "discrete-bar",
                    time: "latest",
                    country:
                        "High-income countries~Upper-middle-income countries~Lower-middle-income countries~Low-income countries",
                },
            },
            {
                id: "africa",
                questionTitle:
                    "How much solar capacity do African countries have?",
                claimTitle:
                    "Almost every African country has less than 1 GW of solar capacity",
                config: { tab: "map", region: "Africa" },
            },
        ],
    },
]
