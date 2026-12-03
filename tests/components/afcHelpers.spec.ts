import { describe, expect, it } from 'vitest'
import {
    afcDebugOutput,
    filamentChanges,
    HEX_COLOR,
    laneForTool,
    laneTools,
    messageTone,
    normalizeHex,
    spoolPercent,
    unitObjectKey,
    unitType,
} from '@/components/panels/Afc/afcHelpers'

describe('laneTools / laneForTool', () => {
    it('reads one tool, a list, or nothing', () => {
        expect(laneTools('T0')).toEqual(['T0'])
        expect(laneTools(['T0', 'T4'])).toEqual(['T0', 'T4'])
        expect(laneTools('')).toEqual([])
        expect(laneTools(undefined)).toEqual([])
    })

    it('finds the lane mapped to a tool, case-insensitively', () => {
        const lanes: Record<string, { map?: unknown }> = {
            lane1: { map: 'T0' },
            lane2: { map: ['t1', 'T5'] },
            lane3: {},
        }
        const get = (name: string) => lanes[name]
        expect(laneForTool(Object.keys(lanes), 'T1', get)).toBe('lane2')
        expect(laneForTool(Object.keys(lanes), 'T5', get)).toBe('lane2')
        expect(laneForTool(Object.keys(lanes), 't0', get)).toBe('lane1')
        expect(laneForTool(Object.keys(lanes), 'T3', get)).toBeUndefined()
    })
})

describe('spoolPercent', () => {
    it('is the remaining share, or 100 when it cannot be known', () => {
        expect(spoolPercent(250, 1000)).toBe(25)
        expect(spoolPercent(812.4, 1000)).toBe(81)
        expect(spoolPercent(undefined, 1000)).toBe(100)
        expect(spoolPercent(500, undefined)).toBe(100)
        expect(spoolPercent(500, 0)).toBe(100)
    })
})

describe('units', () => {
    it('derives the kind and the printer object from the AFC.units entry', () => {
        expect(unitType('Box_Turtle Turtle_1')).toBe('boxturtle')
        expect(unitType('Night_Owl Owl_1')).toBe('nightowl')
        expect(unitObjectKey('Box_Turtle Turtle_1', ['AFC', 'AFC_BoxTurtle Turtle_1', 'AFC_stepper lane1'])).toBe(
            'AFC_BoxTurtle Turtle_1'
        )
        expect(unitObjectKey('HTLF Unit_2', ['afc_htlf unit_2'])).toBe('afc_htlf unit_2')
        expect(unitObjectKey('Box_Turtle Turtle_2', ['AFC_BoxTurtle Turtle_1'])).toBe('')
    })
})

describe('messageTone', () => {
    it('maps AFC message types, anything else is an error', () => {
        expect(messageTone('warning')).toBe('warning')
        expect(messageTone('info')).toBe('info')
        expect(messageTone('success')).toBe('success')
        expect(messageTone('error')).toBe('danger')
        expect(messageTone('bogus')).toBe('danger')
        expect(messageTone(undefined)).toBe('danger')
    })
})

describe('filament dialog', () => {
    it('normalizes colors the way the picker reported them', () => {
        expect(normalizeHex('#ff8800')).toBe('#FF8800')
        expect(normalizeHex('abc')).toBe('#AABBCC')
        expect(normalizeHex(' #2b2b33 ')).toBe('#2B2B33')
        expect(HEX_COLOR.test('#12345')).toBe(false)
        expect(HEX_COLOR.test('FF8800')).toBe(true)
    })

    it('sends what changed, in upstream order, colors compared without case', () => {
        const current = { color: '#2b2b33', material: 'PETG', weight: 432 }
        expect(filamentChanges('lane2', { color: '#FF8800', material: 'ABS', weight: 500 }, current)).toEqual([
            'SET_COLOR LANE=lane2 COLOR=FF8800',
            'SET_MATERIAL LANE=lane2 MATERIAL=ABS',
            'SET_WEIGHT LANE=lane2 WEIGHT=500',
        ])
        expect(filamentChanges('lane2', { color: '#2B2B33', material: 'PLA', weight: 432 }, current)).toEqual([
            'SET_MATERIAL LANE=lane2 MATERIAL=PLA',
        ])
        expect(filamentChanges('lane2', { color: '#2B2B33', material: 'PETG', weight: 432 }, current)).toEqual([])
    })
})

describe('afcDebugOutput', () => {
    it('collects every afc config section, setting and printer object', () => {
        const printer = {
            configfile: {
                config: { 'AFC_stepper lane1': { dist_hub: '60' }, extruder: { nozzle_diameter: '0.4' } },
                settings: { 'afc_stepper lane1': { dist_hub: 60 }, afc: { park: true } },
            },
            AFC: { lanes: ['lane1'] },
            'AFC_stepper lane1': { load: true },
            toolhead: { homed_axes: 'xyz' },
        }
        expect(afcDebugOutput(printer)).toEqual({
            config: { 'AFC_stepper lane1': { dist_hub: '60' } },
            settings: { 'afc_stepper lane1': { dist_hub: 60 }, afc: { park: true } },
            printer: { AFC: { lanes: ['lane1'] }, 'AFC_stepper lane1': { load: true } },
        })
    })
})
