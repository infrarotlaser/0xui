import { describe, expect, it } from 'vitest'
import {
    GLANCE_DIM_DEFAULTS,
    MINUTE_MS,
    WAKE_HOLD_MS,
    findChamber,
    formatRemaining,
    glanceScreen,
    glanceTemps,
    inNightWindow,
    isPreparing,
    isWakeEvent,
    lastFinishedJob,
    normalizeDimSettings,
    shortFileName,
    shouldDim,
} from '@/components/glance/glance'
import { wakeLockAvailable } from '@/components/glance/wakeLock'

const at = (h: number, m = 0) => new Date(2026, 11, 3, h, m, 0)
const night = { ...GLANCE_DIM_DEFAULTS, idleMinutes: 0 }
const LONG_AGO = 0

describe('inNightWindow', () => {
    it('wraps past midnight', () => {
        expect(inNightWindow(22 * 60, 22, 7)).toBe(true)
        expect(inNightWindow(23 * 60 + 59, 22, 7)).toBe(true)
        expect(inNightWindow(0, 22, 7)).toBe(true)
        expect(inNightWindow(6 * 60 + 59, 22, 7)).toBe(true)
    })

    it('includes the start hour and excludes the end hour', () => {
        expect(inNightWindow(21 * 60 + 59, 22, 7)).toBe(false)
        expect(inNightWindow(7 * 60, 22, 7)).toBe(false)
        expect(inNightWindow(12 * 60, 22, 7)).toBe(false)
    })

    it('handles a range within one day', () => {
        expect(inNightWindow(1 * 60, 1, 6)).toBe(true)
        expect(inNightWindow(6 * 60, 1, 6)).toBe(false)
        expect(inNightWindow(0, 1, 6)).toBe(false)
    })

    it('is never when from equals to', () => {
        for (let h = 0; h < 24; h++) expect(inNightWindow(h * 60, 5, 5)).toBe(false)
    })
})

describe('shouldDim', () => {
    it('dims inside the night hours and not outside', () => {
        expect(shouldDim(night, { now: at(23), lastWake: LONG_AGO, idleSince: null })).toBe(true)
        expect(shouldDim(night, { now: at(3), lastWake: LONG_AGO, idleSince: null })).toBe(true)
        expect(shouldDim(night, { now: at(12), lastWake: LONG_AGO, idleSince: null })).toBe(false)
    })

    it('does not dim at night when night dimming is off', () => {
        expect(shouldDim({ ...night, night: false }, { now: at(23), lastWake: LONG_AGO, idleSince: null })).toBe(false)
    })

    it('stays bright for the wake hold after a tap at night, then dims again', () => {
        const now = at(23)
        const wake = now.getTime()
        expect(shouldDim(night, { now, lastWake: wake, idleSince: null })).toBe(false)
        const almost = new Date(wake + WAKE_HOLD_MS - 1)
        expect(shouldDim(night, { now: almost, lastWake: wake, idleSince: null })).toBe(false)
        const after = new Date(wake + WAKE_HOLD_MS)
        expect(shouldDim(night, { now: after, lastWake: wake, idleSince: null })).toBe(true)
    })

    it('dims after the idle minutes when the printer is not printing', () => {
        const settings = { ...GLANCE_DIM_DEFAULTS, night: false, idleMinutes: 10 }
        const idleSince = at(12).getTime()
        const before = new Date(idleSince + 10 * MINUTE_MS - 1)
        const after = new Date(idleSince + 10 * MINUTE_MS)
        expect(shouldDim(settings, { now: before, lastWake: LONG_AGO, idleSince })).toBe(false)
        expect(shouldDim(settings, { now: after, lastWake: LONG_AGO, idleSince })).toBe(true)
    })

    it('counts the idle minutes from the later of the idle start and the last tap', () => {
        const settings = { ...GLANCE_DIM_DEFAULTS, night: false, idleMinutes: 10 }
        const idleSince = at(12).getTime()
        const lastWake = idleSince + 8 * MINUTE_MS
        const now = new Date(idleSince + 12 * MINUTE_MS)
        expect(shouldDim(settings, { now, lastWake, idleSince })).toBe(false)
        expect(shouldDim(settings, { now: new Date(lastWake + 10 * MINUTE_MS), lastWake, idleSince })).toBe(true)
    })

    it('never dims by idle while printing, or with idle minutes 0', () => {
        const day = { ...GLANCE_DIM_DEFAULTS, night: false }
        expect(shouldDim(day, { now: at(12), lastWake: LONG_AGO, idleSince: null })).toBe(false)
        expect(shouldDim({ ...day, idleMinutes: 0 }, { now: at(12), lastWake: LONG_AGO, idleSince: LONG_AGO })).toBe(
            false
        )
    })
})

describe('normalizeDimSettings', () => {
    it('falls back per field and clamps', () => {
        expect(normalizeDimSettings(undefined)).toEqual(GLANCE_DIM_DEFAULTS)
        expect(normalizeDimSettings({ from: 30, to: -2, idleMinutes: 4.6, night: false })).toEqual({
            night: false,
            from: 23,
            to: 0,
            idleMinutes: 5,
        })
        expect(normalizeDimSettings({ from: 'x', idleMinutes: -3 })).toEqual({ ...GLANCE_DIM_DEFAULTS, idleMinutes: 0 })
    })
})

describe('print state', () => {
    it('shows the print screen while a job is loaded', () => {
        expect(glanceScreen('printing', 'a.gcode')).toBe('print')
        expect(glanceScreen('complete', 'a.gcode')).toBe('print')
        expect(glanceScreen('error', 'a.gcode')).toBe('print')
        expect(glanceScreen('standby', 'a.gcode')).toBe('idle')
        expect(glanceScreen('printing', '')).toBe('idle')
        expect(glanceScreen('', '')).toBe('idle')
    })

    it('detects PRINT_START before anything is printed', () => {
        expect(isPreparing('printing', 0, 0)).toBe(true)
        expect(isPreparing('printing', 0.5, 0)).toBe(false)
        expect(isPreparing('printing', 0, 1.2)).toBe(false)
        expect(isPreparing('paused', 0, 0)).toBe(false)
    })

    it('wakes the screen when a print pauses, finishes or fails', () => {
        expect(isWakeEvent('printing', 'paused')).toBe(true)
        expect(isWakeEvent('printing', 'complete')).toBe(true)
        expect(isWakeEvent('printing', 'error')).toBe(true)
        expect(isWakeEvent('printing', 'cancelled')).toBe(true)
        expect(isWakeEvent('paused', 'printing')).toBe(false)
        expect(isWakeEvent('complete', 'complete')).toBe(false)
        expect(isWakeEvent('complete', 'standby')).toBe(false)
    })
})

describe('temperatures', () => {
    it('finds the chamber, heaters first', () => {
        expect(findChamber(['extruder', 'temperature_sensor chamber'])).toBe('temperature_sensor chamber')
        expect(findChamber(['temperature_sensor chamber_top', 'heater_generic chamber_heater'])).toBe(
            'heater_generic chamber_heater'
        )
        expect(findChamber(['temperature_sensor raspberry_pi', 'chamber'])).toBeNull()
    })

    it('lists extruder, bed and chamber, a sensor without a target', () => {
        const temps = glanceTemps({
            extruder: { temperature: 250.2, target: 250 },
            heater_bed: { temperature: 99.8, target: 100 },
            'temperature_sensor chamber': { temperature: 45.1 },
            print_stats: {},
        })
        expect(temps.map((t) => t.key)).toEqual(['extruder', 'bed', 'chamber'])
        expect(temps[2]).toMatchObject({ temperature: 45.1, target: null })
    })

    it('leaves out what the printer does not have', () => {
        expect(glanceTemps({ extruder: { temperature: 20, target: 0 } }).map((t) => t.key)).toEqual(['extruder'])
    })
})

describe('lastFinishedJob', () => {
    const job = (status: string, end: number | null) => ({
        filename: `${status}-${end}`,
        status,
        start_time: 1,
        end_time: end,
        print_duration: 10,
    })

    it('picks the newest finished job by end time, not by list order', () => {
        const jobs = [job('in_progress', null), job('completed', 100), job('cancelled', 300), job('error', 200)]
        expect(lastFinishedJob(jobs)?.status).toBe('cancelled')
        expect(lastFinishedJob([])).toBeNull()
        expect(lastFinishedJob([job('in_progress', null)])).toBeNull()
    })
})

describe('shortFileName', () => {
    it('drops folders and the G-code extension only', () => {
        expect(shortFileName('parts/voron/SB_main_body_ASA.gcode')).toBe('SB_main_body_ASA')
        expect(shortFileName('cube.GCO')).toBe('cube')
        expect(shortFileName('notes.gcode.txt')).toBe('notes.gcode.txt')
        expect(shortFileName('bigcode')).toBe('bigcode')
    })
})

describe('formatRemaining', () => {
    it('reads in hours and minutes', () => {
        expect(formatRemaining(0)).toBe('--')
        expect(formatRemaining(20)).toBe('< 1 min')
        expect(formatRemaining(12 * 60)).toBe('12 min')
        expect(formatRemaining(2 * 3600 + 5 * 60 + 10)).toBe('2 h 05 min')
    })
})

describe('wakeLockAvailable', () => {
    it('needs the API and a secure context', () => {
        const withLock = { wakeLock: {} } as unknown as Navigator
        expect(wakeLockAvailable(withLock, true)).toBe(true)
        expect(wakeLockAvailable(withLock, false)).toBe(false)
        expect(wakeLockAvailable({} as Navigator, true)).toBe(false)
    })
})
