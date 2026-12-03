// Config history: the printer-YYYYMMDD_HHMMSS.cfg backups Klipper keeps on every SAVE_CONFIG.
// At startup the config folder gets six earlier states of printer.cfg (PID values, z_offset and
// the bed mesh changing over time, max_accel raised, a macro line and [input_shaper] added), and
// printer.cfg gets a SAVE_CONFIG block. SAVE_CONFIG then works like Klipper's: it keeps the old
// file as a new backup, writes the pending items into the block and restarts.
//
//   npm run mock -- --fresh          # writes the backups again
//   curl "http://127.0.0.1:7125/mock/flags?config_history=0"

import fs from 'node:fs'
import path from 'node:path'

const SAMPLE = new URL('../sample-printer.cfg', import.meta.url)
const HEADER = [
    '#*# <---------------------- SAVE_CONFIG ---------------------->',
    '#*# DO NOT EDIT THIS BLOCK OR BELOW. The contents are auto-generated.',
    '#*#',
]
const DAY = 86400 * 1000

let api = null

const pad = (n) => String(n).padStart(2, '0')
const backupName = (d) =>
    `printer-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_` +
    `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.cfg`

/** A 25 x 25 mesh like the mock printer's: a dome with a little twist, rows of Klipper's six decimals. */
function meshRows(dome, twist, tilt) {
    const n = 25
    const rows = []
    for (let j = 0; j < n; j++) {
        const row = []
        for (let i = 0; i < n; i++) {
            const u = (i / (n - 1)) * 2 - 1,
                v = (j / (n - 1)) * 2 - 1
            const z = dome * (0.5 - (u * u + v * v) / 2.2) + twist * u * v + tilt * u - 0.008 * v
            row.push(z.toFixed(6))
        }
        rows.push(row.join(', '))
    }
    return rows
}

function meshSection(rows) {
    return [
        ['version', '1'],
        ['points', ['', ...rows.map((r) => `\t  ${r}`)]],
        ['x_count', '25'],
        ['y_count', '25'],
        ['mesh_x_pps', '0'],
        ['mesh_y_pps', '0'],
        ['algo', 'bicubic'],
        ['tension', '0.2'],
        ['min_x', '25.0'],
        ['max_x', '325.0'],
        ['min_y', '25.0'],
        ['max_y', '325.0'],
    ]
}

const BEACON_MODEL = [
    [
        'model_coef',
        ['1.5224920511882164,', '\t  1.8358613027295543,', '\t  0.7631209865210542,', '\t  0.3412906118862371'],
    ],
    ['model_domain', '1.8622473224312412e-07,1.9620195768498157e-07'],
    ['model_range', '0.200000,5.000000'],
    ['model_temp', '41.858217'],
    ['model_offset', '0.00000'],
]

const pid = (kp, ki, kd) => [
    ['control', 'pid'],
    ['pid_kp', kp],
    ['pid_ki', ki],
    ['pid_kd', kd],
]

/** Earlier states, oldest first: days before now, changes to the sample body, the SAVE_CONFIG block. */
const VERSIONS = [
    {
        daysAgo: 109,
        time: [21, 12, 40],
        body: { maxAccel: 4000, meshInMacro: false },
        auto: {
            extruder: pid('28.364', '1.637', '122.901'),
            beacon: [['z_offset', '1.960']],
            'beacon model default': BEACON_MODEL,
            'bed_mesh default': meshSection(meshRows(0.104, 0.041, 0.016)),
        },
    },
    {
        daysAgo: 92,
        time: [18, 3, 11],
        body: { maxAccel: 4000, meshInMacro: false },
        auto: {
            extruder: pid('27.912', '1.588', '122.660'),
            beacon: [['z_offset', '1.960']],
            'beacon model default': BEACON_MODEL,
            'bed_mesh default': meshSection(meshRows(0.101, 0.039, 0.015)),
        },
    },
    {
        daysAgo: 71,
        time: [9, 47, 52],
        body: { maxAccel: 5000, meshInMacro: false },
        auto: {
            extruder: pid('27.912', '1.588', '122.660'),
            beacon: [['z_offset', '1.985']],
            'beacon model default': BEACON_MODEL,
            'bed_mesh default': meshSection(meshRows(0.101, 0.039, 0.015)),
        },
    },
    {
        daysAgo: 53,
        time: [20, 31, 5],
        body: { maxAccel: 5000, meshInMacro: true },
        auto: {
            extruder: pid('27.912', '1.588', '122.660'),
            heater_bed: pid('61.208', '2.531', '370.104'),
            beacon: [['z_offset', '1.985']],
            'beacon model default': BEACON_MODEL,
            'bed_mesh default': meshSection(meshRows(0.097, 0.037, 0.013)),
        },
    },
    {
        daysAgo: 30,
        time: [14, 8, 26],
        body: { maxAccel: 6000, meshInMacro: true },
        auto: {
            extruder: pid('27.912', '1.588', '122.660'),
            heater_bed: pid('61.208', '2.531', '370.104'),
            input_shaper: [
                ['shaper_type_x', 'mzv'],
                ['shaper_freq_x', '61.8'],
                ['shaper_type_y', 'mzv'],
                ['shaper_freq_y', '42.4'],
            ],
            beacon: [['z_offset', '1.985']],
            'beacon model default': BEACON_MODEL,
            'bed_mesh default': meshSection(meshRows(0.094, 0.036, 0.013)),
        },
    },
    {
        daysAgo: 9,
        time: [11, 55, 3],
        body: { maxAccel: 6000, meshInMacro: true },
        auto: {
            extruder: pid('26.213', '1.912', '89.834'),
            heater_bed: pid('58.437', '2.347', '363.769'),
            input_shaper: [
                ['shaper_type_x', 'mzv'],
                ['shaper_freq_x', '61.8'],
                ['shaper_type_y', 'mzv'],
                ['shaper_freq_y', '42.4'],
            ],
            beacon: [['z_offset', '2.010']],
            'beacon model default': BEACON_MODEL,
            'bed_mesh default': meshSection(meshRows(0.092, 0.035, 0.012)),
        },
    },
]

/** What printer.cfg holds now: the last backup plus one more SAVE_CONFIG (z_offset, mesh, a new profile). */
const CURRENT = {
    body: { maxAccel: 6000, meshInMacro: true },
    auto: {
        ...VERSIONS[VERSIONS.length - 1].auto,
        beacon: [['z_offset', '2.035']],
        'bed_mesh default': meshSection(meshRows(0.09, 0.035, 0.012)),
        'bed_mesh ASA-110C': meshSection(meshRows(0.13, 0.03, 0.021)),
    },
}

/** The sample config as it was at an earlier state. */
function bodyFor(sample, { maxAccel, meshInMacro }) {
    let body = sample.replace(/^max_accel: \d+$/m, `max_accel: ${maxAccel}`)
    if (!meshInMacro) body = body.replace(/^ {4}BED_MESH_CALIBRATE ADAPTIVE=1\n/m, '')
    return body
}

/** Splits printer.cfg into the body and the SAVE_CONFIG sections ({ name: [[key, value | lines]] }). */
function split(text) {
    const lines = text.replace(/\r\n?/g, '\n').split('\n')
    const at = lines.findIndex((l) => l.startsWith('#*# <-'))
    if (at === -1) return { body: text, auto: {} }
    const auto = {}
    let section = null
    for (const raw of lines.slice(at + 3)) {
        if (!raw.startsWith('#*#')) continue
        const line = raw.slice(4)
        const header = /^\[([^\]]+)\]/.exec(line)
        if (header) {
            section = auto[header[1]] = []
            continue
        }
        if (!section || line.trim() === '') continue
        const last = section[section.length - 1]
        if (/^\s/.test(line) && last) {
            if (!Array.isArray(last[1])) last[1] = [last[1]]
            last[1].push(line)
            continue
        }
        const m = /^([^=:]+?)\s*[=:]\s*(.*)$/.exec(line)
        if (m) section.push([m[1], m[2]])
    }
    return { body: lines.slice(0, at).join('\n').replace(/\n+$/, '\n'), auto }
}

/** Writes the file like Klipper: options set in the block are commented out above it. */
function compose(body, auto) {
    let current = null
    const lines = body.split('\n').map((line) => {
        const header = /^\[([^\]]+)\]/.exec(line)
        if (header) current = header[1]
        const option = /^([a-z_0-9]+)\s*[:=]/i.exec(line)
        if (option && current && auto[current]?.some(([key]) => key === option[1].toLowerCase())) return `#${line}`
        return line
    })
    const out = [...lines.join('\n').replace(/\n+$/, '').split('\n'), '', ...HEADER]
    Object.entries(auto).forEach(([name, options], i) => {
        if (i) out.push('#*#')
        out.push(`#*# [${name}]`)
        for (const [key, value] of options) {
            const valueLines = Array.isArray(value) ? value : [value]
            out.push(`#*# ${key} = ${valueLines[0]}`.trimEnd())
            for (const extra of valueLines.slice(1)) out.push(`#*# ${extra}`)
        }
    })
    return out.join('\n') + '\n'
}

function notify(action, file) {
    const st = fs.statSync(path.join(api.DATA, 'config', file))
    api.broadcast('notify_filelist_changed', [
        {
            action,
            item: { root: 'config', path: file, modified: st.mtimeMs / 1000, size: st.size, permissions: 'rw' },
        },
    ])
}

/** The pending SAVE_CONFIG items, applied to the block the way Klipper's modules write them. */
function applyPending(printer, auto) {
    const pending = printer.o.configfile.save_config_pending_items ?? {}
    for (const [section, values] of Object.entries(pending)) {
        const mesh = /^bed_mesh (.+)$/.exec(section)
        if (mesh) {
            const profile = printer.o.bed_mesh.profiles?.[mesh[1]]
            if (!profile) delete auto[section]
            else auto[section] = meshSection(profile.points.map((row) => row.map((z) => z.toFixed(6)).join(', ')))
            continue
        }
        if (section.startsWith('beacon model')) {
            auto[section] = BEACON_MODEL.map(([k, v]) =>
                k === 'model_temp' ? [k, (40 + Math.random() * 4).toFixed(6)] : [k, v]
            )
            continue
        }
        const options = (auto[section] ??= [])
        for (const [key, raw] of Object.entries(values)) {
            const existing = options.find(([k]) => k === key)
            let num = Number(raw)
            // the mock queues Z_OFFSET_APPLY_PROBE as the gcode offset; Klipper subtracts that from z_offset
            if (key === 'z_offset' && existing && Number.isFinite(Number(existing[1]))) num += Number(existing[1])
            const value = raw !== '' && Number.isFinite(num) ? num.toFixed(3) : String(raw)
            if (existing) existing[1] = value
            else options.push([key, value])
        }
    }
}

export default {
    flag: 'config_history',
    defaultOn: true,

    init(a) {
        api = a
        if (!api.printer.flags.config_history) return
        const dir = path.join(api.DATA, 'config')
        const sample = fs.readFileSync(SAMPLE, 'utf8').replace(/\r\n?/g, '\n')
        const cfg = path.join(dir, 'printer.cfg')

        const hasBackups = fs.readdirSync(dir).some((f) => /^printer-\d{8}_\d{6}\.cfg$/.test(f))
        if (!hasBackups) {
            const now = Date.now()
            for (const v of VERSIONS) {
                const d = new Date(now - v.daysAgo * DAY)
                d.setHours(...v.time, 0)
                const file = path.join(dir, backupName(d))
                fs.writeFileSync(file, compose(bodyFor(sample, v.body), v.auto))
                fs.utimesSync(file, d, d)
            }
        }
        // the untouched sample gets the SAVE_CONFIG block the newest backup leads up to
        if (fs.existsSync(cfg) && fs.readFileSync(cfg, 'utf8').replace(/\r\n?/g, '\n') === sample)
            fs.writeFileSync(cfg, compose(bodyFor(sample, CURRENT.body), CURRENT.auto))
    },

    gcode: {
        SAVE_CONFIG(printer) {
            if (['printing', 'paused'].includes(printer.state))
                throw new Error('SAVE_CONFIG is not allowed while printing')
            const dir = path.join(api.DATA, 'config')
            const cfg = path.join(dir, 'printer.cfg')
            const old = fs.readFileSync(cfg, 'utf8')
            const backup = backupName(new Date())
            fs.writeFileSync(path.join(dir, backup), old)
            const { body, auto } = split(old)
            applyPending(printer, auto)
            fs.writeFileSync(cfg, compose(body, auto))
            notify('create_file', backup)
            notify('modify_file', 'printer.cfg')
            printer.set('configfile', { save_config_pending: false, save_config_pending_items: {} })
            printer.wantsRestart = 'restart'
        },
    },
}
