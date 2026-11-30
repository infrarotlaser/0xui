/**
 * Mesh math shared by the heightmap panels and chart.
 */

/** Distance between neighbouring points; 0 for a single point (upstream divided by zero). */
export function stepSize(min: number, max: number, count: number): number {
    if (count < 2) return 0
    return (max - min) / (count - 1)
}

/** [x, y, z] points of a matrix spread over the mesh's min/max corners. */
export function matrixToPoints(matrix: number[][], meshMin: number[], meshMax: number[]): number[][] {
    const yCount = matrix.length
    const xCount = matrix[0]?.length ?? 0
    const xStep = stepSize(meshMin[0], meshMax[0], xCount)
    const yStep = stepSize(meshMin[1], meshMax[1], yCount)
    const data: number[][] = []
    matrix.forEach((row, y) =>
        row.forEach((value, x) => data.push([meshMin[0] + xStep * x, meshMin[1] + yStep * y, value]))
    )
    return data
}

export interface MeshExtreme {
    value: number
    x: number
    y: number
}

/** Highest and lowest probed point with their bed position. */
export function meshExtremes(
    matrix: number[][],
    meshMin: number[],
    meshMax: number[]
): { max: MeshExtreme; min: MeshExtreme } | null {
    const yCount = matrix.length
    const xCount = matrix[0]?.length ?? 0
    if (!yCount || !xCount) return null
    const xStep = stepSize(meshMin[0], meshMax[0], xCount)
    const yStep = stepSize(meshMin[1], meshMax[1], yCount)
    let max: MeshExtreme | null = null
    let min: MeshExtreme | null = null
    matrix.forEach((row, y) =>
        row.forEach((value, x) => {
            const point = { value, x: meshMin[0] + xStep * x, y: meshMin[1] + yStep * y }
            if (max === null || value > max.value) max = point
            if (min === null || value < min.value) min = point
        })
    )
    return max && min ? { max, min } : null
}

/** Points of a profile (any matrix), flattened. */
export function flatten(matrix: number[][]): number[] {
    return matrix.reduce<number[]>((all, row) => all.concat(row), [])
}

/** Klipper's ASCII-only rule for profile names (upstream's InvalidNameAscii). */
export function isAscii(value: string): boolean {
    // eslint-disable-next-line no-control-regex
    return value === value.replace(/[^\x00-\x7F]/g, '')
}
