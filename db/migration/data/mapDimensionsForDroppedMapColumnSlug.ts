// [chart id, indicator id]: the map dimension for the chart's config and patch
export const CHART_MAP_DIMENSIONS_TO_ADD: [number, number][] = [
    [809, 951674], // comparison-of-world-population-projections
    [849, 1206843], // hubberts-peak-vs-actual-oil-production-in-the-united-states
    [958, 1357970], // fao-projections-of-arable-land-to-2050
    [975, 1357946], // projections-for-global-peak-agricultural-land
    [1063, 953903], // population-of-all-world-regions-including-the-un-projection-until-2100
    [1228, 1357676], // pisa-test-score-mean-performance-on-the-mathematics-scale
    [2296, 1134844], // hiv-funding-and-future-requirements
    [2822, 950993], // population-younger-than-15-with-projections
    [2896, 1206736], // plastic-fate-to-2050
    [2904, 951674], // population-by-age-group-with-projections
    [2997, 1130235], // urban-share-european-commission
    [3001, 1130256], // population-density-by-city
    [3343, 951485], // population-young-working-elderly-with-projections
    [3938, 1338962], // share-of-women-married-or-in-a-union
    [4463, 541194], // excess-mortality-p-scores-average-baseline-by-age
    [6917, 1290262], // income-share-top-1-before-tax-wid-extrapolations
    [6991, 738851], // terrorism-attacks-by-severity
    [6998, 738825], // terrorist-attacks-by-target
    [6999, 738753], // deaths-from-terrorist-attacks-by-method-of-attack-stacked-bar
    [7251, 814473], // global-plastic-production-projections
    [7591, 1130232], // share-of-population-living-in-cities-towns-and-villages
    [8034, 987165], // respiratory-pathogens-share-detected-seattle-flu-study
    [8081, 989149], // share-of-stage-1-cancers-by-diagnosis-route-in-england
    [8132, 687913], // availability-of-multiple-choices-of-work-by-gender
    [8161, 990513], // living-planet-index-comparison
    [8194, 814640], // plastic-waste-generation-by-industrial-sector
    [8344, 1000082], // neonatal-deaths-from-infections-attributed-to-antimicrobial-resistance-by-syndrome
    [8345, 1000085], // neonatal-deaths-from-bloodstream-infections-attributed-to-antimicrobial-resistance
    [8351, 1118319], // birth-rate-with-un-projections
    [8367, 1002593], // global-deaths-from-infections-attributable-to-antimicrobial-resistance
    [8374, 1002836], // global-deaths-by-syndrome-and-antimicrobial-resistance
    [8463, 1007223], // who-vaccine-supply-and-logistics
    [8476, 1007639], // share-of-households-by-type
    [8559, 1014796], // long-run-cases-of-vaccine-preventable-diseases-in-the-united-states
    [8561, 1130257], // population-of-the-worlds-largest-cities
    [8587, 1025669], // cantril-ladder-age-groups
    [8588, 1025669], // self-reported-life-satisfaction-young-vs-old-people
    [8746, 1076835], // what-are-essential-characteristics-of-a-democracy-to-you
    [8755, 1077419], // media-mentions-of-causes-of-death
    [8841, 1354486], // share-of-bilateral-trade-partnerships
    [8906, 1119757], // share-of-population-by-religious-affiliation
    [8976, 1130271], // types-violent-crime-rate-us
    [8978, 1130276], // property-crime-rates-type-us
    [9053, 1204060], // dietary-choices
    [9069, 1130235], // share-of-people-living-in-urban-and-rural-areas-degurba
    [9096, 1227828], // NULL
    [9097, 1227841], // NULL
    [9108, 1229374], // NULL
    [9151, 1230081], // NULL
    [9181, 1230186], // NULL
    [9184, 1230132], // NULL
    [9187, 1230158], // NULL
    [9190, 1230141], // NULL
    [9216, 1291559], // population-peak-status
    [9217, 1291559], // NULL
]

// [narrative chart id, indicator id]: the map dimension for its config and patch
export const NARRATIVE_CHART_MAP_DIMENSIONS_TO_ADD: [number, number][] = [
    [70, 950958], // how-old-are-you-compared-to-most-of-the-world
    [201, 1034924], // most-people-think-life-will-improve
    [220, 1290262], // u-shaped-inequality-trend
    [221, 1290262], // l-shaped-inequality-trend
    [291, 1118640], // fertility-rate-replacement-level
    [302, 1229401], // drivers-global-deforestation
    [312, 1130232], // nigeria-cities-di
    [315, 1130257], // megacities-di
    [335, 1291559], // thailand-peak-population
]

// [chart config id, indicator id]: the map dimension for a multi-dim view's config
export const MULTI_DIM_VIEW_MAP_DIMENSIONS_TO_ADD: [string, number][] = [
    ["019df856-68af-7ed9-a5c4-1ae83d61b422", 1353318], // natural-disasters-deaths metric=total_number__timespan=annual__type=all_stacked
    ["019df856-68b1-7dda-95e0-1d9a6db8eb4b", 1353329], // natural-disasters-deaths metric=per_capita__timespan=annual__type=all_stacked
    ["019df856-68b1-7dda-95e0-1d9b28825281", 1353054], // natural-disasters-deaths metric=total_number__timespan=decadal__type=all_stacked
    ["019df856-68b2-74a3-9e70-4e611fd128d9", 1353065], // natural-disasters-deaths metric=per_capita__timespan=decadal__type=all_stacked
    ["019df856-68b2-74a3-9e70-4e624a430bfb", 1353320], // natural-disasters-deaths metric=total_number__timespan=annual__type=all_disasters_excluding_extreme_temperature
    ["019df856-68b3-781e-9bf2-bb43eec6fb8d", 1353332], // natural-disasters-deaths metric=per_capita__timespan=annual__type=all_disasters_excluding_extreme_temperature
    ["019df856-68b4-7709-808b-0cde3ba8ac09", 1353056], // natural-disasters-deaths metric=total_number__timespan=decadal__type=all_disasters_excluding_extreme_temperature
    ["019df856-68b4-7709-808b-0cdf69d7b33c", 1353067], // natural-disasters-deaths metric=per_capita__timespan=decadal__type=all_disasters_excluding_extreme_temperature
    ["019df856-69b0-7c64-9b9e-04a4c85ea819", 1353307], // natural-disasters-economic-damages timespan=annual__type=all_stacked
    ["019df856-69b0-7c64-9b9e-04a5fc0eab61", 1353043], // natural-disasters-economic-damages timespan=decadal__type=all_stacked
    ["019df856-69b1-7b77-a09a-7e3d7683edeb", 1353309], // natural-disasters-economic-damages timespan=annual__type=all_disasters_excluding_extreme_temperature
    ["019df856-69b1-7b77-a09a-7e3eebca2fce", 1353045], // natural-disasters-economic-damages timespan=decadal__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a75-7976-8819-2f664c90f61a", 1353252], // natural-disasters-people-affected impact=total_affected__metric=total_number__timespan=annual__type=all_stacked
    ["019df856-6a75-7976-8819-2f67472ad1aa", 1353263], // natural-disasters-people-affected impact=total_affected__metric=per_capita__timespan=annual__type=all_stacked
    ["019df856-6a75-7976-8819-2f68890941d4", 1352988], // natural-disasters-people-affected impact=total_affected__metric=total_number__timespan=decadal__type=all_stacked
    ["019df856-6a76-7859-bd33-35cc901fa3b2", 1352999], // natural-disasters-people-affected impact=total_affected__metric=per_capita__timespan=decadal__type=all_stacked
    ["019df856-6a76-7859-bd33-35cd1e36c560", 1353120], // natural-disasters-people-affected impact=injured__metric=total_number__timespan=annual__type=all_stacked
    ["019df856-6a76-7859-bd33-35ceab529cbf", 1353131], // natural-disasters-people-affected impact=injured__metric=per_capita__timespan=annual__type=all_stacked
    ["019df856-6a77-7146-b0d6-f5ce46989ab6", 1352856], // natural-disasters-people-affected impact=injured__metric=total_number__timespan=decadal__type=all_stacked
    ["019df856-6a77-7146-b0d6-f5cf117ec975", 1352867], // natural-disasters-people-affected impact=injured__metric=per_capita__timespan=decadal__type=all_stacked
    ["019df856-6a77-7146-b0d6-f5d060bfcdb5", 1353076], // natural-disasters-people-affected impact=requiring_assistance__metric=total_number__timespan=annual__type=all_stacked
    ["019df856-6a78-7f03-a40f-9a1c97ad7e2a", 1353087], // natural-disasters-people-affected impact=requiring_assistance__metric=per_capita__timespan=annual__type=all_stacked
    ["019df856-6a78-7f03-a40f-9a1d5afb94ee", 1352813], // natural-disasters-people-affected impact=requiring_assistance__metric=total_number__timespan=decadal__type=all_stacked
    ["019df856-6a78-7f03-a40f-9a1ed1c2d009", 1352823], // natural-disasters-people-affected impact=requiring_assistance__metric=per_capita__timespan=decadal__type=all_stacked
    ["019df856-6a79-742c-a947-3671f3db7ee7", 1353098], // natural-disasters-people-affected impact=homeless__metric=total_number__timespan=annual__type=all_stacked
    ["019df856-6a79-742c-a947-3672054acdbc", 1353109], // natural-disasters-people-affected impact=homeless__metric=per_capita__timespan=annual__type=all_stacked
    ["019df856-6a79-742c-a947-36736f4fd84e", 1352834], // natural-disasters-people-affected impact=homeless__metric=total_number__timespan=decadal__type=all_stacked
    ["019df856-6a7a-7d3f-8743-a4cf8f470490", 1352845], // natural-disasters-people-affected impact=homeless__metric=per_capita__timespan=decadal__type=all_stacked
    ["019df856-6a7a-7d3f-8743-a4d001dd415d", 1353257], // natural-disasters-people-affected impact=total_affected__metric=total_number__timespan=annual__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7b-764f-86b6-d048ce440652", 1353265], // natural-disasters-people-affected impact=total_affected__metric=per_capita__timespan=annual__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7b-764f-86b6-d0496d757ced", 1352990], // natural-disasters-people-affected impact=total_affected__metric=total_number__timespan=decadal__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7b-764f-86b6-d04a9dc1278c", 1353001], // natural-disasters-people-affected impact=total_affected__metric=per_capita__timespan=decadal__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7c-7f13-aec2-cbed0f82d20f", 1353122], // natural-disasters-people-affected impact=injured__metric=total_number__timespan=annual__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7c-7f13-aec2-cbee61588053", 1353133], // natural-disasters-people-affected impact=injured__metric=per_capita__timespan=annual__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7d-770a-bbee-5954be4d1702", 1352858], // natural-disasters-people-affected impact=injured__metric=total_number__timespan=decadal__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7d-770a-bbee-5955d8d34603", 1352870], // natural-disasters-people-affected impact=injured__metric=per_capita__timespan=decadal__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7d-770a-bbee-59561e9d93b1", 1353078], // natural-disasters-people-affected impact=requiring_assistance__metric=total_number__timespan=annual__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7e-70c5-bcdc-0add153038c2", 1353089], // natural-disasters-people-affected impact=requiring_assistance__metric=per_capita__timespan=annual__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7e-70c5-bcdc-0adeb595bd99", 1352814], // natural-disasters-people-affected impact=requiring_assistance__metric=total_number__timespan=decadal__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7e-70c5-bcdc-0adf695bd87a", 1352825], // natural-disasters-people-affected impact=requiring_assistance__metric=per_capita__timespan=decadal__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7f-7284-b9d6-73ebf056b861", 1353100], // natural-disasters-people-affected impact=homeless__metric=total_number__timespan=annual__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7f-7284-b9d6-73ecd3935270", 1353111], // natural-disasters-people-affected impact=homeless__metric=per_capita__timespan=annual__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a7f-7284-b9d6-73edebca2930", 1352839], // natural-disasters-people-affected impact=homeless__metric=total_number__timespan=decadal__type=all_disasters_excluding_extreme_temperature
    ["019df856-6a80-7b5b-90b5-1d155a9d1867", 1352846], // natural-disasters-people-affected impact=homeless__metric=per_capita__timespan=decadal__type=all_disasters_excluding_extreme_temperature
]
