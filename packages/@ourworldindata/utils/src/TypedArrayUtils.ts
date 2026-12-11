/**
 * Binary search: returns the index of the first element in the ascending `arr` that is
 * >= `value`, or `arr.length` if there is none. That's where `value` would be inserted to
 * keep `arr` sorted (equivalent to remeda's `sortedIndex`, which only accepts plain arrays,
 * not TypedArrays).
 */
export const binarySearchSortedIndex = (
    arr: ArrayLike<number>,
    value: number
): number => {
    let lo = 0
    let hi = arr.length
    while (lo < hi) {
        const mid = (lo + hi) >>> 1
        if (arr[mid] < value) lo = mid + 1
        else hi = mid
    }
    return lo
}

export const int32Range = (len: number): Int32Array => {
    const arr = new Int32Array(len)
    for (let i = 0; i < len; i++) arr[i] = i
    return arr
}
