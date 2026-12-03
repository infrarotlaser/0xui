// PRINT_START as a real printer runs it: a macro of SET_DISPLAY_TEXT + RESPOND + heating, soaking,
// leveling and meshing steps, run before the first extrusion. The "starting" scenario starts a print
// and walks through the steps in real time (bed and hotend heat at the mock's rate), so the UI's
// print-start status can be developed against it.
//
//   curl "http://127.0.0.1:7125/mock/scenario?name=starting"

const MACRO = `{% set target_bed = params.BED|default(105)|int %}
{% set target_extruder = params.EXTRUDER|default(260)|int %}
{% set target_chamber = params.CHAMBER|default(40)|int %}
SET_DISPLAY_TEXT MSG="Homing"
RESPOND MSG="Homing"
G28
SET_DISPLAY_TEXT MSG="Bed: {target_bed}c"
RESPOND MSG="Bed: {target_bed}c"
M190 S{target_bed}
SET_DISPLAY_TEXT MSG="Heatsoak: {target_chamber}c"
RESPOND MSG="Heatsoak: {target_chamber}c"
TEMPERATURE_WAIT SENSOR="temperature_sensor chamber" MINIMUM={target_chamber}
SET_DISPLAY_TEXT MSG="Hotend: 150c"
RESPOND MSG="Hotend: 150c"
M109 S150
SET_DISPLAY_TEXT MSG="Leveling"
RESPOND MSG="Leveling"
QUAD_GANTRY_LEVEL
G28 Z
SET_DISPLAY_TEXT MSG="Bed mesh"
RESPOND MSG="Bed mesh"
BED_MESH_CALIBRATE ADAPTIVE=1
SET_DISPLAY_TEXT MSG="Hotend: {target_extruder}c"
RESPOND MSG="Hotend: {target_extruder}c"
M109 S{target_extruder}
SET_DISPLAY_TEXT MSG="Printer goes brr"
RESPOND MSG="Printer goes brr"`

const BED = 105
const HOTEND = 260
const CHAMBER = 40

/** The steps as the macro runs them; `done(p, t)` gets the printer and the seconds since the step began. */
const STEPS = [
    {
        msg: 'Homing',
        enter: (p) => p.set('toolhead', { homed_axes: '' }),
        done: (_p, t) => t > 6,
        exit: (p) => p.set('toolhead', { homed_axes: 'xyz' }),
    },
    {
        msg: `Bed: ${BED}c`,
        enter: (p) => p.set('heater_bed', { target: BED }),
        done: (p) => p.o.heater_bed.temperature >= BED - 0.4,
    },
    {
        msg: `Heatsoak: ${CHAMBER}c`,
        // a real chamber takes many minutes; this one warms a little faster so the step can be watched
        tick: (p, dt) => {
            const ch = p.o['temperature_sensor chamber']
            p.set('temperature_sensor chamber', { temperature: Math.round((ch.temperature + 0.12 * dt) * 100) / 100 })
        },
        done: (p) => p.o['temperature_sensor chamber'].temperature >= CHAMBER,
    },
    {
        msg: 'Hotend: 150c',
        enter: (p) => p.set('extruder', { target: 150 }),
        done: (p) => Math.abs(p.o.extruder.temperature - 150) < 1,
    },
    {
        msg: 'Leveling',
        enter: (p) => p.set('quad_gantry_level', { applied: false }),
        tick: (p, _dt, s) => {
            const retry = Math.floor(s.t / 3)
            if (retry > (s.retry ?? -1) && retry < 4) {
                s.retry = retry
                const range = [0.412, 0.0613, 0.0121, 0.0049][retry]
                p.respond(`// Retries: ${retry}/10 Probed points range: ${range.toFixed(6)} tolerance: 0.007500`)
            }
        },
        done: (_p, t) => t > 12,
        exit: (p) => p.set('quad_gantry_level', { applied: true }),
    },
    { msg: null, done: (_p, t) => t > 4 }, // G28 Z after the leveling, no message of its own
    {
        msg: 'Bed mesh',
        enter: (p) => p.set('bed_mesh', { profile_name: '' }),
        done: (_p, t) => t > 10,
        exit: (p) => {
            p.set('bed_mesh', { profile_name: 'default' })
            p.respond('// Mesh Bed Leveling Complete')
        },
    },
    {
        msg: `Hotend: ${HOTEND}c`,
        enter: (p) => p.set('extruder', { target: HOTEND }),
        done: (p) => p.o.extruder.temperature >= HOTEND - 0.5,
    },
    { msg: 'Printer goes brr', done: (_p, t) => t > 2 },
]

let run = null

function enter(p, index) {
    const step = STEPS[index]
    run = { index, t: 0, job: p.job }
    if (step.msg) {
        p.set('display_status', { message: step.msg })
        p.respond(`echo: ${step.msg}`)
    }
    step.enter?.(p)
}

export default {
    flag: 'print_start',
    defaultOn: true,

    settings: () => ({
        'gcode_macro print_start': { gcode: MACRO, description: 'Heat, home, level and mesh before a print' },
    }),

    tick(p, dt) {
        if (!run) return
        // stop when the print ended or another one (another scenario) took its place
        if (!p.job || p.state !== 'printing' || p.job !== run.job) {
            run = null
            return
        }
        const step = STEPS[run.index]
        run.t += dt
        step.tick?.(p, dt, run)
        if (!step.done(p, run.t)) return
        step.exit?.(p)
        if (run.index + 1 < STEPS.length) return enter(p, run.index + 1)
        run = null
        p.job.hold = false
        p.set('display_status', { message: null })
    },

    scenarios: {
        starting: (api) => {
            const p = api.printer
            p.rebuild({})
            p.set('heater_bed', { temperature: 92, target: 0 })
            p.set('extruder', { temperature: 38, target: 0 })
            p.set('temperature_sensor chamber', { temperature: 37.5 })
            api.startPrint('SB_main_body_ASA.gcode')
            // start() sets the first-layer targets; the macro sets them step by step instead
            p.set('heater_bed', { target: 0 })
            p.set('extruder', { target: 0 })
            p.job.hold = true
            enter(p, 0)
        },
    },
}
