#!/usr/bin/env node
// Mock Moonraker for developing the Mainsail UI without a real printer.
//
//   node tools/mock-moonraker/server.mjs [--port 7125] [--scenario idle] [--speed 1] [--fresh] [--flags afc,mmu]
//
// Listens on 127.0.0.1 only. Implements the JSON-RPC methods and HTTP
// endpoints Mainsail uses, simulates a Voron 2.4 350, and logs every inbound
// call and G-code line (logs/rpc.log, logs/gcode.log, and GET /mock/log).
// See README.md for the control endpoints.

import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { WebSocketServer } from 'ws'
import { Printer, DEFAULT_FLAGS, ADDONS, activeAddons, registerAddon } from './printer.mjs'
import { FIXTURES, prepareFiles, metadataFor, getDirectory } from './files.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const args = Object.fromEntries(
    process.argv.slice(2).reduce((acc, a, i, all) => {
        if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : 'true'])
        return acc
    }, [])
)
const PORT = Number(args.port ?? 7125)
const DATA = path.join(HERE, '.data')
const LOGS = path.join(HERE, 'logs')
if (args.fresh === 'true') fs.rmSync(DATA, { recursive: true, force: true })
fs.mkdirSync(DATA, { recursive: true })
fs.mkdirSync(LOGS, { recursive: true })
prepareFiles(DATA)

const now = () => Date.now() / 1000
const ROOTS = ['config', 'logs', 'gcodes', 'config_examples', 'docs']
for (const r of ROOTS) fs.mkdirSync(path.join(DATA, r), { recursive: true })

/* ---------- command log (the parity check reads this) ---------- */

const logEntries = []
function record(kind, data) {
    const entry = { seq: logEntries.length, time: new Date().toISOString(), kind, ...data }
    logEntries.push(entry)
    fs.appendFileSync(path.join(LOGS, kind === 'gcode' ? 'gcode.log' : 'rpc.log'), JSON.stringify(entry) + '\n')
}

/* ---------- database (persisted) ---------- */

const DB_FILE = path.join(DATA, 'database.json')
const db = fs.existsSync(DB_FILE)
    ? JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))
    : { mainsail: {}, maintenance: {}, moonraker: {} }
const saveDb = () => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2))
const getPath = (obj, key) =>
    key ? key.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj) : obj
function setPath(obj, key, value) {
    const parts = key.split('.')
    let o = obj
    for (const p of parts.slice(0, -1)) o = o[p] && typeof o[p] === 'object' ? o[p] : (o[p] = {})
    o[parts.at(-1)] = value
}
function delPath(obj, key) {
    const parts = key.split('.')
    const parent = getPath(obj, parts.slice(0, -1).join('.'))
    if (!parent || !(parts.at(-1) in parent)) return undefined
    const v = parent[parts.at(-1)]
    delete parent[parts.at(-1)]
    return v
}
const rpcError = (code, message, data) => Object.assign(new Error(message), { code, data })

/* ---------- history and job queue ---------- */

const history = []
let jobCounter = 1
const newJobId = () => String(jobCounter++).padStart(6, '0').toUpperCase()
;(() => {
    const pick = [0, 1, 2, 3, 4, 5, 6, 7, 1, 3, 2, 0, 5, 4, 7, 6, 1, 0, 3, 2]
    const status = [
        'completed',
        'completed',
        'completed',
        'cancelled',
        'completed',
        'completed',
        'completed',
        'completed',
        'completed',
        'error',
        'completed',
        'completed',
        'completed',
        'cancelled',
        'completed',
        'completed',
        'completed',
        'completed',
        'completed',
        'completed',
    ]
    let t = now() - 4 * 3600
    pick.forEach((fi, i) => {
        const f = FIXTURES[fi]
        const done = status[i] === 'completed'
        const dur = done ? f.time * (1.02 + (i % 5) * 0.01) : f.time * (0.15 + (i % 4) * 0.12)
        history.push({
            job_id: newJobId(),
            exists: true,
            filename: f.name,
            status: status[i],
            start_time: t - dur,
            end_time: t,
            print_duration: dur,
            total_duration: dur * 1.05,
            filament_used: f.fil * (dur / f.time / 1.03),
            metadata: metadataFor(DATA, f.name),
            user: null,
            auxiliary_data: [],
        })
        t -= (8 + ((i * 7) % 30)) * 3600
    })
})()
const historyTotals = () => {
    const jobs = history
    return {
        job_totals: {
            total_jobs: jobs.length,
            total_time: jobs.reduce((a, j) => a + j.total_duration, 0),
            total_print_time: jobs.reduce((a, j) => a + j.print_duration, 0),
            total_filament_used: jobs.reduce((a, j) => a + j.filament_used, 0),
            longest_job: Math.max(0, ...jobs.map((j) => j.total_duration)),
            longest_print: Math.max(0, ...jobs.map((j) => j.print_duration)),
        },
        auxiliary_totals: [],
    }
}

let queue = [FIXTURES[1].name, FIXTURES[7].name].map((filename) => ({
    filename,
    job_id: newJobId(),
    time_added: now() - 600,
}))
let queueState = 'ready'
const queueView = () => ({
    queued_jobs: queue.map((j) => ({ ...j, time_in_queue: now() - j.time_added })),
    queue_state: queueState,
})

/* ---------- klippy state ---------- */

const klippy = { connected: true, state: 'ready', message: 'Printer is ready' }
const gcodeStore = []
const tempStore = {}
const TEMP_STORE_SIZE = 1200
const TEMP_OBJECTS = ['extruder', 'heater_bed', 'temperature_sensor chamber']

const clients = new Set()
const broadcast = (method, params) => {
    const msg = JSON.stringify({ jsonrpc: '2.0', method, params })
    for (const c of clients) if (c.readyState === 1) c.send(msg)
}

function respond(line) {
    gcodeStore.push({ message: line, time: now(), type: 'response' })
    if (gcodeStore.length > 1000) gcodeStore.shift()
    broadcast('notify_gcode_response', [line])
}

// Add-ons register before the printer is built, so their flags exist (see addons/README.md)
const ADDON_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'addons')
if (fs.existsSync(ADDON_DIR))
    for (const file of fs
        .readdirSync(ADDON_DIR)
        .filter((f) => f.endsWith('.mjs'))
        .sort())
        registerAddon((await import(pathToFileURL(path.join(ADDON_DIR, file)).href)).default)
const startFlags = { ...DEFAULT_FLAGS }
for (const name of String(args.flags ?? '')
    .split(',')
    .filter(Boolean))
    startFlags[name] = true

const printer = new Printer({
    flags: startFlags,
    files: { metadata: (f) => metadataFor(DATA, f) },
    onResponse: respond,
    onPrintEnd: (job) => {
        const entry = history.find((h) => h.job_id === job.historyId)
        if (!entry) return
        Object.assign(entry, {
            status: job.status === 'complete' ? 'completed' : job.status,
            end_time: now(),
            print_duration: job.print_duration,
            total_duration: job.total_duration,
            filament_used: job.filament_used,
        })
        broadcast('notify_history_changed', [{ action: 'finished', job: entry }])
    },
})
printer.timeScale = Number(args.speed ?? 1)

/** What add-ons get to work with. */
const addonApi = () => ({
    printer,
    klippy,
    broadcast,
    respond,
    record,
    db,
    saveDb,
    now,
    startPrint,
    restartKlippy,
    rpcError,
    DATA,
})
const liveAddons = () => activeAddons(printer.flags)

function seedTempStore() {
    for (const name of TEMP_OBJECTS) {
        const t = printer.o[name].temperature
        tempStore[name] = { temperatures: Array(TEMP_STORE_SIZE).fill(t) }
        if (name !== 'temperature_sensor chamber') {
            tempStore[name].targets = Array(TEMP_STORE_SIZE).fill(printer.o[name].target)
            tempStore[name].powers = Array(TEMP_STORE_SIZE).fill(printer.o[name].power)
        }
    }
}
seedTempStore()

function startPrint(filename) {
    printer.start(filename)
    const entry = {
        job_id: newJobId(),
        exists: true,
        filename,
        status: 'in_progress',
        start_time: now(),
        end_time: null,
        print_duration: 0,
        total_duration: 0,
        filament_used: 0,
        metadata: metadataFor(DATA, filename),
        user: null,
        auxiliary_data: [],
    }
    history.unshift(entry)
    printer.job.historyId = entry.job_id
    broadcast('notify_history_changed', [{ action: 'added', job: entry }])
}

/** Simulates Klipper restarting: disconnect, startup, then ready with fresh objects. */
function restartKlippy({ firmware = false, flags } = {}) {
    if (flags) printer.rebuild(flags)
    klippy.connected = false
    klippy.state = 'disconnected'
    broadcast('notify_klippy_disconnected', [])
    setTimeout(() => {
        printer.rebuild({})
        printer.set('toolhead', { homed_axes: '' })
        klippy.connected = true
        setKlippyState('startup', firmware ? 'Firmware restart in progress' : 'Printer is restarting')
        setTimeout(() => {
            setKlippyState('ready', 'Printer is ready')
            broadcast('notify_klippy_ready', [])
        }, 1000)
    }, 800)
}

function setKlippyState(state, message) {
    klippy.state = state
    klippy.message = message
    printer.o.webhooks = { state, state_message: message }
    printer.changed.set('webhooks', { state, state_message: message })
}

function emergencyStop() {
    if (printer.job) printer.finish('error', 'Shutdown due to M112 command')
    printer.set('extruder', { target: 0 })
    printer.set('heater_bed', { target: 0 })
    setKlippyState(
        'shutdown',
        'Shutdown due to M112 command\nOnce the underlying issue is corrected, use the\n"FIRMWARE_RESTART" command to reset the firmware, reload the\nconfig, and restart the host software.\nPrinter is shutdown'
    )
    respond('!! Shutdown due to M112 command')
    broadcast('notify_klippy_shutdown', [])
}

/* ---------- scenarios ---------- */

const SCENARIOS = {
    idle: () => {
        printer.rebuild({})
    },
    cold: () => {
        printer.rebuild({})
    },
    'not-homed': () => {
        printer.rebuild({})
        printer.set('toolhead', { homed_axes: '' })
    },
    warm: () => {
        printer.rebuild({})
        printer.set('extruder', { temperature: 250, target: 250 })
        printer.set('heater_bed', { temperature: 100, target: 100 })
    },
    printing: () => {
        printer.rebuild({})
        startPrint('SB_main_body_ASA.gcode')
        printer.jumpTo('printing', 'SB_main_body_ASA.gcode', 0.42)
    },
    paused: () => {
        printer.rebuild({})
        startPrint('SB_main_body_ASA.gcode')
        printer.jumpTo('paused', 'SB_main_body_ASA.gcode', 0.42)
    },
    complete: () => {
        printer.rebuild({})
        startPrint('Voron_Design_Cube_v7.gcode')
        printer.jumpTo('complete', 'Voron_Design_Cube_v7.gcode', 1)
    },
    cancelled: () => {
        printer.rebuild({})
        startPrint('bed_fan_duct_x4_ASA.gcode')
        printer.jumpTo('cancelled', 'bed_fan_duct_x4_ASA.gcode', 0.3)
    },
    error: () => {
        printer.rebuild({})
        startPrint('cable_chain_mounts_PETG.gcode')
        printer.jumpTo('error', 'cable_chain_mounts_PETG.gcode', 0.2)
    },
    startup: () => setKlippyState('startup', 'Printer is starting up'),
    shutdown: () => emergencyStop(),
    'klippy-error': () =>
        setKlippyState(
            'error',
            "Option 'max_temp' in section 'extruder' must be specified\n\nOnce the underlying issue is corrected, use the \"RESTART\"\ncommand to reload the config and restart the host software.\nPrinter is halted"
        ),
    disconnected: () => {
        klippy.connected = false
        klippy.state = 'disconnected'
        broadcast('notify_klippy_disconnected', [])
    },
}

function applyScenario(name) {
    const fromAddon = ADDONS.find((a) => a.scenarios?.[name])
    const fn = SCENARIOS[name] ?? (fromAddon && (() => fromAddon.scenarios[name](addonApi())))
    if (!fn) throw new Error(`Unknown scenario "${name}". Known: ${Object.keys(SCENARIOS).join(', ')}`)
    const wasReady = klippy.connected && klippy.state === 'ready'
    const needsReady = !['startup', 'shutdown', 'klippy-error', 'disconnected'].includes(name)
    klippy.connected = true
    if (needsReady) setKlippyState('ready', 'Printer is ready')
    fn()
    seedTempStore()
    record('control', { scenario: name })
    // Object sets may have changed, so make the UI re-initialize like after a Klipper restart
    if (needsReady) {
        if (!wasReady) broadcast('notify_klippy_ready', [])
        else {
            broadcast('notify_klippy_disconnected', [])
            setTimeout(() => broadcast('notify_klippy_ready', []), 300)
        }
    } else if (name !== 'disconnected' && name !== 'shutdown') broadcast('notify_klippy_shutdown', [])
}

/* ---------- JSON-RPC methods ---------- */

const COMPONENTS = [
    'klippy_connection',
    'application',
    'websockets',
    'internal_transport',
    'dbus_manager',
    'database',
    'file_manager',
    'klippy_apis',
    'secrets',
    'template',
    'shell_command',
    'machine',
    'data_store',
    'proc_stats',
    'job_state',
    'job_queue',
    'history',
    'http_client',
    'announcements',
    'webcam',
    'extensions',
    'update_manager',
    'authorization',
]

function serverInfo() {
    return {
        klippy_connected: klippy.connected,
        klippy_state: klippy.state,
        components: [...COMPONENTS, ...liveAddons().flatMap((a) => a.components ?? [])],
        failed_components: [],
        registered_directories: ROOTS,
        warnings: [],
        websocket_count: clients.size,
        moonraker_version: 'v0.9.3-mock',
        missing_klippy_requirements: [],
        api_version: [1, 5, 0],
        api_version_string: '1.5.0',
    }
}

const fileItem = (root, rel) => {
    const st = fs.statSync(path.join(DATA, root, rel))
    return { root, path: rel, modified: st.mtimeMs / 1000, size: st.size, permissions: 'rw' }
}
function splitRootPath(p) {
    const [root, ...rest] = String(p).replace(/^\/+/, '').split('/')
    if (!ROOTS.includes(root)) throw rpcError(400, `Invalid root path (${root})`)
    return [root, rest.join('/')]
}

const METHODS = {
    'server.connection.identify': () => ({ connection_id: 1001 }),
    'server.info': serverInfo,
    // Moonraker agents (an add-on lists its own and answers its requests with an rpc override)
    'server.extensions.list': () => ({ agents: liveAddons().flatMap((a) => a.agents?.() ?? []) }),
    'server.extensions.request': ({ agent }) => {
        throw rpcError(404, `Agent '${agent}' not found`)
    },
    'server.config': () => ({
        config: {
            server: {
                host: '0.0.0.0',
                port: 7125,
                ssl_port: 7130,
                klippy_uds_address: '~/printer_data/comms/klippy.sock',
            },
            data_store: { temperature_store_size: TEMP_STORE_SIZE, gcode_store_size: 1000 },
            file_manager: { enable_object_processing: true },
            history: {},
            job_queue: { load_on_startup: false },
            announcements: { subscriptions: [] },
            update_manager: { refresh_interval: 672, enable_system_updates: true },
            ...Object.assign({}, ...liveAddons().map((a) => a.config?.() ?? {})),
        },
        orig: {},
        files: [],
    }),
    'machine.system_info': () => ({
        system_info: {
            cpu_info: {
                cpu_count: 4,
                bits: '64bit',
                processor: 'aarch64',
                cpu_desc: '',
                serial_number: 'mock',
                hardware_desc: '',
                model: 'Raspberry Pi 4 Model B Rev 1.4',
                total_memory: 3981100,
                memory_units: 'kB',
            },
            sd_info: {},
            distribution: {
                name: 'Debian GNU/Linux 12 (bookworm)',
                id: 'debian',
                version: '12',
                version_parts: { major: '12', minor: '', build_number: '' },
                like: '',
                codename: 'bookworm',
            },
            available_services: ['klipper', 'moonraker', ...liveAddons().flatMap((a) => a.services ?? [])],
            instance_ids: { moonraker: 'moonraker', klipper: 'klipper' },
            service_state: {
                klipper: { active_state: 'active', sub_state: 'running' },
                moonraker: { active_state: 'active', sub_state: 'running' },
            },
            virtualization: { virt_type: 'none', virt_identifier: 'none' },
            python: { version: [3, 11, 2, 'final', 0], version_string: '3.11.2' },
            network: {
                wlan0: {
                    mac_address: '00:00:00:00:00:00',
                    ip_addresses: [{ family: 'ipv4', address: '127.0.0.1', is_link_local: false }],
                },
            },
            canbus: {},
        },
    }),
    'machine.proc_stats': () => ({
        moonraker_stats: [{ time: now(), cpu_usage: 2.1, memory: 42000, mem_units: 'kB' }],
        throttled_state: { bits: 0, flags: [] },
        cpu_temp: 48.2,
        network: { wlan0: { rx_bytes: 1e8, tx_bytes: 4e7, bandwidth: 2000 } },
        system_cpu_usage: { cpu: 9.5, cpu0: 12, cpu1: 8, cpu2: 9, cpu3: 9 },
        system_memory: { total: 3981100, available: 3100000, used: 881100 },
        system_uptime: 86400 * 3,
        websocket_connections: clients.size,
    }),

    'server.database.list': () => ({ namespaces: Object.keys(db), backups: [] }),
    'server.database.get_item': ({ namespace, key }) => {
        if (!(namespace in db)) throw rpcError(404, `Namespace '${namespace}' not found`)
        const value = getPath(db[namespace], key)
        if (value === undefined) throw rpcError(404, `Key '${key}' in namespace '${namespace}' not found`)
        return { namespace, key: key ?? null, value }
    },
    'server.database.post_item': ({ namespace, key, value }) => {
        db[namespace] ??= {}
        setPath(db[namespace], key, value)
        saveDb()
        return { namespace, key, value }
    },
    'server.database.delete_item': ({ namespace, key }) => {
        const value = delPath(db[namespace] ?? {}, key)
        if (value === undefined) throw rpcError(404, `Key '${key}' in namespace '${namespace}' not found`)
        saveDb()
        return { namespace, key, value }
    },

    'server.webcams.list': () => ({ webcams: db.webcams ? Object.values(db.webcams) : [] }),

    'server.history.list': ({ start = 0, limit = 50 } = {}) => ({
        count: history.length,
        jobs: history.slice(start, start + limit),
    }),
    'server.history.totals': historyTotals,
    'server.history.get_job': ({ uid }) => {
        const job = history.find((h) => h.job_id === uid)
        if (!job) throw rpcError(404, `Invalid job uid: ${uid}`)
        return { job }
    },
    'server.history.delete_job': ({ uid, all }) => {
        const ids = all ? history.map((h) => h.job_id) : [uid]
        for (const id of ids) {
            const i = history.findIndex((h) => h.job_id === id)
            if (i >= 0) history.splice(i, 1)
        }
        return { deleted_jobs: ids }
    },
    'server.history.reset_totals': () => ({ last_totals: historyTotals().job_totals }),

    'server.job_queue.status': queueView,
    'server.job_queue.post_job': ({ filenames = [], reset = false }) => {
        if (reset) queue = []
        for (const filename of filenames) queue.push({ filename, job_id: newJobId(), time_added: now() })
        broadcast('notify_job_queue_changed', [
            { action: 'jobs_added', updated_queue: queueView().queued_jobs, queue_state: queueState },
        ])
        return queueView()
    },
    'server.job_queue.delete_job': ({ job_ids = [], all }) => {
        queue = all ? [] : queue.filter((j) => !job_ids.includes(j.job_id))
        broadcast('notify_job_queue_changed', [
            { action: 'jobs_removed', updated_queue: queueView().queued_jobs, queue_state: queueState },
        ])
        return queueView()
    },
    'server.job_queue.pause': () => {
        queueState = 'paused'
        broadcast('notify_job_queue_changed', [
            { action: 'state_changed', updated_queue: null, queue_state: queueState },
        ])
        return queueView()
    },
    'server.job_queue.start': () => {
        queueState = 'ready'
        const next = queue.shift()
        if (next && !['printing', 'paused'].includes(printer.state)) startPrint(next.filename)
        broadcast('notify_job_queue_changed', [
            { action: 'job_loaded', updated_queue: queueView().queued_jobs, queue_state: queueState },
        ])
        return queueView()
    },
    'server.job_queue.jump': ({ job_id }) => {
        const i = queue.findIndex((j) => j.job_id === job_id)
        if (i > 0) queue.unshift(...queue.splice(i, 1))
        return queueView()
    },

    'server.announcements.list': () => ({ entries: [], feeds: ['moonraker', 'klipper'] }),
    'server.announcements.update': () => ({ entries: [], modified: false }),
    'server.announcements.dismiss': ({ entry_id }) => ({ entry_id }),
    'server.announcements.feeds': () => ({ feeds: ['moonraker', 'klipper'] }),

    'machine.update.status': () => ({
        busy: false,
        github_rate_limit: 60,
        github_requests_remaining: 58,
        github_limit_reset_time: now() + 3600,
        version_info: {
            system: { package_count: 0, package_list: [] },
            mainsail: {
                configured_type: 'web',
                channel: 'stable',
                name: 'mainsail',
                owner: 'mainsail-crew',
                version: 'v2.19.0',
                remote_version: 'v2.19.0',
                rollback_version: 'v2.18.0',
                last_error: '',
                is_valid: true,
                warnings: [],
                anomalies: [],
                info_tags: [],
            },
            moonraker: {
                configured_type: 'git_repo',
                channel: 'dev',
                name: 'moonraker',
                version: 'v0.9.3-0',
                remote_version: 'v0.9.3-0',
                rollback_version: 'v0.9.3-0',
                full_version_string: 'v0.9.3-0-mock',
                current_hash: 'mock',
                remote_hash: 'mock',
                is_valid: true,
                corrupt: false,
                is_dirty: false,
                detached: false,
                debug_enabled: false,
                pristine: true,
                commits_behind: [],
                commits_behind_count: 0,
                git_messages: [],
                anomalies: [],
                warnings: [],
                info_tags: [],
                owner: 'Arksine',
                repo_name: 'moonraker',
                branch: 'master',
                remote_alias: 'origin',
                recovery_url: '',
                remote_url: '',
            },
            klipper: {
                configured_type: 'git_repo',
                channel: 'dev',
                name: 'klipper',
                version: 'v0.12.0-0',
                remote_version: 'v0.12.0-0',
                rollback_version: 'v0.12.0-0',
                full_version_string: 'v0.12.0-0-mock',
                current_hash: 'mock',
                remote_hash: 'mock',
                is_valid: true,
                corrupt: false,
                is_dirty: false,
                detached: false,
                debug_enabled: false,
                pristine: true,
                commits_behind: [],
                commits_behind_count: 0,
                git_messages: [],
                anomalies: [],
                warnings: [],
                info_tags: [],
                owner: 'Klipper3d',
                repo_name: 'klipper',
                branch: 'master',
                remote_alias: 'origin',
                recovery_url: '',
                remote_url: '',
            },
        },
    }),
    'machine.update.refresh': () => METHODS['machine.update.status'](),

    'printer.info': () => {
        if (!klippy.connected) throw rpcError(503, 'Klippy Disconnected')
        return {
            state: klippy.state,
            state_message: klippy.message,
            hostname: 'voron-mock',
            klipper_path: '/home/pi/klipper',
            python_path: '/home/pi/klippy-env/bin/python',
            log_file: '/home/pi/printer_data/logs/klippy.log',
            config_file: '/home/pi/printer_data/config/printer.cfg',
            software_version: 'v0.12.0-mock',
            cpu_info: '4 core ARMv7 Processor rev 3 (v7l)',
            app: 'Klipper',
        }
    },
    'printer.objects.list': () => {
        if (!klippy.connected) throw rpcError(503, 'Klippy Disconnected')
        return { objects: Object.keys(printer.o) }
    },
    'printer.objects.query': ({ objects = {} }) => ({ eventtime: now(), status: pick(objects) }),
    'printer.objects.subscribe': ({ objects = {} }, ctx) => {
        ctx.subscribed = Object.keys(objects)
        return { eventtime: now(), status: pick(objects) }
    },
    'server.temperature_store': () => tempStore,
    'server.gcode_store': ({ count = 1000 } = {}) => ({ gcode_store: gcodeStore.slice(-count) }),

    'printer.gcode.script': ({ script }) => {
        if (!klippy.connected || klippy.state !== 'ready') {
            if (/^\s*(FIRMWARE_RESTART|RESTART)\s*$/i.test(script)) {
                restartKlippy({ firmware: /FIRMWARE/i.test(script) })
                return 'ok'
            }
            throw rpcError(400, klippy.state === 'shutdown' ? 'Printer is shutdown' : 'Klippy not ready')
        }
        if (/^\s*M112\b/im.test(script)) {
            emergencyStop()
            return 'ok'
        }
        gcodeStore.push({ message: script, time: now(), type: 'command' })
        try {
            printer.run(script)
        } catch (e) {
            respond(`!! ${e.message}`)
            throw rpcError(400, e.message)
        } finally {
            if (printer.wantsRestart) {
                restartKlippy({ firmware: printer.wantsRestart === 'firmware_restart' })
                printer.wantsRestart = null
            }
        }
        return 'ok'
    },
    'printer.gcode.help': () =>
        Object.fromEntries(Object.entries(printer.o.gcode.commands).map(([k, v]) => [k, v.help])),
    'printer.print.start': ({ filename }) => {
        try {
            startPrint(filename)
        } catch (e) {
            throw rpcError(400, e.message)
        }
        return 'ok'
    },
    'printer.print.pause': () => wrap(() => printer.pause()),
    'printer.print.resume': () => wrap(() => printer.resume()),
    'printer.print.cancel': () => wrap(() => printer.cancel()),
    'printer.emergency_stop': () => {
        emergencyStop()
        return 'ok'
    },
    'printer.restart': () => {
        restartKlippy()
        return 'ok'
    },
    'printer.firmware_restart': () => {
        restartKlippy({ firmware: true })
        return 'ok'
    },

    'server.files.roots': () =>
        ROOTS.map((name) => ({ name, path: `/home/pi/printer_data/${name}`, permissions: 'rw' })),
    'server.files.get_directory': ({ path: p = 'gcodes' }) => {
        const r = getDirectory(DATA, p.replace(/^\/+/, ''))
        if (!r) throw rpcError(404, `Directory does not exist (${p})`)
        return r
    },
    'server.files.list': ({ root = 'gcodes' } = {}) => {
        const out = []
        const walk = (rel) => {
            for (const name of fs.readdirSync(path.join(DATA, root, rel))) {
                const r = rel ? `${rel}/${name}` : name
                const st = fs.statSync(path.join(DATA, root, r))
                if (st.isDirectory()) {
                    if (!name.startsWith('.')) walk(r)
                } else out.push({ path: r, modified: st.mtimeMs / 1000, size: st.size, permissions: 'rw' })
            }
        }
        walk('')
        return out
    },
    'server.files.metadata': ({ filename }) => {
        const m = metadataFor(DATA, filename)
        if (!m) throw rpcError(404, `Metadata not available for <${filename}>`)
        return m
    },
    'server.files.metascan': ({ filename }) => METHODS['server.files.metadata']({ filename }),
    'server.files.move': ({ source, dest }) => fileOp('move_file', source, dest),
    'server.files.copy': ({ source, dest }) => fileOp('copy_file', source, dest),
    'server.files.delete_file': ({ path: p }) => {
        const [root, rel] = splitRootPath(p)
        const abs = path.join(DATA, root, rel)
        if (!fs.existsSync(abs)) throw rpcError(404, `File ${p} does not exist`)
        const item = fileItem(root, rel)
        fs.rmSync(abs)
        broadcast('notify_filelist_changed', [{ action: 'delete_file', item }])
        return { item, action: 'delete_file' }
    },
    'server.files.post_directory': ({ path: p }) => {
        const [root, rel] = splitRootPath(p)
        fs.mkdirSync(path.join(DATA, root, rel), { recursive: true })
        const item = { ...fileItem(root, rel), size: 4096 }
        broadcast('notify_filelist_changed', [{ action: 'create_dir', item }])
        return { item, action: 'create_dir' }
    },
    'server.files.delete_directory': ({ path: p, force }) => {
        const [root, rel] = splitRootPath(p)
        const item = { ...fileItem(root, rel), size: 4096 }
        fs.rmSync(path.join(DATA, root, rel), { recursive: !!force })
        broadcast('notify_filelist_changed', [{ action: 'delete_dir', item }])
        return { item, action: 'delete_dir' }
    },

    'machine.services.restart': ({ service }) => (record('control', { service, action: 'restart' }), 'ok'),
    'machine.services.start': ({ service }) => (record('control', { service, action: 'start' }), 'ok'),
    'machine.services.stop': ({ service }) => (record('control', { service, action: 'stop' }), 'ok'),
    'machine.reboot': () => 'ok',
    'machine.shutdown': () => 'ok',
    'server.restart': () => 'ok',
    'server.logs.rollover': () => ({ rolled_over: ['moonraker', 'klipper'], failed: {} }),
}

function wrap(fn) {
    try {
        fn()
    } catch (e) {
        throw rpcError(400, e.message)
    }
    return 'ok'
}

function pick(objects) {
    const out = {}
    for (const [name, fields] of Object.entries(objects)) {
        const obj = printer.o[name]
        if (!obj) continue
        out[name] = Array.isArray(fields)
            ? Object.fromEntries(fields.filter((f) => f in obj).map((f) => [f, obj[f]]))
            : structuredClone(obj)
    }
    return out
}

function fileOp(action, source, dest) {
    const [sr, srel] = splitRootPath(source)
    const [dr, drel] = splitRootPath(dest)
    const from = path.join(DATA, sr, srel),
        to = path.join(DATA, dr, drel)
    if (!fs.existsSync(from)) throw rpcError(404, `File ${source} does not exist`)
    fs.mkdirSync(path.dirname(to), { recursive: true })
    if (action === 'move_file') fs.renameSync(from, to)
    else fs.cpSync(from, to, { recursive: true })
    const item = fileItem(dr, drel)
    // Moonraker announces a copy as a new file
    const result = {
        item,
        source_item: { root: sr, path: srel },
        action: action === 'move_file' ? 'move_file' : 'create_file',
    }
    broadcast('notify_filelist_changed', [result])
    return result
}

/* ---------- WebSocket transport ---------- */

function handleRequest(req, ctx) {
    const { method, params = {}, id } = req
    record('rpc', { method, params })
    if (method === 'printer.gcode.script' && params.script)
        for (const line of String(params.script).split('\n')) if (line.trim()) record('gcode', { line: line.trim() })
    const addon = liveAddons().find((a) => a.rpc?.[method])
    const fn = addon ? (p, c) => addon.rpc[method](p, c, addonApi()) : METHODS[method]
    try {
        if (!fn) throw rpcError(404, `Method not found: ${method}`)
        const result = fn(params, ctx)
        return { jsonrpc: '2.0', result, id }
    } catch (e) {
        const error = { code: e.code ?? 500, message: e.message }
        if (e.data !== undefined) error.data = e.data
        return { jsonrpc: '2.0', error, id }
    }
}

/* ---------- HTTP ---------- */

const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, PUT, OPTIONS',
    'Access-Control-Allow-Headers': '*',
}
const send = (res, status, body, type = 'application/json') => {
    res.writeHead(status, { ...CORS, 'Content-Type': type })
    res.end(type === 'application/json' ? JSON.stringify(body) : body)
}
const readBody = (req) =>
    new Promise((resolve) => {
        const chunks = []
        req.on('data', (c) => chunks.push(c))
        req.on('end', () => resolve(Buffer.concat(chunks)))
    })
const MIME = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.json': 'application/json',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.gcode': 'text/plain',
    '.cfg': 'text/plain',
    '.log': 'text/plain',
}

/** Minimal multipart/form-data parser for uploads. */
function parseMultipart(buf, boundary) {
    const parts = {}
    const sep = Buffer.from(`--${boundary}`)
    let pos = buf.indexOf(sep)
    while (pos !== -1) {
        const next = buf.indexOf(sep, pos + sep.length)
        if (next === -1) break
        const part = buf.subarray(pos + sep.length + 2, next - 2)
        const headEnd = part.indexOf('\r\n\r\n')
        const head = part.subarray(0, headEnd).toString()
        const body = part.subarray(headEnd + 4)
        const name = /name="([^"]+)"/.exec(head)?.[1]
        const filename = /filename="([^"]*)"/.exec(head)?.[1]
        if (name) parts[name] = filename !== undefined ? { filename, data: body } : body.toString()
        pos = next
    }
    return parts
}

async function handleHttp(req, res) {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`)
    if (req.method === 'OPTIONS') return send(res, 204, '', 'text/plain')
    if (!url.pathname.startsWith('/mock/')) record('http', { method: req.method, path: url.pathname + url.search })

    // Control endpoints
    if (url.pathname === '/mock/log') {
        const since = Number(url.searchParams.get('since') ?? 0)
        const kind = url.searchParams.get('kind')
        return send(
            res,
            200,
            logEntries.filter((e) => e.seq >= since && (!kind || e.kind === kind))
        )
    }
    if (url.pathname === '/mock/scenario') {
        try {
            applyScenario(url.searchParams.get('name') ?? 'idle')
            return send(res, 200, { ok: true, scenario: url.searchParams.get('name'), state: printer.state, klippy })
        } catch (e) {
            return send(res, 400, { error: e.message })
        }
    }
    if (url.pathname === '/mock/flags') {
        const flags = {}
        for (const [k, v] of url.searchParams) if (k in DEFAULT_FLAGS) flags[k] = v === '1' || v === 'true'
        restartKlippy({ flags })
        record('control', { flags })
        return send(res, 200, { ok: true, flags: printer.flags })
    }
    if (url.pathname === '/mock/speed') {
        printer.timeScale = Number(url.searchParams.get('x') ?? 1)
        return send(res, 200, { ok: true, speed: printer.timeScale })
    }
    if (url.pathname === '/mock/state')
        return send(res, 200, {
            klippy,
            state: printer.state,
            flags: printer.flags,
            speed: printer.timeScale,
            objects: printer.o,
        })

    // Moonraker HTTP API
    if (url.pathname === '/server/database/list')
        return send(res, 200, { result: { namespaces: Object.keys(db), backups: [] } })
    if (url.pathname === '/server/database/item') {
        const namespace = url.searchParams.get('namespace')
        const key = url.searchParams.get('key')
        try {
            if (req.method === 'GET')
                return send(res, 200, { result: METHODS['server.database.get_item']({ namespace, key }) })
            if (req.method === 'DELETE')
                return send(res, 200, { result: METHODS['server.database.delete_item']({ namespace, key }) })
            if (req.method === 'POST') {
                const body = JSON.parse((await readBody(req)).toString() || '{}')
                return send(res, 200, { result: METHODS['server.database.post_item'](body) })
            }
        } catch (e) {
            return send(res, e.code ?? 500, { error: { code: e.code ?? 500, message: e.message } })
        }
    }
    if (url.pathname === '/server/history/job' && req.method === 'DELETE')
        return send(res, 200, { result: METHODS['server.history.delete_job']({ all: true }) })
    if (url.pathname === '/server/history/reset_totals')
        return send(res, 200, { result: METHODS['server.history.reset_totals']() })
    if (url.pathname === '/server/files/upload' && req.method === 'POST') {
        const boundary = /boundary=(.+)$/.exec(req.headers['content-type'] ?? '')?.[1]
        const parts = parseMultipart(await readBody(req), boundary)
        const root = parts.root ?? 'gcodes'
        const rel = [parts.path, parts.file?.filename].filter(Boolean).join('/')
        fs.mkdirSync(path.dirname(path.join(DATA, root, rel)), { recursive: true })
        fs.writeFileSync(path.join(DATA, root, rel), parts.file?.data ?? Buffer.alloc(0))
        const item = fileItem(root, rel)
        broadcast('notify_filelist_changed', [{ action: 'create_file', item }])
        let printStarted = false
        if (parts.print === 'true' && root === 'gcodes' && !['printing', 'paused'].includes(printer.state)) {
            startPrint(rel)
            printStarted = true
        }
        return send(res, 201, {
            result: { item, print_started: printStarted, print_queued: false, action: 'create_file' },
        })
    }
    const fm = /^\/server\/files\/([^/]+)\/(.+)$/.exec(url.pathname)
    if (fm && req.method === 'GET') {
        const [, root, relEnc] = fm
        const rel = decodeURIComponent(relEnc)
        const abs = path.join(DATA, root, rel)
        if (
            !ROOTS.includes(root) ||
            !abs.startsWith(path.join(DATA, root)) ||
            !fs.existsSync(abs) ||
            fs.statSync(abs).isDirectory()
        )
            return send(res, 404, { error: { code: 404, message: `File ${root}/${rel} does not exist` } })
        return send(res, 200, fs.readFileSync(abs), MIME[path.extname(abs)] ?? 'application/octet-stream')
    }
    if (url.pathname === '/server/info') return send(res, 200, { result: serverInfo() })
    for (const addon of liveAddons()) {
        if (!addon.http) continue
        const handled = await addon.http(req, url, {
            send: (status, body, type) => send(res, status, body, type),
            readBody: () => readBody(req),
            api: addonApi(),
        })
        if (handled) return
    }
    return send(res, 404, { error: { code: 404, message: `Not found: ${url.pathname}` } })
}

/* ---------- start ---------- */

const server = http.createServer((req, res) =>
    handleHttp(req, res).catch((e) => send(res, 500, { error: { code: 500, message: e.message } }))
)
const wss = new WebSocketServer({ noServer: true })
server.on('upgrade', (req, socket, head) => {
    if (!req.url.startsWith('/websocket')) return socket.destroy()
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws))
})
wss.on('connection', (ws) => {
    const ctx = { subscribed: [] }
    ws.ctx = ctx
    clients.add(ws)
    ws.on('message', (raw) => {
        let msg
        try {
            msg = JSON.parse(raw.toString())
        } catch {
            return
        }
        const reply = Array.isArray(msg) ? msg.map((m) => handleRequest(m, ctx)) : handleRequest(msg, ctx)
        ws.send(JSON.stringify(reply))
    })
    ws.on('close', () => clients.delete(ws))
})

// Physics and status pushes every 250 ms, like Klipper's default update rate
let last = Date.now()
setInterval(() => {
    const t = Date.now()
    const dt = (t - last) / 1000
    last = t
    if (klippy.connected && ['ready'].includes(klippy.state)) printer.tick(dt)
    const changes = printer.takeChanges()
    if (!changes || !klippy.connected) return
    for (const c of clients) {
        if (c.readyState !== 1 || !c.ctx.subscribed.length) continue
        const filtered = Object.fromEntries(Object.entries(changes).filter(([k]) => c.ctx.subscribed.includes(k)))
        if (Object.keys(filtered).length)
            c.send(JSON.stringify({ jsonrpc: '2.0', method: 'notify_status_update', params: [filtered, now()] }))
    }
}, 250)

// Temperature store samples once per second; proc stats double as the heartbeat
setInterval(() => {
    for (const name of TEMP_OBJECTS) {
        const s = tempStore[name],
            o = printer.o[name]
        s.temperatures.push(o.temperature)
        s.temperatures.shift()
        if (s.targets) {
            s.targets.push(o.target)
            s.targets.shift()
            s.powers.push(o.power)
            s.powers.shift()
        }
    }
    broadcast('notify_proc_stat_update', [
        {
            moonraker_stats: { time: now(), cpu_usage: 2 + Math.random(), memory: 42000, mem_units: 'kB' },
            cpu_temp: 48 + Math.random(),
            network: {},
            system_cpu_usage: { cpu: 8 + Math.random() * 4 },
            system_memory: { total: 3981100, available: 3100000, used: 881100 },
            websocket_connections: clients.size,
        },
    ])
}, 1000)

for (const addon of ADDONS) addon.init?.(addonApi())
if (args.scenario && args.scenario !== 'idle') applyScenario(args.scenario)

server.listen(PORT, '127.0.0.1', () => {
    console.log(`Mock Moonraker listening on http://127.0.0.1:${PORT} (ws://127.0.0.1:${PORT}/websocket)`)
    console.log(`Scenario: ${args.scenario ?? 'idle'}  speed: x${printer.timeScale}  logs: ${LOGS}`)
})
