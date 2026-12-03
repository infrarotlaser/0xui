import { describe, expect, it } from 'vitest'
import {
    currentStepIndex,
    isPreparing,
    levelProgress,
    normalizeMessage,
    numberIn,
    parseStartSteps,
    towards,
} from '@/components/panels/Status/printStart'

// Shaped like a real Voron start macro: RESPOND with emoji next to SET_DISPLAY_TEXT, an {% if %}
// that announces the bed step in both branches, homing before the first message.
const VORON = `{% set target_bed = params.BED|int %}
{% set target_extruder = params.EXTRUDER|int %}
RESPOND MSG="🖨️ Print started! Hotend: {target_extruder}c"
CLEAR_PAUSE
G28
{% if target_bed > 90 %}
    SET_DISPLAY_TEXT MSG="Bed: {target_bed}c"
    RESPOND MSG="🔥 Bed: {target_bed}c"
    M106 S255
    M190 S{target_bed}
    SET_DISPLAY_TEXT MSG="Heatsoak: {target_chamber_wait}c"
    TEMPERATURE_WAIT SENSOR="temperature_sensor chamber" MINIMUM={target_chamber_wait}
{% else %}
    SET_DISPLAY_TEXT MSG="Bed: {target_bed}c"
    M190 S{target_bed}
    SET_DISPLAY_TEXT MSG="Soak for 5 min"
    G4 P300000
{% endif %}
SET_DISPLAY_TEXT MSG="Hotend: 150c"
M109 S150
SET_DISPLAY_TEXT MSG="Leveling"
QUAD_GANTRY_LEVEL
CARTOGRAPHER_TOUCH_HOME
SET_DISPLAY_TEXT MSG="Bed mesh"
BED_MESH_CALIBRATE ADAPTIVE=1
SET_DISPLAY_TEXT MSG="Hotend: {target_extruder}c"
M109 S{target_extruder}
SET_DISPLAY_TEXT MSG="Printer goes brr"`

describe('print start', () => {
    it('finds the steps a macro announces, in order, with what each one does', () => {
        const steps = parseStartSteps(VORON)
        expect(steps.map((s) => [s.template, s.kind])).toEqual([
            ['', 'home'],
            ['Bed: {target_bed}c', 'bed'],
            ['Heatsoak: {target_chamber_wait}c', 'sensor'],
            ['Soak for 5 min', 'dwell'],
            ['Hotend: 150c', 'hotend'],
            ['Leveling', 'level'],
            ['Bed mesh', 'mesh'],
            ['Hotend: {target_extruder}c', 'hotend'],
            ['Printer goes brr', 'other'],
        ])
        const soak = steps.find((s) => s.kind === 'sensor')
        expect(soak?.sensor).toBe('temperature_sensor chamber')
        expect(soak?.minimum).toBeNull()
        expect(steps.find((s) => s.kind === 'dwell')?.dwellSeconds).toBe(300)
    })

    it('uses RESPOND messages when a macro has no display texts', () => {
        const steps = parseStartSteps('RESPOND MSG="Heating"\nM190 S100\nRESPOND MSG="Waiting"\nG4 S90')
        expect(steps.map((s) => [s.template, s.kind, s.dwellSeconds])).toEqual([
            ['Heating', 'bed', null],
            ['Waiting', 'dwell', 90],
        ])
    })

    it('matches the display message to its step, Jinja values included', () => {
        const steps = parseStartSteps(VORON)
        expect(steps[currentStepIndex(steps, 'Bed: 105c')].kind).toBe('bed')
        expect(steps[currentStepIndex(steps, 'Heatsoak: 55c')].kind).toBe('sensor')
        expect(steps[currentStepIndex(steps, 'Hotend: 260c')].template).toBe('Hotend: {target_extruder}c')
        expect(steps[currentStepIndex(steps, 'Hotend: 150c')].template).toBe('Hotend: 150c')
        expect(currentStepIndex(steps, 'Something else')).toBe(-1)
        expect(currentStepIndex(steps, null)).toBe(-1)
    })

    it('ignores the emoji in front of a message', () => {
        expect(normalizeMessage('🔥 Bed: 105c')).toBe(normalizeMessage('Bed: 105c'))
    })

    it('reads the last gantry leveling pass from the console', () => {
        const lines = [
            '// Retries: 0/10 Probed points range: 0.412000 tolerance: 0.007500',
            '// Retries: 1/10 Probed points range: 0.061300 tolerance: 0.007500',
            'echo: something else',
        ]
        expect(levelProgress(lines)).toEqual({ pass: 1, maxPasses: 10, range: 0.0613, tolerance: 0.0075 })
        expect(levelProgress(['nothing'])).toBeNull()
    })

    it('measures progress towards a goal', () => {
        expect(towards(90, 97.5, 105)).toBe(0.5)
        expect(towards(90, 110, 105)).toBe(1)
        expect(towards(90, 80, 105)).toBe(0)
        expect(numberIn('Heatsoak: 40c')).toBe(40)
    })

    it('counts as preparing until the first extrusion', () => {
        expect(isPreparing('printing', 0, 0)).toBe(true)
        expect(isPreparing('printing', 3.2, 0.4)).toBe(false)
        expect(isPreparing('paused', 0, 0)).toBe(false)
    })
})
