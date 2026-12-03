/**
 * Pure logic of the glance view: the dimming schedule, which screen to show,
 * the print-start check, the temperatures it lists and the last print.
 */

export const MINUTE_MS = 60_000

/** How long a tap or a printer event keeps the screen bright inside the night hours. */
export const WAKE_HOLD_MS = 2 * MINUTE_MS

export interface GlanceDimSettings {
    /** Dim between `from` and `to` (whole hours, local time). */
    night: boolean
    from: number
    to: number
    /** Dim after this many minutes without a print, tap or event; 0 turns it off. */
    idleMinutes: number
}

export const GLANCE_DIM_DEFAULTS: GlanceDimSettings = { night: true, from: 22, to: 7, idleMinutes: 10 }

export interface GlanceDimInput {
    now: Date
    /** Last tap or printer event (ms since epoch). */
    lastWake: number
    /** Since when the printer is not printing or paused (ms since epoch); null while it is. */
    idleSince: number | null
}

/** Whether a whole hour range covers `minutes` after midnight. Wraps past midnight; from === to is never. */
export function inNightWindow(minutes: number, from: number, to: number): boolean {
    const start = from * 60
    const end = to * 60
    if (start === end) return false
    if (start < end) return minutes >= start && minutes < end
    return minutes >= start || minutes < end
}

export function shouldDim(settings: GlanceDimSettings, input: GlanceDimInput): boolean {
    const now = input.now.getTime()
    const minutes = input.now.getHours() * 60 + input.now.getMinutes()

    if (settings.night && inNightWindow(minutes, settings.from, settings.to) && now - input.lastWake >= WAKE_HOLD_MS)
        return true

    if (settings.idleMinutes <= 0 || input.idleSince === null) return false
    return now - Math.max(input.lastWake, input.idleSince) >= settings.idleMinutes * MINUTE_MS
}

/** Reads the saved settings, falling back per field to the defaults and clamping out-of-range values. */
export function normalizeDimSettings(saved: Partial<Record<keyof GlanceDimSettings, unknown>> | null | undefined) {
    const hour = (v: unknown, fallback: number) =>
        typeof v === 'number' && Number.isFinite(v) ? Math.min(23, Math.max(0, Math.round(v))) : fallback
    const minutes = saved?.idleMinutes
    return {
        night: typeof saved?.night === 'boolean' ? saved.night : GLANCE_DIM_DEFAULTS.night,
        from: hour(saved?.from, GLANCE_DIM_DEFAULTS.from),
        to: hour(saved?.to, GLANCE_DIM_DEFAULTS.to),
        idleMinutes:
            typeof minutes === 'number' && Number.isFinite(minutes)
                ? Math.max(0, Math.round(minutes))
                : GLANCE_DIM_DEFAULTS.idleMinutes,
    } as GlanceDimSettings
}

/* ---------- print state ---------- */

export type GlancePrintState = 'printing' | 'paused' | 'complete' | 'cancelled' | 'error'

const PRINT_STATES: string[] = ['printing', 'paused', 'complete', 'cancelled', 'error']

/** The print screen while a job is loaded (until its stats are cleared), otherwise the idle screen. */
export function glanceScreen(state: string, filename: string): 'print' | 'idle' {
    return filename !== '' && PRINT_STATES.includes(state) ? 'print' : 'idle'
}

export function isActivePrint(state: string): boolean {
    return state === 'printing' || state === 'paused'
}

/** PRINT_START is still running: the job is on, but nothing has been printed or extruded yet. */
export function isPreparing(state: string, printDuration: number, filamentUsed: number): boolean {
    return state === 'printing' && !(printDuration > 0) && !(filamentUsed > 0)
}

/** Printer events that brighten a dimmed screen: a print finishing, pausing or failing. */
export function isWakeEvent(from: string, to: string): boolean {
    if (from === to) return false
    return ['paused', 'complete', 'cancelled', 'error'].includes(to)
}

/* ---------- temperatures ---------- */

export interface GlanceTemp {
    key: 'extruder' | 'bed' | 'chamber'
    name: string
    temperature: number | null
    /** null for sensors without a heater. */
    target: number | null
}

interface TempObject {
    temperature?: number
    target?: number
}

const CHAMBER_TYPES = ['heater_generic', 'temperature_fan', 'temperature_sensor']

/** The chamber object: a heater, fan or sensor whose name contains "chamber", heaters first. */
export function findChamber(objectNames: string[]): string | null {
    for (const type of CHAMBER_TYPES) {
        const match = objectNames.find((n) => n.startsWith(`${type} `) && n.slice(type.length + 1).includes('chamber'))
        if (match) return match
    }
    return null
}

function readTemp(key: GlanceTemp['key'], name: string, obj: TempObject | undefined): GlanceTemp {
    const temperature = typeof obj?.temperature === 'number' ? obj.temperature : null
    const target = typeof obj?.target === 'number' ? obj.target : null
    return { key, name, temperature, target }
}

/** Extruder, bed and chamber, each only when the printer has it. */
export function glanceTemps(printer: Record<string, unknown>): GlanceTemp[] {
    const temps: GlanceTemp[] = []
    const names = Object.keys(printer)
    if ('extruder' in printer) temps.push(readTemp('extruder', 'extruder', printer.extruder as TempObject))
    if ('heater_bed' in printer) temps.push(readTemp('bed', 'heater_bed', printer.heater_bed as TempObject))
    const chamber = findChamber(names)
    if (chamber) temps.push(readTemp('chamber', chamber, printer[chamber] as TempObject))
    return temps
}

/* ---------- history ---------- */

export interface GlanceJob {
    filename: string
    status: string
    start_time: number
    end_time: number | null
    print_duration: number
}

/** The newest finished job (by end time), skipping the one still running. */
export function lastFinishedJob<T extends GlanceJob>(jobs: T[]): T | null {
    let last: T | null = null
    for (const job of jobs) {
        if (job.status === 'in_progress' || !job.end_time) continue
        if (!last || job.end_time > (last.end_time ?? 0)) last = job
    }
    return last
}

/** A file path without folders and the G-code extension, so it reads from a distance. */
export function shortFileName(path: string): string {
    const name = path.split('/').pop() ?? path
    return name.replace(/\.(gcode|gco|g)$/i, '')
}

/** Seconds as "2 h 05 min" or "12 min", for reading from a distance. */
export function formatRemaining(seconds: number): string {
    if (!(seconds > 0)) return '--'
    const total = Math.round(seconds / 60)
    if (total < 1) return '< 1 min'
    const h = Math.floor(total / 60)
    const m = total % 60
    if (!h) return `${m} min`
    return `${h} h ${String(m).padStart(2, '0')} min`
}
