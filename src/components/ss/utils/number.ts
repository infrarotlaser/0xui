/**
 * Number field rules, matching Mainsail's NumberInput: a comma is accepted as
 * the decimal separator, empty input counts as 0, and errors use the
 * App.NumberInput.* strings.
 */

export interface NumberFieldError {
    key: 'App.NumberInput.GreaterOrEqualError' | 'App.NumberInput.MustBeBetweenError'
    params: { min: number; max?: number }
}

export function roundTo(value: number, decimals: number): number {
    const f = 10 ** decimals
    return Math.round(value * f) / f
}

export function parseNumber(text: string): number {
    const normalized = text.trim().replace(',', '.')
    if (normalized === '') return 0
    return parseFloat(normalized)
}

export function validateNumber(value: number, min: number | null, max: number | null): NumberFieldError | null {
    if (Number.isNaN(value)) return { key: 'App.NumberInput.GreaterOrEqualError', params: { min: min ?? 0 } }
    if (max === null) {
        if (min !== null && value < min) return { key: 'App.NumberInput.GreaterOrEqualError', params: { min } }
        return null
    }
    if ((min !== null && value < min) || value > max)
        return { key: 'App.NumberInput.MustBeBetweenError', params: { min: min ?? 0, max } }
    return null
}

/** One spinner press: moves by step × factor, rounds to `decimals`, clamps to min/max. */
export function stepNumber(
    current: number,
    direction: 1 | -1,
    step: number,
    factor: number,
    decimals: number,
    min: number | null,
    max: number | null
): number {
    let next = roundTo(current + direction * step * factor, decimals)
    if (min !== null) next = Math.max(min, next)
    if (max !== null) next = Math.min(max, next)
    return next
}

/** Keys a numeric field rejects: exponent and plus always, minus when negatives are impossible. */
export function isBlockedNumberKey(key: string, min: number | null): boolean {
    if (['e', 'E', '+'].includes(key)) return true
    return key === '-' && min !== null && min >= 0
}
