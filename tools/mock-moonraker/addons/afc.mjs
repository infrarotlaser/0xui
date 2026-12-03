// AFC (Armored Turtle automated filament changer): one Box Turtle unit "Turtle_1" with four lanes
// (ASA red in the toolhead, PETG black, PLA white, lane4 empty), its hub, buffer and the extruder's
// sensors. The objects and config sections hold the fields the UI reads (mixins/afc.ts,
// panels/Afc/*, dialogs/Afc*, StartPrintDialogAfc*). Loading, unloading and ejecting run in steps
// in real time, with the console lines and states AFC reports. With the spoolman add-on on, the
// lanes are linked to its spools and the loaded lane's spool is the active one.
//
//   node tools/mock-moonraker/server.mjs --flags afc,spoolman
//   curl "http://127.0.0.1:7125/mock/afc/insert?lane=lane4&spool=4"   # put a spool into lane4
//   curl "http://127.0.0.1:7125/mock/afc/insert?lane=lane4&stage=prep" # only the prep sensor
//   curl "http://127.0.0.1:7125/mock/scenario?name=afc-error"           # a failed load
//   curl "http://127.0.0.1:7125/mock/scenario?name=afc-bypass"          # filament in the bypass

import { metadataFor } from '../files.mjs'
import { getSpool, setActiveSpool } from './spoolman.mjs'

const UNIT = 'Turtle_1'
const UNIT_ENTRY = `Box_Turtle ${UNIT}`
const UNIT_OBJECT = `AFC_BoxTurtle ${UNIT}`
const HUB = UNIT
const BUFFER = UNIT
const EXTRUDER = 'extruder'
const LANES = ['lane1', 'lane2', 'lane3', 'lane4']
const TOOLS = ['T0', 'T1', 'T2', 'T3']

// Lane contents without Spoolman (with it, the spool's data wins)
const LANE_SEED = {
    lane1: {
        spool: 1,
        color: '#e5484d',
        material: 'ASA',
        weight: 812.4,
        name: 'PolyLite ASA Red',
        td: ['2.8', 'E04A4F'],
    },
    lane2: {
        spool: 2,
        color: '#2b2b33',
        material: 'PETG',
        weight: 431.8,
        name: 'PETG Galaxy Black',
        td: ['0.6', '2A2A31'],
    },
    lane3: { spool: 3, color: '#f2f2ee', material: 'PLA', weight: 968, name: 'PLA+ Cold White', td: null },
    lane4: null,
}
const DIST_HUB = { lane1: 60.5, lane2: 63, lane3: 61.2, lane4: 64.8 }

const laneKey = (name) => `AFC_stepper ${name}`
const MULTI_COLOR_FILE = 'Voron_Design_Cube_v7.gcode'

function laneObject(name, index, flags) {
    const seed = LANE_SEED[name]
    const spool = seed && flags.spoolman ? getSpool(seed.spool) : null
    const loaded = name === 'lane1'
    return {
        name,
        unit: UNIT,
        hub: HUB,
        extruder: EXTRUDER,
        buffer: BUFFER,
        map: TOOLS[index],
        load: !!seed,
        prep: !!seed,
        tool_loaded: loaded,
        runout_lane: name === 'lane1' ? 'lane3' : null,
        spool_id: spool ? spool.id : null,
        color: spool ? `#${spool.filament.color_hex.toLowerCase()}` : (seed?.color ?? '#000000'),
        material: spool ? spool.filament.material : (seed?.material ?? ''),
        weight: spool ? spool.remaining_weight : (seed?.weight ?? 0),
        initial_weight: spool ? spool.initial_weight : seed ? 1000 : 0,
        filament_name: spool ? spool.filament.name : (seed?.name ?? ''),
        td1_td: seed?.td?.[0] ?? null,
        td1_color: seed?.td?.[1] ?? null,
        dist_hub: DIST_HUB[name],
    }
}

const MACROS = {
    AFC_CALIBRATION: { help: 'Open the AFC calibration menu', gcode: 'AFC_CALIBRATION_MENU' },
    TURN_ON_AFC_LED: { help: 'Turn on the AFC unit LEDs', gcode: 'SET_AFC_LEDS STATE=1' },
    TURN_OFF_AFC_LED: { help: 'Turn off the AFC unit LEDs', gcode: 'SET_AFC_LEDS STATE=0' },
    AFC_GET_TD_ONE_DATA: { help: 'Read TD and color of every loaded lane with the TD-1', gcode: 'AFC_TD_ONE_SCAN' },
    AFC_BRUSH: {
        help: 'Wipe the nozzle on the brush',
        gcode: 'G90\nG1 X{brush_x} Y{brush_y} F{travel_speed}\n{% for wipe in range(wipes) %}G1 X{brush_x + 25}\nG1 X{brush_x - 25}\n{% endfor %}',
    },
    AFC_PARK: {
        help: 'Park the toolhead for a tool change',
        gcode: 'G91\nG1 Z{z_hop} F900\nG90\nG1 X{park_x} Y{park_y} F{travel_speed}',
    },
}

const COMMANDS = {
    CHANGE_TOOL: 'Load lane into the toolhead, unloading the current one first',
    TOOL_UNLOAD: 'Unload a lane from the toolhead',
    LANE_UNLOAD: 'Eject the filament of a lane out of the unit',
    SET_MAP: 'Map a lane to a tool command',
    SET_RUNOUT: 'Lane to load when this lane runs out (infinite spool)',
    SET_COLOR: 'Set the filament color of a lane',
    SET_MATERIAL: 'Set the filament material of a lane',
    SET_WEIGHT: 'Set the filament weight of a lane',
    SET_SPOOL_ID: 'Link a lane to a Spoolman spool',
    SET_BOWDEN_LENGTH: 'Set the bowden length between hub and toolhead',
    SET_HUB_DIST: 'Set the distance from the lane to the hub',
    SAVE_HUB_DIST: 'Write the lane hub distance to its config file',
    UPDATE_TOOLHEAD_SENSORS: 'Change the toolhead sensor distances',
    SAVE_EXTRUDER_VALUES: 'Write the toolhead sensor distances to the config file',
    AFC_CLEAR_MESSAGE: 'Clear the AFC message',
    AFC_STATUS: 'Report the state of every lane',
    ...Object.fromEntries(TOOLS.map((t) => [t, `Load the lane mapped to ${t}`])),
    ...Object.fromEntries(Object.entries(MACROS).map(([k, v]) => [k, v.help])),
}

/* ---------- step runner: AFC moves take time ---------- */

const run = { o: null, steps: [], t: 0, pending: [] }

function reset(p) {
    if (run.o === p.o) return
    run.o = p.o
    run.steps = []
    run.pending = []
    run.t = 0
}

const busy = () => run.steps.length > 0

function queue(p, steps) {
    reset(p)
    run.steps.push(...steps)
}

const afc = (p) => p.o.AFC
const lane = (p, name) => p.o[laneKey(name)]
const setLane = (p, name, patch) => p.set(laneKey(name), patch)
const setAfc = (p, patch) => p.set('AFC', patch)
const info = (p, line) => p.respond(`// ${line}`)

function needLane(p, name, cmd) {
    if (!name) throw new Error(`${cmd}: LANE is required`)
    const l = lane(p, name)
    if (!l) throw new Error(`${cmd}: unknown lane "${name}"`)
    return l
}

function unloadSteps(name) {
    return [
        {
            after: 0,
            run: (p) => {
                setAfc(p, { current_state: 'Unloading' })
                info(p, `Unloading ${name} from ${EXTRUDER}`)
            },
        },
        {
            after: 1.4,
            run: (p) => {
                p.set(`AFC_extruder ${EXTRUDER}`, { tool_end_status: false })
                p.set(`AFC_buffer ${BUFFER}`, { state: 'Advancing' })
            },
        },
        {
            after: 1.6,
            run: (p) => {
                p.set(`AFC_extruder ${EXTRUDER}`, { tool_start_status: false, lane_loaded: null })
                setLane(p, name, { tool_loaded: false })
                p.set(`AFC_hub ${HUB}`, { state: false })
                setAfc(p, { current_load: null, current_lane: null })
                info(p, `${name} unloaded from ${EXTRUDER}`)
                setActiveSpool(null)
            },
        },
    ]
}

function loadSteps(name) {
    return [
        {
            after: 0.4,
            run: (p) => {
                setAfc(p, { current_state: 'Loading', current_lane: name })
                info(p, `Loading ${name} into ${EXTRUDER}`)
            },
        },
        { after: 1.5, run: (p) => p.set(`AFC_hub ${HUB}`, { state: true }) },
        {
            after: 2.2,
            run: (p) => {
                p.set(`AFC_extruder ${EXTRUDER}`, { tool_start_status: true })
                p.set(`AFC_buffer ${BUFFER}`, { state: 'Trailing' })
            },
        },
        {
            after: 1.2,
            run: (p) => {
                p.set(`AFC_extruder ${EXTRUDER}`, { tool_end_status: true, lane_loaded: name })
                setLane(p, name, { tool_loaded: true })
                setAfc(p, { current_load: name, current_lane: name })
                const l = lane(p, name)
                info(p, `${name} loaded into ${EXTRUDER} (${l.map})`)
                if (p.job && p.state === 'printing')
                    setAfc(p, { current_toolchange: (afc(p).current_toolchange ?? 0) + 1 })
                if (p.flags.spoolman && l.spool_id) setActiveSpool(l.spool_id)
            },
        },
    ]
}

const idleStep = { after: 0.3, run: (p) => setAfc(p, { current_state: 'Idle' }) }

function changeTool(p, name) {
    const l = needLane(p, name, 'CHANGE_TOOL')
    if (afc(p).bypass_state) throw new Error('Bypass is active, tool changes are deactivated')
    if (!(l.load && l.prep)) {
        setAfc(p, { message: { message: `${name} is not ready. Insert filament into ${name} first.`, type: 'error' } })
        throw new Error(`${name} is not ready`)
    }
    if (l.tool_loaded) return info(p, `${name} is already loaded`)
    const current = afc(p).current_load
    queue(p, [...(current ? unloadSteps(current) : []), ...loadSteps(name), idleStep])
}

/** Every handler: runs now, or after the move in progress (Klipper runs commands in order). */
function serial(fn) {
    return (p, args) => {
        reset(p)
        if (busy()) {
            run.pending.push(() => fn(p, args))
            return
        }
        fn(p, args)
    }
}

const tone = (hex, amount) =>
    hex.replace(/[0-9a-f]{2}/gi, (c) =>
        Math.max(0, Math.min(255, parseInt(c, 16) + amount))
            .toString(16)
            .padStart(2, '0')
            .toUpperCase()
    )

const gcode = {
    CHANGE_TOOL: (p, { kv }) => changeTool(p, kv.LANE),
    ...Object.fromEntries(
        TOOLS.map((t) => [
            t,
            (p) => {
                const name = LANES.find((n) => [lane(p, n)?.map].flat().includes(t))
                if (!name) throw new Error(`No lane is mapped to ${t}`)
                changeTool(p, name)
            },
        ])
    ),
    TOOL_UNLOAD: (p, { kv }) => {
        const name = kv.LANE ?? afc(p).current_load
        if (!name) return info(p, 'No lane is loaded in the toolhead')
        const l = needLane(p, name, 'TOOL_UNLOAD')
        if (!l.tool_loaded) return info(p, `${name} is not loaded in the toolhead`)
        queue(p, [...unloadSteps(name), idleStep])
    },
    LANE_UNLOAD: (p, { kv }) => {
        const l = needLane(p, kv.LANE, 'LANE_UNLOAD')
        if (l.tool_loaded) throw new Error(`${kv.LANE} is loaded in the toolhead, unload it before ejecting`)
        if (!l.prep) return info(p, `${kv.LANE} is empty`)
        queue(p, [
            {
                after: 0,
                run: () => {
                    setAfc(p, { current_state: 'Ejecting' })
                    info(p, `Ejecting ${kv.LANE}`)
                },
            },
            { after: 1.8, run: () => setLane(p, kv.LANE, { load: false }) },
            {
                after: 1.2,
                run: () => {
                    setLane(p, kv.LANE, { prep: false })
                    info(p, `${kv.LANE} ejected, remove the spool`)
                },
            },
            idleStep,
        ])
    },
    SET_MAP: (p, { kv }) => {
        const l = needLane(p, kv.LANE, 'SET_MAP')
        const tool = String(kv.MAP ?? '').toUpperCase()
        if (!/^T\d+$/.test(tool)) throw new Error('SET_MAP: MAP must be a tool like T0')
        const old = [l.map].flat()[0]
        const other = LANES.find((n) => n !== kv.LANE && [lane(p, n).map].flat().includes(tool))
        if (other) setLane(p, other, { map: old })
        setLane(p, kv.LANE, { map: tool })
        info(p, other ? `${kv.LANE} mapped to ${tool}, ${other} mapped to ${old}` : `${kv.LANE} mapped to ${tool}`)
    },
    SET_RUNOUT: (p, { kv }) => {
        needLane(p, kv.LANE, 'SET_RUNOUT')
        const target = kv.RUNOUT ?? 'NONE'
        if (target !== 'NONE') needLane(p, target, 'SET_RUNOUT')
        setLane(p, kv.LANE, { runout_lane: target === 'NONE' ? null : target })
        info(p, target === 'NONE' ? `Infinite spool off for ${kv.LANE}` : `${kv.LANE} runs out into ${target}`)
    },
    SET_COLOR: (p, { kv }) => {
        needLane(p, kv.LANE, 'SET_COLOR')
        const hex = String(kv.COLOR ?? '').replace('#', '')
        if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex)) throw new Error(`SET_COLOR: invalid color "${kv.COLOR}"`)
        setLane(p, kv.LANE, { color: `#${hex}` })
        info(p, `${kv.LANE} color set to #${hex}`)
    },
    SET_MATERIAL: (p, { kv }) => {
        needLane(p, kv.LANE, 'SET_MATERIAL')
        setLane(p, kv.LANE, { material: kv.MATERIAL ?? '' })
        info(p, `${kv.LANE} material set to ${kv.MATERIAL ?? ''}`)
    },
    SET_WEIGHT: (p, { kv }) => {
        needLane(p, kv.LANE, 'SET_WEIGHT')
        const weight = parseFloat(kv.WEIGHT)
        if (!Number.isFinite(weight) || weight < 0) throw new Error(`SET_WEIGHT: invalid weight "${kv.WEIGHT}"`)
        setLane(p, kv.LANE, { weight, initial_weight: Math.max(weight, lane(p, kv.LANE).initial_weight ?? 0) })
        info(p, `${kv.LANE} weight set to ${weight}g`)
    },
    // SPOOL_ID= (empty) unlinks the spool
    SET_SPOOL_ID: (p, { kv }) => {
        const l = needLane(p, kv.LANE, 'SET_SPOOL_ID')
        if (!kv.SPOOL_ID) {
            setLane(p, kv.LANE, { spool_id: null })
            info(p, `Spool removed from ${kv.LANE}`)
            if (l.tool_loaded) setActiveSpool(null)
            return
        }
        if (!p.flags.spoolman) throw new Error('SET_SPOOL_ID: Spoolman is not configured')
        const spool = getSpool(kv.SPOOL_ID)
        if (!spool) throw new Error(`SET_SPOOL_ID: spool ${kv.SPOOL_ID} not found in Spoolman`)
        setLane(p, kv.LANE, {
            spool_id: spool.id,
            color: `#${spool.filament.color_hex.toLowerCase()}`,
            material: spool.filament.material,
            weight: spool.remaining_weight,
            initial_weight: spool.initial_weight,
            filament_name: spool.filament.name,
            td1_td: null,
            td1_color: null,
        })
        info(p, `${kv.LANE} linked to spool ${spool.id} (${spool.filament.vendor.name} ${spool.filament.name})`)
        if (l.tool_loaded) setActiveSpool(spool.id)
    },
    SET_BOWDEN_LENGTH: (p, { kv }) => {
        const key = `AFC_hub ${kv.HUB ?? HUB}`
        const hub = p.o[key]
        if (!hub) throw new Error(`SET_BOWDEN_LENGTH: unknown hub "${kv.HUB}"`)
        const raw = String(kv.LENGTH ?? '')
        const value = /^[+-]/.test(raw) ? hub.afc_bowden_length + parseFloat(raw) : parseFloat(raw)
        if (!Number.isFinite(value)) throw new Error(`SET_BOWDEN_LENGTH: invalid length "${raw}"`)
        info(p, `afc_bowden_length: old ${hub.afc_bowden_length.toFixed(1)}mm, new ${value.toFixed(1)}mm`)
        p.set(key, { afc_bowden_length: value })
    },
    SET_HUB_DIST: (p, { kv }) => {
        const l = needLane(p, kv.LANE, 'SET_HUB_DIST')
        const value = parseFloat(kv.LENGTH)
        if (!Number.isFinite(value)) throw new Error(`SET_HUB_DIST: invalid length "${kv.LENGTH}"`)
        info(p, `${kv.LANE} dist_hub: old ${l.dist_hub.toFixed(1)}mm, new ${value.toFixed(1)}mm`)
        setLane(p, kv.LANE, { dist_hub: value })
    },
    SAVE_HUB_DIST: (p, { kv }) => {
        const l = needLane(p, kv.LANE, 'SAVE_HUB_DIST')
        info(p, `dist_hub: ${l.dist_hub} saved to AFC_${UNIT}.cfg [AFC_stepper ${kv.LANE}]`)
    },
    UPDATE_TOOLHEAD_SENSORS: (p, { kv }) => {
        const key = `AFC_extruder ${kv.EXTRUDER ?? EXTRUDER}`
        const ex = p.o[key]
        if (!ex) throw new Error(`UPDATE_TOOLHEAD_SENSORS: unknown extruder "${kv.EXTRUDER}"`)
        const fields = {
            TOOL_STN: 'tool_stn',
            TOOL_STN_UNLOAD: 'tool_stn_unload',
            TOOL_AFTER_EXTRUDER: 'tool_sensor_after_extruder',
        }
        const patch = {}
        for (const [param, field] of Object.entries(fields)) {
            if (kv[param] === undefined) continue
            const value = parseFloat(kv[param])
            if (!Number.isFinite(value)) throw new Error(`UPDATE_TOOLHEAD_SENSORS: invalid ${param}`)
            info(p, `${field}: old ${ex[field]}mm, new ${value}mm`)
            patch[field] = value
        }
        p.set(key, patch)
    },
    SAVE_EXTRUDER_VALUES: (p, { kv }) => {
        const ex = p.o[`AFC_extruder ${kv.EXTRUDER ?? EXTRUDER}`]
        if (!ex) throw new Error(`SAVE_EXTRUDER_VALUES: unknown extruder "${kv.EXTRUDER}"`)
        info(
            p,
            `tool_stn: ${ex.tool_stn}, tool_stn_unload: ${ex.tool_stn_unload}, tool_sensor_after_extruder: ${ex.tool_sensor_after_extruder} saved to AFC_Hardware.cfg [AFC_extruder ${kv.EXTRUDER ?? EXTRUDER}]`
        )
    },
    AFC_CLEAR_MESSAGE: (p) => setAfc(p, { message: { message: '', type: '' } }),
    TURN_ON_AFC_LED: (p) => {
        setAfc(p, { led_state: true })
        info(p, 'AFC LEDs on')
    },
    TURN_OFF_AFC_LED: (p) => {
        setAfc(p, { led_state: false })
        info(p, 'AFC LEDs off')
    },
    AFC_GET_TD_ONE_DATA: (p) => {
        if (!afc(p).td1_present) throw new Error('No TD-1 device found')
        for (const name of LANES) {
            const l = lane(p, name)
            if (!(l.load && l.prep)) continue
            const hex = l.color.replace('#', '').slice(0, 6)
            const lum = parseInt(hex.slice(0, 2), 16) + parseInt(hex.slice(2, 4), 16) + parseInt(hex.slice(4, 6), 16)
            const td = (0.4 + (lum / 765) * 4.6).toFixed(1)
            const color = tone(hex, -4)
            setLane(p, name, { td1_td: td, td1_color: color })
            info(p, `${name}: TD ${td}, color #${color}`)
        }
    },
    AFC_BRUSH: (p) => {
        if (!p.o.toolhead.homed_axes.includes('xyz')) throw new Error('AFC_BRUSH: home all axes first')
        info(p, 'AFC_Brush: Clean Nozzle')
    },
    AFC_PARK: (p) => {
        if (!p.o.toolhead.homed_axes.includes('xyz')) throw new Error('AFC_PARK: home all axes first')
        info(p, 'AFC_Park: Park Nozzle')
    },
    AFC_STATUS: (p) => {
        const rows = LANES.map((n) => {
            const l = lane(p, n)
            const state = l.tool_loaded ? 'in toolhead' : l.load ? 'ready' : l.prep ? 'prep' : 'empty'
            return `${n} (${[l.map].flat().join(',')}): ${state}${l.material ? `, ${l.material}` : ''}`
        })
        info(p, `${UNIT_ENTRY}\n${rows.join('\n')}`)
    },
    // Without parameters it opens the calibration prompt, like AFC's menu
    AFC_CALIBRATION: (p, { kv }) => {
        if (kv.CANCEL) return info(p, 'action:prompt_end')
        if (!kv.UNIT && !kv.LANE && !kv.BOWDEN) {
            for (const line of [
                'action:prompt_begin AFC Calibration',
                'action:prompt_text Calibrate the distance from each lane to the hub, or the bowden length from the hub to the toolhead.',
                `action:prompt_button All lanes in ${UNIT}|AFC_CALIBRATION UNIT=${UNIT}|primary`,
                ...LANES.filter((n) => lane(p, n).prep).map(
                    (n) => `action:prompt_button ${n}|AFC_CALIBRATION LANE=${n}|secondary`
                ),
                `action:prompt_button Bowden length|AFC_CALIBRATION BOWDEN=${afc(p).current_load ?? 'lane1'}|info`,
                'action:prompt_footer_button Cancel|AFC_CALIBRATION CANCEL=1|warning',
                'action:prompt_show',
            ])
                info(p, line)
            return
        }
        info(p, 'action:prompt_end')
        const lanes = kv.UNIT ? LANES.filter((n) => lane(p, n).prep) : kv.LANE ? [kv.LANE] : []
        for (const n of lanes) needLane(p, n, 'AFC_CALIBRATION')
        const steps = [{ after: 0, run: () => setAfc(p, { current_state: 'Moving' }) }]
        for (const n of lanes)
            steps.push({
                after: 2.5,
                run: () => {
                    const value = Math.round((DIST_HUB[n] + (Math.random() - 0.5) * 2) * 10) / 10
                    setLane(p, n, { dist_hub: value })
                    info(p, `${n} dist_hub: ${value}mm`)
                },
            })
        if (kv.BOWDEN)
            steps.push({
                after: 6,
                run: () => {
                    const value = Math.round((1750 + (Math.random() - 0.5) * 8) * 10) / 10
                    p.set(`AFC_hub ${HUB}`, { afc_bowden_length: value })
                    info(p, `afc_bowden_length: ${value}mm`)
                },
            })
        steps.push({ after: 0.4, run: () => info(p, 'Calibration done, run SAVE_HUB_DIST to keep the values') })
        steps.push(idleStep)
        queue(p, steps)
    },
}

/* ---------- objects and config ---------- */

function objects(flags) {
    const lanes = Object.fromEntries(LANES.map((n, i) => [laneKey(n), laneObject(n, i, flags)]))
    return {
        AFC: {
            current_load: 'lane1',
            current_lane: 'lane1',
            current_state: 'Idle',
            current_toolchange: 0,
            error_state: false,
            bypass_state: false,
            led_state: true,
            td1_present: true,
            message: { message: '', type: '' },
            units: [UNIT_ENTRY],
            lanes: [...LANES],
            extruders: [EXTRUDER],
            hubs: [HUB],
        },
        [UNIT_OBJECT]: { lanes: [...LANES], hubs: [HUB] },
        ...lanes,
        [`AFC_hub ${HUB}`]: { state: true, afc_bowden_length: 1750 },
        [`AFC_buffer ${BUFFER}`]: { state: 'Trailing' },
        [`AFC_extruder ${EXTRUDER}`]: {
            lanes: [...LANES],
            lane_loaded: 'lane1',
            tool_start: '^EBBCan:gpio21',
            tool_start_status: true,
            tool_end_status: true,
            tool_stn: 72,
            tool_stn_unload: 100,
            tool_sensor_after_extruder: 10,
        },
        ...Object.fromEntries(Object.keys(MACROS).map((k) => [`gcode_macro ${k}`, {}])),
    }
}

function settings() {
    return {
        afc: {
            velocity: 100,
            accel: 2000,
            short_moves_speed: 25,
            long_moves_speed: 150,
            tool_cut: true,
            tool_cut_cmd: 'AFC_CUT',
            park: true,
            park_cmd: 'AFC_PARK',
            wipe: true,
            wipe_cmd: 'AFC_BRUSH',
            poop: false,
            kick: false,
            form_tip: false,
            default_material_temps: ['PLA:210', 'ABS:235', 'ASA:235', 'PETG:240'],
            load_to_hub: true,
        },
        'afc_boxturtle turtle_1': { hub: HUB, buffer: BUFFER, extruder: EXTRUDER, led_name: 'AFC_Indicator' },
        ...Object.fromEntries(
            LANES.map((n, i) => [
                `afc_stepper ${n}`,
                {
                    unit: `${UNIT}:${i + 1}`,
                    step_pin: `Turtle_1:M${i + 1}_STEP`,
                    dir_pin: `Turtle_1:M${i + 1}_DIR`,
                    prep: `^Turtle_1:TRG${i + 1}`,
                    load: `Turtle_1:EXT${i + 1}`,
                    dist_hub: DIST_HUB[n],
                    park_dist: 10,
                    led_index: `AFC_Indicator:${i + 1}`,
                    afc_motor_rwd: `Turtle_1:MOT${i + 1}_RWD`,
                    afc_motor_fwd: `Turtle_1:MOT${i + 1}_FWD`,
                },
            ])
        ),
        [`afc_hub ${HUB.toLowerCase()}`]: {
            afc_bowden_length: 1750,
            move_dis: 50,
            cut: false,
            switch_pin: '^Turtle_1:HUB',
            assisted_retract: false,
        },
        [`afc_buffer ${BUFFER.toLowerCase()}`]: {
            advance_pin: '^EBBCan:gpio23',
            trailing_pin: '^EBBCan:gpio24',
            multiplier_high: 1.1,
            multiplier_low: 0.9,
        },
        [`afc_extruder ${EXTRUDER}`]: {
            pin_tool_start: '^EBBCan:gpio21',
            pin_tool_end: '^EBBCan:gpio22',
            tool_stn: 72,
            tool_stn_unload: 100,
            tool_sensor_after_extruder: 10,
            tool_unload_speed: 25,
            tool_load_speed: 25,
        },
        ...Object.fromEntries(
            Object.entries(MACROS).map(([k, v]) => [
                `gcode_macro ${k.toLowerCase()}`,
                { gcode: v.gcode, description: v.help },
            ])
        ),
    }
}

/* ---------- add-on ---------- */

export default {
    flag: 'afc',
    objects,
    settings,
    commands: COMMANDS,
    gcode: Object.fromEntries(Object.entries(gcode).map(([k, fn]) => [k, serial(fn)])),

    tick(p, dt) {
        reset(p)
        // lanes follow the weight of their spool (Spoolman counts the print's filament)
        if (p.flags.spoolman)
            for (const n of LANES) {
                const l = lane(p, n)
                const spool = l?.spool_id ? getSpool(l.spool_id) : null
                if (spool && Math.abs(spool.remaining_weight - l.weight) >= 0.1)
                    setLane(p, n, { weight: spool.remaining_weight })
            }
        if (!run.steps.length) {
            const next = run.pending.shift()
            if (next) {
                try {
                    next()
                } catch (e) {
                    p.respond(`!! ${e.message}`)
                }
            }
            return
        }
        run.t += dt
        while (run.steps.length && run.t >= run.steps[0].after) {
            const step = run.steps.shift()
            run.t -= step.after
            step.run(p)
        }
        if (!run.steps.length) run.t = 0
    },

    rpc: {
        // One sample file is a two-color print with AFC (per-tool weights, types and colors)
        'server.files.metadata': ({ filename }, _ctx, api) => {
            const m = metadataFor(api.DATA, filename)
            if (!m) throw Object.assign(new Error(`Metadata not available for <${filename}>`), { code: 404 })
            if (filename !== MULTI_COLOR_FILE) return m
            return {
                ...m,
                filament_name: 'PolyLite ASA Red;PolyLite ASA Black',
                filament_type: 'ASA;ASA',
                filament_colors: ['#E5484D', '#1C1C1E'],
                extruder_colors: ['#E5484D', '#1C1C1E'],
                filament_weights: [8.6, 3.6],
                filament_change_count: 64,
            }
        },
    },

    // /mock/afc/insert?lane=lane4[&spool=4][&stage=prep]: a spool put into a lane
    async http(req, url, { send, api }) {
        if (url.pathname !== '/mock/afc/insert') return false
        const p = api.printer
        const name = url.searchParams.get('lane') ?? 'lane4'
        if (!p.flags.afc || !lane(p, name)) {
            send(400, { error: `unknown lane ${name}` })
            return true
        }
        const spool = url.searchParams.get('spool')
        setLane(p, name, { prep: true })
        info(p, `${name} prep sensor triggered`)
        if (url.searchParams.get('stage') !== 'prep')
            setTimeout(() => {
                setLane(p, name, { load: true })
                info(p, `${name} loaded to the load sensor`)
                if (spool) p.run(`SET_SPOOL_ID LANE=${name} SPOOL_ID=${spool}`)
            }, 1200)
        api.record('control', { afc_insert: name, spool })
        send(200, { result: 'ok', lane: name })
        return true
    },

    scenarios: {
        'afc-error': (api) => {
            const p = api.printer
            p.rebuild({})
            setAfc(p, {
                error_state: true,
                current_state: 'Error',
                current_load: null,
                current_lane: 'lane2',
                message: {
                    message:
                        'lane2 did not reach the hub sensor.\nCheck the lane for a tangle, then run LANE_UNLOAD LANE=lane2.',
                    type: 'error',
                },
            })
            setLane(p, 'lane1', { tool_loaded: false })
            p.set(`AFC_extruder ${EXTRUDER}`, { lane_loaded: null, tool_start_status: false, tool_end_status: false })
            p.set(`AFC_hub ${HUB}`, { state: false })
        },
        'afc-bypass': (api) => {
            const p = api.printer
            p.rebuild({})
            setAfc(p, { bypass_state: true, current_load: null, current_lane: null })
            setLane(p, 'lane1', { tool_loaded: false })
            p.set(`AFC_extruder ${EXTRUDER}`, { lane_loaded: null })
            p.set(`AFC_hub ${HUB}`, { state: false })
        },
    },
}
