/**
 * Rolling digits: a number changes by moving each digit's strip, not by
 * swapping text. Values that change faster than a roll can finish (a holding
 * temperature, a running clock) snap instead, so they never sit half-rolled.
 */

/** Changes closer together than this snap instead of rolling. */
export const ROLL_FAST_TICK_MS = 700

export interface RollChar {
    char: string
    digit: boolean
}

/** The value's layout: digits become 0, other characters stay. Rebuild the DOM only when it changes. */
export function rollShape(value: string): string {
    return value.replace(/\d/g, '0')
}

export function rollChars(value: string): RollChar[] {
    return [...value].map((char) => ({ char, digit: /\d/.test(char) }))
}

/**
 * Whether this update should snap: the first value always does (nothing to
 * roll from), and so does one that arrives within ROLL_FAST_TICK_MS of the last.
 */
export function rollShouldSnap(previous: string | null, lastChange: number | null, now: number): boolean {
    if (previous === null) return true
    return lastChange !== null && now - lastChange < ROLL_FAST_TICK_MS
}
