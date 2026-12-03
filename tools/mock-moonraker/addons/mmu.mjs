// Happy Hare MMU as a real ERCF v2 runs it: one unit with 8 gates (a few empty, one unknown), gate 3 loaded
// to the nozzle, a tool-to-gate map with one remap, endless spool groups, gate/extruder/toolhead sensors, an
// encoder, a sync-feedback buffer with flowguard, a climate sensor and LEDs. The commands the UI sends
// (MMU_LOAD, MMU_UNLOAD, MMU_SELECT, MMU_CHANGE_TOOL / Tx, MMU_GATE_MAP, MMU_TTG_MAP, MMU_HOME, MMU_RECOVER,
// MMU_LED, MMU_SERVO, ...) change the state over time like the real thing (a load takes ~10 s, the filament
// position moves) and answer with console lines. Commands sent while one runs wait their turn, like Klipper.
//
//   node tools/mock-moonraker/server.mjs --flags mmu
//   curl "http://127.0.0.1:7125/mock/scenario?name=mmu-printing"   # a 4-colour print with tool changes
//
// Scenarios: mmu-printing, mmu-locked (paused, MMU locked with an error), mmu-bypass, mmu-disabled,
// mmu-rotary (rotary selector, grip/release), mmu-toolchange (a tool change running while idle).

import fs from 'node:fs'
import path from 'node:path'

const NUM_GATES = 8

// Gate park position (0) to the encoder, through the bowden, into the extruder, to the nozzle (mm)
const POS = { ENCODER: 32, BOWDEN_END: 682, EXTRUDER: 704, TOOLHEAD: 731, NOZZLE: 786 }

// Filament positions and actions (Happy Hare's constants, as src/components/mixins/mmu.ts reads them)
const FP = { UNKNOWN: -1, UNLOADED: 0, HOMED_GATE: 1, START_BOWDEN: 2, IN_BOWDEN: 3, END_BOWDEN: 4 }
Object.assign(FP, { HOMED_ENTRY: 5, HOMED_EXTRUDER: 6, EXTRUDER_ENTRY: 7, HOMED_TS: 8, IN_EXTRUDER: 9, LOADED: 10 })
const BYPASS = -2
const UNKNOWN = -1

/** The gates as the user mapped them: name, material, colour (hex or W3C name), temperature, status, spool (none: Spoolman support is off). */
const GATES = [
    { name: 'PolyLite PLA', material: 'PLA', color: '222222', temp: 210, status: 1, spool: -1 },
    { name: 'PolyLite PLA', material: 'PLA', color: 'F2F2F0', temp: 210, status: 1, spool: -1 },
    { name: 'Prusament PETG', material: 'PETG', color: 'E8590C', temp: 240, status: 2, spool: -1 },
    { name: 'Polymaker ASA', material: 'ASA', color: 'E5484D', temp: 260, status: 1, spool: -1 },
    // empty: ran out, endless spool continues on gate 0 (same group)
    { name: 'PolyLite PLA', material: 'PLA', color: '222222', temp: 210, status: 0, spool: -1 },
    { name: 'Sunlu Silk PLA', material: 'PLA', color: '3D8BFD', temp: 215, status: 1, spool: -1 },
    // filament inserted while the MMU was off, not checked yet
    { name: '', material: '', color: '', temp: 0, status: -1, spool: -1 },
    { name: 'Polymaker ASA', material: 'ASA', color: 'E5484D', temp: 260, status: 1, spool: -1 },
]
const DEFAULT_TTG = [0, 1, 2, 3, 0, 5, 6, 7] // T4's gate is empty, so T4 was remapped to gate 0
const DEFAULT_GROUPS = [0, 1, 2, 3, 0, 5, 6, 3] // gates 0+4 and 3+7 back each other up
const LOADED_GATE = 3

const hexToRgb = (hex) => {
    const m = /^#?([0-9a-f]{6})/i.exec(hex ?? '')
    if (!m) return [0, 0, 0]
    return [0, 2, 4].map((i) => Math.round((parseInt(m[1].slice(i, i + 2), 16) / 255) * 1000) / 1000)
}
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d
const toolName = (t) => (t === BYPASS ? 'Bypass' : t === UNKNOWN ? 'T?' : `T${t}`)
const gateName = (g) => (g === BYPASS ? 'Bypass' : g === UNKNOWN ? '?' : `${g}`)

/** A multi-colour job for the TTG dialog, the start-print section and tool changes during a print. */
const MC_FILE = 'mmu_cube_4color_PLA.gcode'
const MC_TOOLS = [0, 1, 2, 5]
const MC_META = {
    layer_count: 150,
    object_height: 30,
    estimated_time: 3 * 3600 + 12 * 60,
    nozzle_diameter: 0.4,
    layer_height: 0.2,
    first_layer_height: 0.2,
    first_layer_extr_temp: 215,
    first_layer_bed_temp: 60,
    chamber_temp: 0,
    slicer: 'OrcaSlicer',
    slicer_version: '2.2.0',
    // the slicer asked for orange PLA in T2; gate 2 holds PETG, so the TTG dialog warns about it
    filament_name:
        'PolyLite PLA;PolyLite PLA;Generic PLA;Generic PLA;Generic PLA;Sunlu Silk PLA;Generic PLA;Generic PLA',
    filament_type: 'PLA;PLA;PLA;PLA;PLA;PLA;PLA;PLA',
    filament_colors: ['#222222', '#F2F2F0', '#F08C00', '#FFFFFF', '#FFFFFF', '#3D8BFD', '#FFFFFF', '#FFFFFF'],
    extruder_colors: [],
    filament_temps: [210, 210, 215, 210, 210, 215, 210, 210],
    filament_weights: [21.4, 9.8, 3.1, 0, 0, 6.6, 0, 0],
    referenced_tools: MC_TOOLS,
    filament_total: 13600,
    filament_weight_total: 40.9,
    mmu_print: 1,
}

/* ---------- printer objects ---------- */

function mmuObject() {
    const gate = LOADED_GATE
    return {
        enabled: true,
        num_gates: NUM_GATES,
        is_homed: true,
        is_locked: false,
        is_paused: false,
        is_in_print: false,
        print_state: 'ready',
        unit: 0,
        tool: gate,
        gate,
        active_filament: {
            filament_name: GATES[gate].name,
            material: GATES[gate].material,
            color: GATES[gate].color,
            spool_id: GATES[gate].spool,
            temperature: GATES[gate].temp,
        },
        num_toolchanges: 0,
        last_tool: UNKNOWN,
        next_tool: UNKNOWN,
        toolchange_purge_volume: 0,
        last_toolchange: '',
        runout: false,
        operation: '',
        filament: 'Loaded',
        filament_position: POS.NOZZLE,
        filament_pos: FP.LOADED,
        filament_direction: 1,
        pending_spool_id: -1,
        ttg_map: [...DEFAULT_TTG],
        endless_spool_groups: [...DEFAULT_GROUPS],
        gate_status: GATES.map((g) => g.status),
        gate_filament_name: GATES.map((g) => g.name),
        gate_material: GATES.map((g) => g.material),
        gate_color: GATES.map((g) => g.color),
        gate_temperature: GATES.map((g) => g.temp),
        gate_spool_id: GATES.map((g) => g.spool),
        gate_speed_override: GATES.map((_, i) => (i === 2 ? 80 : 100)),
        gate_color_rgb: GATES.map((g) => hexToRgb(g.color)),
        slicer_color_rgb: GATES.map(() => [0, 0, 0]),
        tool_extrusion_multipliers: GATES.map(() => 1),
        tool_speed_multipliers: GATES.map(() => 1),
        slicer_tool_map: emptyToolMap(),
        action: 'Idle',
        has_bypass: true,
        sync_drive: false,
        sync_feedback_bias_modelled: 0,
        sync_feedback_bias_raw: 0,
        sync_feedback_enabled: true,
        sync_feedback_state: 'neutral',
        sync_feedback_flow_rate: 100,
        flowguard: {
            trigger: '',
            reason: '',
            level: 0,
            max_clog: 0.08,
            max_tangle: 0.05,
            active: false,
            enabled: true,
        },
        clog_detection: 2,
        clog_detection_enabled: 2,
        endless_spool: 1,
        endless_spool_enabled: 1,
        print_start_detection: 1,
        reason_for_pause: '',
        extruder_filament_remaining: -1,
        spoolman_support: 'off',
        bowden_progress: -1,
        espooler_active: '',
        sensors: {
            mmu_pre_gate: true,
            mmu_gate: true,
            extruder: true,
            toolhead: true,
            filament_compression: false,
            filament_tension: false,
        },
        servo: 'Up',
        encoder: {
            enabled: true,
            encoder_pos: 9421.6,
            flow_rate: 100,
            detection_mode: 2, // automatic
            desired_headroom: 8,
            detection_length: 15.2,
            headroom: 15.2,
            min_headroom: 11.4,
        },
    }
}

const emptyToolMap = () => ({
    tools: {},
    referenced_tools: [],
    initial_tool: null,
    purge_volumes: [],
    total_toolchanges: null,
    skip_automap: false,
})

function objects() {
    return {
        mmu: mmuObject(),
        mmu_machine: {
            num_units: 1,
            unit_0: {
                name: 'ERCF',
                vendor: 'ERCF',
                version: '2.5',
                num_gates: NUM_GATES,
                first_gate: 0,
                selector_type: 'LinearSelector',
                variable_rotation_distances: true,
                variable_bowden_lengths: false,
                require_bowden_move: true,
                filament_always_gripped: false,
                can_crossload: false,
                has_bypass: true,
                multi_gear: false,
                environment_sensor: 'temperature_sensor ercf_env',
            },
        },
        'mmu_leds unit0': {
            enabled: true,
            animation: true,
            entry_effect: 'off',
            exit_effect: 'gate_status',
            status_effect: 'filament_color',
            logo_effect: '',
        },
        'gcode_macro _MMU_SOFTWARE_VARS': {
            automap_strategy: 'filament_name',
            eject_tool: '',
            eject_tool_on_cancel: false,
            user_post_load_extension: '',
            user_post_unload_extension: '',
        },
        'temperature_sensor ercf_env': { temperature: 24.6, measured_min_temp: 21.9, measured_max_temp: 27.3 },
        'bme280 ercf_env': { temperature: 24.6, humidity: 38.2, pressure: 1003.4 },
    }
}

function settings() {
    return {
        mmu_machine: {
            num_gates: NUM_GATES,
            mmu_vendor: 'ERCF',
            mmu_version: '2.5',
            selector_type: 'LinearSelector',
            has_bypass: 1,
            environment_sensor: 'temperature_sensor ercf_env',
        },
        mmu: {
            happy_hare_version: 3.3,
            gate_homing_endstop: 'encoder',
            extruder_homing_endstop: 'none',
            toolhead_homing_max: 40,
            sync_to_extruder: 1,
            sync_form_tip: 1,
            sync_feedback_enabled: 1,
            t_macro_color: 'slicer',
            spoolman_support: 'off',
            endless_spool_enabled: 1,
            endless_spool_groups: DEFAULT_GROUPS,
            gate_load_retries: 2,
            form_tip_macro: '_MMU_FORM_TIP',
            purge_macro: '',
            log_level: 1,
            console_gate_stat: 'emoticon',
        },
        'mmu_servo selector_servo': { pin: 'mmu:MMU_SERVO', maximum_servo_angle: 180, servo_up_angle: 140 },
        'mmu_encoder mmu_encoder': { encoder_pin: '^mmu:MMU_ENCODER', encoder_resolution: 1.358 },
        mmu_sensors: {
            pre_gate_switch_pin_0: '^mmu:MMU_PRE_GATE_0',
            gate_switch_pin: '^mmu:MMU_GATE',
            extruder_switch_pin: '^EBBCan:PB3',
            toolhead_switch_pin: '^EBBCan:PB4',
            sync_feedback_tension_pin: '^mmu:MMU_TENSION',
            sync_feedback_compression_pin: '^mmu:MMU_COMPRESSION',
        },
        'mmu_leds unit0': {
            exit_leds: 'neopixel:mmu_leds (1-8)',
            entry_leds: 'neopixel:mmu_leds (10-17)',
            status_leds: 'neopixel:mmu_leds (9)',
            frame_rate: 24,
            enabled: true,
            animation: true,
            exit_effect: 'gate_status',
            entry_effect: 'off',
            status_effect: 'filament_color',
        },
        'temperature_sensor ercf_env': { sensor_type: 'BME280', i2c_address: 118 },
        'gcode_macro _mmu_software_vars': {
            gcode: '',
            description: 'Happy Hare optional configuration for software/slicer setup',
            variable_automap_strategy: "'filament_name'",
            variable_eject_tool: "''",
            variable_eject_tool_on_cancel: 'False',
        },
    }
}

const HELP = {
    MMU: 'Enable/Disable functionality and reset state',
    MMU_STATUS: 'Complete dump of current MMU state and important configuration',
    MMU_LOAD: 'Loads filament on current tool/gate or optionally loads just the extruder for bypass or recovery usage',
    MMU_UNLOAD: 'Unloads filament and parks it at the gate or optionally unloads just the extruder (EXTRUDER_ONLY=1)',
    MMU_SELECT: 'Select the specified logical tool (following TTG map) or physical gate',
    MMU_CHANGE_TOOL: 'Perform a tool swap (called from Tx command)',
    MMU_PRELOAD: 'Preloads filament at specified or current gate',
    MMU_EJECT: 'Alias for MMU_UNLOAD if filament is loaded but will fully eject filament from MMU if not',
    MMU_CHECK_GATE: 'Automatically inspects gate(s), parks filament and marks availability',
    MMU_CHECK_GATES: 'Automatically inspects all gates, parks filament and marks availability',
    MMU_RECOVER: 'Recover the filament location and set MMU state after manual intervention/movement',
    MMU_UNLOCK: 'Wakeup the MMU prior to resume to restore temperatures and timeouts',
    MMU_HOME: 'Home the MMU selector',
    MMU_GRIP: 'Grip filament in current gate',
    MMU_RELEASE: 'Ungrip filament in current gate',
    MMU_SERVO: 'Move MMU servo to position specified position or angle',
    MMU_MOTORS_ON: 'Turn on all MMU motors and servos',
    MMU_MOTORS_OFF: 'Turn off all MMU motors and servos',
    MMU_SYNC_GEAR_MOTOR: 'Sync the MMU gear motor to the extruder stepper',
    MMU_GATE_MAP: 'Display or define the type and color of filaments on each gate',
    MMU_TTG_MAP: 'Aliases/remaps the logical tool to a gate',
    MMU_REMAP_TTG: 'Display or remap a tool to a specific gate and set gate availability',
    MMU_ENDLESS_SPOOL: 'Diplay or Manage EndlessSpool functionality and groups',
    MMU_SLICER_TOOL_MAP: 'Display or define the tools used in print as specified by slicer',
    MMU_STATS: 'Dump and optionally reset the MMU statistics',
    MMU_SPOOLMAN: 'Manage spoolman integration',
    MMU_LED: 'Manage mode of operation of optional MMU LEDs',
    MMU_TEST_CONFIG: 'Runtime adjustment of MMU configuration for testing or in-print tweaking purposes',
}
for (let t = 0; t < NUM_GATES; t++) HELP[`T${t}`] = `Change to tool T${t}`

/* ---------- running state (kept on the printer; a rebuild starts fresh) ---------- */

function st(p) {
    if (!p._mmu || p._mmu.obj !== p.o.mmu)
        p._mmu = { obj: p.o.mmu, op: null, queue: [], clock: 0, lastPrint: null, nextChange: null, held: false }
    return p._mmu
}

const mmu = (p) => p.o.mmu
const setMmu = (p, patch) => p.set('mmu', patch)
const setSensors = (p, patch) => setMmu(p, { sensors: { ...mmu(p).sensors, ...patch } })
const info = (p, line) => p.respond(`// ${line}`)
const isLoaded = (p) => mmu(p).filament_pos === FP.LOADED

/** Sets the filament position, and the encoder counts what moved past it. */
function moveTo(p, position) {
    const m = mmu(p)
    const delta = position - m.filament_position
    const patch = { filament_position: round(position), filament_direction: delta >= 0 ? 1 : -1 }
    if (m.encoder?.enabled && position > POS.ENCODER - 6)
        patch.encoder = { ...m.encoder, encoder_pos: round(m.encoder.encoder_pos + Math.abs(delta)) }
    setMmu(p, patch)
}

const lerp = (a, b, f) => a + (b - a) * f
const gateFilament = (p, g) => {
    const m = mmu(p)
    return {
        filament_name: m.gate_filament_name[g] ?? '',
        material: m.gate_material[g] ?? '',
        color: m.gate_color[g] ?? '',
        spool_id: m.gate_spool_id[g] ?? -1,
        temperature: m.gate_temperature[g] ?? 0,
    }
}

/* ---------- the steps of a load, unload, selection ---------- */

/** HH heats the extruder before it moves filament through it. */
function heatStep(p) {
    return {
        action: 'Heating',
        max: 4,
        skip: () => p.o.extruder.can_extrude,
        enter: () => {
            const m = mmu(p)
            const temp = m.gate >= 0 ? m.gate_temperature[m.gate] || 220 : 220
            if (p.o.extruder.target < 170) p.set('extruder', { target: temp })
            info(p, `MMU: Heating extruder to ${temp}°C`)
        },
        until: () => p.o.extruder.can_extrude,
    }
}

function loadSteps(p, { extruderOnly = false } = {}) {
    const steps = []
    if (!extruderOnly) {
        steps.push(
            {
                action: 'Loading',
                max: 1.4,
                enter: () => {
                    setMmu(p, { servo: 'Down', filament: 'Unknown', filament_pos: FP.HOMED_GATE })
                    info(p, `MMU: Loading gate ${gateName(mmu(p).gate)}...`)
                },
                update: (f) => moveTo(p, lerp(0, POS.ENCODER, f)),
                exit: () => {
                    setMmu(p, { filament_pos: FP.START_BOWDEN })
                    setSensors(p, { mmu_gate: true })
                },
            },
            {
                action: 'Loading',
                max: 4.5,
                enter: () => setMmu(p, { filament_pos: FP.IN_BOWDEN, bowden_progress: 0 }),
                update: (f) => {
                    moveTo(p, lerp(POS.ENCODER, POS.BOWDEN_END, f))
                    setMmu(p, { bowden_progress: Math.round(f * 100) })
                },
                exit: () => setMmu(p, { filament_pos: FP.END_BOWDEN, bowden_progress: -1 }),
            }
        )
    }
    steps.push(heatStep(p), {
        action: 'Loading Ext',
        max: 1.2,
        enter: () => extruderOnly && setMmu(p, { filament_position: POS.BOWDEN_END - 20, filament: 'Unknown' }),
        update: (f) => moveTo(p, lerp(POS.BOWDEN_END - (extruderOnly ? 20 : 0), POS.EXTRUDER, f)),
        exit: () => {
            setMmu(p, { filament_pos: FP.EXTRUDER_ENTRY })
            setSensors(p, { extruder: true })
        },
    })
    steps.push(
        {
            action: 'Loading Ext',
            max: 1,
            update: (f) => moveTo(p, lerp(POS.EXTRUDER, POS.TOOLHEAD, f)),
            exit: () => {
                setMmu(p, { filament_pos: FP.HOMED_TS })
                setSensors(p, { toolhead: true })
            },
        },
        {
            action: 'Loading Ext',
            max: 1.4,
            enter: () => setMmu(p, { filament_pos: FP.IN_EXTRUDER }),
            update: (f) => moveTo(p, lerp(POS.TOOLHEAD, POS.NOZZLE, f)),
            exit: () => {
                const m = mmu(p)
                const sync = !extruderOnly && m.gate !== BYPASS
                setMmu(p, {
                    filament_pos: FP.LOADED,
                    filament: 'Loaded',
                    sync_drive: sync,
                    servo: sync ? 'Down' : 'Up',
                    active_filament: m.gate >= 0 ? gateFilament(p, m.gate) : m.active_filament,
                })
                info(p, `MMU: ${toolName(m.tool)} loaded (${round(m.filament_position)} mm)`)
            },
        },
        {
            action: 'Purging',
            max: 2.5,
            skip: () => extruderOnly || !p.o.extruder.can_extrude || p.state !== 'printing',
        }
    )
    return steps
}

function unloadSteps(p, { extruderOnly = false } = {}) {
    const from = () => mmu(p).filament_position
    let start = POS.NOZZLE
    const steps = [
        heatStep(p),
        {
            action: 'Forming Tip',
            max: 2.5,
            enter: () => {
                start = from()
                info(p, `MMU: Unloading ${toolName(mmu(p).tool)}...`)
                setMmu(p, { sync_drive: false })
            },
            update: (f) => moveTo(p, start - Math.sin(f * Math.PI) * 6),
        },
        {
            action: 'Unloading Ext',
            max: 1.2,
            enter: () => setMmu(p, { filament_pos: FP.IN_EXTRUDER, filament: 'Unknown', servo: 'Down' }),
            update: (f) => moveTo(p, lerp(start, POS.TOOLHEAD, f)),
            exit: () => {
                setMmu(p, { filament_pos: FP.HOMED_TS })
                setSensors(p, { toolhead: false })
            },
        },
        {
            action: 'Unloading Ext',
            max: 1,
            update: (f) => moveTo(p, lerp(POS.TOOLHEAD, POS.EXTRUDER, f)),
            exit: () => setMmu(p, { filament_pos: FP.EXTRUDER_ENTRY }),
        },
    ]
    if (extruderOnly) {
        steps.push({
            action: 'Unloading Ext',
            max: 0.8,
            update: (f) => moveTo(p, lerp(POS.EXTRUDER, POS.BOWDEN_END - 20, f)),
            exit: () => {
                setMmu(p, { filament_pos: FP.END_BOWDEN, servo: 'Up' })
                setSensors(p, { extruder: false })
                info(p, 'MMU: Extruder unloaded')
            },
        })
        return steps
    }
    steps.push(
        {
            action: 'Unloading',
            max: 0.6,
            update: (f) => moveTo(p, lerp(POS.EXTRUDER, POS.BOWDEN_END, f)),
            exit: () => {
                setMmu(p, { filament_pos: FP.END_BOWDEN })
                setSensors(p, { extruder: false })
            },
        },
        {
            action: 'Unloading',
            max: 4,
            enter: () => setMmu(p, { filament_pos: FP.IN_BOWDEN, bowden_progress: 100 }),
            update: (f) => {
                moveTo(p, lerp(POS.BOWDEN_END, POS.ENCODER, f))
                setMmu(p, { bowden_progress: Math.round((1 - f) * 100) })
            },
            exit: () => setMmu(p, { filament_pos: FP.START_BOWDEN, bowden_progress: -1 }),
        },
        {
            action: 'Unloading',
            max: 1.2,
            update: (f) => moveTo(p, lerp(POS.ENCODER, 0, f)),
            exit: () => {
                setMmu(p, { filament_pos: FP.UNLOADED, filament: 'Unloaded', servo: 'Up', filament_position: 0 })
                setSensors(p, { mmu_gate: false })
                info(p, `MMU: Filament parked in gate ${gateName(mmu(p).gate)}`)
            },
        }
    )
    return steps
}

function selectStep(p, gate, tool) {
    return {
        action: 'Selecting',
        max: gate === mmu(p).gate ? 0 : 1.2,
        enter: () => setMmu(p, { servo: 'Up' }),
        exit: () => {
            const m = mmu(p)
            const t = tool ?? (gate === BYPASS ? BYPASS : m.ttg_map.indexOf(gate))
            setMmu(p, { gate, tool: t, active_filament: gate >= 0 ? gateFilament(p, gate) : m.active_filament })
            setSensors(p, { mmu_pre_gate: gate >= 0 && m.gate_status[gate] !== 0 })
            info(p, gate === BYPASS ? 'MMU: Bypass selected' : `MMU: Gate ${gate} selected (${toolName(t)})`)
        },
    }
}

/** Queues work like Klipper's G-code queue: one operation runs, the rest wait. */
function startOp(p, name, steps, done) {
    const s = st(p)
    s.op = { name, steps, i: 0, t: 0, entered: false, done }
    setMmu(p, { operation: name })
}

function runOp(p, dt) {
    const s = st(p)
    let op = s.op
    // run steps whose time is up (or that are skipped) within the same tick, up to a limit
    for (let guard = 0; op && guard < 8; guard++) {
        const step = op.steps[op.i]
        if (!op.entered) {
            if (step.skip?.()) {
                op.i++
            } else {
                op.entered = true
                op.t = 0
                if (step.action && mmu(p).action !== step.action) setMmu(p, { action: step.action })
                step.enter?.()
            }
        } else {
            op.t += dt
            dt = 0
            const f = step.max ? Math.min(1, op.t / step.max) : 1
            step.update?.(f)
            const finished = step.until ? step.until() || op.t >= step.max : f >= 1
            if (!finished) return
            step.exit?.()
            op.i++
            op.entered = false
        }
        if (op.i >= op.steps.length) {
            s.op = null
            setMmu(p, { action: 'Idle', operation: '' })
            op.done?.()
            const next = s.queue.shift()
            if (next) runQueued(p, next)
            op = s.op
        }
    }
}

function runQueued(p, line) {
    try {
        p.runLine(line)
    } catch (e) {
        p.respond(`!! ${e.message}`)
    }
}

/* ---------- commands ---------- */

const flag = (v) => v !== undefined && v !== '0' && String(v).toLowerCase() !== 'false'

function needEnabled(p) {
    if (!mmu(p).enabled) throw new Error('MMU is disabled. Please use MMU ENABLE=1 to use')
}
function needHomed(p) {
    if (!mmu(p).is_homed) throw new Error('MMU is not homed')
}
function parseGate(p, kv) {
    if (kv.GATE === undefined) return mmu(p).gate
    const g = parseInt(kv.GATE)
    if (isNaN(g) || g < -2 || g >= NUM_GATES) throw new Error(`Invalid gate ${kv.GATE}`)
    return g
}
function parseTool(kv) {
    const t = parseInt(kv.TOOL)
    if (isNaN(t) || t < -2 || t >= NUM_GATES) throw new Error(`Invalid tool ${kv.TOOL}`)
    return t
}

/** Wraps a handler: a running operation makes the line wait in the queue. */
const queued = (fn) => (p, ctx) => {
    const s = st(p)
    if (s.op) {
        s.queue.push(ctx.line)
        return
    }
    needEnabled(p)
    return fn(p, ctx)
}

function changeTool(p, tool, gate = null) {
    const m = mmu(p)
    const target = gate ?? m.ttg_map[tool]
    if (target === undefined || target === UNKNOWN) throw new Error(`Tool T${tool} is not mapped to a gate`)
    const newTool = gate !== null ? m.ttg_map.indexOf(gate) : tool
    if (target === m.gate && isLoaded(p)) {
        info(p, `MMU: Tool ${toolName(newTool)} is already loaded`)
        return
    }
    if (target >= 0 && m.gate_status[target] === 0) throw new Error(`Gate ${target} is empty`)
    const from = m.tool
    setMmu(p, { last_tool: from, next_tool: newTool })
    info(p, `MMU: Tool change ${toolName(from)} > ${toolName(newTool)}`)
    const steps = [
        ...(m.filament_pos !== FP.UNLOADED ? unloadSteps(p) : []),
        selectStep(p, target, newTool),
        ...loadSteps(p),
    ]
    startOp(p, 'Tool change', steps, () => {
        const n = mmu(p)
        setMmu(p, {
            num_toolchanges: n.num_toolchanges + 1,
            last_toolchange: `${toolName(from)} > ${toolName(newTool)}`,
            next_tool: UNKNOWN,
        })
    })
}

function gateMapTable(p) {
    const m = mmu(p)
    const status = { [-1]: '?', 0: 'Empty', 1: 'Available', 2: 'Buffered' }
    const rows = m.gate_status.map((s, g) => {
        const tools = m.ttg_map.flatMap((gate, t) => (gate === g ? [`T${t}`] : [])).join(',') || '-'
        const name = m.gate_filament_name[g] || 'Unknown'
        const spool = m.gate_spool_id[g] > 0 ? ` [SpoolID: ${m.gate_spool_id[g]}]` : ''
        return `Gate ${g}: ${tools} > ${status[s]}, ${m.gate_material[g] || '?'}, Color: ${m.gate_color[g] || '?'}, "${name}", Temp: ${m.gate_temperature[g] || '?'}°C, Speed: ${m.gate_speed_override[g]}%${spool}`
    })
    return ['MMU Gates / Filaments:', ...rows].join('\n')
}

function ttgTable(p) {
    const m = mmu(p)
    const groups = m.endless_spool_groups
    const rows = m.ttg_map.map((g, t) => {
        const es = groups
            .map((grp, i) => (grp === groups[g] && i !== g ? i : null))
            .filter((i) => i !== null)
            .join(',')
        return `T${t} > Gate ${g}${es ? ` (ES: ${es})` : ''}`
    })
    return ['TTG Map:', ...rows].join('\n')
}

const gcode = {
    MMU(p, { kv }) {
        if (kv.ENABLE !== undefined) {
            const enabled = flag(kv.ENABLE)
            setMmu(p, { enabled })
            return info(p, enabled ? 'MMU enabled and reset' : 'MMU disabled')
        }
        const m = mmu(p)
        info(p, `Happy Hare v3.3 running ERCF v2.5 with ${NUM_GATES} gates (${m.enabled ? 'ENABLED' : 'DISABLED'})`)
    },
    MMU_STATUS(p) {
        const m = mmu(p)
        p.respond(
            [
                `// Happy Hare v3.3 running ERCF v2.5 with ${NUM_GATES} gates`,
                `// Selector is ${m.is_homed ? 'HOMED' : 'NOT HOMED'}, servo ${m.servo}, gear ${m.sync_drive ? 'synced to extruder' : 'not synced'}`,
                `// ${toolName(m.tool)} on gate ${gateName(m.gate)}, filament ${m.filament.toUpperCase()} (${m.filament_position} mm)`,
                `// Print state: ${m.print_state}`,
            ].join('\n')
        )
    },
    MMU_LOAD: queued((p, { kv }) => {
        const m = mmu(p)
        const extruderOnly = flag(kv.EXTRUDER_ONLY) || m.gate === BYPASS
        if (!extruderOnly) {
            needHomed(p)
            if (m.filament_pos !== FP.UNLOADED) throw new Error('Filament is not unloaded. Unload first')
            if (m.gate >= 0 && m.gate_status[m.gate] === 0) throw new Error(`Gate ${m.gate} is empty`)
        } else if (m.filament_pos === FP.LOADED) throw new Error('Filament is already loaded in the extruder')
        startOp(p, 'Loading', loadSteps(p, { extruderOnly }))
    }),
    MMU_UNLOAD: queued((p, { kv }) => {
        const m = mmu(p)
        const extruderOnly = flag(kv.EXTRUDER_ONLY) || m.gate === BYPASS
        if (m.filament_pos === FP.UNLOADED) return info(p, 'MMU: Filament is already unloaded')
        startOp(p, 'Unloading', unloadSteps(p, { extruderOnly }))
    }),
    MMU_SELECT: queued((p, { kv }) => {
        needHomed(p)
        const m = mmu(p)
        if (m.filament_pos !== FP.UNLOADED) throw new Error('Filament is loaded. Unload before selecting a new gate')
        let gate
        let tool = null
        if (flag(kv.BYPASS)) gate = BYPASS
        else if (kv.TOOL !== undefined) {
            tool = parseTool(kv)
            gate = m.ttg_map[tool]
        } else if (kv.GATE !== undefined) gate = parseGate(p, kv)
        else throw new Error('Must specify TOOL, GATE or BYPASS')
        if (gate === BYPASS && !m.has_bypass) throw new Error('Bypass not configured')
        startOp(p, 'Selecting', [selectStep(p, gate, tool)])
    }),
    MMU_CHANGE_TOOL: queued((p, { kv }) => {
        needHomed(p)
        if (kv.GATE !== undefined) return changeTool(p, null, parseGate(p, kv))
        if (kv.TOOL === undefined) throw new Error('Must specify TOOL or GATE')
        changeTool(p, parseTool(kv))
    }),
    MMU_PRELOAD: queued((p, { kv }) => {
        const m = mmu(p)
        const gate = parseGate(p, kv)
        if (gate < 0) throw new Error('Invalid gate for preload')
        if (gate === m.gate && isLoaded(p)) throw new Error(`Gate ${gate} is loaded in the extruder`)
        startOp(p, 'Preloading', [
            ...(gate !== m.gate ? [selectStep(p, gate)] : []),
            {
                action: 'Loading',
                max: 2.4,
                enter: () => info(p, `MMU: Preloading gate ${gate}, insert filament...`),
                update: (f) => moveTo(p, Math.sin(f * Math.PI) * 18),
                exit: () => {
                    const status = [...mmu(p).gate_status]
                    status[gate] = 1
                    setMmu(p, { gate_status: status, filament_position: 0 })
                    setSensors(p, { mmu_pre_gate: true })
                    info(p, `MMU: Filament preloaded in gate ${gate}`)
                },
            },
        ])
    }),
    MMU_EJECT: queued((p, { kv }) => {
        const m = mmu(p)
        const gate = parseGate(p, kv)
        if (gate < 0) throw new Error('Invalid gate for eject')
        const steps = []
        if (gate === m.gate && m.filament_pos !== FP.UNLOADED) steps.push(...unloadSteps(p))
        if (gate !== m.gate) steps.push(selectStep(p, gate))
        steps.push({
            action: 'Unloading',
            max: 2,
            update: (f) => moveTo(p, -f * 40),
            exit: () => {
                const status = [...mmu(p).gate_status]
                status[gate] = 0
                setMmu(p, { gate_status: status, filament_position: 0 })
                setSensors(p, { mmu_pre_gate: false })
                info(p, `MMU: Filament ejected from gate ${gate}, please remove it`)
            },
        })
        startOp(p, 'Ejecting', steps)
    }),
    MMU_CHECK_GATE: queued((p, { kv }) => {
        const m = mmu(p)
        if (m.filament_pos !== FP.UNLOADED) throw new Error('Filament is loaded. Unload before checking gates')
        const gates = kv.GATES ? kv.GATES.split(',').map(Number) : [parseGate(p, kv)]
        startOp(p, 'Checking', checkSteps(p, gates))
    }),
    MMU_CHECK_GATES: queued((p) => {
        const m = mmu(p)
        const back = m.gate
        const gates = Array.from({ length: NUM_GATES }, (_, i) => i)
        const steps = [
            ...(m.filament_pos !== FP.UNLOADED ? unloadSteps(p) : []),
            ...checkSteps(p, gates),
            ...(back !== UNKNOWN ? [selectStep(p, back)] : []),
            ...(isLoaded(p) ? loadSteps(p) : []),
        ]
        startOp(p, 'Checking', steps)
    }),
    MMU_RECOVER(p, { kv }) {
        needEnabled(p)
        const m = mmu(p)
        if (kv.TOOL === undefined && kv.GATE === undefined && kv.LOADED === undefined) {
            info(p, 'MMU: Recovering filament position...')
            const pos = p.o.extruder && mmu(p).sensors.toolhead ? FP.LOADED : FP.UNLOADED
            setMmu(p, {
                filament_pos: pos,
                filament: pos === FP.LOADED ? 'Loaded' : 'Unloaded',
                filament_position: pos === FP.LOADED ? POS.NOZZLE : 0,
                is_locked: false,
            })
            return info(p, `MMU: Filament ${pos === FP.LOADED ? 'loaded' : 'unloaded'} at ${toolName(m.tool)}`)
        }
        const patch = {}
        if (kv.TOOL !== undefined) patch.tool = parseTool(kv)
        if (kv.GATE !== undefined) patch.gate = parseGate(p, kv)
        if (kv.LOADED !== undefined) {
            const loaded = flag(kv.LOADED)
            Object.assign(patch, {
                filament_pos: loaded ? FP.LOADED : FP.UNLOADED,
                filament: loaded ? 'Loaded' : 'Unloaded',
                filament_position: loaded ? POS.NOZZLE : 0,
            })
            setSensors(p, { extruder: loaded, toolhead: loaded, mmu_gate: loaded })
        }
        setMmu(p, patch)
        const n = mmu(p)
        info(p, `MMU: State recovered: ${toolName(n.tool)}, gate ${gateName(n.gate)}, filament ${n.filament}`)
    },
    MMU_UNLOCK(p) {
        const m = mmu(p)
        if (m.print_state !== 'pause_locked') return info(p, 'MMU: Not locked, nothing to do')
        setMmu(p, { print_state: 'paused', is_locked: false })
        info(p, 'MMU: Unlocked, temperatures restored. Fix the problem, then RESUME')
    },
    MMU_HOME: queued((p, { kv }) => {
        const m = mmu(p)
        if (m.filament_pos !== FP.UNLOADED) throw new Error('Filament is loaded. Unload before homing')
        const tool = kv.TOOL !== undefined ? parseTool(kv) : 0
        startOp(p, 'Homing', [
            {
                action: 'Homing',
                max: 2.4,
                enter: () => {
                    setMmu(p, { servo: 'Up', is_homed: false })
                    info(p, 'MMU: Homing selector...')
                },
                exit: () => setMmu(p, { is_homed: true }),
            },
            selectStep(p, m.ttg_map[tool], tool),
        ])
    }),
    MMU_GRIP(p) {
        needEnabled(p)
        setMmu(p, { servo: 'Down', grip: 'Gripped' })
        info(p, 'MMU: Filament gripped')
    },
    MMU_RELEASE(p) {
        needEnabled(p)
        setMmu(p, { servo: 'Up', grip: 'Released' })
        info(p, 'MMU: Filament released')
    },
    MMU_SERVO(p, { kv }) {
        needEnabled(p)
        const pos = String(kv.POS ?? '').toLowerCase()
        const servo = { up: 'Up', down: 'Down', move: 'Move' }[pos]
        if (!servo) return info(p, `MMU: Servo is ${mmu(p).servo}`)
        setMmu(p, { servo })
        info(p, `MMU: Servo moved ${pos}`)
    },
    MMU_MOTORS_ON(p) {
        info(p, 'MMU: Motors on')
    },
    MMU_MOTORS_OFF(p) {
        setMmu(p, { is_homed: false, sync_drive: false, servo: 'Up' })
        info(p, 'MMU: Motors off, selector must be homed again')
    },
    MMU_SYNC_GEAR_MOTOR(p, { kv }) {
        needEnabled(p)
        const sync = kv.SYNC === undefined ? true : flag(kv.SYNC)
        if (sync && !isLoaded(p)) throw new Error('Filament must be loaded to sync the gear to the extruder')
        setMmu(p, { sync_drive: sync, servo: sync ? 'Down' : 'Up' })
        info(p, `MMU: Gear ${sync ? 'synced to' : 'unsynced from'} extruder`)
    },
    MMU_GATE_MAP(p, { kv }) {
        needEnabled(p)
        const m = mmu(p)
        if (flag(kv.RESET)) {
            const fresh = mmuObject()
            const keys = ['gate_status', 'gate_filament_name', 'gate_material', 'gate_color', 'gate_temperature']
            keys.push('gate_spool_id', 'gate_speed_override', 'gate_color_rgb')
            setMmu(p, Object.fromEntries(keys.map((k) => [k, fresh[k]])))
            return kv.QUIET ? undefined : info(p, 'MMU: Gate map reset to defaults')
        }
        if (kv.GATE === undefined) return p.respond(gateMapTable(p))
        const g = parseGate(p, kv)
        if (g < 0) throw new Error(`Invalid gate ${kv.GATE}`)
        const edit = (key, value) => {
            const arr = [...m[key]]
            arr[g] = value
            return arr
        }
        const patch = {}
        if (kv.NAME !== undefined) patch.gate_filament_name = edit('gate_filament_name', kv.NAME)
        if (kv.MATERIAL !== undefined) patch.gate_material = edit('gate_material', kv.MATERIAL.toUpperCase())
        if (kv.COLOR !== undefined) {
            const color = kv.COLOR.replace(/^#/, '')
            patch.gate_color = edit('gate_color', color)
            patch.gate_color_rgb = edit('gate_color_rgb', hexToRgb(color))
        }
        if (kv.TEMP !== undefined) patch.gate_temperature = edit('gate_temperature', parseInt(kv.TEMP))
        if (kv.SPOOLID !== undefined) patch.gate_spool_id = edit('gate_spool_id', parseInt(kv.SPOOLID))
        if (kv.AVAILABLE !== undefined) patch.gate_status = edit('gate_status', parseInt(kv.AVAILABLE))
        if (kv.SPEED !== undefined) patch.gate_speed_override = edit('gate_speed_override', parseInt(kv.SPEED))
        setMmu(p, patch)
        if (g === m.gate) setMmu(p, { active_filament: gateFilament(p, g) })
        if (!flag(kv.QUIET)) p.respond(gateMapTable(p))
    },
    MMU_TTG_MAP(p, { kv }) {
        needEnabled(p)
        if (flag(kv.RESET)) {
            setMmu(p, { ttg_map: [...DEFAULT_TTG] })
            return info(p, 'MMU: TTG map reset')
        }
        if (kv.TOOL !== undefined && kv.GATE !== undefined) {
            const ttg = [...mmu(p).ttg_map]
            ttg[parseTool(kv)] = parseGate(p, kv)
            setMmu(p, { ttg_map: ttg })
        }
        if (!flag(kv.QUIET)) p.respond(ttgTable(p))
    },
    MMU_REMAP_TTG(p, { kv }) {
        needEnabled(p)
        if (kv.TOOL === undefined || kv.GATE === undefined) return p.respond(ttgTable(p))
        const ttg = [...mmu(p).ttg_map]
        ttg[parseTool(kv)] = parseGate(p, kv)
        setMmu(p, { ttg_map: ttg })
        if (!flag(kv.QUIET)) p.respond(ttgTable(p))
    },
    MMU_ENDLESS_SPOOL(p, { kv }) {
        needEnabled(p)
        if (kv.ENABLE !== undefined) setMmu(p, { endless_spool_enabled: flag(kv.ENABLE) ? 1 : 0 })
        if (flag(kv.RESET)) {
            setMmu(p, { endless_spool_groups: [...DEFAULT_GROUPS] })
            return info(p, 'MMU: EndlessSpool groups reset')
        }
        if (kv.GROUPS !== undefined) {
            const groups = kv.GROUPS.split(',').map((v) => parseInt(v))
            if (groups.length !== NUM_GATES || groups.some(isNaN))
                throw new Error(`The number of group values (${groups.length}) is not the same as number of gates`)
            setMmu(p, { endless_spool_groups: groups })
        }
        if (!flag(kv.QUIET)) p.respond(ttgTable(p))
    },
    MMU_SLICER_TOOL_MAP(p, { kv }) {
        needEnabled(p)
        const map = mmu(p).slicer_tool_map
        if (flag(kv.RESET)) setMmu(p, { slicer_tool_map: emptyToolMap() })
        if (kv.SKIP_AUTOMAP !== undefined)
            setMmu(p, { slicer_tool_map: { ...map, skip_automap: flag(kv.SKIP_AUTOMAP) } })
        const tools = Object.entries(mmu(p).slicer_tool_map.tools)
        const lines = tools.map(([t, v]) => `T${t} (gate ${mmu(p).ttg_map[t]}, ${v.material}, ${v.color}, ${v.temp}°C)`)
        if (!flag(kv.QUIET))
            p.respond(
                ['// Slicer tool map:', ...(lines.length ? lines : ['No slicer tool map loaded'])]
                    .map((l) => (l.startsWith('//') ? l : `// ${l}`))
                    .join('\n')
            )
    },
    MMU_STATS(p, { kv }) {
        const m = mmu(p)
        const lines = [
            'MMU Statistics:',
            `Lifetime: 1,873 swaps over 112 prints, 3d 4h of printing`,
            `This job: ${m.num_toolchanges} swaps`,
        ]
        if (flag(kv.SHOWCOUNTS))
            lines.push(
                'Gate statistics:',
                ...m.gate_status.map(
                    (_, g) => `#${g}: load 99.${g}%, unload 98.${9 - g}%, quality ${g === 6 ? '-' : 'good'}`
                )
            )
        p.respond(lines.map((l) => `// ${l}`).join('\n'))
    },
    MMU_SPOOLMAN(p) {
        needEnabled(p)
        if (mmu(p).spoolman_support === 'off') throw new Error('Spoolman support is currently disabled')
        info(p, 'MMU: Spoolman gate map refreshed')
    },
    MMU_LED(p, { kv }) {
        needEnabled(p)
        const patch = {}
        if (kv.ENABLE !== undefined) patch.enabled = flag(kv.ENABLE)
        if (kv.ANIMATION !== undefined) patch.animation = flag(kv.ANIMATION)
        for (const k of ['ENTRY_EFFECT', 'EXIT_EFFECT', 'STATUS_EFFECT', 'LOGO_EFFECT'])
            if (kv[k] !== undefined) patch[k.toLowerCase()] = kv[k]
        p.set('mmu_leds unit0', patch)
        if (!flag(kv.QUIET)) {
            const l = p.o['mmu_leds unit0']
            info(p, `LEDs are ${l.enabled ? 'enabled' : 'disabled'}, animation ${l.animation ? 'on' : 'off'}`)
            info(p, `entry: ${l.entry_effect}, exit: ${l.exit_effect}, status: ${l.status_effect}`)
        }
    },
    MMU_TEST_CONFIG(p, { kv }) {
        needEnabled(p)
        const changed = Object.entries(kv).filter(([k]) => k !== 'QUIET')
        for (const [k, v] of changed) {
            if (k === 'SPOOLMAN_SUPPORT') setMmu(p, { spoolman_support: v })
            if (k === 'SYNC_FEEDBACK_ENABLED') setMmu(p, { sync_feedback_enabled: flag(v) })
        }
        // a runtime change: the config file (configfile.settings) keeps its value
        if (!flag(kv.QUIET) || changed.length) for (const [k, v] of changed) info(p, `MMU: ${k.toLowerCase()} = ${v}`)
    },
}

function checkSteps(p, gates) {
    return gates.flatMap((gate) => [
        selectStep(p, gate),
        {
            action: 'Checking',
            max: 1.6,
            update: (f) => moveTo(p, Math.sin(f * Math.PI) * POS.ENCODER),
            exit: () => {
                const status = [...mmu(p).gate_status]
                // the unknown gate turns out to hold filament; known ones keep their state
                if (status[gate] === UNKNOWN) status[gate] = 1
                setMmu(p, { gate_status: status, filament_position: 0 })
                setSensors(p, { mmu_pre_gate: status[gate] !== 0 })
                info(p, `MMU: Gate ${gate} ${status[gate] === 0 ? 'empty' : 'has filament'}`)
            },
        },
    ])
}

for (let t = 0; t < NUM_GATES; t++)
    gcode[`T${t}`] = queued((p) => {
        needHomed(p)
        changeTool(p, t)
    })

/* ---------- print integration and live readings ---------- */

const PRINT_STATES = { printing: 'printing', paused: 'paused', complete: 'complete', cancelled: 'cancelled' }
Object.assign(PRINT_STATES, { error: 'error', standby: 'ready' })

function followPrint(p) {
    const s = st(p)
    const ps = p.state
    if (ps === s.lastPrint) return
    const was = s.lastPrint
    s.lastPrint = ps
    const m = mmu(p)
    const patch = { is_in_print: ps === 'printing' || ps === 'paused', is_paused: ps === 'paused' }
    // a locked MMU stays locked until MMU_UNLOCK, whatever the print does
    if (m.print_state !== 'pause_locked') patch.print_state = PRINT_STATES[ps] ?? 'ready'
    if (ps === 'printing' && was !== 'paused') {
        const mc = p.job?.filename === MC_FILE
        patch.num_toolchanges = 0
        patch.slicer_tool_map = mc ? slicerToolMap(m) : emptyToolMap()
        if (isLoaded(p)) Object.assign(patch, { sync_drive: true, servo: 'Down' })
        s.nextChange = mc ? s.clock + 20 : null
    }
    if (ps === 'printing') patch.flowguard = { ...m.flowguard, active: true, trigger: '', reason: '' }
    else patch.flowguard = { ...m.flowguard, active: false }
    setMmu(p, patch)
}

function slicerToolMap(m) {
    const tools = Object.fromEntries(
        MC_TOOLS.map((t) => [
            String(t),
            {
                color: MC_META.filament_colors[t].slice(1),
                material: 'PLA',
                temp: MC_META.filament_temps[t],
                name: MC_META.filament_name.split(';')[t],
                in_use: true,
            },
        ])
    )
    const purge = MC_TOOLS.map(() => MC_TOOLS.map((_, j) => 140 + j * 15))
    return {
        ...emptyToolMap(),
        tools,
        referenced_tools: MC_TOOLS,
        initial_tool: 0,
        purge_volumes: purge,
        total_toolchanges: 24,
        skip_automap: m.slicer_tool_map.skip_automap,
    }
}

/** Encoder flow, flowguard and the sync-feedback buffer move while filament is being pushed. */
function liveReadings(p) {
    const s = st(p)
    const m = mmu(p)
    const moving = p.state === 'printing' && isLoaded(p) && !s.op
    const t = s.clock
    const level = moving ? 0.32 * Math.sin(t / 6.5) + 0.12 * Math.sin(t / 1.9) : 0
    const state = level > 0.2 ? 'compressed' : level < -0.2 ? 'tension' : 'neutral'
    const enc = m.encoder
    const headroom = moving ? round(enc.detection_length - 2.6 - Math.abs(Math.sin(t / 4)) * 3.4) : enc.detection_length
    const fg = m.flowguard
    setMmu(p, {
        sync_feedback_bias_modelled: round(level, 3),
        sync_feedback_bias_raw: round(level * 1.1, 3),
        sync_feedback_state: state,
        sync_feedback_flow_rate: moving ? round(100 + level * 9, 1) : 100,
        sensors: { ...m.sensors, filament_compression: state === 'compressed', filament_tension: state === 'tension' },
        flowguard: {
            ...fg,
            level: round(level, 3),
            max_clog: round(Math.max(fg.max_clog, level), 3),
            max_tangle: round(Math.max(fg.max_tangle, -level), 3),
        },
        encoder: {
            ...enc,
            flow_rate: moving ? Math.round(97 + Math.sin(t / 3.1) * 3) : 100,
            headroom,
            min_headroom: round(Math.min(enc.min_headroom, headroom)),
            encoder_pos: moving ? round(enc.encoder_pos + 1.6) : enc.encoder_pos,
        },
    })
    const env = p.o['temperature_sensor ercf_env']
    if (env) {
        const temp = round(24.6 + Math.sin(t / 90) * 0.4, 2)
        p.set('temperature_sensor ercf_env', { temperature: temp })
        p.set('bme280 ercf_env', { temperature: temp, humidity: round(38.2 + Math.sin(t / 70) * 1.3, 1) })
    }
}

/** During the multi-colour job the slicer's tool changes come every 90 s; the print waits for each one. */
function printToolChanges(p) {
    const s = st(p)
    if (p.state !== 'printing' || s.nextChange === null || s.op) return
    if (s.clock < s.nextChange) return
    const m = mmu(p)
    const next = MC_TOOLS[(MC_TOOLS.indexOf(m.tool) + 1) % MC_TOOLS.length] ?? MC_TOOLS[0]
    s.nextChange = s.clock + 90
    try {
        changeTool(p, next)
        if (s.op && p.job) {
            p.job.hold = true
            s.held = true
        }
    } catch (e) {
        p.respond(`!! ${e.message}`)
    }
}

/* ---------- scenarios ---------- */

const scenarios = {
    // a 4-colour print with a tool change every 90 s (first after 20 s)
    'mmu-printing': (api) => {
        const p = api.printer
        p.rebuild({ mmu: true })
        writeJob(path.join(api.DATA, 'gcodes'))
        api.startPrint(MC_FILE)
        p.jumpTo('printing', MC_FILE, 0.27)
        const m = mmu(p)
        setMmu(p, { gate: 0, tool: 0, active_filament: gateFilament(p, 0), num_toolchanges: 7 })
        setMmu(p, { sync_drive: true, servo: 'Down', last_toolchange: 'T5 > T0', last_tool: 5 })
        setMmu(p, { print_state: 'printing', is_in_print: true, flowguard: { ...m.flowguard, active: true } })
        setMmu(p, { slicer_tool_map: slicerToolMap(m) })
        st(p).lastPrint = 'printing'
        st(p).nextChange = 20
        p.set('extruder', { temperature: 215, target: 215 })
    },
    // paused by the MMU: it could not load, and is locked until MMU_UNLOCK
    'mmu-locked': (api) => {
        const p = api.printer
        p.rebuild({ mmu: true })
        api.startPrint('SB_main_body_ASA.gcode')
        p.jumpTo('paused', 'SB_main_body_ASA.gcode', 0.42)
        st(p).lastPrint = 'paused'
        setMmu(p, {
            print_state: 'pause_locked',
            is_locked: true,
            is_paused: true,
            is_in_print: true,
            filament_pos: FP.END_BOWDEN,
            filament: 'Unknown',
            filament_position: POS.BOWDEN_END,
            action: 'Idle',
            reason_for_pause:
                'Failed to load: filament did not reach the toolhead sensor after 40.0mm. Check the extruder entry and run MMU_RECOVER',
            sensors: { ...mmu(p).sensors, extruder: true, toolhead: false },
        })
    },
    // filament fed by hand through the bypass
    'mmu-bypass': (api) => {
        const p = api.printer
        p.rebuild({ mmu: true })
        setMmu(p, {
            gate: BYPASS,
            tool: BYPASS,
            active_filament: { filament_name: '', material: '', color: '', spool_id: -1, temperature: 0 },
            sensors: { ...mmu(p).sensors, mmu_pre_gate: false, mmu_gate: false },
        })
    },
    'mmu-disabled': (api) => {
        const p = api.printer
        p.rebuild({ mmu: true })
        setMmu(p, { enabled: false })
    },
    // a rotary-selector unit (e.g. a Box Turtle style), for the maintenance dialog's grip / release
    'mmu-rotary': (api) => {
        const p = api.printer
        p.rebuild({ mmu: true })
        const unit = { ...p.o.mmu_machine.unit_0, selector_type: 'RotarySelector' }
        p.set('mmu_machine', { unit_0: unit })
        setMmu(p, { grip: 'Released' })
    },
    // a tool change T3 > T5 running while idle
    'mmu-toolchange': (api) => {
        const p = api.printer
        p.rebuild({ mmu: true })
        p.set('extruder', { temperature: 250, target: 250, can_extrude: true })
        changeTool(p, 5)
    },
}

/* ---------- the add-on ---------- */

/** Metadata of the multi-colour job (the base mock knows only its single-colour fixtures). */
function withMcMeta(meta) {
    return meta && { ...meta, ...MC_META, thumbnails: meta.thumbnails ?? [] }
}

export default {
    flag: 'mmu',
    defaultOn: false,

    objects,
    settings,
    commands: HELP,
    gcode,

    tick(p, dt) {
        const s = st(p)
        s.clock += dt
        followPrint(p)
        runOp(p, dt)
        if (!s.op && s.held && p.job) {
            p.job.hold = false
            s.held = false
        }
        printToolChanges(p)
        // live readings about once a second, so the UI isn't flooded
        s.readingT = (s.readingT ?? 0) + dt
        if (s.readingT >= 1) {
            s.readingT = 0
            liveReadings(p)
        }
    },

    rpc: {
        'server.files.metadata': ({ filename }, _ctx, api) => {
            const meta = api.printer.files.metadata(filename)
            if (!meta) throw Object.assign(new Error(`Metadata not available for <${filename}>`), { code: 404 })
            return meta
        },
    },

    scenarios,

    init(api) {
        // the multi-colour job: a file on disk, and its metadata wherever the mock reads metadata
        const base = api.printer.files.metadata
        api.printer.files = {
            ...api.printer.files,
            metadata: (f) => (f === MC_FILE ? withMcMeta(base(f)) : base(f)),
        }
        if (api.printer.flags.mmu) writeJob(path.join(api.DATA, 'gcodes'))
    },
}

/** Writes the multi-colour job once, sized like the base mock's fixtures. */
function writeJob(dir) {
    const file = path.join(dir, MC_FILE)
    if (fs.existsSync(file)) return
    const header = `; generated by OrcaSlicer 2.2.0\n; estimated printing time = ${MC_META.estimated_time}s\n; filament used [mm] = ${MC_META.filament_total}\n; layer_height = 0.2\n`
    fs.writeFileSync(file, header.padEnd(640, ' ') + 'G1 X0 Y0\n'.repeat(Math.round(MC_META.estimated_time * 28)))
}
