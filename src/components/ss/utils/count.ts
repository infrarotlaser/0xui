/**
 * Counting numbers: when a value changes, each number in it counts from the old
 * value to the new one, always shown with the new value's decimals, so it stays
 * readable the whole way (259.9 → 260.0 → 260.1, never a half-rolled digit).
 * Clock values (1:25:57) and values whose text around the numbers changed switch
 * at once.
 */

/** How long one count takes. A value that changes again mid-count continues from where it is. */
export const COUNT_MS = 450

/**
 * The shortest time between two in-between values. Several numbers count at once (speed, flow,
 * temperatures), and a new text every frame for each of them keeps slow devices busy; 20 per
 * second still reads as counting.
 */
export const COUNT_FRAME_MS = 50

export interface CountPart {
    /** The literal text, for parts that are not numbers. */
    text: string
    /** The number, or null for literal text. */
    num: number | null
    decimals: number
    /** The minus sign the value used ('-' or '−'), or '' when it had none. */
    minus: string
}

const NUMBER = /([−-]?)(\d+(?:\.\d+)?)/g

/** Splits a value into numbers and the text between them. */
export function countParts(value: string): CountPart[] {
    const parts: CountPart[] = []
    let last = 0
    for (const m of value.matchAll(NUMBER)) {
        const start = m.index ?? 0
        if (start > last) parts.push({ text: value.slice(last, start), num: null, decimals: 0, minus: '' })
        const digits = m[2]
        parts.push({
            text: m[0],
            num: (m[1] ? -1 : 1) * parseFloat(digits),
            decimals: digits.includes('.') ? digits.split('.')[1].length : 0,
            minus: m[1],
        })
        last = start + m[0].length
    }
    if (last < value.length) parts.push({ text: value.slice(last), num: null, decimals: 0, minus: '' })
    return parts
}

/** Clock-like values (1:07:22, 06:50 PM) would count their seconds through 59 → 00, so they switch at once. */
export function isClock(value: string): boolean {
    return /\d:\d\d/.test(value)
}

/** Whether two values can count into each other: the same numbers in the same text. */
export function countable(from: CountPart[], to: CountPart[]): boolean {
    if (from.length !== to.length) return false
    return from.every((part, i) => {
        const other = to[i]
        if ((part.num === null) !== (other.num === null)) return false
        return part.num !== null || part.text === other.text
    })
}

function formatNumber(value: number, decimals: number, minus: string): string {
    const text = value.toFixed(decimals)
    if (!text.startsWith('-')) return text
    // -0.0 reads as 0.0
    if (/^-0(\.0+)?$/.test(text)) return text.slice(1)
    return minus + text.slice(1)
}

/** The value at `progress` (0 to 1, already eased) of the way from `from` to `to`. */
export function countText(from: CountPart[], to: CountPart[], progress: number): string {
    return to
        .map((part, i) => {
            if (part.num === null) return part.text
            const start = from[i].num ?? part.num
            const minus = part.minus || from[i].minus || '-'
            return formatNumber(start + (part.num - start) * progress, part.decimals, minus)
        })
        .join('')
}

/** Fast at first, settling gently on the new value. */
export function easeOutCubic(t: number): number {
    return 1 - Math.pow(1 - t, 3)
}
