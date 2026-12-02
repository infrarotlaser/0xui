import { describe, expect, it } from 'vitest'
import { countable, countParts, countText, easeOutCubic, isClock } from '@/components/ss/utils/count'
import { isBlockedNumberKey, parseNumber, roundTo, stepNumber, validateNumber } from '@/components/ss/utils/number'
import { placePopover, POPOVER_GAP, VIEWPORT_MARGIN } from '@/components/ss/utils/placement'
import { hexToHsv, hexToRgb, hsToWheelPoint, hsvToHex, rgbToHex, wheelPointToHs } from '@/components/ss/utils/color'

describe('count', () => {
    const at = (from: string, to: string, k: number) => countText(countParts(from), countParts(to), k)

    it('splits a value into numbers and text', () => {
        const parts = countParts('10.6 mm³/s')
        expect(parts.map((p) => p.num)).toEqual([10.6, null])
        expect(parts[0].decimals).toBe(1)
        expect(countParts('−0.015')[0]).toMatchObject({ num: -0.015, decimals: 3, minus: '−' })
    })

    it('counts with the decimals of the new value', () => {
        expect(at('259.9', '260.1', 0)).toBe('259.9')
        expect(at('259.9', '260.1', 0.5)).toBe('260.0')
        expect(at('259.9', '260.1', 1)).toBe('260.1')
        expect(at('54%', '60%', 0.5)).toBe('57%')
        expect(at('10.0 m', '12.50 m', 1)).toBe('12.50 m')
    })

    it('keeps the minus sign of the value and never shows -0', () => {
        expect(at('−0.020', '−0.010', 0.5)).toBe('−0.015')
        expect(at('−0.010', '0.010', 0.5)).toBe('0.000')
    })

    it('only counts values with the same text around the numbers', () => {
        expect(countable(countParts('54%'), countParts('55%'))).toBe(true)
        expect(countable(countParts('54%'), countParts('Off'))).toBe(false)
        expect(countable(countParts('10 mm/s'), countParts('10 m'))).toBe(false)
    })

    it('treats clock values as switch-at-once', () => {
        expect(isClock('1:07:22')).toBe(true)
        expect(isClock('06:50 PM')).toBe(true)
        expect(isClock('260.1')).toBe(false)
    })

    it('eases out', () => {
        expect(easeOutCubic(0)).toBe(0)
        expect(easeOutCubic(1)).toBe(1)
        expect(easeOutCubic(0.5)).toBeGreaterThan(0.5)
    })
})

describe('number', () => {
    it('parses commas and empty input like NumberInput', () => {
        expect(parseNumber('0,25')).toBe(0.25)
        expect(parseNumber('')).toBe(0)
        expect(parseNumber('  12 ')).toBe(12)
        expect(Number.isNaN(parseNumber('abc'))).toBe(true)
    })

    it('reports min-only and range errors with the NumberInput keys', () => {
        expect(validateNumber(5, 1, null)).toBeNull()
        expect(validateNumber(0, 1, null)?.key).toBe('App.NumberInput.GreaterOrEqualError')
        expect(validateNumber(250, 0, 200)).toEqual({
            key: 'App.NumberInput.MustBeBetweenError',
            params: { min: 0, max: 200 },
        })
        expect(validateNumber(100, 0, 200)).toBeNull()
    })

    it('steps, rounds and clamps', () => {
        expect(stepNumber(0.035, 1, 0.001, 1, 3, 0, null)).toBe(0.036)
        expect(stepNumber(0.04, 1, 0.001, 10, 3, 0, 0.2)).toBe(0.05)
        expect(stepNumber(0.195, 1, 0.001, 10, 3, 0, 0.2)).toBe(0.2)
        expect(stepNumber(1, -1, 1, 5, 0, 1, null)).toBe(1)
        expect(roundTo(0.1 + 0.2, 2)).toBe(0.3)
    })

    it('blocks exponent and plus keys, and minus when min >= 0', () => {
        expect(isBlockedNumberKey('e', null)).toBe(true)
        expect(isBlockedNumberKey('+', -5)).toBe(true)
        expect(isBlockedNumberKey('-', 0)).toBe(true)
        expect(isBlockedNumberKey('-', -1)).toBe(false)
        expect(isBlockedNumberKey('5', 0)).toBe(false)
    })
})

describe('placePopover', () => {
    const vp = { width: 1000, height: 800 }
    const pop = { width: 200, height: 150 }

    it('opens below and grows from the anchor center', () => {
        const p = placePopover({ left: 400, top: 100, width: 100, height: 30 }, pop, vp)
        expect(p.below).toBe(true)
        expect(p.top).toBe(130 + POPOVER_GAP)
        expect(p.left).toBe(350)
        expect(p.originX).toBe(100)
        expect(p.originY).toBe(-POPOVER_GAP)
    })

    it('flips above when there is no room below', () => {
        const p = placePopover({ left: 400, top: 700, width: 100, height: 30 }, pop, vp)
        expect(p.below).toBe(false)
        expect(p.top).toBe(700 - POPOVER_GAP - 150)
        expect(p.originY).toBe(150 + POPOVER_GAP)
    })

    it('clamps into the viewport and aligns to an edge', () => {
        expect(placePopover({ left: 960, top: 100, width: 30, height: 30 }, pop, vp).left).toBe(
            1000 - 200 - VIEWPORT_MARGIN
        )
        expect(placePopover({ left: 0, top: 100, width: 30, height: 30 }, pop, vp).left).toBe(VIEWPORT_MARGIN)
        expect(placePopover({ left: 500, top: 100, width: 100, height: 30 }, pop, vp, { align: 'end' }).left).toBe(400)
        expect(placePopover({ left: 500, top: 100, width: 100, height: 30 }, pop, vp, { align: 'start' }).left).toBe(
            500
        )
    })

    it('prefers above when asked and it fits', () => {
        expect(
            placePopover({ left: 400, top: 400, width: 100, height: 30 }, pop, vp, { preferAbove: true }).below
        ).toBe(false)
    })
})

describe('color', () => {
    it('round-trips hex and hsv', () => {
        for (const hex of ['#ff0000', '#3b82f6', '#22c55e', '#ffffff', '#000000']) {
            const { h, s, v } = hexToHsv(hex)
            expect(hsvToHex(h, s, v)).toBe(hex)
        }
    })

    it('converts rgb', () => {
        expect(hexToRgb('#3b82f6')).toEqual([59, 130, 246])
        expect(rgbToHex(59, 130, 246)).toBe('#3b82f6')
        expect(rgbToHex(300, -4, 0)).toBe('#ff0000')
    })

    it('maps wheel points both ways', () => {
        const hs = wheelPointToHs(-50, 0, 100)
        expect(hs.h).toBeCloseTo(180)
        expect(hs.s).toBeCloseTo(0.5)
        const pt = hsToWheelPoint(hs.h, hs.s, 100)
        expect(pt.x).toBeCloseTo(-50)
        expect(pt.y).toBeCloseTo(0)
        expect(wheelPointToHs(500, 0, 100).s).toBe(1)
    })
})
