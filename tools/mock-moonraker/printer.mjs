// The simulated Klipper printer: a Voron 2.4 350 with one extruder, a heated
// bed, a chamber sensor, QGL, Beacon, bed fans, Stealthburner LEDs and one
// WS2812B strip. Exposes Klipper's printer objects, runs a simple physics
// tick and executes the G-code the UI sends.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d

/** Optional hardware the scenarios can switch on. */
export const DEFAULT_FLAGS = {
    exclude_object: true,
    firmware_retraction: false,
    filament_sensor: false,
    client_macros: true,
}

/**
 * Add-ons (tools/mock-moonraker/addons/*.mjs, see addons/README.md) add optional hardware or
 * behaviour behind a flag of their own: printer objects, config sections, G-code commands, a
 * per-tick update, and on the server side JSON-RPC methods, HTTP routes, components and scenarios.
 */
export const ADDONS = []

export function registerAddon(addon) {
    ADDONS.push(addon)
    if (!(addon.flag in DEFAULT_FLAGS)) DEFAULT_FLAGS[addon.flag] = addon.defaultOn ?? false
}

export const activeAddons = (flags) => ADDONS.filter((a) => flags[a.flag])

const MACROS = {
    PAUSE: { help: 'Pause the actual running print', gcode: 'PAUSE_BASE', rename_existing: 'PAUSE_BASE' },
    RESUME: { help: 'Resume the actual running print', gcode: 'RESUME_BASE', rename_existing: 'RESUME_BASE' },
    CANCEL_PRINT: {
        help: 'Cancel the actual running print',
        gcode: 'CANCEL_PRINT_BASE',
        rename_existing: 'CANCEL_PRINT_BASE',
    },
    PRINT_START: {
        help: 'Start print',
        gcode: '{% set BED = params.BED|default(100)|float %}\n{% set HOTEND = params.HOTEND|default(250)|float %}',
    },
    PRINT_END: { help: 'End print', gcode: 'TURN_OFF_HEATERS' },
    G32: { help: 'Home, level gantry, home Z', gcode: 'G28\nQUAD_GANTRY_LEVEL\nG28 Z' },
    HEAT_SOAK: {
        help: 'Heat the chamber',
        gcode: '{% set TEMP = params.TEMP|default(45)|int %}\n{% set MINUTES = params.MINUTES|default(15)|int %}',
    },
    LOAD_FILAMENT: {
        help: 'Heat and load filament',
        gcode: '{% set TEMP = params.TEMP|default(250)|int %}\nM109 S{TEMP}',
    },
    UNLOAD_FILAMENT: {
        help: 'Heat and unload filament',
        gcode: '{% set TEMP = params.TEMP|default(250)|int %}\nM109 S{TEMP}',
    },
    PARK: { help: 'Park the toolhead at the rear', gcode: 'G90\nG1 X175 Y340 F6000' },
    _CLIENT_VARIABLE: { help: 'G-Code macro', gcode: '' },
}

const BASE_COMMANDS = [
    'G0',
    'G1',
    'G4',
    'G28',
    'G90',
    'G91',
    'G92',
    'M82',
    'M83',
    'M84',
    'M18',
    'M104',
    'M105',
    'M106',
    'M107',
    'M109',
    'M112',
    'M114',
    'M117',
    'M140',
    'M190',
    'M220',
    'M221',
    'M400',
    'M118',
    'RESPOND',
    'STATUS',
    'HELP',
    'RESTART',
    'FIRMWARE_RESTART',
    'SAVE_CONFIG',
    'SET_HEATER_TEMPERATURE',
    'TURN_OFF_HEATERS',
    'SET_FAN_SPEED',
    'SET_LED',
    'SET_PIN',
    'SET_GCODE_OFFSET',
    'SET_VELOCITY_LIMIT',
    'SET_PRESSURE_ADVANCE',
    'QUAD_GANTRY_LEVEL',
    'BED_MESH_CALIBRATE',
    'BED_MESH_PROFILE',
    'BED_MESH_CLEAR',
    'BED_MESH_OUTPUT',
    'BEACON_AUTO_CALIBRATE',
    'BEACON_CALIBRATE',
    'BEACON_QUERY',
    'BEACON_ESTIMATE_BACKLASH',
    'QUERY_PROBE',
    'PROBE',
    'Z_OFFSET_APPLY_PROBE',
    'SDCARD_PRINT_FILE',
    'SDCARD_RESET_FILE',
    'PAUSE_BASE',
    'RESUME_BASE',
    'CANCEL_PRINT_BASE',
    'SAVE_GCODE_STATE',
    'RESTORE_GCODE_STATE',
    'SET_GCODE_VARIABLE',
    'SET_IDLE_TIMEOUT',
    'EXCLUDE_OBJECT',
    'EXCLUDE_OBJECT_DEFINE',
    'EXCLUDE_OBJECT_START',
    'EXCLUDE_OBJECT_END',
    'SET_PRINT_STATS_INFO',
    'GET_POSITION',
]

function meshMatrix(n, dome, twist, seed) {
    const m = []
    for (let j = 0; j < n; j++) {
        const row = []
        for (let i = 0; i < n; i++) {
            const u = (i / (n - 1)) * 2 - 1,
                v = (j / (n - 1)) * 2 - 1
            row.push(
                round(
                    dome * (0.5 - (u * u + v * v) / 2.2) +
                        twist * u * v +
                        0.012 * u -
                        0.008 * v +
                        0.006 * Math.sin(3.1 * u + seed) * Math.cos(2.4 * v - seed),
                    6
                )
            )
        }
        m.push(row)
    }
    return m
}

export function createPrinter(flags = DEFAULT_FLAGS) {
    const meshParams = {
        min_x: 25,
        max_x: 325,
        min_y: 25,
        max_y: 325,
        x_count: 25,
        y_count: 25,
        mesh_x_pps: 0,
        mesh_y_pps: 0,
        algo: 'bicubic',
        tension: 0.2,
    }
    const defaultMesh = meshMatrix(25, 0.09, 0.035, 1.3)

    const macroObjects = Object.fromEntries(Object.keys(MACROS).map((k) => [`gcode_macro ${k}`, {}]))
    const commands = Object.fromEntries(
        [...BASE_COMMANDS, ...Object.keys(MACROS)].map((c) => [c, { help: MACROS[c]?.help ?? '' }])
    )
    if (flags.client_macros) {
        commands._CLIENT_LINEAR_MOVE = { help: 'G-Code macro' }
        macroObjects['gcode_macro _CLIENT_LINEAR_MOVE'] = {}
    }

    const settings = {
        printer: {
            kinematics: 'corexy',
            max_velocity: 300,
            max_accel: 3000,
            max_z_velocity: 15,
            max_z_accel: 350,
            square_corner_velocity: 5,
            minimum_cruise_ratio: 0.5,
        },
        stepper_x: { position_max: 350, position_min: 0, position_endstop: 350 },
        stepper_y: { position_max: 350, position_min: 0, position_endstop: 350 },
        stepper_z: { position_max: 330, position_min: -5, endstop_pin: 'probe:z_virtual_endstop' },
        extruder: {
            min_extrude_temp: 170,
            max_temp: 300,
            min_temp: 0,
            filament_diameter: 1.75,
            nozzle_diameter: 0.4,
            max_extrude_only_distance: 100,
            pressure_advance: 0.035,
            pressure_advance_smooth_time: 0.04,
            control: 'pid',
        },
        heater_bed: { max_temp: 120, min_temp: 0, control: 'pid' },
        'temperature_sensor chamber': { min_temp: 0, max_temp: 100, sensor_type: 'Generic 3950' },
        fan: { max_power: 1, off_below: 0.1 },
        'heater_fan hotend_fan': { max_power: 1, heater: ['extruder'], heater_temp: 50 },
        'fan_generic bed_fans': { max_power: 1, off_below: 0 },
        'neopixel sb_leds': {
            chain_count: 3,
            color_order: ['GRBW', 'GRBW', 'GRBW'],
            initial_red: 1,
            initial_green: 1,
            initial_blue: 1,
            initial_white: 1,
        },
        'neopixel led_strip': {
            chain_count: 30,
            color_order: Array(30).fill('GRB'),
            initial_red: 1,
            initial_green: 0.85,
            initial_blue: 0.66,
            initial_white: 0,
        },
        quad_gantry_level: {
            gantry_corners: [
                [-60, -10],
                [410, 420],
            ],
            points: [
                [50, 25],
                [50, 275],
                [300, 275],
                [300, 25],
            ],
            retries: 10,
            retry_tolerance: 0.0075,
        },
        bed_mesh: { mesh_min: [25, 25], mesh_max: [325, 325], probe_count: [25, 25], algorithm: 'bicubic' },
        beacon: {
            serial: '/dev/serial/by-id/usb-Beacon_Beacon_RevH',
            x_offset: 0,
            y_offset: 20,
            mesh_main_direction: 'x',
            mesh_runs: 2,
        },
        virtual_sdcard: { path: '~/printer_data/gcodes', on_error_gcode: 'CANCEL_PRINT' },
        pause_resume: { recover_velocity: 50 },
        display_status: {},
        respond: { default_type: 'echo' },
        idle_timeout: { timeout: 1800 },
        ...Object.fromEntries(
            Object.entries(MACROS).map(([k, v]) => [
                `gcode_macro ${k.toLowerCase()}`,
                {
                    gcode: v.gcode,
                    description: v.help,
                    ...(v.rename_existing ? { rename_existing: v.rename_existing } : {}),
                },
            ])
        ),
    }
    if (flags.exclude_object) settings.exclude_object = {}
    if (flags.firmware_retraction)
        settings.firmware_retraction = {
            retract_length: 0.5,
            retract_speed: 35,
            unretract_extra_length: 0,
            unretract_speed: 35,
        }
    if (flags.filament_sensor)
        settings['filament_switch_sensor runout'] = { pause_on_runout: true, switch_pin: '^PG11' }
    for (const addon of activeAddons(flags)) {
        if (addon.settings) Object.assign(settings, addon.settings(flags))
        for (const [cmd, help] of Object.entries(addon.commands ?? {})) commands[cmd] = { help }
    }

    // Raw config: section names keep their case, values are strings (as Klipper reports them)
    const config = Object.fromEntries(
        Object.entries(settings).map(([k, v]) => [
            k.startsWith('gcode_macro ') ? `gcode_macro ${k.slice(12).toUpperCase()}` : k,
            Object.fromEntries(Object.entries(v).map(([a, b]) => [a, Array.isArray(b) ? b.join(',') : String(b)])),
        ])
    )

    const o = {
        webhooks: { state: 'ready', state_message: 'Printer is ready' },
        configfile: { config, settings, save_config_pending: false, save_config_pending_items: {}, warnings: [] },
        mcu: {
            mcu_version: 'v0.12.0-mock',
            mcu_build_versions: '',
            mcu_constants: { MCU: 'stm32h723xx', CLOCK_FREQ: 400000000 },
            last_stats: { mcu_awake: 0.012, mcu_task_avg: 0.00001, freq: 400000000 },
        },
        gcode: { commands },
        gcode_move: {
            speed_factor: 1,
            speed: 1500,
            extrude_factor: 1,
            absolute_coordinates: true,
            absolute_extrude: true,
            homing_origin: [0, 0, -0.015, 0],
            position: [175, 175, 10, 0],
            gcode_position: [175, 175, 10, 0],
        },
        toolhead: {
            homed_axes: 'xyz',
            axis_minimum: [0, 0, -5, -1e9],
            axis_maximum: [350, 350, 330, 1e9],
            print_time: 0,
            stalls: 0,
            estimated_print_time: 0,
            extruder: 'extruder',
            position: [175, 175, 10, 0],
            max_velocity: 300,
            max_accel: 3000,
            minimum_cruise_ratio: 0.5,
            square_corner_velocity: 5,
        },
        motion_report: {
            live_position: [175, 175, 10, 0],
            live_velocity: 0,
            live_extruder_velocity: 0,
            steppers: ['stepper_x', 'stepper_y', 'stepper_z', 'stepper_z1', 'stepper_z2', 'stepper_z3', 'extruder'],
            trapq: ['toolhead', 'extruder'],
        },
        extruder: {
            temperature: 24,
            target: 0,
            power: 0,
            can_extrude: false,
            pressure_advance: 0.035,
            smooth_time: 0.04,
            motion_queue: null,
        },
        heater_bed: { temperature: 24, target: 0, power: 0 },
        'temperature_sensor chamber': { temperature: 23.5, measured_min_temp: 21.8, measured_max_temp: 52.3 },
        heaters: {
            available_heaters: ['heater_bed', 'extruder'],
            available_sensors: ['heater_bed', 'extruder', 'temperature_sensor chamber'],
            available_monitors: [],
        },
        fan: { speed: 0, rpm: null },
        'heater_fan hotend_fan': { speed: 0, rpm: null },
        'fan_generic bed_fans': { speed: 0, rpm: null },
        'neopixel sb_leds': { color_data: Array(3).fill([1, 1, 1, 1]) },
        'neopixel led_strip': { color_data: Array(30).fill([1, 0.85, 0.66, 0]) },
        quad_gantry_level: { applied: true },
        bed_mesh: {
            profile_name: 'default',
            mesh_min: [25, 25],
            mesh_max: [325, 325],
            probed_matrix: defaultMesh,
            mesh_matrix: defaultMesh,
            mesh_params: meshParams,
            profiles: {
                default: { points: defaultMesh, mesh_params: meshParams },
                'ASA-110C': { points: meshMatrix(25, 0.13, 0.03, 2.1), mesh_params: meshParams },
            },
        },
        probe: { name: 'beacon', last_query: false, last_z_result: 0 },
        beacon: {
            last_sample: { time: 0, value: 0, temp: 41.8, dist: 2.01 },
            last_received_sample: null,
            last_z_result: 0,
            last_probe_position: [175, 175],
            model: 'default',
        },
        print_stats: {
            filename: '',
            total_duration: 0,
            print_duration: 0,
            filament_used: 0,
            state: 'standby',
            message: '',
            info: { total_layer: null, current_layer: null },
        },
        virtual_sdcard: { file_path: null, progress: 0, is_active: false, file_position: 0, file_size: 0 },
        idle_timeout: { state: 'Idle', printing_time: 0 },
        pause_resume: { is_paused: false },
        display_status: { progress: 0, message: null },
        system_stats: { sysload: 0.42, cputime: 812.3, memavail: 3_100_000 },
        stepper_enable: {
            steppers: {
                stepper_x: true,
                stepper_y: true,
                stepper_z: true,
                stepper_z1: true,
                stepper_z2: true,
                stepper_z3: true,
                extruder: false,
            },
        },
        manual_probe: { is_active: false, z_position: null, z_position_lower: null, z_position_upper: null },
        ...macroObjects,
    }
    if (flags.exclude_object) o.exclude_object = { objects: [], excluded_objects: [], current_object: null }
    if (flags.firmware_retraction)
        o.firmware_retraction = {
            retract_length: 0.5,
            retract_speed: 35,
            unretract_extra_length: 0,
            unretract_speed: 35,
        }
    if (flags.filament_sensor) o['filament_switch_sensor runout'] = { filament_detected: true, enabled: true }
    for (const addon of activeAddons(flags)) if (addon.objects) Object.assign(o, addon.objects(flags))
    return o
}

/**
 * The live printer: owns the objects, advances physics and print progress,
 * runs G-code and reports what changed so the server can push it.
 */
export class Printer {
    constructor({ flags = DEFAULT_FLAGS, files, onResponse, onPrintEnd }) {
        this.flags = { ...flags }
        this.files = files // { metadata(filename) }
        this.onResponse = onResponse // (line) => void
        this.onPrintEnd = onPrintEnd // (job) => void
        this.timeScale = 1
        this.o = createPrinter(this.flags)
        this.changed = new Map()
        this.job = null
        this.chamberEq = 23.5
    }

    rebuild(flags) {
        this.flags = { ...this.flags, ...flags }
        this.o = createPrinter(this.flags)
        this.job = null
    }

    set(obj, patch) {
        const target = this.o[obj]
        if (!target) return
        Object.assign(target, patch)
        this.changed.set(obj, { ...(this.changed.get(obj) ?? {}), ...patch })
    }

    takeChanges() {
        if (!this.changed.size) return null
        const out = Object.fromEntries(this.changed)
        this.changed.clear()
        return out
    }

    get state() {
        return this.o.print_stats.state
    }

    /* ---------- physics ---------- */

    tick(dt) {
        const hdt = dt * Math.min(this.timeScale, 4)
        const amb = this.o['temperature_sensor chamber'].temperature
        for (const [name, rate, cool, max, noise] of [
            ['extruder', 3.2, 0.03, 300, 0.25],
            ['heater_bed', 0.9, 0.008, 120, 0.08],
        ]) {
            const h = this.o[name]
            let { temperature: t, power: p } = h
            if (h.target > 0) {
                const diff = h.target - t
                if (diff > 0.6) {
                    t += Math.min(diff, rate * hdt)
                    p = 0.92 + Math.random() * 0.08
                } else {
                    t += diff * 0.25 + (Math.random() - 0.5) * noise
                    p = clamp(((t - amb) / (max - amb)) * 0.62 + (Math.random() - 0.5) * 0.05, 0, 1)
                }
            } else {
                t += (amb - t) * cool * hdt
                p = 0
            }
            this.set(name, { temperature: round(t, 2), power: round(p, 3) })
        }
        const bed = this.o.heater_bed.temperature
        const eq = 22 + Math.max(0, bed - 22) * 0.28 + this.o['fan_generic bed_fans'].speed * 4 * (bed > 60 ? 1 : 0)
        const ch = this.o['temperature_sensor chamber']
        const ct = round(ch.temperature + (eq - ch.temperature) * 0.006 * hdt + (Math.random() - 0.5) * 0.02, 2)
        this.set('temperature_sensor chamber', {
            temperature: ct,
            measured_max_temp: Math.max(ch.measured_max_temp, ct),
            measured_min_temp: Math.min(ch.measured_min_temp, ct),
        })
        this.set('heater_fan hotend_fan', { speed: this.o.extruder.temperature > 50 ? 1 : 0 })
        this.set('extruder', { can_extrude: this.o.extruder.temperature >= 170 })

        if (this.state === 'printing' && this.job) this.advancePrint(dt)
        else if (this.o.motion_report.live_velocity !== 0)
            this.set('motion_report', { live_velocity: 0, live_extruder_velocity: 0 })
        for (const addon of activeAddons(this.flags)) addon.tick?.(this, dt)
    }

    advancePrint(dt) {
        const j = this.job
        const ex = this.o.extruder,
            bed = this.o.heater_bed
        const ready = Math.abs(ex.temperature - ex.target) < 2 && Math.abs(bed.temperature - bed.target) < 2
        const ps = this.o.print_stats
        const pdt = dt * this.timeScale
        this.set('print_stats', { total_duration: round(ps.total_duration + pdt, 3) })
        // j.hold: an add-on (print-start) is still running the start macro, nothing is extruded yet
        if (!ready || j.hold) return
        const speed = this.o.gcode_move.speed_factor
        const frac = Math.min(1, j.progress + (pdt / j.meta.estimated_time) * speed)
        j.progress = frac
        const layer = Math.max(1, Math.ceil(frac * j.meta.layer_count))
        const z = round(layer * j.meta.layer_height, 3)
        const span = j.meta.gcode_end_byte - j.meta.gcode_start_byte
        const k = ps.print_duration * 0.9
        const x = round(175 + Math.sin(k) * 22 + Math.sin(k * 3.1) * 6, 3),
            y = round(175 + Math.cos(k * 1.3) * 16, 3)
        this.set('print_stats', {
            print_duration: round(ps.print_duration + pdt, 3),
            filament_used: round(j.meta.filament_total * frac, 2),
            info: { total_layer: j.meta.layer_count, current_layer: layer },
        })
        this.set('virtual_sdcard', {
            progress: round(frac, 4),
            file_position: Math.round(j.meta.gcode_start_byte + span * frac),
        })
        this.set('display_status', { progress: round(frac, 3) })
        this.set('gcode_move', {
            gcode_position: [x, y, z, 0],
            position: [x, y, z + this.o.gcode_move.homing_origin[2], 0],
        })
        this.set('toolhead', { position: [x, y, z, 0], print_time: round(ps.print_duration, 1) })
        this.set('motion_report', {
            live_position: [x, y, z, 0],
            live_velocity: round(140 + Math.random() * 90, 2),
            live_extruder_velocity: round(4 + Math.random() * 4, 3),
        })
        this.set('idle_timeout', { state: 'Printing', printing_time: round(ps.print_duration, 1) })
        if (this.o.exclude_object) {
            const objs = this.o.exclude_object.objects
            const live = objs.filter((ob) => !this.o.exclude_object.excluded_objects.includes(ob.name))
            if (live.length) this.set('exclude_object', { current_object: live[Math.floor(k) % live.length].name })
        }
        if (frac >= 1) this.finish('complete')
    }

    /* ---------- print lifecycle ---------- */

    start(filename) {
        if (['printing', 'paused'].includes(this.state)) throw new Error('Print is already in progress')
        const meta = this.files.metadata(filename)
        if (!meta) throw new Error(`File not found: ${filename}`)
        this.job = { filename, meta, progress: 0, started: Date.now() / 1000 }
        this.set('print_stats', {
            filename,
            state: 'printing',
            total_duration: 0,
            print_duration: 0,
            filament_used: 0,
            message: '',
            info: { total_layer: meta.layer_count ?? null, current_layer: 0 },
        })
        this.set('virtual_sdcard', {
            file_path: `/home/pi/printer_data/gcodes/${filename}`,
            is_active: true,
            progress: 0,
            file_position: 0,
            file_size: meta.size,
        })
        this.set('extruder', { target: meta.first_layer_extr_temp ?? 250 })
        this.set('heater_bed', { target: meta.first_layer_bed_temp ?? 100 })
        this.set('fan', { speed: 0.6 })
        this.set('toolhead', { homed_axes: 'xyz' })
        if (this.o.exclude_object) {
            const poly = (cx, cy, w) => [
                [cx - w, cy - w],
                [cx + w, cy - w],
                [cx + w, cy + w],
                [cx - w, cy + w],
                [cx - w, cy - w],
            ]
            this.set('exclude_object', {
                objects: [
                    {
                        name: `${filename.replace(/\.gcode$/, '').toUpperCase()}_ID_0_COPY_0`,
                        center: [150, 175],
                        polygon: poly(150, 175, 22),
                    },
                    {
                        name: `${filename.replace(/\.gcode$/, '').toUpperCase()}_ID_0_COPY_1`,
                        center: [200, 175],
                        polygon: poly(200, 175, 22),
                    },
                    { name: 'PURGE_LINE', center: [175, 30], polygon: poly(175, 30, 6) },
                ],
                excluded_objects: [],
                current_object: null,
            })
        }
        this.respond(`File opened:${filename} Size:${meta.size}`)
        this.respond('File selected')
    }

    /** Puts a print in a given state without waiting, for scenarios. */
    jumpTo(state, filename = 'SB_main_body_ASA.gcode', progress = 0.42) {
        if (this.job?.filename !== filename) this.start(filename)
        const j = this.job
        j.progress = progress
        const dur = j.meta.estimated_time * progress
        this.set('extruder', {
            temperature: j.meta.first_layer_extr_temp,
            target: state === 'printing' || state === 'paused' ? j.meta.first_layer_extr_temp : 0,
        })
        this.set('heater_bed', {
            temperature: j.meta.first_layer_bed_temp,
            target:
                state === 'complete' || state === 'cancelled' || state === 'error' ? 0 : j.meta.first_layer_bed_temp,
        })
        this.set('print_stats', {
            print_duration: dur,
            total_duration: dur * 1.06,
            filament_used: j.meta.filament_total * progress,
            info: { total_layer: j.meta.layer_count, current_layer: Math.ceil(progress * j.meta.layer_count) },
        })
        this.set('virtual_sdcard', {
            progress,
            file_position: Math.round(
                j.meta.gcode_start_byte + (j.meta.gcode_end_byte - j.meta.gcode_start_byte) * progress
            ),
        })
        if (state === 'paused') this.pause()
        if (state === 'complete') this.finish('complete')
        if (state === 'cancelled') this.finish('cancelled')
        if (state === 'error') this.finish('error', 'Heater extruder not heating at expected rate')
    }

    pause() {
        if (this.state !== 'printing') throw new Error('Print is not in progress')
        this.set('print_stats', { state: 'paused' })
        this.set('pause_resume', { is_paused: true })
        this.set('idle_timeout', { state: 'Ready' })
        this.respond('// Print paused')
    }

    resume() {
        if (this.state !== 'paused') throw new Error('Print is not paused, resume aborted')
        this.set('print_stats', { state: 'printing' })
        this.set('pause_resume', { is_paused: false })
    }

    cancel() {
        if (!['printing', 'paused'].includes(this.state)) throw new Error('Print is not in progress')
        this.finish('cancelled')
    }

    finish(status, message = '') {
        const j = this.job
        this.set('print_stats', { state: status === 'complete' ? 'complete' : status, message })
        this.set('virtual_sdcard', { is_active: false })
        this.set('pause_resume', { is_paused: false })
        this.set('idle_timeout', { state: 'Idle' })
        this.set('extruder', { target: 0 })
        this.set('heater_bed', { target: 0 })
        this.set('fan', { speed: 0 })
        this.set('motion_report', { live_velocity: 0, live_extruder_velocity: 0 })
        if (this.o.exclude_object) this.set('exclude_object', { current_object: null })
        if (status === 'complete') this.respond(`Done printing file`)
        if (j)
            this.onPrintEnd?.({
                ...j,
                status,
                print_duration: this.o.print_stats.print_duration,
                total_duration: this.o.print_stats.total_duration,
                filament_used: this.o.print_stats.filament_used,
            })
        this.job = null
    }

    resetFile() {
        if (['printing', 'paused'].includes(this.state))
            throw new Error('SDCARD_RESET_FILE cannot be run from the sdcard')
        this.set('print_stats', {
            filename: '',
            state: 'standby',
            message: '',
            total_duration: 0,
            print_duration: 0,
            filament_used: 0,
            info: { total_layer: null, current_layer: null },
        })
        this.set('virtual_sdcard', { file_path: null, progress: 0, file_position: 0, file_size: 0 })
        this.set('display_status', { progress: 0 })
        if (this.o.exclude_object)
            this.set('exclude_object', { objects: [], excluded_objects: [], current_object: null })
    }

    respond(line) {
        this.onResponse?.(line)
    }

    /* ---------- G-code ---------- */

    /** Runs a multi-line script. Throws with Klipper's message on the first error. */
    run(script) {
        for (const raw of String(script).split('\n')) {
            const line = raw.replace(/;.*$/, '').trim()
            if (line) this.runLine(line)
        }
    }

    runLine(line) {
        const [cmdRaw, ...rest] = line.split(/\s+/)
        const cmd = cmdRaw.toUpperCase()
        const argStr = rest.join(' ')
        const kv = {}
        for (const m of argStr.matchAll(/([A-Za-z_]+)=("[^"]*"|\S+)/g))
            kv[m[1].toUpperCase()] = m[2].replace(/^"|"$/g, '')
        const letter = (l) => {
            const t = rest.find((a) => a.toUpperCase().startsWith(l) && !a.includes('='))
            return t !== undefined ? parseFloat(t.slice(1)) : undefined
        }
        // an active add-on handles its own commands first (and may take over built-in ones)
        for (const addon of activeAddons(this.flags)) {
            const handler = addon.gcode?.[cmd]
            if (handler) return handler(this, { cmd, kv, args: rest, line, letter })
        }
        const tool = this.o.toolhead,
            gm = this.o.gcode_move
        const needHomed = (axes) => {
            const missing = axes.filter((a) => !tool.homed_axes.includes(a))
            if (missing.length)
                throw new Error(
                    `Must home axis first: ${tool.position
                        .slice(0, 3)
                        .map((v) => v.toFixed(3))
                        .join(' ')} [0.000]`
                )
        }
        const moveTo = (pos) => {
            const p = [...tool.position]
            ;['x', 'y', 'z'].forEach((a, i) => {
                if (pos[a] !== undefined) p[i] = round(clamp(pos[a], tool.axis_minimum[i], tool.axis_maximum[i]), 3)
            })
            this.set('toolhead', { position: p })
            this.set('gcode_move', { gcode_position: [...p], position: [...p] })
            this.set('motion_report', { live_position: [...p] })
        }
        const heater = (name, target) => {
            const max = name === 'extruder' ? 300 : 120
            if (target > max)
                throw new Error(`Requested temperature (${target.toFixed(1)}) out of range (0.0:${max.toFixed(1)})`)
            this.set(name, { target })
        }

        switch (cmd) {
            case 'G28': {
                const axes = ['X', 'Y', 'Z'].filter((a) => rest.some((r) => r.toUpperCase().startsWith(a)))
                const set = (axes.length ? axes : ['X', 'Y', 'Z']).map((a) => a.toLowerCase())
                const homed = new Set([...tool.homed_axes, ...set])
                this.set('toolhead', { homed_axes: ['x', 'y', 'z'].filter((a) => homed.has(a)).join('') })
                moveTo({
                    x: set.includes('x') ? 175 : undefined,
                    y: set.includes('y') ? 175 : undefined,
                    z: set.includes('z') ? 10 : undefined,
                })
                return
            }
            case 'G0':
            case 'G1': {
                const pos = {}
                for (const a of ['X', 'Y', 'Z']) {
                    const v = letter(a)
                    if (v !== undefined)
                        pos[a.toLowerCase()] = gm.absolute_coordinates ? v : tool.position['XYZ'.indexOf(a)] + v
                }
                if (Object.keys(pos).length) {
                    needHomed(Object.keys(pos))
                    moveTo(pos)
                }
                const e = letter('E')
                if (e !== undefined && !this.o.extruder.can_extrude)
                    throw new Error("Extrude below minimum temp\nSee the 'min_extrude_temp' config option for details")
                return
            }
            case '_CLIENT_LINEAR_MOVE': {
                const abs = kv.ABSOLUTE === '1'
                const pos = {}
                for (const a of ['X', 'Y', 'Z'])
                    if (kv[a] !== undefined)
                        pos[a.toLowerCase()] = abs
                            ? parseFloat(kv[a])
                            : tool.position['XYZ'.indexOf(a)] + parseFloat(kv[a])
                if (Object.keys(pos).length) {
                    needHomed(Object.keys(pos))
                    moveTo(pos)
                }
                if (kv.E !== undefined && !this.o.extruder.can_extrude)
                    throw new Error("Extrude below minimum temp\nSee the 'min_extrude_temp' config option for details")
                return
            }
            case 'G90':
                return this.set('gcode_move', { absolute_coordinates: true })
            case 'G91':
                return this.set('gcode_move', { absolute_coordinates: false })
            case 'M82':
            case 'M83':
            case 'G4':
            case 'G92':
            case 'M400':
            case 'SAVE_GCODE_STATE':
            case 'RESTORE_GCODE_STATE':
            case 'SET_IDLE_TIMEOUT':
            case 'SET_GCODE_VARIABLE':
            case 'SET_PRINT_STATS_INFO':
            case 'EXCLUDE_OBJECT_DEFINE':
            case 'EXCLUDE_OBJECT_START':
            case 'EXCLUDE_OBJECT_END':
            case '_CLIENT_VARIABLE':
            case 'PRINT_END':
                return
            case 'M84':
            case 'M18':
                return this.set('toolhead', { homed_axes: '' })
            case 'M104':
            case 'M109':
                return heater('extruder', letter('S') ?? 0)
            case 'M140':
            case 'M190':
                return heater('heater_bed', letter('S') ?? 0)
            case 'SET_HEATER_TEMPERATURE': {
                const name = (kv.HEATER ?? '').toLowerCase()
                if (!['extruder', 'heater_bed'].includes(name)) throw new Error(`Heater ${kv.HEATER} not known`)
                return heater(name, parseFloat(kv.TARGET ?? '0'))
            }
            case 'TURN_OFF_HEATERS':
                this.set('extruder', { target: 0 })
                return this.set('heater_bed', { target: 0 })
            case 'M105':
                return this.respond(
                    `ok B:${this.o.heater_bed.temperature.toFixed(1)} /${this.o.heater_bed.target.toFixed(1)} T0:${this.o.extruder.temperature.toFixed(1)} /${this.o.extruder.target.toFixed(1)}`
                )
            case 'M106':
                return this.set('fan', { speed: round(clamp((letter('S') ?? 255) / 255, 0, 1), 3) })
            case 'M107':
                return this.set('fan', { speed: 0 })
            case 'SET_FAN_SPEED': {
                const name = `fan_generic ${(kv.FAN ?? '').toLowerCase()}`
                if (!this.o[name]) throw new Error(`Unknown fan "${kv.FAN}"`)
                return this.set(name, { speed: round(clamp(parseFloat(kv.SPEED ?? '0'), 0, 1), 3) })
            }
            case 'SET_LED': {
                const name = `neopixel ${(kv.LED ?? '').toLowerCase()}`
                if (!this.o[name]) throw new Error(`Unknown LED '${kv.LED}'`)
                const rgbw = ['RED', 'GREEN', 'BLUE', 'WHITE'].map((c) => clamp(parseFloat(kv[c] ?? '0'), 0, 1))
                const data = this.o[name].color_data.map((v) => [...v])
                const idx = kv.INDEX ? [parseInt(kv.INDEX) - 1] : data.map((_, i) => i)
                for (const i of idx) if (data[i]) data[i] = rgbw
                return this.set(name, { color_data: data })
            }
            case 'SET_PIN':
                throw new Error(`Pin '${kv.PIN}' is not a valid output_pin`)
            case 'M114': {
                const p = tool.position
                return this.respond(`X:${p[0].toFixed(3)} Y:${p[1].toFixed(3)} Z:${p[2].toFixed(3)} E:0.000`)
            }
            case 'M117':
                return this.set('display_status', { message: argStr || null })
            case 'M220':
                return this.set('gcode_move', { speed_factor: round((letter('S') ?? 100) / 100, 3) })
            case 'M221':
                return this.set('gcode_move', { extrude_factor: round((letter('S') ?? 100) / 100, 3) })
            case 'SET_GCODE_OFFSET': {
                const ho = [...gm.homing_origin]
                if (kv.Z_ADJUST !== undefined) ho[2] = round(ho[2] + parseFloat(kv.Z_ADJUST), 4)
                if (kv.Z !== undefined) ho[2] = round(parseFloat(kv.Z), 4)
                return this.set('gcode_move', { homing_origin: ho })
            }
            case 'Z_OFFSET_APPLY_PROBE':
                this.respond(
                    `// probe: z_offset: ${(-gm.homing_origin[2]).toFixed(3)}\n// The SAVE_CONFIG command will update the printer config file\n// with the above and restart the printer.`
                )
                return this.markSaveConfig('beacon', { z_offset: String(-gm.homing_origin[2]) })
            case 'SET_VELOCITY_LIMIT': {
                const patch = {}
                if (kv.VELOCITY) patch.max_velocity = parseFloat(kv.VELOCITY)
                if (kv.ACCEL) patch.max_accel = parseFloat(kv.ACCEL)
                if (kv.SQUARE_CORNER_VELOCITY) patch.square_corner_velocity = parseFloat(kv.SQUARE_CORNER_VELOCITY)
                if (kv.MINIMUM_CRUISE_RATIO) patch.minimum_cruise_ratio = parseFloat(kv.MINIMUM_CRUISE_RATIO)
                return this.set('toolhead', patch)
            }
            case 'SET_PRESSURE_ADVANCE': {
                const patch = {}
                if (kv.ADVANCE !== undefined) patch.pressure_advance = parseFloat(kv.ADVANCE)
                if (kv.SMOOTH_TIME !== undefined) patch.smooth_time = parseFloat(kv.SMOOTH_TIME)
                return this.set('extruder', patch)
            }
            case 'SET_RETRACTION': {
                if (!this.o.firmware_retraction) throw new Error('Unknown command:"SET_RETRACTION"')
                const patch = {}
                for (const k of ['RETRACT_LENGTH', 'RETRACT_SPEED', 'UNRETRACT_EXTRA_LENGTH', 'UNRETRACT_SPEED'])
                    if (kv[k] !== undefined) patch[k.toLowerCase()] = parseFloat(kv[k])
                return this.set('firmware_retraction', patch)
            }
            case 'QUAD_GANTRY_LEVEL':
            case 'G32':
                if (cmd === 'G32') this.runLine('G28')
                needHomed(['x', 'y', 'z'])
                this.respond('// Retries: 1/10 Probed points range: 0.004375 tolerance: 0.007500')
                this.set('quad_gantry_level', { applied: true })
                if (cmd === 'G32') this.runLine('G28 Z')
                return
            case 'BED_MESH_CALIBRATE': {
                needHomed(['x', 'y', 'z'])
                const name = kv.PROFILE ?? 'default'
                const m = meshMatrix(25, 0.088 + Math.random() * 0.01, 0.034, 1.3 + Math.random() * 0.2)
                const profiles = {
                    ...this.o.bed_mesh.profiles,
                    [name]: { points: m, mesh_params: this.o.bed_mesh.mesh_params },
                }
                this.set('bed_mesh', { profile_name: name, probed_matrix: m, mesh_matrix: m, profiles })
                this.respond(`// Mesh Bed Leveling Complete\n// Bed Mesh state has been saved to profile [${name}]`)
                return this.markSaveConfig(`bed_mesh ${name}`, {})
            }
            case 'BED_MESH_PROFILE': {
                const bm = this.o.bed_mesh
                if (kv.LOAD) {
                    const p = bm.profiles[kv.LOAD]
                    if (!p) throw new Error(`bed_mesh: Unknown profile [${kv.LOAD}]`)
                    return this.set('bed_mesh', {
                        profile_name: kv.LOAD,
                        probed_matrix: p.points,
                        mesh_matrix: p.points,
                    })
                }
                if (kv.SAVE) {
                    if (!bm.profile_name) throw new Error('Mesh not loaded')
                    this.set('bed_mesh', {
                        profiles: {
                            ...bm.profiles,
                            [kv.SAVE]: { points: bm.probed_matrix, mesh_params: bm.mesh_params },
                        },
                        profile_name: kv.SAVE,
                    })
                    return this.markSaveConfig(`bed_mesh ${kv.SAVE}`, {})
                }
                if (kv.REMOVE) {
                    const profiles = { ...bm.profiles }
                    delete profiles[kv.REMOVE]
                    this.set('bed_mesh', { profiles })
                    return this.markSaveConfig(`bed_mesh ${kv.REMOVE}`, {})
                }
                throw new Error('BED_MESH_PROFILE: missing LOAD, SAVE or REMOVE')
            }
            case 'BED_MESH_CLEAR':
                return this.set('bed_mesh', { profile_name: '', probed_matrix: [[]], mesh_matrix: [[]] })
            case 'BED_MESH_OUTPUT':
                return this.respond('// Bed mesh output (mock)')
            case 'BEACON_AUTO_CALIBRATE':
            case 'BEACON_CALIBRATE':
                needHomed(['x', 'y'])
                this.set('toolhead', { homed_axes: 'xyz' })
                this.respond(
                    '// Beacon calibrated at 175.000,175.000 from 5.000 to -0.250, speed 5.00 mm/s, temp 41.86C'
                )
                return this.markSaveConfig('beacon model default', {})
            case 'BEACON_QUERY':
                return this.respond(`// Last reading: ${(tool.position[2] + 1.9).toFixed(5)}mm, coil temp 41.9C`)
            case 'BEACON_ESTIMATE_BACKLASH':
                return this.respond('// Median distance moving up 2.01224, down 2.00986, delta 0.00238 over 20 samples')
            case 'QUERY_PROBE':
                return this.respond('// probe: open')
            case 'PROBE':
                needHomed(['x', 'y', 'z'])
                return this.respond('// probe at 175.000,175.000 is z=1.000000')
            case 'GET_POSITION':
                return this.respond(
                    `// toolhead: X:${tool.position[0]} Y:${tool.position[1]} Z:${tool.position[2]} E:0.000000`
                )
            case 'SAVE_CONFIG':
                if (['printing', 'paused'].includes(this.state))
                    throw new Error('SAVE_CONFIG is not allowed while printing')
                this.set('configfile', { save_config_pending: false, save_config_pending_items: {} })
                this.wantsRestart = 'restart'
                return
            case 'RESTART':
            case 'FIRMWARE_RESTART':
                this.wantsRestart = cmd === 'RESTART' ? 'restart' : 'firmware_restart'
                return
            case 'SDCARD_PRINT_FILE':
                return this.start(kv.FILENAME)
            case 'SDCARD_RESET_FILE':
                return this.resetFile()
            case 'PAUSE':
            case 'PAUSE_BASE':
                return this.pause()
            case 'RESUME':
            case 'RESUME_BASE':
                return this.resume()
            case 'CANCEL_PRINT':
            case 'CANCEL_PRINT_BASE':
                return this.cancel()
            case 'PRINT_START':
                this.set('extruder', { target: parseFloat(kv.HOTEND ?? '250') })
                return this.set('heater_bed', { target: parseFloat(kv.BED ?? '100') })
            case 'EXCLUDE_OBJECT': {
                if (!this.o.exclude_object) throw new Error('Unknown command:"EXCLUDE_OBJECT"')
                const name = (kv.NAME ?? '').toUpperCase()
                if (!this.o.exclude_object.objects.some((ob) => ob.name === name))
                    throw new Error(`Unknown object: ${name}`)
                this.set('exclude_object', {
                    excluded_objects: [...new Set([...this.o.exclude_object.excluded_objects, name])],
                })
                return this.respond(`// Excluding object ${name}`)
            }
            case 'SET_FILAMENT_SENSOR': {
                const name = `filament_switch_sensor ${(kv.SENSOR ?? '').toLowerCase()}`
                if (!this.o[name]) throw new Error(`Unknown sensor ${kv.SENSOR}`)
                return this.set(name, { enabled: kv.ENABLE === '1' })
            }
            case 'STATUS':
                return this.respond('// Klipper state: Ready')
            case 'HELP':
                return this.respond(
                    Object.keys(this.o.gcode.commands)
                        .map((c) => `// ${c}: ${this.o.gcode.commands[c].help}`)
                        .join('\n')
                )
            case 'RESPOND':
                return this.respond(kv.MSG ?? argStr)
            case 'M118':
                return this.respond(argStr)
            case 'HEAT_SOAK':
                this.set('heater_bed', { target: 105 })
                return this.respond(`// Heat soak to ${kv.TEMP ?? 45} C for ${kv.MINUTES ?? 15} min (mock)`)
            case 'LOAD_FILAMENT':
            case 'UNLOAD_FILAMENT':
                return this.set('extruder', { target: parseFloat(kv.TEMP ?? '250') })
            case 'PARK':
                needHomed(['x', 'y', 'z'])
                return moveTo({ x: 175, y: 340 })
            default:
                throw new Error(`Unknown command:"${cmd}"`)
        }
    }

    markSaveConfig(section, values) {
        const items = { ...this.o.configfile.save_config_pending_items, [section]: values }
        this.set('configfile', { save_config_pending: true, save_config_pending_items: items })
    }
}
