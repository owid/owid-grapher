import {
    OwidGdocErrorMessage,
    OwidGdocErrorMessageType,
    OwidGdocHomepageContent,
    OwidGdocHomepageInterface,
    OwidGdocMinimalPostInterface,
    OwidGdocType,
} from "@ourworldindata/utils"
import { GdocBase } from "./GdocBase.js"
import * as db from "../../db.js"
import {
    OwidGdocBaseInterface,
    OwidGdocHomepageMetadata,
} from "@ourworldindata/types"
import { getLatestDataInsights } from "./GdocFactory.js"
import { loadTopicTagGraph } from "../TagGraph.js"
import {
    getSlotOrder,
    HOMEPAGE_PILLS_SURFACE,
    shouldReadSlotOrders,
} from "../SlotOrder.js"

export class GdocHomepage
    extends GdocBase
    implements OwidGdocHomepageInterface
{
    declare content: OwidGdocHomepageContent

    constructor(id?: string) {
        super(id)
    }

    static create(obj: OwidGdocBaseInterface): GdocHomepage {
        const gdoc = new GdocHomepage()
        Object.assign(gdoc, obj)
        return gdoc
    }

    override linkedDocuments: Record<string, OwidGdocMinimalPostInterface> = {}
    homepageMetadata: OwidGdocHomepageMetadata = {}

    override _validateSubclass = async (
        knex: db.KnexReadonlyTransaction
    ): Promise<OwidGdocErrorMessage[]> => {
        const errors: OwidGdocErrorMessage[] = []
        const otherPublishedHomepages = await db.knexRaw<{ id: string }>(
            knex,
            `
            SELECT
                id
            FROM posts_gdocs
            WHERE type = "${OwidGdocType.Homepage}"
            AND published = TRUE
            AND id != ?`,
            [this.id]
        )
        if (otherPublishedHomepages.length > 0) {
            errors.push({
                property: "published",
                message: `There can only be one published homepage. There is a homepage with the ID ${otherPublishedHomepages[0].id} that is already published.`,
                type: OwidGdocErrorMessageType.Error,
            })
        }
        return errors
    }

    override _loadSubclassAttachments = async (
        knex: db.KnexReadWriteTransaction
    ): Promise<void> => {
        const [
            grapherCount,
            nonGrapherExplorerViewCount,
            multiDimViewCount,
            explorers,
            // Multi-dim pages that present themselves as data explorers count
            // towards the "N data explorers" stat, since they are listed on
            // /explorers.
            multiDimDataExplorerCount,
        ] = await Promise.all([
            db.getTotalNumberOfCharts(knex),
            db.getNonGrapherExplorerViewCount(knex),
            db.getMultiDimViewCount(knex),
            db.getPublishedExplorersBySlug(knex, false),
            db.getMultiDimDataExplorerCount(knex),
        ])
        const explorerCount =
            Object.keys(explorers).length + multiDimDataExplorerCount

        this.homepageMetadata = {
            chartCount:
                grapherCount + nonGrapherExplorerViewCount + multiDimViewCount,
            topicCount: await db.getUniqueTopicCount(knex),
            explorerCount,
            articleCount: await db.getPublishedArticleCount(knex),
            tagGraph: await loadTopicTagGraph(knex),
            announcements: await db.getHomepageAnnouncements(knex),
            pillOrder: shouldReadSlotOrders()
                ? await getSlotOrder(knex, HOMEPAGE_PILLS_SURFACE)
                : undefined,
        }

        const { dataInsights, imageMetadata } =
            await getLatestDataInsights(knex)
        this.latestDataInsights = dataInsights
        this.imageMetadata = Object.assign(this.imageMetadata, imageMetadata)
    }
}
