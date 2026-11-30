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
