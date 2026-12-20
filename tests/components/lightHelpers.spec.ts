import { describe, expect, it } from 'vitest'
import { drivingLedEffects, ledEffectIndices } from '@/components/panels/Miscellaneous/lightHelpers'

const list = (leds: string, name = 'sb_leds', count = 10) => [...ledEffectIndices(leds, 'neopixel', name, count)]

describe('ledEffectIndices', () => {
    it('takes the whole chain without indices', () => {
        expect(list('\nneopixel:sb_leds', 'sb_leds', 3)).toEqual([1, 2, 3])
    })

    it('reads lists, ranges and reversed ranges', () => {
        expect(list('neopixel:sb_leds (1-3)')).toEqual([1, 2, 3])
        expect(list('neopixel:sb_leds (9, 10)')).toEqual([9, 10])
        expect(list('neopixel:sb_leds (3-1,8)')).toEqual([1, 2, 3, 8])
    })

    it('adds up several lines and skips other chains', () => {
        expect(list('neopixel:sb_leds (1)\nneopixel:case (1-5)\ndotstar:sb_leds (4)\nneopixel:sb_leds (2)')).toEqual([
            1, 2,
        ])
    })
})

describe('drivingLedEffects', () => {
    const printer = (logo: boolean, nozzle: boolean) => ({
        'neopixel sb_leds': { color_data: Array(10).fill([0, 0, 0, 0]) },
        'neopixel case': { color_data: [[1, 1, 1, 0]] },
        'led_effect Logo_Busy': { enabled: logo },
        'led_effect nozzle': { enabled: nozzle },
        configfile: {
            settings: {
                'led_effect logo_busy': { leds: 'neopixel:sb_leds (1-8)' },
                'led_effect nozzle': { leds: 'neopixel:sb_leds (9,10)' },
            },
        },
    })

    it('needs a running effect', () => {
        expect(drivingLedEffects(printer(false, false), 'neopixel', 'sb_leds')).toEqual([])
    })

    it('needs every LED of the light', () => {
        expect(drivingLedEffects(printer(true, false), 'neopixel', 'sb_leds')).toEqual([])
        expect(drivingLedEffects(printer(true, true), 'neopixel', 'sb_leds')).toEqual(['Logo_Busy', 'nozzle'])
    })

    it('looks at a group on its own', () => {
        const logo = { start: 1, end: 8 }
        expect(drivingLedEffects(printer(true, true), 'neopixel', 'sb_leds', logo)).toEqual(['Logo_Busy'])
        expect(drivingLedEffects(printer(true, false), 'neopixel', 'sb_leds', { start: 9, end: 10 })).toEqual([])
    })

    it('leaves lights without effects alone', () => {
        expect(drivingLedEffects(printer(true, true), 'neopixel', 'case')).toEqual([])
        expect(drivingLedEffects(printer(true, true), 'neopixel', 'missing')).toEqual([])
    })
})
