import { describe, expect, it } from 'vitest'
import {
    joinHexa,
    mmuSpoolPercent,
    mmuToolchangeText,
    mmuToolLabel,
    mmuWeightText,
    splitHexa,
} from '@/components/panels/Mmu/mmuHelpers'

const t = (key: string, values?: Record<string, unknown>) =>
    `${key}${values ? JSON.stringify(values) : ''}`.replace('Panels.MmuPanel.Bypass', 'Bypass')

describe('mmuToolLabel', () => {
    it('names tools and the bypass', () => {
        expect(mmuToolLabel(3, t)).toBe('T3')
        expect(mmuToolLabel(-2, t)).toBe('Bypass')
    })
})

describe('mmuToolchangeText', () => {
    it('is empty while no tool change runs', () => {
        expect(mmuToolchangeText(1, -1, t)).toBe('')
    })

    it('names both tools, or only the next one when the last is unknown', () => {
        expect(mmuToolchangeText(1, 5, t)).toBe('Ss.Mmu.ChangingToolFrom{"from":"T1","to":"T5"}')
        expect(mmuToolchangeText(-1, 5, t)).toBe('Ss.Mmu.ChangingTool{"to":"T5"}')
        expect(mmuToolchangeText(2, -2, t)).toBe('Ss.Mmu.ChangingToolFrom{"from":"T2","to":"Bypass"}')
    })
})

describe('mmuSpoolPercent', () => {
    it('rounds up and clamps to 0..100', () => {
        expect(mmuSpoolPercent(250, 1000)).toBe(25)
        expect(mmuSpoolPercent(1, 1000)).toBe(1)
        expect(mmuSpoolPercent(1200, 1000)).toBe(100)
        expect(mmuSpoolPercent(-5, 1000)).toBe(0)
    })

    it('is -1 when a weight is unknown', () => {
        expect(mmuSpoolPercent(null, 1000)).toBe(-1)
        expect(mmuSpoolPercent(250, null)).toBe(-1)
        expect(mmuSpoolPercent(250, 0)).toBe(-1)
    })
})

describe('mmuWeightText', () => {
    it('formats like upstream', () => {
        expect(mmuWeightText(312.4, 1000)).toBe('312g / 1kg')
        expect(mmuWeightText(312, 1500)).toBe('312g / 1.5kg')
        expect(mmuWeightText(212, 750)).toBe('212 / 750g')
        expect(mmuWeightText(null, 750)).toBeNull()
    })
})

describe('splitHexa / joinHexa', () => {
    it('splits a color into wheel color, brightness and opacity', () => {
        const parts = splitHexa('#E8590C80')
        // the wheel shows the hue at full brightness: its brightest channel is ff
        expect(parts.hex.slice(1, 3)).toBe('ff')
        expect(parts.value).toBeCloseTo(0xe8 / 255, 3)
        expect(parts.alpha).toBeCloseTo(0x80 / 255, 3)
    })

    it('treats a 6-digit color as opaque', () => {
        expect(splitHexa('#222222')).toEqual({ hex: '#ffffff', value: 0x22 / 255, alpha: 1 })
    })

    it('joins into uppercase #RRGGBBAA like the Vuetify picker', () => {
        expect(joinHexa('#ff0000', 1, 1)).toBe('#FF0000FF')
        expect(joinHexa('#ff0000', 0.5, 0.5)).toBe('#80000080')
        expect(joinHexa('#ffffff', 0, 1)).toBe('#000000FF')
    })

    it('round-trips', () => {
        for (const hexa of ['#E8590CFF', '#3D8BFDFF', '#F2F2F0FF', '#222222FF', '#E5484D33']) {
            const { hex, value, alpha } = splitHexa(hexa)
            expect(joinHexa(hex, value, alpha)).toBe(hexa)
        }
    })
})
