import { OwidGdocType } from "../gdocTypes/Gdoc.js"

export const TOPIC_AREA_NAMES = [
    "Population and Demographic Change",
    "Health",
    "Energy and Environment",
    "Food and Agriculture",
    "Poverty and Economic Development",
    "Education and Knowledge",
    "Innovation and Technological Change",
    "Living Conditions, Community and Wellbeing",
    "Human Rights and Democracy",
    "Violence and War",
] as const

export type TopicAreaName = (typeof TOPIC_AREA_NAMES)[number]

export interface PostReference {
    id: string
    title: string
    slug: string
    url: string
    type: OwidGdocType
}

export enum ContentGraphLinkType {
    Gdoc = "gdoc",
    Url = "url",
    Grapher = "grapher",
    Explorer = "explorer",
    NarrativeChart = "narrative-chart",
    StaticViz = "static-viz",
    Dod = "dod",
    GuidedChart = "guided-chart",
}
