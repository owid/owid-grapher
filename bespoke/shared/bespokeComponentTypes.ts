type BespokeComponentReturnType = void | undefined | (() => void)

export interface BespokeComponentDataUrls {
    dataUrl: string
    metadataUrl: string
}

export type BespokeAuthoredConfig = Record<string, string>

export interface BespokeVariantProps<Config> {
    config: Config
    urls: BespokeComponentDataUrls
}

/** Set in code by the page embedding a bespoke component, never authored */
export interface EmbedOptions {
    urlSync?: boolean
    hideMetadataModal?: boolean
}

export interface BespokeAnalyticsEvent {
    /** Codified interaction name (e.g. "view_change", "walkthrough_open") */
    action: string
    /** Optional codified target (e.g. "countries", "how-to-use") */
    target?: string
    /** Optional short context value (kept under GA4's 100-char limit) */
    context?: string
}

export type BespokeAnalyticsHandler = (event: BespokeAnalyticsEvent) => void

export interface BespokeComponentMountOpts extends Partial<BespokeComponentDataUrls> {
    variant?: string
    config?: BespokeAuthoredConfig
    embedOptions?: EmbedOptions
    onAnalyticsEvent?: BespokeAnalyticsHandler
}

export type BespokeComponentMountFn = (
    container: HTMLDivElement,
    opts: BespokeComponentMountOpts
) => BespokeComponentReturnType | Promise<BespokeComponentReturnType>

export class BespokeConfigError extends Error {
    override name = "BespokeConfigError"
}

export function isBespokeConfigError(
    error: unknown
): error is BespokeConfigError {
    return error instanceof Error && error.name === "BespokeConfigError"
}

/**
 * The expected interface for a bespoke component's ESM module.
 * The module must export a `mount` function that receives a container div
 * and configuration object. The container is isolated via Shadow DOM.
 */
export interface BespokeComponentModule {
    mount: BespokeComponentMountFn
    VARIANTS?: BespokeComponentVariantsList
}

export interface BespokeComponentVariantsEntry<
    VariantName extends string = string,
> extends Record<string, unknown> {
    name: VariantName
    description: string
    demoConfig?: BespokeAuthoredConfig
    demoEmbedOptions?: EmbedOptions
    defaultSize?: "narrow" | "wide" | "widest"
}

export type BespokeComponentVariantsList<VariantName extends string = string> =
    BespokeComponentVariantsEntry<VariantName>[]

export type BespokeConfigField =
    | {
          type: "string" | "number" | "integer" | "boolean"
          default?: string
          description: string
      }
    | {
          type: "enum"
          values: readonly string[]
          default?: string
          description: string
      }
    | {
          type: "custom"
          format: string
          parse: (value: string) => unknown
          description: string
      }

export type BespokeConfigSpec = Record<string, BespokeConfigField>

export interface BespokeComponentDefinition {
    /** URL to the ES module that exports the component's mount function, relative to BESPOKE_BASE_URL */
    scriptUrl: string
    /** Folder the component's data files are served from, relative to BESPOKE_DATA_URL */
    dataUrl: string
    /** The component's metadata file inside `dataUrl` */
    metadataFilename: string
    /** Page layout hints for some of the bundle's variants, keyed by variant name */
    variants?: Record<string, BespokeVariantPageLayout>
}

export interface BespokeVariantPageLayout {
    /**
     * Grid classes for the "About this data" box below the variant on a
     * featured-viz page, for a variant whose chart doesn't fill the
     * component's own width (e.g. it has a column of controls beside it), so
     * the box can line up with the chart rather than with the component
     */
    metadataBoxColumns?: string
}
