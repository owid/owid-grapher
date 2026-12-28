import * as _ from "lodash-es"
import {
    Color,
    CategoricalColorSchemeInterface,
    ColorSchemeName,
} from "@ourworldindata/types"

// TODO: Initialize CustomColorSchemes lazily
export const CustomColorSchemes: CategoricalColorSchemeInterface[] = []

export const OwidDistinctColors = {
    Purple: "#6d3e91",
    DarkOrange: "#c05917",
    LightTeal: "#58ac8c",
    Blue: "#286bbb",
    Maroon: "#883039",
    Camel: "#bc8e5a",
    MidnightBlue: "#00295b",
    DustyCoral: "#c15065",
    DarkOliveGreen: "#18470f",
    DarkCopper: "#9a5129",
    Peach: "#e56e5a",
    Mauve: "#a2559c",
    Turquoise: "#38aaba",
    OliveGreen: "#578145",
    Cherry: "#970046",
    Teal: "#00847e",
    RustyOrange: "#b13507",
    Denim: "#4c6a9c",
    Fuchsia: "#cf0a66",
    TealishGreen: "#00875e",
    Copper: "#b16214",
    DarkMauve: "#8c4569",
    Lime: "#3b8e1d",
    Coral: "#d73c50",
} as const

// These are variations of some of the colors above where the original color would have too little
// contrast against a white background for thin lines or text elements
export const DarkerOwidDistinctColors: Record<string, string> = {
    DarkOrangeDarker: "#be5915",
    PeachDarker: "#c4523e",
    LightTealDarker: "#2c8465",
    TurquoiseDarker: "#008291",
    CamelDarker: "#996d39",
    LimeDarker: "#338711",
}

export const DarkerHexByBaseHex = {
    [OwidDistinctColors.DarkOrange]: DarkerOwidDistinctColors.DarkOrangeDarker,
    [OwidDistinctColors.Peach]: DarkerOwidDistinctColors.PeachDarker,
    [OwidDistinctColors.LightTeal]: DarkerOwidDistinctColors.LightTealDarker,
    [OwidDistinctColors.Turquoise]: DarkerOwidDistinctColors.TurquoiseDarker,
    [OwidDistinctColors.Camel]: DarkerOwidDistinctColors.CamelDarker,
    [OwidDistinctColors.Lime]: DarkerOwidDistinctColors.LimeDarker,
} as Record<string, string>

// TODO: Make this into a lazy initialization
export const OwidDistinctLinesColors = {
    ..._.omit(OwidDistinctColors, Object.keys(DarkerOwidDistinctColors)),
    ...DarkerOwidDistinctColors,
}

// Below are 5 variations of the same colors in different permutations
export const CategoricalColorsPaletteA = [
    OwidDistinctColors.Denim,
    OwidDistinctColors.Maroon,
    OwidDistinctColors.OliveGreen,
    OwidDistinctColors.RustyOrange,
    OwidDistinctColors.Copper,
    OwidDistinctColors.Cherry,
    OwidDistinctColors.Coral,
    OwidDistinctColors.MidnightBlue,
    OwidDistinctColors.Teal,
    OwidDistinctColors.Camel,
    OwidDistinctColors.Mauve,
    OwidDistinctColors.DarkOliveGreen,
]

export const CategoricalColorsPaletteB = [
    OwidDistinctColors.Teal,
    OwidDistinctColors.MidnightBlue,
    OwidDistinctColors.DustyCoral,
    OwidDistinctColors.Turquoise,
    OwidDistinctColors.DarkMauve,
    OwidDistinctColors.DarkOliveGreen,
    OwidDistinctColors.RustyOrange,
    OwidDistinctColors.Camel,
    OwidDistinctColors.Blue,
    OwidDistinctColors.Cherry,
    OwidDistinctColors.LightTeal,
    OwidDistinctColors.DarkCopper,
    OwidDistinctColors.Peach,
]

export const CategoricalColorsPaletteC = [
    OwidDistinctColors.Purple,
    OwidDistinctColors.DarkOrange,
    OwidDistinctColors.LightTeal,
    OwidDistinctColors.Blue,
    OwidDistinctColors.Maroon,
    OwidDistinctColors.Camel,
    OwidDistinctColors.MidnightBlue,
    OwidDistinctColors.DustyCoral,
    OwidDistinctColors.DarkOliveGreen,
    OwidDistinctColors.DarkCopper,
    OwidDistinctColors.Peach,
    OwidDistinctColors.Mauve,
    OwidDistinctColors.Turquoise,
    OwidDistinctColors.OliveGreen,
    OwidDistinctColors.Cherry,
    OwidDistinctColors.Teal,
    OwidDistinctColors.RustyOrange,
    OwidDistinctColors.Denim,
    OwidDistinctColors.Fuchsia,
    OwidDistinctColors.TealishGreen,
    OwidDistinctColors.Copper,
    OwidDistinctColors.DarkMauve,
    OwidDistinctColors.Lime,
    OwidDistinctColors.Coral,
]

export const CategoricalColorsPaletteD = [
    OwidDistinctColors.DustyCoral,
    OwidDistinctColors.DarkOliveGreen,
    OwidDistinctColors.Camel,
    OwidDistinctColors.DarkMauve,
    OwidDistinctColors.Turquoise,
    OwidDistinctColors.TealishGreen,
    OwidDistinctColors.Peach,
    OwidDistinctColors.DarkCopper,
    OwidDistinctColors.Fuchsia,
    OwidDistinctColors.MidnightBlue,
]

export const CategoricalColorsPaletteE = [
    OwidDistinctColors.DarkCopper,
    OwidDistinctColors.Peach,
    OwidDistinctColors.Blue,
    OwidDistinctColors.DarkOliveGreen,
    OwidDistinctColors.Purple,
    OwidDistinctColors.Teal,
    OwidDistinctColors.Maroon,
    OwidDistinctColors.Coral,
    OwidDistinctColors.OliveGreen,
    OwidDistinctColors.Camel,
    OwidDistinctColors.DarkMauve,
]
export const OwidDistinctColorScheme = {
    name: ColorSchemeName["owid-distinct"],
    displayName: "OWID Distinct",
    // We use the feature of ColorSchemes to use the Palette A permutation
    // for 12 categories or less and the Palette C to reach up to 24 different
    // colors
    colorSets: [CategoricalColorsPaletteA, CategoricalColorsPaletteC],
}
CustomColorSchemes.push(OwidDistinctColorScheme)

const OwidDistinctLinesPalette = [
    OwidDistinctColors.Denim,
    OwidDistinctColors.RustyOrange,
    DarkerOwidDistinctColors.CamelDarker,
    DarkerOwidDistinctColors.LightTealDarker,
    OwidDistinctColors.Purple,
    OwidDistinctColors.Maroon,
    OwidDistinctColors.MidnightBlue,
    OwidDistinctColors.Mauve,
    OwidDistinctColors.DarkCopper,
    DarkerOwidDistinctColors.TurquoiseDarker,
    OwidDistinctColors.Cherry,
    DarkerOwidDistinctColors.LimeDarker,
    DarkerOwidDistinctColors.PeachDarker,
    OwidDistinctColors.Blue,
    OwidDistinctColors.DarkOliveGreen,
    OwidDistinctColors.Coral,
    OwidDistinctColors.Copper,
    OwidDistinctColors.Teal,
    OwidDistinctColors.Fuchsia,
    OwidDistinctColors.OliveGreen,
    DarkerOwidDistinctColors.DarkOrangeDarker,
    OwidDistinctColors.DarkMauve,
    OwidDistinctColors.TealishGreen,
    OwidDistinctColors.DustyCoral,
]

export const OwidDistinctLinesColorScheme = {
    name: ColorSchemeName["OwidDistinctLines"],
    displayName: "OWID Distinct (lines)",
    colorSets: [OwidDistinctLinesPalette],
}
CustomColorSchemes.push(OwidDistinctLinesColorScheme)

export const OwidCategoricalAScheme = {
    name: ColorSchemeName["OwidCategoricalA"],
    displayName: "OWID categorical A",
    colorSets: [CategoricalColorsPaletteA],
}
CustomColorSchemes.push(OwidCategoricalAScheme)

export const OwidCategoricalBScheme = {
    name: ColorSchemeName["OwidCategoricalB"],
    displayName: "OWID categorical B",
    colorSets: [CategoricalColorsPaletteB],
}
CustomColorSchemes.push(OwidCategoricalBScheme)

export const OwidCategoricalCScheme = {
    name: ColorSchemeName["OwidCategoricalC"],
    displayName: "OWID categorical C",
    colorSets: [CategoricalColorsPaletteC],
}
CustomColorSchemes.push(OwidCategoricalCScheme)

export const OwidCategoricalDScheme = {
    name: ColorSchemeName["OwidCategoricalD"],
    displayName: "OWID categorical D",
    colorSets: [CategoricalColorsPaletteD],
}
CustomColorSchemes.push(OwidCategoricalDScheme)

export const OwidCategoricalEScheme = {
    name: ColorSchemeName["OwidCategoricalE"],
    displayName: "OWID categorical E",
    colorSets: [CategoricalColorsPaletteE],
}
CustomColorSchemes.push(OwidCategoricalEScheme)

export const EnergyColors = {
    Coal: OwidDistinctColors.Maroon,
    Oil: OwidDistinctColors.DustyCoral,
    Gas: OwidDistinctColors.Purple,
    Biomass: OwidDistinctColors.DarkCopper,
    Hydropower: OwidDistinctColors.Blue,
    Nuclear: OwidDistinctColors.Teal,
    Wind: OwidDistinctColors.MidnightBlue,
    Solar: OwidDistinctColors.Peach,
    OtherRenewables: OwidDistinctColors.OliveGreen,
}

const EnergyColorPalette = [
    EnergyColors.Coal,
    EnergyColors.Oil,
    EnergyColors.Gas,
    EnergyColors.Biomass,
    EnergyColors.Hydropower,
    EnergyColors.Nuclear,
    EnergyColors.Wind,
    EnergyColors.Solar,
    EnergyColors.OtherRenewables,
]

export const OwidEnergy = {
    name: ColorSchemeName["OwidEnergy"],
    displayName: "OWID Energy",
    colorSets: [EnergyColorPalette],
    colorMap: EnergyColors,
}
CustomColorSchemes.push(OwidEnergy)

export const OwidEnergyLines = getModifiedLinesColorScheme(OwidEnergy)
CustomColorSchemes.push(OwidEnergyLines)

CustomColorSchemes.push({
    name: ColorSchemeName.stackedAreaDefault,
    displayName: "OWID 4 Color Gradient (=Owid Distinct)",
    // TODO: this is now a copy of owid-distinct. After a data migration to get
    // rid of stackedAreaDefault in existing chart configs we should replace it with
    // owid-distinct
    // We use the feature of ColorSchemes to use the Palette A permutation
    // for 12 categories or less and the Palette C to reach up to 24 different
    // colors
    colorSets: [CategoricalColorsPaletteA, CategoricalColorsPaletteC],
})

/**
 * The canonical colors for the four World Bank income groups, used on both
 * charts and maps
 */
export const IncomeGroupColors = {
    HighIncome: "#0d8553",
    UpperMiddleIncome: "#a1cb81",
    LowerMiddleIncome: "#df9fdb",
    LowIncome: "#974e94",
} as const

/**
 * The muted color vocabulary designed for map fills (charts typically use
 * stronger colors instead)
 */
export const OwidMapColors: Record<string, Color> = {
    // Main
    MutedDenim: "#526F9B",
    SoftOrange: "#CC7641",
    MutedTeal: "#238A84",
    SoftPurple: "#77538F",
    Sand: "#C3A27C",
    MutedCherry: "#B04E74",
    LeafGreen: "#6FA54F",
    SkyTurquoise: "#5FB8C8",
    Lavendar: "#8E97C7",
    Olive: "#5B6D35",

    // Extended
    LightDenim: "#92D3DE",
    LightOrange: "#E2A17A",
    LightTeal: "#4FB2AC",
    LightPurple: "#A07AB8",
    LightSand: "#D8C0A2",
    LightCherry: "#CB7FA0",
    LightGreen: "#9DCA7B",

    // Special
    Taupe: "#B9B2A6",
    Mustard: "#D9BC54",
    Tomato: "#D94C3F",

    // Additional colors used only for provider maps; deliberately not part
    // of the CategoricalMapPalette sets for the 'OWID Categorical Map'
    SoftMagenta: "#A35C86",
    MutedPlum: "#6B3A62",
    LightPlum: "#C49BC0",
    LightTaupe: "#DCD7CE",
} as const

/**
 * Region name -> color dictionary for charts (not maps), used as the colorMap
 * of the "Continents" scheme, so a series whose name matches a key always gets
 * that color.
 */
export const ContinentColors = {
    // World
    World: OwidDistinctColors.DarkOliveGreen,

    // Continents
    Africa: OwidDistinctColors.Mauve,
    Antarctica: OwidDistinctColors.DarkCopper,
    Asia: OwidDistinctColors.Teal,
    Europe: OwidDistinctColors.Denim,
    NorthAmerica: OwidDistinctColors.Peach,
    ["North America"]: OwidDistinctColors.Peach,
    SouthAmerica: OwidDistinctColors.Maroon,
    ["South America"]: OwidDistinctColors.Maroon,
    Oceania: OwidDistinctColors.Turquoise,

    // Sub-regions
    SubSaharanAfrica: OwidDistinctColors.DarkMauve,
    MiddleEastNorthAfrica: OwidDistinctColors.Purple,
    CentralAsia: OwidDistinctColors.LightTeal,
    EastAsia: OwidDistinctColors.TealishGreen,
    SoutheastAsia: OwidDistinctColors.Lime,
    SouthAsia: OwidDistinctColors.OliveGreen,
    CentralAmericaAndCarribean: OwidDistinctColors.DustyCoral,
    EasternEurope: OwidDistinctColors.Blue,
    WesternEurope: OwidDistinctColors.MidnightBlue,
    AustralasiaAndOceania: OwidDistinctColors.Copper,

    // World Bank regions
    "East Asia and Pacific (WB)": OwidDistinctColors.Copper,
    "Europe and Central Asia (WB)": OwidDistinctColors.Denim,
    "Middle East, North Africa, Afghanistan and Pakistan (WB)":
        OwidDistinctColors.Camel,
    "North America (WB)": OwidDistinctColors.Peach,
    "South Asia (WB)": OwidDistinctColors.OliveGreen,
    "Sub-Saharan Africa (WB)": OwidDistinctColors.DarkMauve,
    "Latin America and Caribbean (WB)": OwidDistinctColors.Maroon,

    // UN regions
    "Asia (UN)": OwidDistinctColors.Teal,
    "Africa (UN)": OwidDistinctColors.Mauve,
    "Europe (UN)": OwidDistinctColors.Denim,
    "Oceania (UN)": OwidDistinctColors.Turquoise,
    "Northern America (UN)": OwidDistinctColors.Peach,
    "Latin America and the Caribbean (UN)": OwidDistinctColors.Maroon,

    // WHO regions
    "Africa (WHO)": OwidDistinctColors.Mauve,
    "Europe (WHO)": OwidDistinctColors.Denim,
    "Americas (WHO)": OwidDistinctColors.Peach,
    "South-East Asia (WHO)": OwidDistinctColors.Lime,
    "Western Pacific (WHO)": OwidDistinctColors.Turquoise,
    "Eastern Mediterranean (WHO)": OwidDistinctColors.Camel,

    // Pew Research Center regions
    "Europe (Pew)": OwidDistinctColors.Denim,
    "Asia-Pacific (Pew)": OwidDistinctColors.Teal,
    "North America (Pew)": OwidDistinctColors.Peach,
    "Sub-Saharan Africa (Pew)": OwidDistinctColors.DarkMauve,
    "Latin America-Caribbean (Pew)": OwidDistinctColors.Maroon,
    "Middle East-North Africa (Pew)": OwidDistinctColors.Camel,

    // UN SDG regions
    "Australia and New Zealand (UN SDG)": OwidDistinctColors.Teal,
    "Central and Southern Asia (UN SDG)": OwidDistinctColors.OliveGreen,
    "Eastern and South-Eastern Asia (UN SDG)": OwidDistinctColors.Copper,
    "Europe and Northern America (UN SDG)": OwidDistinctColors.Denim,
    "Latin America and the Caribbean (UN SDG)": OwidDistinctColors.Maroon,
    "Northern Africa and Western Asia (UN SDG)": OwidDistinctColors.Camel,
    "Oceania (UN SDG)": OwidDistinctColors.Turquoise,
    "Sub-Saharan Africa (UN SDG)": OwidDistinctColors.DarkMauve,

    // Maddison Project Database regions
    "Western offshoots (Maddison)": OwidDistinctColors.Peach,
    "Western Europe (Maddison)": OwidDistinctColors.Denim,
    "Eastern Europe (Maddison)": OwidDistinctColors.MidnightBlue,
    "Latin America (Maddison)": OwidDistinctColors.Maroon,
    "East Asia (Maddison)": OwidDistinctColors.Copper,
    "South and South East Asia (Maddison)": OwidDistinctColors.OliveGreen,
    "Middle East and North Africa (Maddison)": OwidDistinctColors.Camel,
    "Sub Saharan Africa (Maddison)": OwidDistinctColors.DarkMauve,

    // WID regions
    "North America (WID)": OwidDistinctColors.Peach,
    "Latin America (WID)": OwidDistinctColors.Maroon,
    "Europe (WID)": OwidDistinctColors.Denim,
    "Russia and Central Asia (WID)": OwidDistinctColors.LightTeal,
    "Middle East and North Africa (WID)": OwidDistinctColors.Camel,
    "Sub-Saharan Africa (WID)": OwidDistinctColors.DarkMauve,
    "East Asia (WID)": OwidDistinctColors.TealishGreen,
    "South and South-East Asia (WID)": OwidDistinctColors.OliveGreen,
    "Oceania (WID)": OwidDistinctColors.Turquoise,

    // Energy Institute regions
    "North America (EI)": OwidDistinctColors.Peach,
    "South and Central America (EI)": OwidDistinctColors.Maroon,
    "Europe (EI)": OwidDistinctColors.Denim,
    "CIS (EI)": OwidDistinctColors.MidnightBlue,
    "Middle East (EI)": OwidDistinctColors.Camel,
    "Africa (EI)": OwidDistinctColors.Mauve,
    "Asia Pacific (EI)": OwidDistinctColors.Lime,

    // IEA regions
    "North America (IEA)": OwidDistinctColors.Peach,
    "Central and South America (IEA)": OwidDistinctColors.Maroon,
    "Europe (IEA)": OwidDistinctColors.Denim,
    "Eurasia (IEA)": OwidDistinctColors.MidnightBlue,
    "Middle East (IEA)": OwidDistinctColors.Camel,
    "Africa (IEA)": OwidDistinctColors.Mauve,
    "Asia Pacific (IEA)": OwidDistinctColors.Lime,

    // Ember regions
    "North America (Ember)": OwidDistinctColors.Peach,
    "Latin America and Caribbean (Ember)": OwidDistinctColors.Maroon,
    "Europe (Ember)": OwidDistinctColors.Denim,
    "Africa (Ember)": OwidDistinctColors.Mauve,
    "Middle East (Ember)": OwidDistinctColors.Camel,
    "Asia (Ember)": OwidDistinctColors.Teal,
    "Oceania (Ember)": OwidDistinctColors.Turquoise,

    // FAO regions
    "Americas (FAO)": OwidDistinctColors.Peach,
    "Africa (FAO)": OwidDistinctColors.Mauve,
    "Europe (FAO)": OwidDistinctColors.Denim,
    "Asia (FAO)": OwidDistinctColors.Teal,
    "Oceania (FAO)": OwidDistinctColors.Turquoise,

    // FAO subregions (level 2)
    "Northern America (FAO)": OwidDistinctColors.Peach,
    "Caribbean (FAO)": OwidDistinctColors.Coral,
    "Central America (FAO)": OwidDistinctColors.DustyCoral,
    "South America (FAO)": OwidDistinctColors.Maroon,
    "Northern Africa (FAO)": OwidDistinctColors.Purple,
    "Eastern Africa (FAO)": OwidDistinctColors.Mauve,
    "Middle Africa (FAO)": OwidDistinctColors.Cherry,
    "Southern Africa (FAO)": OwidDistinctColors.DarkMauve,
    "Western Africa (FAO)": OwidDistinctColors.Fuchsia,
    "Southern Europe (FAO)": OwidDistinctColors.LightTeal,
    "Western Europe (FAO)": OwidDistinctColors.Blue,
    "Northern Europe (FAO)": OwidDistinctColors.Denim,
    "Eastern Europe (FAO)": OwidDistinctColors.MidnightBlue,
    "Western Asia (FAO)": OwidDistinctColors.Camel,
    "Central Asia (FAO)": OwidDistinctColors.TealishGreen,
    "Southern Asia (FAO)": OwidDistinctColors.OliveGreen,
    "Eastern Asia (FAO)": OwidDistinctColors.Lime,
    "South-eastern Asia (FAO)": OwidDistinctColors.DarkOrange,
    "Melanesia (FAO)": OwidDistinctColors.Copper,
    "Micronesia (FAO)": OwidDistinctColors.DarkCopper,
    "Polynesia (FAO)": OwidDistinctColors.Turquoise,

    // FAO SDG regions
    "Northern America and Europe (FAO)": OwidDistinctColors.Denim,
    "Latin America and the Caribbean (FAO)": OwidDistinctColors.Maroon,
    "Sub-Saharan Africa (FAO)": OwidDistinctColors.DarkMauve,
    "Western Asia and Northern Africa (FAO)": OwidDistinctColors.Camel,
    "Central Asia and Southern Asia (FAO)": OwidDistinctColors.OliveGreen,
    "Eastern Asia and South-eastern Asia (FAO)": OwidDistinctColors.Copper,
    "Australia and New Zealand (FAO)": OwidDistinctColors.Teal,
    "Oceania excluding Australia and New Zealand (FAO)":
        OwidDistinctColors.Turquoise,

    // ILO regions
    "Africa (ILO)": OwidDistinctColors.Mauve,
    "Americas (ILO)": OwidDistinctColors.Peach,
    "Arab States (ILO)": OwidDistinctColors.Camel,
    "Asia and the Pacific (ILO)": OwidDistinctColors.Teal,
    "Europe and Central Asia (ILO)": OwidDistinctColors.Denim,

    // ILO sub-regions
    "Northern Africa (ILO)": OwidDistinctColors.Purple,
    "Sub-Saharan Africa (ILO)": OwidDistinctColors.DarkMauve,
    "Latin America and the Caribbean (ILO)": OwidDistinctColors.Maroon,
    "Northern America (ILO)": OwidDistinctColors.Peach,
    "Eastern Asia (ILO)": OwidDistinctColors.Lime,
    "South-Eastern Asia and the Pacific (ILO)": OwidDistinctColors.Teal,
    "Southern Asia (ILO)": OwidDistinctColors.OliveGreen,
    "Northern, Southern and Western Europe (ILO)": OwidDistinctColors.Denim,
    "Eastern Europe (ILO)": OwidDistinctColors.MidnightBlue,
    "Central and Western Asia (ILO)": OwidDistinctColors.TealishGreen,

    // UN M49 continents
    "Americas (UN M49)": OwidDistinctColors.Peach,
    "Africa (UN M49)": OwidDistinctColors.Mauve,
    "Europe (UN M49)": OwidDistinctColors.Denim,
    "Asia (UN M49)": OwidDistinctColors.Teal,
    "Oceania (UN M49)": OwidDistinctColors.Turquoise,

    // UN M49 regions
    "Australia and New Zealand (UN M49)": OwidDistinctColors.Teal,
    "Central Asia (UN M49)": OwidDistinctColors.TealishGreen,
    "Eastern Asia (UN M49)": OwidDistinctColors.Lime,
    "Eastern Europe (UN M49)": OwidDistinctColors.MidnightBlue,
    "Latin America and the Caribbean (UN M49)": OwidDistinctColors.Maroon,
    "Melanesia (UN M49)": OwidDistinctColors.Copper,
    "Micronesia (UN M49)": OwidDistinctColors.DarkCopper,
    "Northern Africa (UN M49)": OwidDistinctColors.Purple,
    "Northern America (UN M49)": OwidDistinctColors.Peach,
    "Northern Europe (UN M49)": OwidDistinctColors.Denim,
    "Polynesia (UN M49)": OwidDistinctColors.Turquoise,
    "South-eastern Asia (UN M49)": OwidDistinctColors.DarkOrange,
    "Southern Asia (UN M49)": OwidDistinctColors.OliveGreen,
    "Southern Europe (UN M49)": OwidDistinctColors.LightTeal,
    "Sub-Saharan Africa (UN M49)": OwidDistinctColors.DarkMauve,
    "Western Asia (UN M49)": OwidDistinctColors.Camel,
    "Western Europe (UN M49)": OwidDistinctColors.Blue,

    // UN M49 regions (level 3)
    "Caribbean (UN M49)": OwidDistinctColors.Coral,
    "Central America (UN M49)": OwidDistinctColors.DustyCoral,
    "South America (UN M49)": OwidDistinctColors.Maroon,
    "Eastern Africa (UN M49)": OwidDistinctColors.Mauve,
    "Middle Africa (UN M49)": OwidDistinctColors.Cherry,
    "Southern Africa (UN M49)": OwidDistinctColors.DarkMauve,
    "Western Africa (UN M49)": OwidDistinctColors.Fuchsia,

    // IHME GBD super-regions
    "High-income (IHME GBD)": OwidDistinctColors.Denim,
    "Latin America and Caribbean (IHME GBD)": OwidDistinctColors.Maroon,
    "Sub-Saharan Africa (IHME GBD)": OwidDistinctColors.DarkMauve,
    "North Africa and Middle East (IHME GBD)": OwidDistinctColors.Camel,
    "Central Europe, Eastern Europe, and Central Asia (IHME GBD)":
        OwidDistinctColors.MidnightBlue,
    "South Asia (IHME GBD)": OwidDistinctColors.OliveGreen,
    "Southeast Asia, East Asia, and Oceania (IHME GBD)":
        OwidDistinctColors.Lime,

    // IHME GBD regions (level 2)
    "High-income North America (IHME GBD)": OwidDistinctColors.Peach,
    "Caribbean (IHME GBD)": OwidDistinctColors.Coral,
    "Central Latin America (IHME GBD)": OwidDistinctColors.DustyCoral,
    "Andean Latin America (IHME GBD)": OwidDistinctColors.RustyOrange,
    "Tropical Latin America (IHME GBD)": OwidDistinctColors.Maroon,
    "Southern Latin America (IHME GBD)": OwidDistinctColors.Copper,
    "Western Sub-Saharan Africa (IHME GBD)": OwidDistinctColors.Fuchsia,
    "Central Sub-Saharan Africa (IHME GBD)": OwidDistinctColors.Cherry,
    "Eastern Sub-Saharan Africa (IHME GBD)": OwidDistinctColors.Mauve,
    "Southern Sub-Saharan Africa (IHME GBD)": OwidDistinctColors.DarkMauve,
    "Western Europe (IHME GBD)": OwidDistinctColors.Blue,
    "Central Europe (IHME GBD)": OwidDistinctColors.Denim,
    "Eastern Europe (IHME GBD)": OwidDistinctColors.MidnightBlue,
    "Central Asia (IHME GBD)": OwidDistinctColors.TealishGreen,
    "East Asia (IHME GBD)": OwidDistinctColors.Lime,
    "Southeast Asia (IHME GBD)": OwidDistinctColors.DarkOrange,
    "High-income Asia Pacific (IHME GBD)": OwidDistinctColors.LightTeal,
    "Australasia (IHME GBD)": OwidDistinctColors.Teal,
    "Oceania (IHME GBD)": OwidDistinctColors.Turquoise,

    // UCDP regions
    "Americas (UCDP)": OwidDistinctColors.Peach,
    "Africa (UCDP)": OwidDistinctColors.Mauve,
    "Middle East (UCDP)": OwidDistinctColors.Camel,
    "Europe (UCDP)": OwidDistinctColors.Denim,
    "Asia and Oceania (UCDP)": OwidDistinctColors.Teal,

    // OECD members
    "OECD countries": OwidDistinctColors.Denim,
    "Not in the OECD": OwidDistinctColors.Camel,

    // OECD DAC donors
    "DAC countries": OwidDistinctColors.Denim,
    "Non-DAC countries": OwidDistinctColors.Peach,
    "Not reporting aid to the OECD": OwidDistinctColors.Camel,

    // OECD ODA recipients
    "All recipient countries": OwidDistinctColors.Lime,
    "Not eligible for ODA": OwidDistinctColors.Camel,

    // EU members
    "European Union (27)": OwidDistinctColors.Denim,
    "Not in the European Union": OwidDistinctColors.Camel,

    // Income groups
    "High-income countries": IncomeGroupColors.HighIncome,
    "Upper-middle-income countries": IncomeGroupColors.UpperMiddleIncome,
    "Lower-middle-income countries": IncomeGroupColors.LowerMiddleIncome,
    "Low-income countries": IncomeGroupColors.LowIncome,
} as const

const ContinentColorPalette = [
    ContinentColors.Africa,
    ContinentColors.Asia,
    ContinentColors.Europe,
    ContinentColors.NorthAmerica,
    ContinentColors.Oceania,
    ContinentColors.SouthAmerica,
    ContinentColors.World,
    ContinentColors.SubSaharanAfrica,
    ContinentColors.MiddleEastNorthAfrica,
    ContinentColors.CentralAsia,
    ContinentColors.EastAsia,
    ContinentColors.SoutheastAsia,
    ContinentColors.SouthAsia,
    ContinentColors.CentralAmericaAndCarribean,
    ContinentColors.EasternEurope,
    ContinentColors.WesternEurope,
    ContinentColors.AustralasiaAndOceania,
    ContinentColors.Antarctica,
]

/**
 * The "Continents" scheme for charts: colors regions by name via
 * ContinentColors, other series positionally via ContinentColorPalette.
 */
export const ContinentColorsColorScheme = {
    name: ColorSchemeName.continents,
    displayName: "Continents",
    colorSets: [ContinentColorPalette],
    colorMap: ContinentColors,
}

CustomColorSchemes.push(ContinentColorsColorScheme)

function getModifiedLinesColorScheme(
    colorScheme: CategoricalColorSchemeInterface
): CategoricalColorSchemeInterface {
    const colors = colorScheme.colorSets[0]
    const modifiedColors = colors.map((color) =>
        color in DarkerHexByBaseHex ? DarkerHexByBaseHex[color] : color
    )

    // If the scheme has a colorMap, we need to create a modified version with darker colors
    const modifiedColorMap = colorScheme.colorMap
        ? _.mapValues(colorScheme.colorMap, (color) =>
              color in DarkerHexByBaseHex ? DarkerHexByBaseHex[color] : color
          )
        : undefined

    return {
        ...colorScheme,
        colorSets: [modifiedColors],
        colorMap: modifiedColorMap,
        name: colorScheme.name + "Lines",
        displayName: (colorScheme.displayName ?? "") + " (Lines)",
    }
}

export const ContinentColorsLinesColorScheme = getModifiedLinesColorScheme(
    ContinentColorsColorScheme
)

CustomColorSchemes.push(ContinentColorsLinesColorScheme)

export const SingleColorDenim = {
    name: ColorSchemeName.SingleColorDenim,
    displayName: "Single color: Denim",
    colorSets: [[OwidDistinctColors.Denim]],
}

CustomColorSchemes.push(SingleColorDenim)

export const SingleColorTeal = {
    name: ColorSchemeName.SingleColorTeal,
    displayName: "Single color: Teal",
    colorSets: [[OwidDistinctColors.Teal]],
}

CustomColorSchemes.push(SingleColorTeal)

export const SingleColorPurple = {
    name: ColorSchemeName.SingleColorPurple,
    displayName: "Single color: Purple",
    colorSets: [[OwidDistinctColors.Purple]],
}

CustomColorSchemes.push(SingleColorPurple)

export const SingleColorDustyCoral = {
    name: ColorSchemeName.SingleColorDustyCoral,
    displayName: "Single color: Dusty coral",
    colorSets: [[OwidDistinctColors.DustyCoral]],
}

CustomColorSchemes.push(SingleColorDustyCoral)

export const SingleColorDarkCopper = {
    name: ColorSchemeName.SingleColorDarkCopper,
    displayName: "Single color: Dark copper",
    colorSets: [[OwidDistinctColors.DarkCopper]],
}

CustomColorSchemes.push(SingleColorDarkCopper)

export const BinaryMapPaletteA = {
    name: ColorSchemeName.BinaryMapPaletteA,
    displayName: "Binary map palette A",
    colorSets: [["#dfc27d", "#80cdc1"]],
}

CustomColorSchemes.push(BinaryMapPaletteA)

export const BinaryMapPaletteB = {
    name: ColorSchemeName.BinaryMapPaletteB,
    displayName: "Binary map palette B",
    colorSets: [["#f1b6da", "#b8e186"]],
}

CustomColorSchemes.push(BinaryMapPaletteB)

export const BinaryMapPaletteC = {
    name: ColorSchemeName.BinaryMapPaletteC,
    displayName: "Binary map palette C",
    colorSets: [["#c2a5cf", "#a6dba0"]],
}

CustomColorSchemes.push(BinaryMapPaletteC)

export const BinaryMapPaletteD = {
    name: ColorSchemeName.BinaryMapPaletteD,
    displayName: "Binary map palette D",
    colorSets: [["#fdb863", "#b2abd2"]],
}

CustomColorSchemes.push(BinaryMapPaletteD)

export const BinaryMapPaletteE = {
    name: ColorSchemeName.BinaryMapPaletteE,
    displayName: "Binary map palette E",
    colorSets: [["#f4a582", "#92c5de"]],
}

CustomColorSchemes.push(BinaryMapPaletteE)

const CategoricalMapPalette10 = [
    OwidMapColors.MutedDenim,
    OwidMapColors.SoftOrange,
    OwidMapColors.MutedTeal,
    OwidMapColors.SoftPurple,
    OwidMapColors.Sand,
    OwidMapColors.MutedCherry,
    OwidMapColors.LeafGreen,
    OwidMapColors.SkyTurquoise,
    OwidMapColors.Lavendar,
    OwidMapColors.Olive,
]

export const CategoricalMapPalette17 = [
    ...CategoricalMapPalette10,
    OwidMapColors.LightDenim,
    OwidMapColors.LightOrange,
    OwidMapColors.LightTeal,
    OwidMapColors.LightPurple,
    OwidMapColors.LightSand,
    OwidMapColors.LightCherry,
    OwidMapColors.LightGreen,
]

/**
 * Region name -> color dictionary for maps (not charts), used as the colorMap
 * of OwidCategoricalMapScheme below, so categorical maps that color each country
 * by its region pick the right color. Mostly muted map colors — maps look
 * better with lighter colors, charts need stronger ones — with a few entries
 * inherited unchanged from the ContinentColors spread.
 * Also used by the map region hover tooltips.
 */
export const MapContinentColors = {
    ...ContinentColors,

    // Continents
    Africa: OwidMapColors.LightPurple,
    Antarctica: OwidMapColors.SoftOrange,
    Asia: OwidMapColors.MutedTeal,
    Europe: OwidMapColors.MutedDenim,
    NorthAmerica: OwidMapColors.SoftOrange,
    ["North America"]: OwidMapColors.SoftOrange,
    SouthAmerica: OwidMapColors.MutedCherry,
    ["South America"]: OwidMapColors.MutedCherry,
    Oceania: OwidMapColors.SkyTurquoise,

    // Sub-regions
    SubSaharanAfrica: OwidMapColors.SoftPurple,
    MiddleEastNorthAfrica: OwidMapColors.Sand,
    CentralAsia: OwidMapColors.LightTeal,
    EastAsia: OwidMapColors.LightGreen,
    SoutheastAsia: OwidMapColors.LeafGreen,
    SouthAsia: OwidMapColors.Olive,
    CentralAmericaAndCarribean: OwidMapColors.MutedCherry,
    EasternEurope: OwidMapColors.Lavendar,
    WesternEurope: OwidMapColors.LightDenim,
    AustralasiaAndOceania: OwidMapColors.Mustard,

    // World Bank regions
    "East Asia and Pacific (WB)": OwidMapColors.SkyTurquoise,
    "Europe and Central Asia (WB)": OwidMapColors.MutedDenim,
    "Middle East, North Africa, Afghanistan and Pakistan (WB)":
        OwidMapColors.Sand,
    "North America (WB)": OwidMapColors.SoftOrange,
    "South Asia (WB)": OwidMapColors.Olive,
    "Sub-Saharan Africa (WB)": OwidMapColors.LightPurple,
    "Latin America and Caribbean (WB)": OwidMapColors.MutedCherry,

    // UN regions
    "Asia (UN)": OwidMapColors.MutedTeal,
    "Africa (UN)": OwidMapColors.LightPurple,
    "Europe (UN)": OwidMapColors.MutedDenim,
    "Oceania (UN)": OwidMapColors.SkyTurquoise,
    "Northern America (UN)": OwidMapColors.SoftOrange,
    "Latin America and the Caribbean (UN)": OwidMapColors.MutedCherry,

    // WHO regions
    "Africa (WHO)": OwidMapColors.LightPurple,
    "Europe (WHO)": OwidMapColors.MutedDenim,
    "Americas (WHO)": OwidMapColors.SoftOrange,
    "South-East Asia (WHO)": OwidMapColors.LeafGreen,
    "Western Pacific (WHO)": OwidMapColors.SkyTurquoise,
    "Eastern Mediterranean (WHO)": OwidMapColors.Sand,

    // Pew Research Center regions
    "Europe (Pew)": OwidMapColors.MutedDenim,
    "Asia-Pacific (Pew)": OwidMapColors.MutedTeal,
    "North America (Pew)": OwidMapColors.SoftOrange,
    "Sub-Saharan Africa (Pew)": OwidMapColors.LightPurple,
    "Latin America-Caribbean (Pew)": OwidMapColors.MutedCherry,
    "Middle East-North Africa (Pew)": OwidMapColors.Sand,

    // UN SDG regions
    "Australia and New Zealand (UN SDG)": OwidMapColors.MutedTeal,
    "Central and Southern Asia (UN SDG)": OwidMapColors.Olive,
    "Eastern and South-Eastern Asia (UN SDG)": OwidMapColors.SoftOrange,
    "Europe and Northern America (UN SDG)": OwidMapColors.MutedDenim,
    "Latin America and the Caribbean (UN SDG)": OwidMapColors.MutedCherry,
    "Northern Africa and Western Asia (UN SDG)": OwidMapColors.Sand,
    "Oceania (UN SDG)": OwidMapColors.SkyTurquoise,
    "Sub-Saharan Africa (UN SDG)": OwidMapColors.LightPurple,

    // Maddison Project Database regions
    "Western offshoots (Maddison)": OwidMapColors.SoftOrange,
    "Western Europe (Maddison)": OwidMapColors.MutedDenim,
    "Eastern Europe (Maddison)": OwidMapColors.LightDenim,
    "Latin America (Maddison)": OwidMapColors.MutedCherry,
    "East Asia (Maddison)": OwidMapColors.LightCherry,
    "South and South East Asia (Maddison)": OwidMapColors.Olive,
    "Middle East and North Africa (Maddison)": OwidMapColors.Sand,
    "Sub Saharan Africa (Maddison)": OwidMapColors.LightPurple,

    // WID regions
    "North America (WID)": OwidMapColors.SoftOrange,
    "Latin America (WID)": OwidMapColors.MutedCherry,
    "Europe (WID)": OwidMapColors.MutedDenim,
    "Russia and Central Asia (WID)": OwidMapColors.LightDenim,
    "Middle East and North Africa (WID)": OwidMapColors.Sand,
    "Sub-Saharan Africa (WID)": OwidMapColors.LightPurple,
    "East Asia (WID)": OwidMapColors.LeafGreen,
    "South and South-East Asia (WID)": OwidMapColors.Olive,
    "Oceania (WID)": OwidMapColors.MutedTeal,

    // Energy Institute regions
    "North America (EI)": OwidMapColors.SoftOrange,
    "South and Central America (EI)": OwidMapColors.MutedCherry,
    "Europe (EI)": OwidMapColors.MutedDenim,
    "CIS (EI)": OwidMapColors.LightDenim,
    "Middle East (EI)": OwidMapColors.Sand,
    "Africa (EI)": OwidMapColors.LightPurple,
    "Asia Pacific (EI)": OwidMapColors.LeafGreen,

    // IEA regions (mirroring the Energy Institute regions)
    "North America (IEA)": OwidMapColors.SoftOrange,
    "Central and South America (IEA)": OwidMapColors.MutedCherry,
    "Europe (IEA)": OwidMapColors.MutedDenim,
    "Eurasia (IEA)": OwidMapColors.LightDenim,
    "Middle East (IEA)": OwidMapColors.Sand,
    "Africa (IEA)": OwidMapColors.LightPurple,
    "Asia Pacific (IEA)": OwidMapColors.LeafGreen,

    // Ember regions
    "North America (Ember)": OwidMapColors.SoftOrange,
    "Latin America and Caribbean (Ember)": OwidMapColors.MutedCherry,
    "Europe (Ember)": OwidMapColors.MutedDenim,
    "Africa (Ember)": OwidMapColors.LightPurple,
    "Middle East (Ember)": OwidMapColors.Sand,
    "Asia (Ember)": OwidMapColors.MutedTeal,
    "Oceania (Ember)": OwidMapColors.SkyTurquoise,

    // FAO regions
    "Americas (FAO)": OwidMapColors.SoftOrange,
    "Africa (FAO)": OwidMapColors.LightPurple,
    "Europe (FAO)": OwidMapColors.MutedDenim,
    "Asia (FAO)": OwidMapColors.MutedTeal,
    "Oceania (FAO)": OwidMapColors.SkyTurquoise,

    // FAO subregions (level 2)
    "Northern America (FAO)": OwidMapColors.SoftOrange,
    "Caribbean (FAO)": OwidMapColors.Mustard,
    "Central America (FAO)": OwidMapColors.MutedCherry,
    "South America (FAO)": OwidMapColors.Tomato,
    "Northern Africa (FAO)": OwidMapColors.SoftPurple,
    "Eastern Africa (FAO)": OwidMapColors.LightPurple,
    "Middle Africa (FAO)": OwidMapColors.SoftMagenta,
    "Southern Africa (FAO)": OwidMapColors.MutedPlum,
    "Western Africa (FAO)": OwidMapColors.LightPlum,
    "Southern Europe (FAO)": OwidMapColors.LightTeal,
    "Western Europe (FAO)": OwidMapColors.Lavendar,
    "Northern Europe (FAO)": OwidMapColors.MutedDenim,
    "Eastern Europe (FAO)": OwidMapColors.LightDenim,
    "Western Asia (FAO)": OwidMapColors.Sand,
    "Central Asia (FAO)": OwidMapColors.LightGreen,
    "Southern Asia (FAO)": OwidMapColors.Olive,
    "Eastern Asia (FAO)": OwidMapColors.LeafGreen,
    "South-eastern Asia (FAO)": OwidMapColors.LightOrange,
    "Melanesia (FAO)": OwidMapColors.LightCherry,
    "Micronesia (FAO)": OwidMapColors.LightSand,
    "Polynesia (FAO)": OwidMapColors.SkyTurquoise,

    // FAO SDG regions (mirroring the UN SDG regions)
    "Northern America and Europe (FAO)": OwidMapColors.MutedDenim,
    "Latin America and the Caribbean (FAO)": OwidMapColors.MutedCherry,
    "Sub-Saharan Africa (FAO)": OwidMapColors.LightPurple,
    "Western Asia and Northern Africa (FAO)": OwidMapColors.Sand,
    "Central Asia and Southern Asia (FAO)": OwidMapColors.Olive,
    "Eastern Asia and South-eastern Asia (FAO)": OwidMapColors.SoftOrange,
    "Australia and New Zealand (FAO)": OwidMapColors.MutedTeal,
    "Oceania excluding Australia and New Zealand (FAO)":
        OwidMapColors.SkyTurquoise,

    // ILO regions
    "Africa (ILO)": OwidMapColors.LightPurple,
    "Americas (ILO)": OwidMapColors.SoftOrange,
    "Arab States (ILO)": OwidMapColors.Sand,
    "Asia and the Pacific (ILO)": OwidMapColors.MutedTeal,
    "Europe and Central Asia (ILO)": OwidMapColors.MutedDenim,

    // ILO sub-regions
    "Northern Africa (ILO)": OwidMapColors.SoftPurple,
    "Sub-Saharan Africa (ILO)": OwidMapColors.LightPurple,
    "Latin America and the Caribbean (ILO)": OwidMapColors.MutedCherry,
    "Northern America (ILO)": OwidMapColors.SoftOrange,
    "Eastern Asia (ILO)": OwidMapColors.LeafGreen,
    "South-Eastern Asia and the Pacific (ILO)": OwidMapColors.MutedTeal,
    "Southern Asia (ILO)": OwidMapColors.Olive,
    "Northern, Southern and Western Europe (ILO)": OwidMapColors.MutedDenim,
    "Eastern Europe (ILO)": OwidMapColors.LightDenim,
    "Central and Western Asia (ILO)": OwidMapColors.LightGreen,

    // UN M49 continents
    "Americas (UN M49)": OwidMapColors.SoftOrange,
    "Africa (UN M49)": OwidMapColors.LightPurple,
    "Europe (UN M49)": OwidMapColors.MutedDenim,
    "Asia (UN M49)": OwidMapColors.MutedTeal,
    "Oceania (UN M49)": OwidMapColors.SkyTurquoise,

    // UN M49 regions
    "Australia and New Zealand (UN M49)": OwidMapColors.MutedTeal,
    "Central Asia (UN M49)": OwidMapColors.LightGreen,
    "Eastern Asia (UN M49)": OwidMapColors.LeafGreen,
    "Eastern Europe (UN M49)": OwidMapColors.LightDenim,
    "Latin America and the Caribbean (UN M49)": OwidMapColors.MutedCherry,
    "Melanesia (UN M49)": OwidMapColors.LightCherry,
    "Micronesia (UN M49)": OwidMapColors.LightSand,
    "Northern Africa (UN M49)": OwidMapColors.SoftPurple,
    "Northern America (UN M49)": OwidMapColors.SoftOrange,
    "Northern Europe (UN M49)": OwidMapColors.MutedDenim,
    "Polynesia (UN M49)": OwidMapColors.SkyTurquoise,
    "South-eastern Asia (UN M49)": OwidMapColors.LightOrange,
    "Southern Asia (UN M49)": OwidMapColors.Olive,
    "Southern Europe (UN M49)": OwidMapColors.LightTeal,
    "Sub-Saharan Africa (UN M49)": OwidMapColors.LightPurple,
    "Western Asia (UN M49)": OwidMapColors.Sand,
    "Western Europe (UN M49)": OwidMapColors.Lavendar,

    // UN M49 regions (level 3)
    "Caribbean (UN M49)": OwidMapColors.Mustard,
    "Central America (UN M49)": OwidMapColors.MutedCherry,
    "South America (UN M49)": OwidMapColors.Tomato,
    "Eastern Africa (UN M49)": OwidMapColors.LightPurple,
    "Middle Africa (UN M49)": OwidMapColors.SoftMagenta,
    "Southern Africa (UN M49)": OwidMapColors.MutedPlum,
    "Western Africa (UN M49)": OwidMapColors.LightPlum,

    // IHME GBD super-regions
    "High-income (IHME GBD)": OwidMapColors.MutedDenim,
    "Latin America and Caribbean (IHME GBD)": OwidMapColors.MutedCherry,
    "Sub-Saharan Africa (IHME GBD)": OwidMapColors.LightPurple,
    "North Africa and Middle East (IHME GBD)": OwidMapColors.Sand,
    "Central Europe, Eastern Europe, and Central Asia (IHME GBD)":
        OwidMapColors.LightDenim,
    "South Asia (IHME GBD)": OwidMapColors.Olive,
    "Southeast Asia, East Asia, and Oceania (IHME GBD)":
        OwidMapColors.LeafGreen,

    // IHME GBD regions (level 2)
    "High-income North America (IHME GBD)": OwidMapColors.SoftOrange,
    "Caribbean (IHME GBD)": OwidMapColors.Mustard,
    "Central Latin America (IHME GBD)": OwidMapColors.MutedCherry,
    "Andean Latin America (IHME GBD)": OwidMapColors.LightCherry,
    "Tropical Latin America (IHME GBD)": OwidMapColors.Tomato,
    "Southern Latin America (IHME GBD)": OwidMapColors.LightSand,
    "Western Sub-Saharan Africa (IHME GBD)": OwidMapColors.LightPlum,
    "Central Sub-Saharan Africa (IHME GBD)": OwidMapColors.SoftMagenta,
    "Eastern Sub-Saharan Africa (IHME GBD)": OwidMapColors.LightPurple,
    "Southern Sub-Saharan Africa (IHME GBD)": OwidMapColors.MutedPlum,
    "Western Europe (IHME GBD)": OwidMapColors.Lavendar,
    "Central Europe (IHME GBD)": OwidMapColors.MutedDenim,
    "Eastern Europe (IHME GBD)": OwidMapColors.LightDenim,
    "Central Asia (IHME GBD)": OwidMapColors.LightGreen,
    "East Asia (IHME GBD)": OwidMapColors.LeafGreen,
    "Southeast Asia (IHME GBD)": OwidMapColors.LightOrange,
    "High-income Asia Pacific (IHME GBD)": OwidMapColors.LightTeal,
    "Australasia (IHME GBD)": OwidMapColors.MutedTeal,
    "Oceania (IHME GBD)": OwidMapColors.SkyTurquoise,

    // UCDP regions
    "Americas (UCDP)": OwidMapColors.SoftOrange,
    "Africa (UCDP)": OwidMapColors.LightPurple,
    "Middle East (UCDP)": OwidMapColors.Sand,
    "Europe (UCDP)": OwidMapColors.MutedDenim,
    "Asia and Oceania (UCDP)": OwidMapColors.MutedTeal,

    // OECD members
    "OECD countries": OwidMapColors.MutedDenim,
    "Not in the OECD": OwidMapColors.LightTaupe,

    // OECD DAC donors
    "DAC countries": OwidMapColors.MutedDenim,
    "Non-DAC countries": OwidMapColors.SoftOrange,
    "Not reporting aid to the OECD": OwidMapColors.LightTaupe,

    // OECD ODA recipients
    "All recipient countries": OwidMapColors.LeafGreen,
    "Not eligible for ODA": OwidMapColors.LightTaupe,

    // EU members
    "European Union (27)": OwidMapColors.MutedDenim,
    "Not in the European Union": OwidMapColors.LightTaupe,
} as const

/**
 * The preferred scheme for maps with categorical data: known regions are colored
 * by name via MapContinentColors, all other categories positionally from the
 * categorical map palettes.
 */
export const OwidCategoricalMapScheme = {
    name: ColorSchemeName.OwidCategoricalMap,
    displayName: "OWID Categorical Map",
    colorSets: [CategoricalMapPalette10, CategoricalMapPalette17],
    colorMap: MapContinentColors,
}
CustomColorSchemes.push(OwidCategoricalMapScheme)

export const DefaultColorScheme = OwidDistinctColorScheme
