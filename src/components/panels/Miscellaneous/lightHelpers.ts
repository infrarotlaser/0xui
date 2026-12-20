/**
 * Shared logic of the light rows and the light dialog: which channels a light
 * has, its current color, and the SET_LED commands Mainsail sends.
 */
import { hexToRgb, rgbToHex } from '@/components/ss/utils/color'

/** Channel values 0..1, as Klipper reports them in `color_data`. */
export interface LedChannels {
    red: number
    green: number
    blue: number
    white: number
}

type Settings = Record<string, unknown>

/**
 * Channel letters of a light (e.g. "GRB", "RGBW", "W"). `led` objects derive it
 * from the configured pins, the others from `color_order` (per chain index).
 */
export function lightColorOrder(type: string, settings: Settings, index = 1): string {
    if (type !== 'led') {
        const colorOrder = (settings.color_order as string[] | undefined) ?? []
        return colorOrder[index - 1] ?? colorOrder[0] ?? ''
    }
    let colorOrder = ''
    for (const pin of ['red_pin', 'green_pin', 'blue_pin', 'white_pin']) {
        if (pin in settings) colorOrder += pin.substring(0, 1).toUpperCase()
    }
    return colorOrder
}

export function channelsFromData(data: number[] | undefined): LedChannels {
    return {
        red: data?.[0] ?? 0,
        green: data?.[1] ?? 0,
        blue: data?.[2] ?? 0,
        white: data?.[3] ?? 0,
    }
}

export function isLit(c: LedChannels): boolean {
    return c.red + c.green + c.blue + c.white > 0
}

/** What the light looks like: its RGB, or grey for a white-only color (Mainsail's state dot rule). */
export function displayHex(c: LedChannels): string {
    if (c.red === 0 && c.green === 0 && c.blue === 0 && c.white > 0)
        return rgbToHex(c.white * 255, c.white * 255, c.white * 255)
    return rgbToHex(c.red * 255, c.green * 255, c.blue * 255)
}

/** Brightest channel, 0..1 */
export function brightness(c: LedChannels): number {
    return Math.max(c.red, c.green, c.blue, c.white)
}

/** Round to Mainsail's two decimals (the dialog sends `Math.round(v / 255 * 100) / 100`). */
export function round2(v: number): number {
    return Math.round(Math.min(1, Math.max(0, v)) * 100) / 100
}

/** A hex color as channels at full scale, keeping the white channel. */
export function channelsFromHex(hex: string, white = 0): LedChannels {
    const [r, g, b] = hexToRgb(hex)
    return { red: round2(r / 255), green: round2(g / 255), blue: round2(b / 255), white: round2(white) }
}

/** Scale all channels so the brightest one equals `level` (0..1). */
export function withBrightness(c: LedChannels, level: number, colorOrder: string): LedChannels {
    const max = brightness(c)
    if (max === 0) {
        // Off: brighten white if the light has a white channel, else all colors (Mainsail's toggle rule)
        if (colorOrder.includes('W')) return { red: 0, green: 0, blue: 0, white: round2(level) }
        return { red: round2(level), green: round2(level), blue: round2(level), white: round2(level) }
    }
    const f = level / max
    return { red: round2(c.red * f), green: round2(c.green * f), blue: round2(c.blue * f), white: round2(c.white * f) }
}

/** Mainsail's toggle: off when lit; else white only if there is a white channel, else everything at full. */
export function toggledChannels(c: LedChannels, colorOrder: string): LedChannels {
    if (isLit(c)) return { red: 0, green: 0, blue: 0, white: 0 }
    if (colorOrder.includes('W')) return { red: 0, green: 0, blue: 0, white: 1 }
    return { red: 1, green: 1, blue: 1, white: 1 }
}

/**
 * The SET_LED script Mainsail sends: only the channels the light has, SYNC=0,
 * and for a light group one line per index with TRANSMIT=1 on the last.
 */
export function setLedScript(
    name: string,
    colorOrder: string,
    c: LedChannels,
    group: { start: number; end: number } | null = null
): string {
    const parts = ['SET_LED', `LED="${name}"`]
    if (colorOrder.includes('R')) parts.push(`RED=${c.red}`)
    if (colorOrder.includes('G')) parts.push(`GREEN=${c.green}`)
    if (colorOrder.includes('B')) parts.push(`BLUE=${c.blue}`)
    if (colorOrder.includes('W')) parts.push(`WHITE=${c.white}`)
    parts.push('SYNC=0')
    const command = parts.join(' ')

    if (!group) return `${command} TRANSMIT=1`

    const lines = []
    for (let i = group.start; i <= group.end; i++) lines.push(`${command} INDEX=${i}`)
    lines[lines.length - 1] += ' TRANSMIT=1'
    return lines.join('\n')
}

/**
 * Which LEDs (1-based) of a light one `leds` option of a [led_effect] covers:
 * one chain per line, `neopixel:name` or `neopixel:name (1-4,9)`, where a
 * chain without indices means all of its LEDs.
 */
export function ledEffectIndices(leds: string, type: string, name: string, count: number): Set<number> {
    const light = `${type} ${name}`.toLowerCase()
    const out = new Set<number>()
    for (const line of leds.split('\n')) {
        const [chain, ...rest] = line.trim().split(/\s+/)
        if (chain.replace(/:/g, ' ').toLowerCase() !== light) continue

        const parts = rest
            .join('')
            .replace(/[()]/g, '')
            .split(',')
            .filter((part) => part !== '')
        if (!parts.length) parts.push(`1-${count}`)
        for (const part of parts) {
            const [a, b = a] = part.split('-').map(Number)
            for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.add(i)
        }
    }
    return out
}

/**
 * The running klipper-led_effect effects of a light, or of a group in it, when
 * together they drive every LED; else none. They rewrite their LEDs on each
 * frame, so a color set with SET_LED is gone at once; a stopped effect leaves
 * the LEDs alone.
 */
export function drivingLedEffects(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    printer: Record<string, any>,
    type: string,
    name: string,
    group: { start: number; end: number } | null = null
): string[] {
    const count: number = printer[`${type} ${name}`]?.color_data?.length ?? 0
    const start = group?.start ?? 1
    const end = Math.min(group?.end ?? count, count)
    if (end < start) return []

    const effects: string[] = []
    const driven = new Set<number>()
    for (const key of Object.keys(printer)) {
        if (!key.toLowerCase().startsWith('led_effect ') || !printer[key]?.enabled) continue
        const leds = printer.configfile?.settings?.[key.toLowerCase()]?.leds
        if (typeof leds !== 'string') continue

        const own = [...ledEffectIndices(leds, type, name, count)].filter((i) => i >= start && i <= end)
        if (own.length) effects.push(key.slice('led_effect '.length))
        own.forEach((i) => driven.add(i))
    }
    return driven.size === end - start + 1 ? effects : []
}

/** A preset's swatch color. Presets store 0..255 per channel. */
export function presetHex(preset: {
    red: number | null
    green: number | null
    blue: number | null
    white: number | null
}): string {
    const red = preset.red ?? 0
    const green = preset.green ?? 0
    const blue = preset.blue ?? 0
    const white = preset.white ?? 0
    if (red + green + blue === 0 && white > 0) return rgbToHex(white, white, white)
    return rgbToHex(red, green, blue)
}
