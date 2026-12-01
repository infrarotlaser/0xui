/**
 * The 0xUI mark ("layer stack"), on a 48 x 48 grid: the 0 laid down as print
 * layers (round-capped strokes) and a Space Grotesk Bold x as an outline, so
 * it needs no web font. Shared by the logo component, the connection diagram
 * and the icon files in public/img (tools/brand/icons.mjs renders those).
 */
export const LOGO_VIEWBOX = '0 0 48 48'

/** The 0: stroke these, `stroke-width` LOGO_ZERO_STROKE, round caps. */
export const LOGO_ZERO_PATH = 'M9 9H19M5 16H9M19 16H23M5 23H9M19 23H23M5 30H9M19 30H23M9 37H19'
export const LOGO_ZERO_STROKE = 4.5

/** The x (Space Grotesk Bold), already scaled and placed beside the 0: fill it. */
export const LOGO_X_PATH =
    'M32.58 38.6L27.5 38.6L33.68 30.02L27.57 21.58L32.58 21.58L36.45 27.24L37.08 27.24L40.95 21.58L45.96 21.58L39.86 30.02L46.03 38.6L40.95 38.6L37.08 32.87L36.45 32.87L32.58 38.6Z'

/**
 * Logo colors Mainsail saved into the database without the user picking them: its default
 * and the colors its theme presets (Klipper, Voron, LDO, YUMI, VzBot, Prusa, BTT, Multec) set.
 */
const MAINSAIL_PRESET_LOGOS = [
    '#d41216',
    '#b12f35',
    '#ff2300',
    '#326799',
    '#f6cf3d',
    '#ff0000',
    '#fa6831',
    '#ef0025',
    '#234d7a',
]

/** The logo color to draw: nothing, or a color a Mainsail preset saved, becomes the 0xUI default. */
export function resolveLogoColor(saved: string | null | undefined, fallback: string): string {
    if (!saved || MAINSAIL_PRESET_LOGOS.includes(saved.toLowerCase())) return fallback
    return saved
}
