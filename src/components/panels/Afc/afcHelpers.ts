/** Pure helpers of the AFC panel and dialogs (kept out of the components so they can be tested). */

/** The tool commands a lane is mapped to, as AFC reports `map` (one tool or a list). */
export function laneTools(map: unknown): string[] {
    if (!map) return []
    const tools = Array.isArray(map) ? map : [map]
    return tools.filter((t): t is string => typeof t === 'string' && t !== '')
}

/** The lane mapped to a tool (case-insensitive), as the start print dialog matches them. */
export function laneForTool(
    lanes: string[],
    tool: string,
    getLane: (name: string) => { map?: unknown } | null | undefined
): string | undefined {
    const lower = tool.toLowerCase()
    return lanes.find((lane) => laneTools(getLane(lane)?.map).some((t) => t.toLowerCase() === lower))
}

/** Remaining filament in percent of the full spool; 100 when either weight is unknown or the spool weighs 0. */
export function spoolPercent(remaining: number | undefined, full: number | undefined): number {
    if (remaining === undefined || full === undefined) return 100
    if (full === 0) return 100

    return Math.round((remaining / full) * 100)
}

/** The unit kind from its `AFC.units` entry ("Box_Turtle Turtle_1" -> "boxturtle"). */
export function unitType(entry: string): string {
    return entry.substring(0, entry.indexOf(' ')).replaceAll('_', '').toLowerCase()
}

/** The printer object of a unit entry ("Box_Turtle Turtle_1" -> the key of "AFC_BoxTurtle Turtle_1"). */
export function unitObjectKey(entry: string, keys: string[]): string {
    const unitName = entry.substring(entry.indexOf(' ') + 1)
    const moduleName = entry.substring(0, entry.indexOf(' ')).replaceAll('_', '')
    const wanted = `AFC_${moduleName} ${unitName}`.toLowerCase()

    return keys.find((key) => key.toLowerCase() === wanted) ?? ''
}

/** A lane color as the filament dialog accepts it: #rgb or #rrggbb, the # optional. */
export const HEX_COLOR = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i

/** "#abc", "aabbcc" -> "#AABBCC", the form Vuetify's picker gave SET_COLOR. */
export function normalizeHex(value: string): string {
    let c = value.trim().replace(/^#/, '')
    if (c.length === 3) c = c.replace(/(.)/g, '$1$1')

    return `#${c.slice(0, 6).toUpperCase()}`
}

/** The SET_MATERIAL / SET_WEIGHT / SET_COLOR lines for what changed in the filament dialog (colors compared case-insensitively). */
export function filamentChanges(
    lane: string,
    next: { color: string; material: string; weight: number },
    current: { color: string; material: string; weight: number }
): string[] {
    const gcode = []
    if (next.color.toLowerCase() !== current.color.toLowerCase())
        gcode.push(`SET_COLOR LANE=${lane} COLOR=${next.color.replace('#', '')}`)
    if (next.material !== current.material) gcode.push(`SET_MATERIAL LANE=${lane} MATERIAL=${next.material}`)
    if (next.weight !== current.weight) gcode.push(`SET_WEIGHT LANE=${lane} WEIGHT=${next.weight}`)

    return gcode
}

export type AfcTone = 'danger' | 'warning' | 'success' | 'info'

/** The tone of an AFC message type (info, warning, success, error); anything else counts as an error. */
export function messageTone(type: string | undefined): AfcTone {
    if (type === 'warning' || type === 'success' || type === 'info') return type
    return 'danger'
}

interface PrinterLike {
    configfile?: { config?: Record<string, unknown>; settings?: Record<string, unknown> }
    [key: string]: unknown
}

/** The AFC debug file: every config section, setting and printer object whose name starts with "afc". */
export function afcDebugOutput(printer: PrinterLike): {
    config: Record<string, unknown>
    settings: Record<string, unknown>
    printer: Record<string, unknown>
} {
    const output = {
        config: {} as Record<string, unknown>,
        settings: {} as Record<string, unknown>,
        printer: {} as Record<string, unknown>,
    }
    const pick = (source: Record<string, unknown>, target: Record<string, unknown>) => {
        Object.keys(source)
            .filter((key) => key.toLowerCase().startsWith('afc'))
            .forEach((name) => {
                target[name] = { ...(source[name] as Record<string, unknown>) }
            })
    }
    pick(printer.configfile?.config ?? {}, output.config)
    pick(printer.configfile?.settings ?? {}, output.settings)
    pick(printer, output.printer)

    return output
}
