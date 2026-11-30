/** Color conversions for the swatch row and the color wheel. */

export interface Hsv {
    h: number
    s: number
    v: number
}

export function hsvToHex(h: number, s: number, v: number): string {
    const f = (n: number) => {
        const k = (n + h / 60) % 6
        return v - v * s * Math.max(Math.min(k, 4 - k, 1), 0)
    }
    return (
        '#' +
        [f(5), f(3), f(1)]
            .map((x) =>
                Math.round(x * 255)
                    .toString(16)
                    .padStart(2, '0')
            )
            .join('')
    )
}

export function hexToRgb(hex: string): [number, number, number] {
    const n = parseInt(hex.replace('#', '').slice(0, 6), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgbToHex(r: number, g: number, b: number): string {
    return (
        '#' +
        [r, g, b]
            .map((x) =>
                Math.round(Math.min(255, Math.max(0, x)))
                    .toString(16)
                    .padStart(2, '0')
            )
            .join('')
    )
}

export function hexToHsv(hex: string): Hsv {
    const [r, g, b] = hexToRgb(hex).map((x) => x / 255)
    const max = Math.max(r, g, b)
    const d = max - Math.min(r, g, b)
    let h = 0
    if (d) {
        if (max === r) h = ((g - b) / d) % 6
        else if (max === g) h = (b - r) / d + 2
        else h = (r - g) / d + 4
        h *= 60
        if (h < 0) h += 360
    }
    return { h, s: max ? d / max : 0, v: max }
}

/** Hue and saturation at a point of a wheel of radius `r` centered on (0, 0); saturation is capped at 1. */
export function wheelPointToHs(x: number, y: number, r: number): { h: number; s: number } {
    const h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
    return { h, s: Math.min(1, Math.hypot(x, y) / r) }
}

/** The inverse of wheelPointToHs. */
export function hsToWheelPoint(h: number, s: number, r: number): { x: number; y: number } {
    const a = (h * Math.PI) / 180
    return { x: Math.cos(a) * s * r, y: Math.sin(a) * s * r }
}
