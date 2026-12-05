import { readFile, writeFile } from "node:fs/promises"

import {
    decodeMetadata,
    type LivingPlanetMetadataFile,
} from "../src/core/livingPlanetDataHelpers.js"
import { layOutStackOffsets } from "../src/core/stackLayoutHelpers.js"

async function main(): Promise<void> {
    const [metadataSource, outputPath] = process.argv.slice(2)
    if (!metadataSource || !outputPath) {
        throw new Error(
            "Usage: yarn buildStackOffsets <metadata path or URL> <output path>"
        )
    }

    const rawMetadata = JSON.parse(
        await readMetadataText(metadataSource)
    ) as LivingPlanetMetadataFile
    const { populations } = decodeMetadata(rawMetadata)
    const offsets = layOutStackOffsets(populations)
    const output = JSON.stringify(offsets)
    await writeFile(outputPath, output)

    const countByPosition = new Map<string, number>()
    for (const { lon, lat } of populations) {
        const position = `${lon},${lat}`
        countByPosition.set(position, (countByPosition.get(position) ?? 0) + 1)
    }
    const stackCount = [...countByPosition.values()].filter(
        (count) => count > 1
    ).length
    // oxlint-disable-next-line no-console
    console.log(
        `${stackCount} stacks, ${offsets.ids.length} of ${populations.length} populations spread, ` +
            `${output.length} bytes written to ${outputPath}`
    )
}

async function readMetadataText(source: string): Promise<string> {
    if (!/^https?:\/\//.test(source)) return readFile(source, "utf8")
    const response = await fetch(source)
    if (!response.ok) {
        throw new Error(`Fetching ${source} failed: ${response.status}`)
    }
    return response.text()
}

await main()
