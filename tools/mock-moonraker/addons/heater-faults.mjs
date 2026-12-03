// A badly tuned hotend and a working PID_CALIBRATE, to develop the heater health warning and the
// PID calibration dialog against. With the flag on:
//
// - once the extruder is at its target it swings about ±3 °C with a 20 s period (a badly tuned PID
//   that M109 waits never get past), until it has been calibrated;
// - PID_CALIBRATE HEATER=extruder|heater_bed TARGET=<t> runs Klipper's relay test: full power up to
//   the target, off down to target - 5 (Klipper's TUNE_PID_DELTA), 12 switches, about 60-90 s for
//   the hotend here (minutes on a real printer). It ends with Klipper's result message, turns the
//   heater off and marks configfile.save_config_pending with the new values;
// - SAVE_CONFIG keeps those values across the restart; a restart without saving brings the swing back.
//
//   npm run mock -- --flags heater_faults --scenario warm
//   curl "http://127.0.0.1:7125/mock/scenario?name=oscillating"   # extruder holding 150 °C, untuned

const HEATERS = ['extruder', 'heater_bed']
const SWING = 3.0 // °C, a clearly bad tune (a ±1 °C wobble counts as normal)
const SWING_PERIOD = 20 // s
const TUNE_DELTA = 5 // Klipper's TUNE_PID_DELTA
const TUNE_SWITCHES = 12 // Klipper ends after 12 peaks

/** The values the mock config starts with (sample-printer.cfg has the bed's). */
const CONFIG_PID = {
    extruder: { kp: 26.213, ki: 1.304, kd: 131.721 },
    heater_bed: { kp: 58.437, ki: 2.347, kd: 363.769 },
}
/** What a calibration finds. */
const TUNED_PID = {
    extruder: { kp: 21.527, ki: 1.063, kd: 108.982 },
    heater_bed: { kp: 62.012, ki: 2.115, kd: 454.551 },
}
/** Relay test physics: °C/s at full power and off, and how fast the rate follows (s). */
const RELAY = {
    extruder: { heat: 3, cool: 1.2, lag: 1 },
    heater_bed: { heat: 1.5, cool: 0.8, lag: 1.5 },
}

const state = {
    objects: null, // printer.o when last seen: a new one means Klipper restarted
    saved: {}, // heater -> PID values SAVE_CONFIG wrote; they survive restarts
    pending: {}, // heater -> calibrated values waiting for SAVE_CONFIG
    tuned: new Set(), // heaters that hold their target since a calibration
    hold: {}, // heater -> { target, t }: swinging around this target for t seconds
    run: null, // the running calibration
}

const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d
const fmt = (v) => v.toFixed(3)

/** Puts the PID values into configfile (settings as numbers, config as strings). */
function patchConfig(p) {
    const cf = p.o.configfile
    const settings = { ...cf.settings }
    const config = { ...cf.config }
    for (const h of HEATERS) {
        if (!settings[h]) continue
        const v = state.saved[h] ?? CONFIG_PID[h]
        settings[h] = { ...settings[h], control: 'pid', pid_kp: v.kp, pid_ki: v.ki, pid_kd: v.kd }
        config[h] = { ...config[h], control: 'pid', pid_kp: fmt(v.kp), pid_ki: fmt(v.ki), pid_kd: fmt(v.kd) }
    }
    p.set('configfile', { settings, config })
}

/** Klipper restarted (or a scenario rebuilt the printer): only saved values remain. */
function onRebuild(p) {
    state.objects = p.o
    state.run = null
    state.hold = {}
    state.pending = {}
    state.tuned = new Set(Object.keys(state.saved))
    patchConfig(p)
}

function swing(p, dt) {
    const ex = p.o.extruder
    if (!(ex.target > 0) || state.tuned.has('extruder')) {
        delete state.hold.extruder
        return
    }
    let hold = state.hold.extruder
    if (!hold || hold.target !== ex.target) hold = state.hold.extruder = { target: ex.target, t: null }
    // starts once the built-in physics brought it to the target
    if (hold.t === null) {
        if (Math.abs(ex.temperature - ex.target) >= 0.6) return
        hold.t = 0
    }
    hold.t += dt
    const phase = (2 * Math.PI * hold.t) / SWING_PERIOD
    const temperature = ex.target + SWING * Math.sin(phase) + (Math.random() - 0.5) * 0.08
    // the PID pushes hardest a quarter period before the peak
    const power = Math.min(1, Math.max(0, ex.power + 0.18 * Math.cos(phase)))
    p.set('extruder', { temperature: round(temperature), power: round(power, 3) })
}

function relay(p, dt) {
    const r = state.run
    const physics = RELAY[r.heater]
    const setTarget = r.heating ? r.target : r.target - TUNE_DELTA
    // Klipper's ControlAutoTune: switch when the temperature crosses the current target
    if (r.heating && r.temp >= setTarget) {
        r.heating = false
        r.switches++
    } else if (!r.heating && r.temp <= setTarget) {
        r.heating = true
        r.switches++
    }
    if (!r.heating && r.switches >= TUNE_SWITCHES) return finish(p)
    const rate = r.heating ? physics.heat : -physics.cool
    r.rate += (rate - r.rate) * Math.min(1, dt / physics.lag)
    r.temp += r.rate * dt + (Math.random() - 0.5) * 0.05
    p.set(r.heater, {
        temperature: round(r.temp),
        target: r.heating ? r.target : r.target - TUNE_DELTA,
        power: r.heating ? 1 : 0,
    })
}

function finish(p) {
    const { heater } = state.run
    const v = TUNED_PID[heater]
    state.run = null
    state.pending[heater] = v
    state.tuned.add(heater)
    delete state.hold[heater]
    p.set(heater, { target: 0, power: 0 })
    p.set('idle_timeout', { state: 'Ready' })
    p.respond(
        `// PID parameters: pid_Kp=${fmt(v.kp)} pid_Ki=${fmt(v.ki)} pid_Kd=${fmt(v.kd)}\n` +
            '// The SAVE_CONFIG command will update the printer config file\n' +
            '// with these parameters and restart the printer.'
    )
    p.markSaveConfig(heater, { control: 'pid', pid_kp: fmt(v.kp), pid_ki: fmt(v.ki), pid_kd: fmt(v.kd) })
}

export default {
    flag: 'heater_faults',
    defaultOn: false,

    commands: { PID_CALIBRATE: 'Run PID calibration test' },

    gcode: {
        PID_CALIBRATE(p, { kv }) {
            if (kv.HEATER === undefined) throw new Error("Error on 'PID_CALIBRATE': missing HEATER")
            if (kv.TARGET === undefined) throw new Error("Error on 'PID_CALIBRATE': missing TARGET")
            const heater = kv.HEATER.toLowerCase()
            if (!HEATERS.includes(heater) || !p.o[heater]) throw new Error(`Unknown heater '${kv.HEATER}'`)
            const target = parseFloat(kv.TARGET)
            const s = p.o.configfile.settings[heater] ?? {}
            const min = Number(s.min_temp ?? 0)
            const max = Number(s.max_temp ?? 300)
            if (!Number.isFinite(target) || target < min || target > max)
                throw new Error(
                    `Requested temperature (${(target || 0).toFixed(1)}) out of range (${min.toFixed(1)}:${max.toFixed(1)})`
                )
            // a real Klipper is blocked while it runs; the mock answers at once, so refuse a second one
            if (state.run) throw new Error('PID_CALIBRATE is already running (mock)')
            const temp = p.o[heater].temperature
            state.run = { heater, target, heating: false, switches: 0, rate: 0, temp }
            delete state.hold[heater]
            p.set(heater, { target })
            p.set('idle_timeout', { state: 'Printing' })
        },

        // Klipper's SAVE_CONFIG, also remembering the PID values it writes
        SAVE_CONFIG(p) {
            if (['printing', 'paused'].includes(p.state)) throw new Error('SAVE_CONFIG is not allowed while printing')
            for (const h of HEATERS) {
                if (p.o.configfile.save_config_pending_items?.[h]?.pid_kp && state.pending[h])
                    state.saved[h] = state.pending[h]
            }
            p.set('configfile', { save_config_pending: false, save_config_pending_items: {} })
            p.wantsRestart = 'restart'
        },
    },

    tick(p, dt) {
        if (p.o !== state.objects) onRebuild(p)
        const hdt = dt * Math.min(p.timeScale, 4)
        if (state.run) relay(p, hdt)
        // the heater being calibrated follows the relay test, the extruder otherwise swings
        if (state.run?.heater !== 'extruder') swing(p, hdt)
    },

    scenarios: {
        oscillating: (api) => {
            const p = api.printer
            p.rebuild({})
            state.saved = {}
            onRebuild(p)
            p.set('extruder', { temperature: 150, target: 150 })
            p.set('heater_bed', { temperature: 60, target: 60 })
        },
    },
}
