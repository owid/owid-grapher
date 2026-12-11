import { describe, expect, it } from "vitest"
import { binarySearchSortedIndex, int32Range } from "./TypedArrayUtils.js"

describe(binarySearchSortedIndex, () => {
    const sorted = Int32Array.of(2, 4, 4, 4, 7, 9)

    it("returns the index of the first element >= value", () => {
        expect(binarySearchSortedIndex(sorted, 7)).toEqual(4)
        expect(binarySearchSortedIndex(sorted, 5)).toEqual(4)
    })

    it("returns the first of several equal elements", () => {
        expect(binarySearchSortedIndex(sorted, 4)).toEqual(1)
    })

    it("returns 0 for values at or below the first element", () => {
        expect(binarySearchSortedIndex(sorted, 2)).toEqual(0)
        expect(binarySearchSortedIndex(sorted, -100)).toEqual(0)
    })

    it("returns the length for values above the last element", () => {
        expect(binarySearchSortedIndex(sorted, 10)).toEqual(sorted.length)
    })

    it("returns 0 for an empty array", () => {
        expect(binarySearchSortedIndex(new Int32Array(0), 3)).toEqual(0)
        expect(binarySearchSortedIndex([], 3)).toEqual(0)
    })

    it("agrees with a linear scan for every value in and around a sorted array", () => {
        const arr = [0, 1, 1, 3, 5, 5, 5, 8, 13, 21, 21]
        const linearScan = (value: number): number => {
            const index = arr.findIndex((element) => element >= value)
            return index === -1 ? arr.length : index
        }
        for (let value = -1; value <= 23; value++) {
            expect(binarySearchSortedIndex(arr, value)).toEqual(
                linearScan(value)
            )
        }
    })
})

describe(int32Range, () => {
    it("creates an Int32Array with indices 0..len-1", () => {
        expect(int32Range(0)).toEqual(new Int32Array(0))
        expect(int32Range(5)).toEqual(Int32Array.of(0, 1, 2, 3, 4))
    })
})
