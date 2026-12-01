import { OwidGdocType } from "../gdocTypes/Gdoc.js"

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
