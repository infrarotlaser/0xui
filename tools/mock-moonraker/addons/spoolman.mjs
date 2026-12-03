// Spoolman behind Moonraker's [spoolman] component: the active spool (server.spoolman.get_spool_id /
// post_spool_id, notify_active_spool_set) and the Spoolman REST API the UI reaches through
// server.spoolman.proxy (/v1/info, /v1/health, /v1/vendor, /v1/filament, /v1/spool). Eight spools from
// five vendors; while a print runs, the active spool loses the filament the print uses, as Moonraker
// reports it to Spoolman.
//
//   node tools/mock-moonraker/server.mjs --flags spoolman
//
// The AFC add-on links its lanes to these spools (named exports below).

const DAY = 86400
const VENDORS = [
    { id: 1, name: 'Polymaker', registered: '2024-11-02T09:12:40Z' },
    { id: 2, name: 'Prusament', registered: '2024-11-02T09:14:05Z' },
    { id: 3, name: 'eSUN', registered: '2024-11-02T09:15:51Z' },
    { id: 4, name: 'Bambu Lab', registered: '2025-01-18T17:40:22Z' },
    { id: 5, name: 'Fiberlogy', registered: '2025-03-07T11:03:10Z' },
]

// [id, vendor, name, material, color, extruder °C, bed °C, density, net weight, spool weight, price]
const FILAMENTS = [
    [1, 1, 'PolyLite ASA Red', 'ASA', 'E5484D', 260, 105, 1.07, 1000, 140, 27.99],
    [2, 2, 'PETG Galaxy Black', 'PETG', '2B2B33', 250, 85, 1.27, 1000, 201, 29.99],
    [3, 3, 'PLA+ Cold White', 'PLA', 'F2F2EE', 215, 60, 1.24, 1000, 224, 19.99],
    [4, 1, 'PolyLite ASA Black', 'ASA', '1C1C1E', 260, 105, 1.07, 1000, 140, 27.99],
    [5, 4, 'PLA Basic Cyan', 'PLA', '0086D6', 220, 60, 1.26, 1000, 250, 24.99],
    [6, 3, 'ABS+ Fire Engine Red', 'ABS', 'C8102E', 250, 100, 1.04, 1000, 224, 21.99],
    [7, 5, 'Easy PETG Burgundy Transparent', 'PETG', '7B1C2E', 240, 80, 1.27, 850, 230, 26.5],
    [8, 4, 'PLA Silk Dual Gold-Silver', 'PLA', 'D4AF37', 225, 60, 1.25, 1000, 250, 29.99],
].map(([id, vendor, name, material, color, ext, bed, density, weight, spool, price]) => ({
    id,
    registered: '2025-04-12T15:20:00Z',
    name,
    vendor: VENDORS.find((v) => v.id === vendor),
    material,
    price,
    density,
    diameter: 1.75,
    weight,
    spool_weight: spool,
    settings_extruder_temp: ext,
    settings_bed_temp: bed,
    color_hex: color,
    ...(id === 8 ? { multi_color_hexes: 'D4AF37,C0C0C0', multi_color_direction: 'coaxial' } : {}),
}))

// [id, filament, remaining g, first used (days ago, null = never), last used (days ago), location, comment]
const SPOOLS = [
    [1, 1, 812.4, 40, 0.1, 'Box Turtle', null],
    [2, 2, 431.8, 62, 3, 'Box Turtle', null],
    [3, 3, 968.0, 9, 1.5, 'Box Turtle', null],
    [4, 4, 1000, null, null, 'Dry box', null],
    [5, 5, 655.2, 120, 11, 'Shelf B', null],
    [6, 6, 184.9, 210, 30, 'Shelf A', 'Last bit of the batch, use for test prints'],
    [7, 7, 850, null, null, 'Shelf B', null],
    [8, 8, 702.3, 21, 6, 'Dry box', null],
]

const iso = (secondsAgo) => new Date(Date.now() - secondsAgo * 1000).toISOString().replace(/\.\d+Z$/, 'Z')
const lengthOf = (grams, filament) => (grams / filament.density / (Math.PI * (filament.diameter / 2) ** 2)) * 1000

function createSpools() {
    return SPOOLS.map(([id, filamentId, remaining, firstUsed, lastUsed, location, comment]) => {
        const filament = FILAMENTS.find((f) => f.id === filamentId)
        const used = Math.round((filament.weight - remaining) * 10) / 10
        return {
            id,
            registered: '2025-04-12T15:24:00Z',
            first_used: firstUsed === null ? null : iso(firstUsed * DAY),
            last_used: lastUsed === null ? null : iso(lastUsed * DAY),
            filament,
            initial_weight: filament.weight,
            spool_weight: filament.spool_weight,
            remaining_weight: remaining,
            used_weight: used,
            remaining_length: Math.round(lengthOf(remaining, filament) * 10) / 10,
            used_length: Math.round(lengthOf(used, filament) * 10) / 10,
            location,
            ...(comment ? { comment } : {}),
            archived: false,
            extra: {},
        }
    })
}

const state = {
    spools: createSpools(),
    activeId: 1,
    api: null,
    lastFilamentUsed: null,
    lastJob: null,
}

/** A spool by id, or null. */
export const getSpool = (id) => state.spools.find((s) => s.id === Number(id)) ?? null

export const activeSpoolId = () => state.activeId

/** Sets the active spool like server.spoolman.post_spool_id and tells the clients. */
export function setActiveSpool(id) {
    const spoolId = id === null || id === undefined || id === '' || Number(id) === 0 ? null : Number(id)
    if (spoolId === state.activeId) return
    state.activeId = spoolId
    if (state.api) {
        state.api.db.moonraker ??= {}
        state.api.db.moonraker.spoolman = { spool_id: spoolId }
        state.api.saveDb()
        state.api.broadcast('notify_active_spool_set', [{ spool_id: spoolId }])
    }
}

function useWeight(spool, grams) {
    const f = spool.filament
    spool.remaining_weight = Math.max(0, Math.round((spool.remaining_weight - grams) * 100) / 100)
    spool.used_weight = Math.round((spool.used_weight + grams) * 100) / 100
    spool.remaining_length = Math.round(lengthOf(spool.remaining_weight, f) * 10) / 10
    spool.used_length = Math.round(lengthOf(spool.used_weight, f) * 10) / 10
    spool.last_used = iso(0)
    spool.first_used ??= spool.last_used
}

const httpError = (status, message) => Object.assign(new Error(message), { status })

/** One Spoolman REST call, as Spoolman answers it. */
function spoolmanRequest(method, path, body) {
    const p = path.replace(/\?.*$/, '').replace(/\/$/, '')
    const m = p.match(/^\/v1\/(spool|filament|vendor)(?:\/(\d+))?(\/use)?$/)
    if (method === 'GET' && p === '/v1/info')
        return {
            version: '0.22.1',
            debug_mode: false,
            automatic_backups: true,
            data_dir: '/home/spoolman/.local/share/spoolman',
            logs_dir: '/home/spoolman/.local/share/spoolman',
            backups_dir: '/home/spoolman/.local/share/spoolman/backups',
            db_type: 'sqlite',
            git_commit: '6f3a4d2',
            build_date: '2025-06-02T08:41:13Z',
        }
    if (method === 'GET' && p === '/v1/health') return { status: 'healthy' }
    if (!m) throw httpError(404, 'Not Found')
    const [, kind, id, use] = m
    const list = { spool: state.spools, filament: FILAMENTS, vendor: VENDORS }[kind]
    if (!id) {
        if (method !== 'GET') throw httpError(405, 'Method Not Allowed')
        return kind === 'spool' ? list.filter((s) => !s.archived) : list
    }
    const item = list.find((x) => x.id === Number(id))
    if (!item) throw httpError(404, `No ${kind} with ID ${id} found.`)
    if (method === 'GET' && !use) return item
    if (kind === 'spool' && use && method === 'PUT') {
        const grams =
            body?.use_weight ?? ((body?.use_length ?? 0) * item.filament.density * Math.PI * 0.875 ** 2) / 1000
        useWeight(item, Number(grams))
        return item
    }
    if (kind === 'spool' && method === 'PATCH' && body && typeof body === 'object') {
        for (const key of ['location', 'comment', 'remaining_weight', 'archived'])
            if (key in body) item[key] = body[key]
        return item
    }
    throw httpError(405, 'Method Not Allowed')
}

export default {
    flag: 'spoolman',
    components: ['spoolman'],
    /** Lets the UI show its Open Spool Manager links. */
    config: () => ({ spoolman: { server: 'http://127.0.0.1:7912', sync_rate: 5 } }),

    init(api) {
        state.api = api
        const saved = api.db.moonraker?.spoolman?.spool_id
        if (saved !== undefined) state.activeId = saved
    },

    rpc: {
        'server.spoolman.get_spool_id': () => ({ spool_id: state.activeId }),
        'server.spoolman.post_spool_id': ({ spool_id } = {}) => {
            if (spool_id !== undefined && spool_id !== null && !getSpool(spool_id))
                throw Object.assign(new Error(`Spool ${spool_id} not found`), { code: 404 })
            setActiveSpool(spool_id ?? null)
            return { spool_id: state.activeId }
        },
        'server.spoolman.status': () => ({
            spoolman_connected: true,
            pending_reports: [],
            spool_id: state.activeId,
        }),
        'server.spoolman.proxy': ({ request_method = 'GET', path = '', query, body, use_v2_response = false }) => {
            const fullPath = query ? `${path}?${query}` : path
            try {
                const response = spoolmanRequest(String(request_method).toUpperCase(), fullPath, body)
                return use_v2_response ? { response, response_headers: {}, error: null } : response
            } catch (e) {
                if (!use_v2_response) throw Object.assign(new Error(e.message), { code: e.status ?? 500 })
                return {
                    response: null,
                    response_headers: {},
                    error: { status_code: e.status ?? 500, message: e.message },
                }
            }
        },
    },

    // Moonraker reports the filament a print uses to the active spool
    tick(printer) {
        const ps = printer.o.print_stats
        if (printer.job !== state.lastJob) {
            state.lastJob = printer.job
            state.lastFilamentUsed = ps.filament_used
        }
        const delta = ps.filament_used - (state.lastFilamentUsed ?? ps.filament_used)
        state.lastFilamentUsed = ps.filament_used
        const spool = getSpool(state.activeId)
        if (!spool || !(delta > 0) || printer.state !== 'printing') return
        const f = spool.filament
        useWeight(spool, (delta * f.density * Math.PI * (f.diameter / 2) ** 2) / 1000)
    },

    scenarios: {
        // spools as they come from the mock's start, the active one from the start too
        'spoolman-reset': () => {
            state.spools = createSpools()
            setActiveSpool(1)
        },
        'spoolman-none': () => setActiveSpool(null),
    },
}
