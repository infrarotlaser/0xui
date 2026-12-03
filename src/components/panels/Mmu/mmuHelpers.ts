/** Pure helpers of the MMU panel and dialogs. */
import { hexToHsv, hsvToHex } from '@/components/ss/utils/color'

export type Translate = (key: string, values?: Record<string, unknown>) => string

const TOOL_GATE_BYPASS = -2
const TOOL_GATE_UNKNOWN = -1

/** "T3", or the bypass name. */
export function mmuToolLabel(tool: number, t: Translate): string {
    return tool === TOOL_GATE_BYPASS ? t('Panels.MmuPanel.Bypass') : `T${tool}`
}

/** Upstream's "Changing tool from T1 to T2" line, empty while no tool change runs. */
export function mmuToolchangeText(lastTool: number, nextTool: number, t: Translate): string {
    if (nextTool === TOOL_GATE_UNKNOWN) return ''

    const to = mmuToolLabel(nextTool, t)
    if (lastTool === TOOL_GATE_UNKNOWN) return t('Ss.Mmu.ChangingTool', { to })

    return t('Ss.Mmu.ChangingToolFrom', { from: mmuToolLabel(lastTool, t), to })
}

/** Remaining filament of a spool in percent (rounded up, 0..100), or -1 when unknown. */
export function mmuSpoolPercent(remaining: number | null, total: number | null): number {
    if (remaining === null || total === null || !total) return -1

    return Math.ceil(Math.max(0, Math.min(100, (remaining / total) * 100)))
}

/** Upstream's weight text: "312g / 1kg", "312g / 1.5kg" or "212 / 750g"; null when unknown. */
export function mmuWeightText(remaining: number | null, total: number | null): string | null {
    if (remaining === null || total === null) return null

    if (total >= 1000) {
        let totalRound = Math.floor(total / 1000)
        if (totalRound !== total / 1000) {
            totalRound = Math.round(total / 100) / 10
        }

        return `${Math.round(remaining)}g / ${totalRound}kg`
    }

    return `${Math.round(remaining)} / ${Math.round(total)}g`
}

export interface MmuHexaParts {
    /** The hue and saturation at full brightness, '#rrggbb' (what the color wheel shows). */
    hex: string
    /** Brightness 0..1. */
    value: number
    /** Opacity 0..1. */
    alpha: number
}

/** Splits '#RRGGBB' or '#RRGGBBAA' into wheel color, brightness and opacity. */
export function splitHexa(hexa: string): MmuHexaParts {
    const clean = hexa.replace('#', '')
    const { h, s, v } = hexToHsv(`#${clean.slice(0, 6)}`)
    const alpha = clean.length >= 8 ? parseInt(clean.slice(6, 8), 16) / 255 : 1

    return { hex: hsvToHex(h, s, 1), value: v, alpha: isNaN(alpha) ? 1 : alpha }
}

/** Joins the parts back into '#RRGGBBAA', uppercase like Vuetify's color picker `hexa`. */
export function joinHexa(hex: string, value: number, alpha: number): string {
    const { h, s } = hexToHsv(hex)
    const clamp = (n: number) => Math.min(1, Math.max(0, n))
    const a = Math.round(clamp(alpha) * 255)
        .toString(16)
        .padStart(2, '0')

    return `${hsvToHex(h, s, clamp(value))}${a}`.toUpperCase()
}
