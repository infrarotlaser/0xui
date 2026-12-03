/**
 * Config history: reads Klipper config files the way Klipper does (sections,
 * options, multi-line values, comments, the SAVE_CONFIG block) and compares
 * two versions, for the printer-YYYYMMDD_HHMMSS.cfg backups SAVE_CONFIG keeps.
 */

export interface ConfigOption {
    /** Lowercased, as Klipper reads option names. */
    key: string
    /** What Klipper sees: comments dropped, lines trimmed and dedented. */
    value: string
    /** The value lines as written (dedented, comments kept), for showing a line diff. */
    raw: string[]
    multiline: boolean
    /** 1-based line of the option in the file. */
    line: number
}

export interface ConfigSection {
    name: string
    /** Comes from the `#*#` block that SAVE_CONFIG writes at the end of the file. */
    saveConfig: boolean
    /** An `[include ...]` line. */
    include: boolean
    options: ConfigOption[]
    line: number
}

export interface ParsedConfig {
    sections: ConfigSection[]
}

export type ChangeStatus = 'added' | 'removed' | 'changed'

export type LineDiffOp = { type: 'same' | 'add' | 'del'; text: string }
export type LineDiffItem = LineDiffOp | { type: 'skip'; count: number }

export interface OptionChange {
    key: string
    status: ChangeStatus
    old: string | null
    new: string | null
    multiline: boolean
    /** For multi-line values: the line diff of the raw lines. */
    lines: LineDiffOp[] | null
    /** The value lives in the SAVE_CONFIG block (the new one; the old one when removed). */
    saveConfig: boolean
}

export interface MeshInfo {
    xCount: number | null
    yCount: number | null
    /** Highest minus lowest point, in mm. */
    range: number | null
}

export interface SectionChange {
    name: string
    status: ChangeStatus
    saveConfig: boolean
    include: boolean
    options: OptionChange[]
    /** Set for `[bed_mesh <profile>]`: the whole profile is one entry. */
    mesh: { profile: string; old: MeshInfo | null; new: MeshInfo | null } | null
}

export interface ConfigDiff {
    sections: SectionChange[]
}

export type SummaryItem =
    | { kind: 'pid'; name: string }
    | { kind: 'mesh'; name: string; status: ChangeStatus }
    | { kind: 'macro'; name: string }
    | { kind: 'option'; name: string }
    | { kind: 'section'; name: string; status: ChangeStatus }

const SAVE_CONFIG_HEADER = /^#\*# <-+ SAVE_CONFIG -+>/
const SECTION = /^\[([^\]]+)\]/
const OPTION = /^(.*?)\s*[:=]\s*(.*)$/
const BACKUP_NAME = /^printer-(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})\.cfg$/
const MESH_SECTION = /^bed_mesh\s+(.+)$/
const PID_KEYS = ['control', 'pid_kp', 'pid_ki', 'pid_kd']

const isComment = (text: string) => /^\s*[#;]/.test(text)
/** Klipper (configparser) strips `#` and `;` comments that follow whitespace. */
const stripInlineComment = (text: string) => text.replace(/(^|\s)[#;].*$/, '')
const indentOf = (text: string) => text.length - text.trimStart().length

interface OpenOption {
    option: ConfigOption
    indent: number
    /** Effective value lines (comments dropped, trimmed). */
    lines: string[]
    /** The text after the separator, as written. */
    first: string
    /** Continuation lines as written. */
    rawLines: string[]
    /** Blank lines and outdented comments, kept only if the value continues after them. */
    pending: string[]
    continued: boolean
}

function parseBlock(lines: string[], firstLine: number, saveConfig: boolean, into: ConfigSection[]): void {
    let section: ConfigSection | null = null
    let open: OpenOption | null = null

    const closeOption = () => {
        if (!open || !section) return
        const { option, lines: valueLines, first, rawLines } = open
        while (valueLines.length && valueLines[valueLines.length - 1] === '') valueLines.pop()
        option.multiline = open.continued
        option.value = valueLines.join('\n')
        option.raw = [...(first.trim() !== '' ? [first.trim()] : []), ...dedent(rawLines)]
        const at = section.options.findIndex((o) => o.key === option.key)
        if (at === -1) section.options.push(option)
        else section.options.splice(at, 1, option)
        open = null
    }

    lines.forEach((text, i) => {
        const lineNo = firstLine + i
        const trimmed = text.trim()

        if (open) {
            // configparser skips comment lines and keeps blank ones inside a value;
            // a line indented deeper than its option continues the value
            if (trimmed === '') {
                open.lines.push('')
                open.pending.push('')
                return
            }
            if (isComment(text)) {
                if (indentOf(text) > open.indent) open.rawLines.push(...open.pending.splice(0), text)
                else open.pending.push(text)
                return
            }
            if (indentOf(text) > open.indent) {
                open.lines.push(stripInlineComment(text).trim())
                open.rawLines.push(...open.pending.splice(0), text)
                open.continued = true
                return
            }
        }
        if (trimmed === '' || isComment(text)) return

        closeOption()

        const header = SECTION.exec(trimmed)
        if (header) {
            const name = header[1].trim()
            const include = /^include\s/.test(name)
            const existing = include ? null : into.find((s) => s.name === name && s.saveConfig === saveConfig)
            if (existing) section = existing
            else {
                section = { name, saveConfig, include, options: [], line: lineNo }
                into.push(section)
            }
            return
        }

        const option = OPTION.exec(stripInlineComment(trimmed))
        if (!option || !section) return
        const value = option[2].trim()
        open = {
            option: { key: option[1].trim().toLowerCase(), value: '', raw: [], multiline: false, line: lineNo },
            indent: indentOf(text),
            lines: value === '' ? [] : [value],
            first: OPTION.exec(trimmed)?.[2] ?? '',
            rawLines: [],
            pending: [],
            continued: false,
        }
    })
    closeOption()
}

/** Removes the common leading whitespace (tabs count as one column, like spaces). */
function dedent(lines: string[]): string[] {
    const indents = lines.filter((l) => l.trim() !== '').map(indentOf)
    if (!indents.length) return lines.map(() => '')
    const cut = Math.min(...indents)
    return lines.map((l) => l.slice(Math.min(cut, indentOf(l))).trimEnd())
}

/** Parses a Klipper config file into sections and options. */
export function parseConfig(text: string): ParsedConfig {
    const lines = text.replace(/\r\n?/g, '\n').split('\n')
    const sections: ConfigSection[] = []

    const headerAt = lines.findIndex((l) => SAVE_CONFIG_HEADER.test(l))
    const main = headerAt === -1 ? lines : lines.slice(0, headerAt)
    parseBlock(main, 1, false, sections)

    if (headerAt !== -1) {
        // Klipper reads the block with the `#*# ` prefix (4 characters) removed
        const block: string[] = []
        const start = headerAt + 1
        for (const line of lines.slice(start)) {
            if (!line.startsWith('#*#')) {
                block.push('')
                continue
            }
            block.push(line.slice(4))
        }
        // the "DO NOT EDIT" line belongs to the header
        if (/^DO NOT EDIT/i.test(block[0] ?? '')) block[0] = ''
        parseBlock(block, start + 1, true, sections)
    }

    return { sections }
}

interface MergedSection {
    name: string
    include: boolean
    /** All options come from the SAVE_CONFIG block. */
    saveConfig: boolean
    options: Map<string, { option: ConfigOption; saveConfig: boolean }>
}

/** What Klipper ends up with: SAVE_CONFIG values override the ones above them. */
function merge(config: ParsedConfig): Map<string, MergedSection> {
    const out = new Map<string, MergedSection>()
    for (const section of config.sections) {
        let merged = out.get(section.name)
        if (!merged) {
            merged = {
                name: section.name,
                include: section.include,
                saveConfig: section.saveConfig,
                options: new Map(),
            }
            out.set(section.name, merged)
        } else if (!section.saveConfig) merged.saveConfig = false
        for (const option of section.options) merged.options.set(option.key, { option, saveConfig: section.saveConfig })
    }
    return out
}

function meshInfo(section: MergedSection | undefined): MeshInfo | null {
    if (!section) return null
    const num = (key: string) => {
        const v = parseFloat(section.options.get(key)?.option.value ?? '')
        return Number.isFinite(v) ? v : null
    }
    const points = (section.options.get('points')?.option.value ?? '')
        .split(/[\s,]+/)
        .map(parseFloat)
        .filter(Number.isFinite)
    const range = points.length ? Math.max(...points) - Math.min(...points) : null
    return { xCount: num('x_count'), yCount: num('y_count'), range: range === null ? null : round(range, 4) }
}

const round = (v: number, digits: number) => Math.round(v * 10 ** digits) / 10 ** digits

function optionChange(
    key: string,
    before: { option: ConfigOption; saveConfig: boolean } | undefined,
    after: { option: ConfigOption; saveConfig: boolean } | undefined
): OptionChange | null {
    if (before && after && before.option.value === after.option.value) return null
    const multiline = !!(before?.option.multiline || after?.option.multiline)
    return {
        key,
        status: !before ? 'added' : !after ? 'removed' : 'changed',
        old: before?.option.value ?? null,
        new: after?.option.value ?? null,
        multiline,
        lines: multiline ? lineDiff(before?.option.raw ?? [], after?.option.raw ?? []) : null,
        saveConfig: (after ?? before)?.saveConfig ?? false,
    }
}

/**
 * Compares two configs by what Klipper reads from them: sections and options
 * added, removed or changed. A bed mesh profile counts as one entry.
 */
export function diffConfigs(older: ParsedConfig, newer: ParsedConfig): ConfigDiff {
    const a = merge(older)
    const b = merge(newer)
    const names = [...b.keys(), ...[...a.keys()].filter((n) => !b.has(n))]
    const sections: SectionChange[] = []

    for (const name of names) {
        const before = a.get(name)
        const after = b.get(name)
        const status: ChangeStatus = !before ? 'added' : !after ? 'removed' : 'changed'
        const ref = (after ?? before) as MergedSection
        const base = { name, status, saveConfig: ref.saveConfig, include: ref.include }

        const meshProfile = MESH_SECTION.exec(name)?.[1]
        if (meshProfile !== undefined) {
            const keys = new Set([...(before?.options.keys() ?? []), ...(after?.options.keys() ?? [])])
            const changed = [...keys].some(
                (k) => before?.options.get(k)?.option.value !== after?.options.get(k)?.option.value
            )
            if (!changed) continue
            sections.push({
                ...base,
                options: [],
                mesh: { profile: meshProfile.trim(), old: meshInfo(before), new: meshInfo(after) },
            })
            continue
        }

        const keys = [
            ...(after?.options.keys() ?? []),
            ...[...(before?.options.keys() ?? [])].filter((k) => !after?.options.has(k)),
        ]
        const options = keys
            .map((k) => optionChange(k, before?.options.get(k), after?.options.get(k)))
            .filter((c): c is OptionChange => c !== null)
        if (status === 'changed' && !options.length) continue
        sections.push({ ...base, options, mesh: null })
    }

    return { sections }
}

/** A short list of what changed, for one line in the backup list ("PID extruder, z_offset, bed mesh default"). */
export function summarizeDiff(diff: ConfigDiff): SummaryItem[] {
    const out: SummaryItem[] = []
    const seen = new Set<string>()
    const push = (item: SummaryItem) => {
        const id = `${item.kind}:${item.name}`
        if (seen.has(id)) return
        seen.add(id)
        out.push(item)
    }

    for (const section of diff.sections) {
        if (section.mesh) {
            push({ kind: 'mesh', name: section.mesh.profile, status: section.status })
            continue
        }
        if (section.status !== 'changed') {
            push({ kind: 'section', name: section.name, status: section.status })
            continue
        }
        const macro = /^gcode_macro\s+(.+)$/.exec(section.name)?.[1]
        if (macro) {
            push({ kind: 'macro', name: macro.trim() })
            continue
        }
        const pid = section.options.filter((o) => PID_KEYS.includes(o.key))
        const rest = section.options.filter((o) => !PID_KEYS.includes(o.key))
        if (pid.length) push({ kind: 'pid', name: section.name })
        // a section with many changed options reads better as its name
        if (rest.length > 3) push({ kind: 'section', name: section.name, status: 'changed' })
        else rest.forEach((o) => push({ kind: 'option', name: o.key }))
    }
    return out
}

/** Line diff (longest common subsequence). Very long inputs fall back to removing all, then adding all. */
export function lineDiff(a: string[], b: string[]): LineDiffOp[] {
    let start = 0
    while (start < a.length && start < b.length && a[start] === b[start]) start++
    let endA = a.length
    let endB = b.length
    while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
        endA--
        endB--
    }

    const head: LineDiffOp[] = a.slice(0, start).map((text) => ({ type: 'same', text }))
    const tail: LineDiffOp[] = a.slice(endA).map((text) => ({ type: 'same', text }))
    const x = a.slice(start, endA)
    const y = b.slice(start, endB)

    if (x.length * y.length > 4_000_000)
        return [
            ...head,
            ...x.map((text): LineDiffOp => ({ type: 'del', text })),
            ...y.map((text): LineDiffOp => ({ type: 'add', text })),
            ...tail,
        ]

    // lcs[i][j]: common length of x[i..] and y[j..]
    const lcs: Uint32Array[] = Array.from({ length: x.length + 1 }, () => new Uint32Array(y.length + 1))
    for (let i = x.length - 1; i >= 0; i--)
        for (let j = y.length - 1; j >= 0; j--)
            lcs[i][j] = x[i] === y[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])

    const mid: LineDiffOp[] = []
    let i = 0
    let j = 0
    while (i < x.length && j < y.length) {
        if (x[i] === y[j]) {
            mid.push({ type: 'same', text: x[i] })
            i++
            j++
        } else if (lcs[i + 1][j] >= lcs[i][j + 1]) mid.push({ type: 'del', text: x[i++] })
        else mid.push({ type: 'add', text: y[j++] })
    }
    while (i < x.length) mid.push({ type: 'del', text: x[i++] })
    while (j < y.length) mid.push({ type: 'add', text: y[j++] })

    return [...head, ...mid, ...tail]
}

/** Keeps `context` unchanged lines around each change and folds longer unchanged runs into a skip. */
export function collapseUnchanged(ops: LineDiffOp[], context = 2): LineDiffItem[] {
    const keep = ops.map(() => false)
    ops.forEach((op, i) => {
        if (op.type === 'same') return
        for (let k = Math.max(0, i - context); k <= Math.min(ops.length - 1, i + context); k++) keep[k] = true
    })
    const out: LineDiffItem[] = []
    let run: LineDiffOp[] = []
    // a fold of a single line saves nothing, so that line stays
    const flush = () => {
        if (run.length === 1) out.push(run[0])
        else if (run.length) out.push({ type: 'skip', count: run.length })
        run = []
    }
    ops.forEach((op, i) => {
        if (keep[i]) {
            flush()
            out.push(op)
        } else run.push(op)
    })
    flush()
    return out
}

/** The date in a Klipper backup name (`printer-20261124_183005.cfg`, local time), or null. */
export function parseBackupName(filename: string): Date | null {
    const m = BACKUP_NAME.exec(filename)
    if (!m) return null
    const [year, month, day, hour, minute, second] = m.slice(1).map(Number)
    const date = new Date(year, month - 1, day, hour, minute, second)
    // reject names like printer-20261340_256199.cfg that Date would roll over
    if (date.getMonth() !== month - 1 || date.getDate() !== day || date.getHours() !== hour) return null
    if (date.getMinutes() !== minute || date.getSeconds() !== second) return null
    return date
}

/** The backup name Klipper would use at `date` (local time). */
export function backupName(date: Date): string {
    const pad = (n: number) => n.toString().padStart(2, '0')
    const day = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
    const time = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
    return `printer-${day}_${time}.cfg`
}
