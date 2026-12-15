import * as R from "remeda"
import { SynonymMap } from "@ourworldindata/types"
import { countries } from "../regions/index.js"
import { excludeUndefined, lazy } from "../Util.js"

export const synonyms = [
    // Organizations
    ["owid", "our world in data"],
    ["imf", "international monetary fund", "fmi" /* spanish, french */],
    ["united nations", "un", "onu" /* spanish, french */],
    ["maddison project database", "bolt and van zanden"],
    ["world inequality database", "wid"],
    [
        "organisation for economic co-operation and development",
        "organization for economic co-operation and development",
        "oecd",
        "ocde" /* spanish, french */,
    ],
    ["economist intelligence unit", "eiu"],
    [
        "food and agriculture organization",
        "food and agriculture organisation",
        "fao",
        "faostat",
    ],
    ["penn world table", "pwt"],
    [
        "world trade organization",
        "wto",
        "world trade organisation",
        "omc" /* spanish, french */,
    ],
    ["international energy agency", "iea", "aie" /* spanish, french */],
    ["luxembourg income study", "lis"],
    ["institute for health metrics and evaluation", "ihme"],
    ["integrated values surveys", "ivs", "wvs", "world values survey"],
    ["international federation of robotics", "ifr"],
    ["world bank poverty and inequality platform", "pip"],
    ["world wildlife fund", "wwf"],
    ["international renewable energy agency", "irena"],
    [
        "international telecommunication union",
        "itu",
        "uit" /* spanish, french */,
    ],
    ["food and drug administration", "fda"],
    [
        "international labour organization",
        "international labor organization",
        "international labour organisation",
        "ilo",
        "ilostat",
        "oit" /* spanish, french */,
    ],
    ["population division", "un wpp", "unwpp"],
    ["centers for disease control and prevention", "cdc"],
    [
        "international union for conservation of nature",
        "iucn",
        "uicn" /* spanish, french */,
    ],
    ["framework convention on climate change", "unfccc"],
    [
        "united nations development programme",
        "united nations development program",
        "un development programme",
        "un development program",
        "undp",
        "pnud" /* spanish, french */,
    ],
    ["environment programme", "environment program", "unep"],
    [
        "uppsala conflict data program",
        "uppsala conflict data programme",
        "ucdp",
    ],
    ["energy information administration", "eia"],
    [
        "world tourism organization",
        "world tourism organisation",
        "unwto",
        "un tourism",
        "omt" /* spanish, french */,
    ],
    [
        "high commissioner for refugees",
        "unhcr",
        "acnur" /* spanish */,
        "hcr" /* french */,
    ],
    ["office for national statistics", "ons"],
    [
        "programme on hiv/aids",
        "program on hiv/aids",
        "unaids",
        "onusida" /* spanish, french */,
    ],
    [
        "world intellectual property organization",
        "world intellectual property organisation",
        "wipo",
        "ompi" /* spanish, french */,
    ],
    [
        "wellbeing research centre",
        "wellbeing research center",
        "whr",
        "world happiness report",
    ],
    ["stockholm international peace research institute", "sipri"],
    ["bureau of labor statistics", "bls"],
    ["peace research institute oslo", "prio"],
    ["varieties of democracy", "v-dem", "vdem"],
    ["bertelsmann transformation index", "bti"],
    ["federal bureau of investigation", "fbi"],
    [
        "world health organization",
        "world health organisation",
        "oms" /* spanish, french */,
    ],

    // Units & measurements
    ["rate", "share", "percentage", "percent"],
    ["per capita", "per person"],
    ["price", "prices", "pricing", "cost", "costs"],
    ["meter", "metre", "meters", "metres"],
    ["kilometer", "kilometre", "kilometers", "kilometres"],
    ["time use", "time spent", "time spend"],
    ["spending", "expenditure", "expenditures"],

    // Population and Demographic Change
    ["people", "population"],
    ["pop", "population"],
    ["overpopulation", "population growth"],
    ["kids", "children"],
    ["infant", "infants", "one year old", "1 year old"],
    ["fertility", "children per woman"],
    ["life expectancy", "longevity"],
    ["dying", "death", "deaths", "mortality"],
    ["maternal mortality", "maternal death", "maternal deaths"],
    // Demography course vocabulary: abbreviations and the textbook names of
    // rates we chart under other titles
    ["birth rate", "crude birth rate", "cbr"],
    ["infant mortality", "imr"],
    ["fertility rate", "total fertility rate", "tfr"],
    [
        "natural population growth",
        "natural increase",
        "rate of natural increase",
        "natural increase rate",
        "natural rate of increase",
        "rni",
        "nir",
    ],
    ["demographic transition", "demographic transition model", "dtm"],
    ["population pyramid", "population by age"],
    [
        "migration",
        "immigration",
        "emigration",
        "migrant",
        "migrants",
        "immigrant",
        "immigrants",
        "emigrant",
        "emigrants",
    ],
    ["urbanization", "urbanisation", "urban"],

    // Health
    ["disease", "diseases", "illness"],
    ["healthcare", "health care", "medical care"],
    ["maternal health", "reproductive health"],
    ["epidemic", "outbreak", "pandemic"],
    ["incidence", "daily new confirmed cases"],
    [
        "hospital admission",
        "hospital admissions",
        "hospitalization",
        "hospitalizations",
        "hospitalisation",
        "hospitalisations",
        "in hospital",
    ],
    [
        "non-communicable disease",
        "ncd",
        "chronic disease",
        "non-communicable diseases",
        "chronic diseases",
    ],
    [
        "communicable disease",
        "infectious disease",
        "communicable diseases",
        "infectious diseases",
    ],
    ["antibiotic resistance", "antimicrobial resistance"],
    ["covid", "covid-19", "coronavirus", "corona"],
    ["flu", "influenza"],
    [
        "hiv",
        "aids",
        "hiv/aids",
        "vih" /* spanish, french: hiv */,
        "sida" /* spanish, french: aids */,
        "vih/sida" /* spanish, french: hiv/aids */,
    ],
    ["tb", "tuberculosis"],
    ["ntd", "neglected tropical diseases", "neglected tropical disease"],
    ["hpv", "human papillomavirus"],
    ["stroke", "cerebrovascular"],
    ["heart", "cardiovascular", "cardiac"],
    [
        "immunization",
        "immunizations",
        "immunisation",
        "immunisations",
        "vaccine",
        "vaccines",
        "vaccination",
        "vaccinations",
        "vacuna" /* spanish */,
    ],
    [
        "vaccine hesitancy",
        "vaccine attitude",
        "vaccine attitudes",
        "vaccine willingness",
    ],
    [
        "malnutrition",
        "undernutrition",
        "stunting",
        "wasting",
        "undernourished",
        "malnourished",
        "hunger",
        "undernourishment",
        "malnourishment",
        "food insecurity",
    ],
    ["micronutrient deficiency", "vitamin deficiency", "mineral deficiency"],
    ["obesity", "overweight", "body mass index", "bmi"],
    ["smoking", "tobacco", "cigarettes"],
    ["alcohol", "drinking"],
    ["drug", "drugs", "substance use"],
    ["contraception", "birth control", "family planning"],
    ["fgm", "female genital mutilation"],
    ["depression", "depressive", "mental health"],
    [
        "happiness",
        "happy",
        "happyness" /* common typo */,
        "satisfaction",
        "life satisfaction",
    ],

    // Energy and Environment
    [
        "co2",
        "CO₂",
        "c02" /* common typo, zero instead of "o" */,
        "carbon dioxide",
    ],
    [
        "carbon footprint",
        "emissions footprint",
        "carbon emissions",
        "co2 emissions",
        "CO₂ emissions",
        "c02 emissions",
        "carbon dioxide emissions",
    ],
    ["ch4", "CH₄", "methane"],
    ["n2o", "N₂O", "nitrous oxide"],
    ["NOx", "NOₓ", "nitrogen dioxide"],
    ["ghg", "greenhouse gas"],
    ["climate change", "global warming"],
    ["smog", "air pollution", "air quality"],
    ["deforestation", "forest loss", "tree loss"],
    ["land use", "land-use", "land cover"],
    ["biodiversity", "species", "ecosystem", "extinction", "habitat"],
    ["ocean", "marine", "sea"],
    ["soil", "land"],
    ["soil erosion", "land degradation"],
    ["sea level rise", "sea levels", "ocean levels"],
    ["plastic pollution", "plastic waste"],
    ["recycling", "reuse"],
    ["electric power", "power", "electricity"],
    ["electricity mix", "electricity production by source"],
    ["energy consumption", "energy use", "energy demand"],
    [
        "energy access",
        "electricity access",
        "access to electricity",
        "access to energy",
    ],
    [
        "renewable energy",
        "clean energy",
        "green energy",
        "renewables",
        "alternative energy",
    ],
    ["atomic", "nuclear"],
    ["nuclear power", "nuclear energy"],
    ["solar", "photovoltaic", "photovoltaics", "pv"],
    ["solar power", "solar energy"],
    ["wind power", "wind energy"],
    ["hydropower", "hydro power", "hydroelectric power"],
    ["geothermal energy", "geothermal power"],
    ["production", "generation"],

    // Food and Agriculture
    ["pork", "pigmeat"],
    ["cheese", "dairy"],
    ["farm", "farming", "agriculture", "food production"],
    [
        "clean water",
        "safe water",
        "drinking water",
        "water pollution",
        "water quality",
    ],
    ["water demand", "water withdrawal", "water scarcity", "water stress"],
    ["sanitation", "toilet", "toilets", "latrine", "latrines"],

    // Poverty and Economic Development
    [
        "gdp",
        "gpd" /* common typo; too short for Algolia's typo tolerance */,
        "gross domestic product",
        "economic output",
        "pib" /* spanish, french */,
        "pil" /* italian */,
        "bip" /* polish */,
        "bnp" /* swedish, danish, norwegian */,
    ],
    ["gdp per capita", "income per person"],
    ["salary", "wage", "wages", "income"],
    ["pay gap", "wage gap", "gender pay gap", "gender wage gap"],
    ["poverty", "poor"],
    ["inequality", "gini"],
    ["inflation", "price change", "price changes", "change in price"],
    ["employment", "jobs", "workforce", "labor", "labour"],
    [
        "informality",
        "informal sector",
        "informal employment",
        "informal work",
        "informal economy",
    ],
    ["productivity", "labor productivity", "labour productivity"],
    ["debt", "public debt", "government debt"],
    ["industrialization", "industrialisation", "manufacturing"],
    ["remittances", "money transfers", "money sent", "money received"],
    ["foreign aid", "development assistance", "oda"],
    ["fdi", "foreign direct investment"],
    ["funding", "funded"],
    ["r&d", "r & d", "research"],
    [
        "hdi",
        "hdi score",
        "human development index",
        "idh" /* spanish, french */,
    ],
    [
        "sdg",
        "sdgs",
        "sustainable development goal",
        "sustainable development goals",
        "sdg tracker",
    ],

    // Education and Knowledge
    ["education", "schooling", "school"],
    ["tertiary", "university", "college", "post-secondary"],
    ["literacy", "illiteracy", "literate", "illiterate", "read and write"],
    ["enrollment", "enrolment", "enrolled"],

    // Innovation and Technological Change
    [
        "artificial intelligence",
        "ai",
        "machine learning",
        "neural network",
        "deep learning",
        "chatgpt",
        "chat gpt",
        "gpt",
        "claude",
        "gemini",
        "llm",
        "large language model",
    ],
    ["compute", "computation", "computing", "computational"],
    ["internet", "broadband", "online"],
    [
        "mobile phone",
        "mobile phones",
        "cell phone",
        "cell phones",
        "smartphone",
        "smartphones",
    ],
    [
        "plane",
        "planes",
        "airplane",
        "airplanes",
        "aviation",
        "airline",
        "airlines",
        "flying",
        "air travel",
        "flight",
        "flights",
    ],
    [
        "EV",
        "EVs",
        "electric vehicle",
        "electric vehicles",
        "electric car",
        "electric cars",
        "hybrid car",
        "hybrid cars",
    ],
    ["trains", "railway"],
    ["public transport", "public transportation", "mass transit"],
    [
        "self-driving",
        "driverless",
        "autonomous car",
        "autonomous vehicle",
        "self driving",
        "robotaxis",
    ],

    // Human Rights and Democracy
    [
        "homosexual",
        "homosexuality",
        "gay",
        "lesbian",
        "LGBT",
        "LGBTQ",
        "LGBTQIA",
    ],
    [
        "sexism",
        "gender discrimination",
        "gender gap",
        "gender inequality",
        "gender inequalities",
        "inequality by gender",
    ],
    ["gender inequality index", "gii"],
    ["sex", "gender"],
    ["jail", "prison"],

    // Violence and War
    ["homicide", "murder", "murders"],
    ["gun", "guns", "firearm", "firearms"],
    ["conflict", "war"],
    ["defense", "defence", "military"],

    // Geography
    ["gaza", "palestine", "west bank"],
    ["turkey", "türkiye", "turkiye"],
    ["ivory coast", "côte d'ivoire", "cote d'ivoire"],
    ["burma", "myanmar"],
    ["holland", "netherlands"],
    ["timor-leste", "timor leste", "east timor"],
    ["cabo verde", "cape verde"],
]

/**
 * Builds a synonym map where each term points to all its possible synonyms across groups.
 * Handles both bidirectional synonyms (from synonym groups) and unidirectional country alternatives.
 *
 * Examples:
 * - Bidirectional: "ai" → ["artificial intelligence", "machine learning", "neural network"]
 * - Bidirectional: "artificial intelligence" → ["ai", "machine learning", "neural network"]
 * - Unidirectional: "us" → ["united states"] (but "united states" does not map back to "us")
 * - Unidirectional: "uk" → ["united kingdom"]
 *
 * @returns Map where keys are lowercase terms and values are arrays of their synonyms
 */
export function buildSynonymMap(): SynonymMap {
    const synonymMap: SynonymMap = new Map()

    // Process bidirectional synonym groups
    for (const group of synonyms) {
        for (const term of group) {
            const [, otherTerms] = R.partition(group, (t) => t === term)
            const termLower = term.toLowerCase()
            const otherTermsLower = otherTerms.map((t) => t.toLowerCase())

            if (synonymMap.has(termLower)) {
                // Merge with existing synonyms, avoiding overriding previous
                // synonyms (e.g. "economic growth")
                const existing = synonymMap.get(termLower)!
                const combined = [...existing, ...otherTermsLower]
                synonymMap.set(termLower, [...new Set(combined)])
            } else {
                synonymMap.set(termLower, otherTermsLower)
            }
        }
    }

    // Process unidirectional country alternatives (us -> united states, but not united states -> us)
    for (const country of countries) {
        const alternatives = excludeUndefined([
            country.shortName,
            ...(country.variantNames ?? []),
        ])

        for (const alternative of alternatives) {
            const alternativeLower = alternative.toLowerCase()
            const countryNameLower = country.name.toLowerCase()
            // this will technically overwrite any existing synonym mapping with
            // country alternatives. In practice the risk of collision is low
            // given that we don't use countries' short codes (only short names
            // and variants, which amounts to less 10 countries). So code
            // simplicity is favoured here.
            synonymMap.set(alternativeLower, [countryNameLower])
        }
    }

    return synonymMap
}

// No phrase longer than the longest synonym can match, and leaving them out
// keeps a long query linear instead of cubic in its word count
const maxPhraseWords = (synonymMap: SynonymMap): number =>
    Math.max(
        0,
        ...[...synonymMap].flatMap(([phrase, synonyms]) =>
            [phrase, ...synonyms].map((text) => text.split(" ").length)
        )
    )

/**
 * Each of the query's words with the synonyms of every phrase of the query
 * (any run of its words) that contains it, so a word can count as present
 * where a synonym of its phrase is: in "co2 uk", "co2" has "co₂" and "uk"
 * has "united kingdom"
 */
export function findWordSynonyms(
    query: string,
    synonymMap: SynonymMap
): { word: string; synonyms: string[] }[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const maxWords = maxPhraseWords(synonymMap)
    const synonymsByWord = words.map(() => new Set<string>())
    for (let start = 0; start < words.length; start++)
        for (
            let end = start + 1;
            end <= Math.min(words.length, start + maxWords);
            end++
        )
            for (const synonym of synonymMap.get(
                words.slice(start, end).join(" ")
            ) ?? [])
                for (let i = start; i < end; i++) synonymsByWord[i].add(synonym)
    return words.map((word, i) => ({ word, synonyms: [...synonymsByWord[i]] }))
}

/**
 * The synonyms of every phrase in the query (any run of its words), minus
 * phrases the query already contains. Search engines without a synonym
 * dictionary expand the query with these, as Algolia does with `synonyms`.
 */
export function findQuerySynonyms(
    query: string,
    synonymMap: SynonymMap
): string[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const maxWords = maxPhraseWords(synonymMap)
    const phrases = new Set<string>()
    for (let start = 0; start < words.length; start++)
        for (
            let end = start + 1;
            end <= Math.min(words.length, start + maxWords);
            end++
        )
            phrases.add(words.slice(start, end).join(" "))
    const found = new Set<string>()
    for (const phrase of phrases)
        for (const synonym of synonymMap.get(phrase) ?? [])
            if (!phrases.has(synonym)) found.add(synonym)
    return [...found]
}

export const getSynonymMap = lazy(buildSynonymMap)
