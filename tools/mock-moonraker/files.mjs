// Fixture G-code files for the mock: real files on disk with slicer-style
// headers, generated PNG thumbnails and the metadata Moonraker would report.

import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const HOUR = 3600
const DAY = 86400

/** Parts a Voron owner would plausibly print. Colours are the filament's. */
export const FIXTURES = [
    {
        name: 'SB_main_body_ASA.gcode',
        type: 'ASA',
        color: [229, 72, 77],
        shape: 'tall',
        time: 2 * HOUR + 31 * 60,
        fil: 18240,
        g: 54.4,
        lh: 0.2,
        height: 46.4,
        temps: [260, 105],
        age: 3 * HOUR,
        layers: 232,
    },
    {
        name: 'Voron_Design_Cube_v7.gcode',
        type: 'ASA',
        color: [229, 72, 77],
        shape: 'cube',
        time: 41 * 60,
        fil: 4100,
        g: 12.2,
        lh: 0.2,
        height: 30,
        temps: [260, 105],
        age: 1.2 * DAY,
        layers: 150,
    },
    {
        name: 'bed_fan_duct_x4_ASA.gcode',
        type: 'ASA',
        color: [139, 141, 152],
        shape: 'wide',
        time: 3 * HOUR + 12 * 60,
        fil: 22600,
        g: 67.3,
        lh: 0.2,
        height: 20,
        temps: [260, 105],
        age: 2.5 * DAY,
        layers: 100,
    },
    {
        name: 'cable_chain_mounts_PETG.gcode',
        type: 'PETG',
        color: [61, 139, 253],
        shape: 'flat',
        time: 58 * 60,
        fil: 6900,
        g: 20.6,
        lh: 0.2,
        height: 6,
        temps: [245, 80],
        age: 4 * DAY,
        layers: 30,
    },
    {
        name: 'temp_tower_PETG_230-260.gcode',
        type: 'PETG',
        color: [245, 165, 36],
        shape: 'tower',
        time: HOUR + 7 * 60,
        fil: 7800,
        g: 23.3,
        lh: 0.2,
        height: 40,
        temps: [245, 80],
        age: 6 * DAY,
        layers: 200,
    },
    {
        name: 'gridfinity_bin_2x3_PLA.gcode',
        type: 'PLA',
        color: [70, 167, 88],
        shape: 'wide',
        time: 2 * HOUR + 4 * 60,
        fil: 15300,
        g: 45.5,
        lh: 0.24,
        height: 17,
        temps: [215, 60],
        age: 9 * DAY,
        layers: 71,
    },
    {
        name: 'dryer_box_lid_PETG.gcode',
        type: 'PETG',
        color: [201, 201, 206],
        shape: 'flat',
        time: 4 * HOUR + 46 * 60,
        fil: 31000,
        g: 92.5,
        lh: 0.24,
        height: 13,
        temps: [245, 80],
        age: 13 * DAY,
        layers: 54,
    },
    {
        name: 'ws2812_strip_clips_x10.gcode',
        type: 'PETG',
        color: [61, 139, 253],
        shape: 'flat',
        time: 36 * 60,
        fil: 3200,
        g: 9.5,
        lh: 0.2,
        height: 8,
        temps: [245, 80],
        age: 15 * DAY,
        layers: 40,
    },
]

/* ---------- PNG encoding ---------- */

const CRC_TABLE = new Int32Array(256).map((_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c
})
function crc32(buf) {
    let c = -1
    for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
    return (c ^ -1) >>> 0
}
function chunk(type, data) {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(td))
    return Buffer.concat([len, td, crc])
}
function encodePng(w, h, rgba) {
    const raw = Buffer.alloc((w * 4 + 1) * h)
    for (let y = 0; y < h; y++) {
        raw[y * (w * 4 + 1)] = 0
        rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4)
    }
    const ihdr = Buffer.alloc(13)
    ihdr.writeUInt32BE(w, 0)
    ihdr.writeUInt32BE(h, 4)
    ihdr[8] = 8 // bit depth
    ihdr[9] = 6 // RGBA
    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk('IHDR', ihdr),
        chunk('IDAT', zlib.deflateSync(raw)),
        chunk('IEND', Buffer.alloc(0)),
    ])
}

/** An isometric box of the part's proportions, shaded on three faces. */
function renderThumbnail(size, fixture) {
    const dims = {
        tall: [0.55, 0.5, 1.1],
        cube: [0.7, 0.7, 0.7],
        wide: [1.1, 0.45, 0.35],
        flat: [1, 0.8, 0.18],
        tower: [0.4, 0.4, 1.25],
    }[fixture.shape]
    const [bw, bd, bh] = dims
    const c = Math.cos(Math.PI / 6)
    const P = (x, y, z) => [(x - y) * c, (x + y) * 0.5 - z]
    const faces = [
        [[P(0, 0, bh), P(bw, 0, bh), P(bw, bd, bh), P(0, bd, bh)], 1.25],
        [[P(bw, 0, 0), P(bw, bd, 0), P(bw, bd, bh), P(bw, 0, bh)], 0.9],
        [[P(0, bd, 0), P(bw, bd, 0), P(bw, bd, bh), P(0, bd, bh)], 0.62],
    ]
    const pts = faces.flatMap((f) => f[0])
    const minX = Math.min(...pts.map((p) => p[0])),
        maxX = Math.max(...pts.map((p) => p[0]))
    const minY = Math.min(...pts.map((p) => p[1])),
        maxY = Math.max(...pts.map((p) => p[1]))
    const scale = (size * 0.78) / Math.max(maxX - minX, maxY - minY)
    const ox = size / 2 - ((minX + maxX) / 2) * scale,
        oy = size / 2 - ((minY + maxY) / 2) * scale
    const scr = faces.map(([poly, k]) => [poly.map(([x, y]) => [ox + x * scale, oy + y * scale]), k])
    const inside = (poly, x, y) => {
        let r = false
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const [xi, yi] = poly[i],
                [xj, yj] = poly[j]
            if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r
        }
        return r
    }
    const buf = Buffer.alloc(size * size * 4)
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            for (const [poly, k] of scr) {
                if (!inside(poly, x + 0.5, y + 0.5)) continue
                const i = (y * size + x) * 4
                const m = (v) => Math.round(Math.min(255, k > 1 ? v + (255 - v) * (k - 1) : v * k))
                buf[i] = m(fixture.color[0])
                buf[i + 1] = m(fixture.color[1])
                buf[i + 2] = m(fixture.color[2])
                buf[i + 3] = 255
            }
        }
    return encodePng(size, size, buf)
}

/* ---------- Files on disk ---------- */

const HEADER_BYTES = 640

/** Writes the fixtures into `<dataDir>/gcodes` once and returns their metadata. */
export function prepareFiles(dataDir) {
    const gdir = path.join(dataDir, 'gcodes')
    const tdir = path.join(gdir, '.thumbs')
    fs.mkdirSync(tdir, { recursive: true })
    fs.mkdirSync(path.join(dataDir, 'config', '.theme'), { recursive: true })
    fs.mkdirSync(path.join(dataDir, 'logs'), { recursive: true })

    const cfg = path.join(dataDir, 'config', 'printer.cfg')
    // a realistic config to look at in the editor; replaces the two-line stub of older mock data
    const stub = '# Mock Voron 2.4 350 config\n[include mainsail.cfg]\n'
    if (!fs.existsSync(cfg) || fs.readFileSync(cfg, 'utf8') === stub)
        fs.copyFileSync(new URL('./sample-printer.cfg', import.meta.url), cfg)
    const ml = path.join(dataDir, 'config', 'mainsail.cfg')
    if (!fs.existsSync(ml)) fs.writeFileSync(ml, '# mainsail.cfg (mock)\n')
    for (const log of ['klippy.log', 'moonraker.log']) {
        const lp = path.join(dataDir, 'logs', log)
        if (!fs.existsSync(lp)) fs.writeFileSync(lp, `${log} (mock)\n`)
    }

    const now = Date.now() / 1000
    for (const f of FIXTURES) {
        const file = path.join(gdir, f.name)
        if (!fs.existsSync(file)) {
            const header = `; generated by OrcaSlicer 2.2.0\n; estimated printing time = ${f.time}s\n; filament used [mm] = ${f.fil}\n; layer_height = ${f.lh}\n`
            const body = Buffer.alloc(Math.round(f.time * 250), 'G1 X0 Y0\n')
            fs.writeFileSync(file, Buffer.concat([Buffer.from(header.padEnd(HEADER_BYTES, ' ')), body]))
            fs.utimesSync(file, now - f.age, now - f.age)
        }
        const base = f.name.replace(/\.gcode$/, '')
        for (const s of [32, 300]) {
            const t = path.join(tdir, `${base}-${s}x${s}.png`)
            if (!fs.existsSync(t)) fs.writeFileSync(t, renderThumbnail(s, f))
        }
    }
}

/** Metadata in the shape of `server.files.metadata`. */
export function metadataFor(dataDir, filename) {
    const file = path.join(dataDir, 'gcodes', filename)
    if (!fs.existsSync(file)) return null
    const st = fs.statSync(file)
    const f = FIXTURES.find((x) => x.name === path.basename(filename))
    const base = path.basename(filename).replace(/\.gcode$/, '')
    const dir = path.dirname(filename) === '.' ? '' : path.dirname(filename) + '/'
    const thumbs = [32, 300]
        .map((s) => ({ s, rel: `.thumbs/${base}-${s}x${s}.png` }))
        .filter(({ rel }) => fs.existsSync(path.join(dataDir, 'gcodes', dir, rel)))
        .map(({ s, rel }) => ({
            width: s,
            height: s,
            size: fs.statSync(path.join(dataDir, 'gcodes', dir, rel)).size,
            relative_path: rel,
        }))
    const meta = {
        filename,
        size: st.size,
        modified: st.mtimeMs / 1000,
        uuid: `mock-${base}`,
        slicer: 'OrcaSlicer',
        slicer_version: '2.2.0',
        gcode_start_byte: HEADER_BYTES,
        gcode_end_byte: st.size - 200,
        thumbnails: thumbs,
        print_start_time: null,
        job_id: null,
    }
    if (!f) return { ...meta, slicer: 'Unknown', slicer_version: '' }
    return {
        ...meta,
        layer_count: f.layers,
        object_height: f.height,
        estimated_time: f.time,
        nozzle_diameter: 0.4,
        layer_height: f.lh,
        first_layer_height: f.lh,
        first_layer_extr_temp: f.temps[0],
        first_layer_bed_temp: f.temps[1],
        chamber_temp: f.type === 'ASA' ? 45 : 0,
        filament_name: `Generic ${f.type}`,
        filament_type: f.type,
        filament_colors: ['#' + f.color.map((v) => v.toString(16).padStart(2, '0')).join('')],
        filament_total: f.fil,
        filament_weight_total: f.g,
    }
}

/** `server.files.get_directory` for a root-relative path such as `gcodes` or `gcodes/sub`. */
export function getDirectory(dataDir, reqPath) {
    const abs = path.join(dataDir, reqPath)
    if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) return null
    const dirs = []
    const files = []
    for (const name of fs.readdirSync(abs)) {
        const st = fs.statSync(path.join(abs, name))
        if (st.isDirectory()) dirs.push({ dirname: name, modified: st.mtimeMs / 1000, size: 4096, permissions: 'rw' })
        else files.push({ filename: name, modified: st.mtimeMs / 1000, size: st.size, permissions: 'rw' })
    }
    return {
        dirs,
        files,
        disk_usage: { total: 31_000_000_000, used: 9_400_000_000, free: 21_600_000_000 },
        root_info: { name: reqPath.split('/')[0], permissions: 'rw' },
    }
}

export const fileTimeAgo = (f) => Date.now() / 1000 - f.age
