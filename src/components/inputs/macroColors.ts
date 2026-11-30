/**
 * Colors that macros and macro prompts pass as Vuetify theme names
 * ("primary", "error", ...) or as any CSS color ("#ff8800", "red", "rgb()").
 * Mapped onto the kit: a theme name becomes a tone token, anything TinyColor
 * can parse is used as is, everything else (also "secondary", "" and
 * Mainsail's dark "#272727" button gray) renders neutral.
 */
import { TinyColor } from '@ctrl/tinycolor'

const THEME_TONES: Record<string, string> = {
    primary: 'var(--ss-accent)',
    accent: 'var(--ss-accent)',
    info: 'var(--ss-accent)',
    success: 'var(--ss-success)',
    warning: 'var(--ss-warning)',
    error: 'var(--ss-danger)',
}

/** Colors that mean "no color" in Mainsail: the default button grays. */
const NEUTRAL = ['', 'secondary', 'default', 'lightgray', '#272727']

export interface MacroColor {
    /** CSS color for the tint, or null for a neutral button. */
    css: string | null
    /** A solid, user-chosen color (custom group color, prompt button color). */
    custom: boolean
    /** Text color that reads on the solid color. */
    onColor: string | null
}

export function macroColor(raw: string | null | undefined): MacroColor {
    const name = (raw ?? '').trim()
    const lower = name.toLowerCase()
    if (NEUTRAL.includes(lower)) return { css: null, custom: false, onColor: null }
    if (lower in THEME_TONES) return { css: THEME_TONES[lower], custom: false, onColor: null }

    const color = new TinyColor(name)
    if (!color.isValid) return { css: null, custom: false, onColor: null }
    return { css: color.toHexString(), custom: true, onColor: color.isLight() ? '#18181b' : '#ffffff' }
}
