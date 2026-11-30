import { describe, expect, it } from 'vitest'
import { solveSpring, springs } from '@/plugins/stageshow'

const values = (easing: string) =>
    easing
        .replace(/^linear\(|\)$/g, '')
        .split(',')
        .map(Number)

describe('solveSpring', () => {
    it('produces a linear() curve that starts at 0 and ends at 1', () => {
        const { easing, duration } = solveSpring(0.5, 1)
        const v = values(easing)

        expect(easing.startsWith('linear(')).toBe(true)
        expect(v).toHaveLength(41)
        expect(v[0]).toBe(0)
        expect(v[v.length - 1]).toBe(1)
        expect(duration).toBeGreaterThan(200)
        expect(duration).toBeLessThanOrEqual(2500)
    })

    it('never overshoots when critically damped', () => {
        expect(Math.max(...values(solveSpring(0.5, 1).easing))).toBeLessThanOrEqual(1)
    })

    it('overshoots when underdamped, and more with less damping', () => {
        const peak = (d: number) => Math.max(...values(solveSpring(0.42, d).easing))

        expect(peak(0.72)).toBeGreaterThan(1)
        expect(peak(0.5)).toBeGreaterThan(peak(0.72))
    })

    it('settles faster with a shorter response', () => {
        expect(solveSpring(0.3, 1).duration).toBeLessThan(solveSpring(0.6, 1).duration)
    })

    it('respects the sample count', () => {
        expect(values(solveSpring(0.4, 0.9, 10).easing)).toHaveLength(11)
    })

    it('solves every design-system spring', () => {
        for (const [response, damping] of Object.values(springs)) {
            const { easing } = solveSpring(response, damping)
            expect(values(easing).every((n) => Number.isFinite(n))).toBe(true)
        }
    })
})
