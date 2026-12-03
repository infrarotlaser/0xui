/**
 * PRINT_START status: what the start macro is doing before the first extrusion, and how far
 * into the current step it is. The steps come from the macro's own text: every
 * SET_DISPLAY_TEXT (or RESPOND, when a step has no display text) starts a step, and the
 * commands after it tell what kind of step it is. The current step is the one whose message
 * matches display_status.message, so it works for any macro that announces its steps.
 * Progress is only shown where it can be measured: a heater against its target, a sensor
 * against its minimum, a dwell against its length, gantry leveling passes from the console.
 */

export type StartStepKind = 'home' | 'bed' | 'hotend' | 'sensor' | 'dwell' | 'level' | 'mesh' | 'other'

export interface StartStep {
    /** The message as written in the macro, Jinja expressions included. */
    template: string
    kind: StartStepKind
    /** For a dwell: its length in seconds, when the macro gives a plain number. */
    dwellSeconds: number | null
    /** For a sensor wait: the sensor's printer object name. */
    sensor: string | null
    /** For a sensor wait: the minimum, when the macro gives a plain number. */
    minimum: number | null
}

/** The start macros that are looked for, in order (gcode_macro section names, lower case). */
export const START_MACROS = ['print_start', 'start_print', 'print_start_macro', 'start']

const MESSAGE = /^(SET_DISPLAY_TEXT|M117|RESPOND)\b(.*)$/i

function messageOf(command: string, rest: string): string | null {
    if (command === 'M117') return rest.trim() || null
    const m = rest.match(/MSG=(?:"([^"]*)"|'([^']*)'|(\S+))/i)
    const text = m ? (m[1] ?? m[2] ?? m[3]) : null
    return text ? text.trim() : null
}

/** Leading emoji, symbols and spaces, so "🔥 Bed: 105c" (RESPOND) and "Bed: 105c" (display) compare equal. */
export function normalizeMessage(text: string): string {
    return text
        .replace(/^[^\p{L}\p{N}{]+/u, '')
        .trim()
        .toLowerCase()
}

function kindOf(line: string): Partial<StartStep> | null {
    const cmd = line.split(/\s+/)[0].toUpperCase()
    if (cmd === 'G28' || /_HOME$|TOUCH_HOME|HOME_Z/.test(cmd)) return { kind: 'home' }
    if (cmd === 'M190') return { kind: 'bed' }
    if (cmd === 'M109') return { kind: 'hotend' }
    if (cmd === 'G4' || cmd === 'DWELL') {
        const p = line.match(/\bP(\d+(?:\.\d+)?)\b/i)
        const s = line.match(/\bS(\d+(?:\.\d+)?)\b/i)
        return { kind: 'dwell', dwellSeconds: p ? Number(p[1]) / 1000 : s ? Number(s[1]) : null }
    }
    if (cmd === 'TEMPERATURE_WAIT') {
        const sensor = line.match(/SENSOR=(?:"([^"]+)"|'([^']+)'|(\S+))/i)
        const min = line.match(/MINIMUM=(-?\d+(?:\.\d+)?)\b/i)
        return {
            kind: 'sensor',
            sensor: sensor ? (sensor[1] ?? sensor[2] ?? sensor[3]) : null,
            minimum: min ? Number(min[1]) : null,
        }
    }
    if (['QUAD_GANTRY_LEVEL', 'Z_TILT_ADJUST', 'SCREWS_TILT_CALCULATE'].includes(cmd)) return { kind: 'level' }
    if (cmd === 'BED_MESH_CALIBRATE' || cmd === 'BED_MESH_PROFILE') return { kind: 'mesh' }
    return null
}

/** Priority when a step holds several commands: what the step is mostly waiting for. */
const RANK: StartStepKind[] = ['other', 'home', 'mesh', 'level', 'hotend', 'bed', 'sensor', 'dwell']

/**
 * The macro's steps, one per announced message, in the order they appear. When the macro uses
 * SET_DISPLAY_TEXT (or M117) those define the steps and RESPOND lines are ignored; otherwise
 * RESPOND messages do. Commands before the first message form an unnamed first step (template
 * ''), kept only when it does something recognizable such as homing.
 */
export function parseStartSteps(gcode: string): StartStep[] {
    const lines = gcode
        .split('\n')
        .map((raw) => raw.replace(/;.*$/, '').trim())
        .filter((line) => line && !line.startsWith('{%') && !line.startsWith('#'))
    const hasDisplay = lines.some((line) => /^(SET_DISPLAY_TEXT|M117)\b/i.test(line))
    const newStep = (template: string): StartStep => ({
        template,
        kind: 'other',
        dwellSeconds: null,
        sensor: null,
        minimum: null,
    })
    const lead = newStep('')
    const steps: StartStep[] = []
    let current = lead
    for (const line of lines) {
        const m = line.match(MESSAGE)
        if (m) {
            const command = m[1].toUpperCase()
            if (command === 'RESPOND' && hasDisplay) continue
            const text = messageOf(command, m[2])
            if (!text) continue
            // SET_DISPLAY_TEXT and M117 (or two RESPONDs) announcing the same step back to back
            if (current.template && normalizeMessage(current.template) === normalizeMessage(text)) continue
            // the same message in both branches of an {% if %}: one step
            const again = steps.find((step) => normalizeMessage(step.template) === normalizeMessage(text))
            if (again) {
                current = again
                continue
            }
            current = newStep(text)
            steps.push(current)
            continue
        }
        const kind = kindOf(line)
        if (kind && RANK.indexOf(kind.kind as StartStepKind) > RANK.indexOf(current.kind)) Object.assign(current, kind)
    }
    if (lead.kind !== 'other') steps.unshift(lead)
    return steps
}

/** A message template as a pattern: Jinja expressions match anything. */
export function templatePattern(template: string): RegExp {
    const parts = normalizeMessage(template).split(/(\{\{.*?\}\}|\{[^{}]*\})/)
    const body = parts.map((part, i) => (i % 2 ? '.+?' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')
    return new RegExp(`^${body}$`, 'i')
}

/** The index of the step announcing `message`, or -1. */
export function currentStepIndex(steps: StartStep[], message: string | null | undefined): number {
    if (!message) return -1
    const text = normalizeMessage(message)
    return steps.findIndex((step) => templatePattern(step.template).test(text))
}

export interface LevelProgress {
    pass: number
    maxPasses: number
    range: number
    tolerance: number
}

/** The last gantry-leveling pass from Klipper's console output ("Retries: 2/10 Probed points range: ..."). */
export function levelProgress(lines: string[]): LevelProgress | null {
    for (let i = lines.length - 1; i >= 0; i--) {
        const m = lines[i].match(/Retries:\s*(\d+)\/(\d+)\s+Probed points range:\s*([\d.]+)\s+tolerance:\s*([\d.]+)/i)
        if (m) return { pass: Number(m[1]), maxPasses: Number(m[2]), range: Number(m[3]), tolerance: Number(m[4]) }
    }
    return null
}

/** How far a heater or sensor got from where the step began to its goal, 0 to 1. */
export function towards(start: number, now: number, goal: number): number {
    if (goal === start) return now >= goal ? 1 : 0
    return Math.min(1, Math.max(0, (now - start) / (goal - start)))
}

/** The number in a message like "Heatsoak: 40c", as a fallback goal for a sensor wait. */
export function numberIn(message: string | null | undefined): number | null {
    const m = message?.match(/(-?\d+(?:\.\d+)?)/)
    return m ? Number(m[1]) : null
}

/** Before the first extrusion: printing, but Klipper has counted no print time and no filament yet. */
export function isPreparing(state: string, printDuration: number, filamentUsed: number): boolean {
    return state === 'printing' && printDuration === 0 && filamentUsed === 0
}
