import { toPlaintext } from "@ourworldindata/components"
import { SiteFooterContext } from "@ourworldindata/types"
import { serializeJSONForInlineScript } from "@ourworldindata/utils"
import { Head } from "../Head.js"
import { Html } from "../Html.js"
import { SiteHeader } from "../SiteHeader.js"
import { SiteFooter } from "../SiteFooter.js"
import {
    DATASET_PAGE_CONTENT_ROOT_ID,
    DATASET_PAGE_PROPS_KEY,
    DatasetPageContent,
    DatasetPageProps,
} from "./DatasetPageContent.js"

export function DatasetPage({
    dataset,
    linkedAuthors,
    imageMetadata,
    baseUrl,
}: DatasetPageProps & { baseUrl: string }) {
    const props: DatasetPageProps = { dataset, linkedAuthors, imageMetadata }
    const canonicalUrl = `${baseUrl}/datasets/${dataset.slug}`
    return (
        <Html>
            <Head
                canonicalUrl={canonicalUrl}
                pageTitle={dataset.title}
                // Meta descriptions are one line of plain text
                pageDesc={toPlaintext(dataset.description).replaceAll(
                    "\n",
                    " "
                )}
                baseUrl={baseUrl}
            />
            <body>
                <SiteHeader />
                <main>
                    <script
                        dangerouslySetInnerHTML={{
                            __html: `window.${DATASET_PAGE_PROPS_KEY} = ${serializeJSONForInlineScript(props)}`,
                        }}
                    />
                    <div id={DATASET_PAGE_CONTENT_ROOT_ID}>
                        <DatasetPageContent {...props} />
                    </div>
                </main>
                <SiteFooter context={SiteFooterContext.datasetPage} />
            </body>
        </Html>
    )
}
