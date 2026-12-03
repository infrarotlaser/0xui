/**
 * Heater health: tells from a heater's temperature history whether it holds its target, and reads
 * the result of Klipper's PID_CALIBRATE. Pure functions, no store access.
 *
 * The detector only gives a verdict at steady state: the target unchanged and non-zero for a
 * while, the heater past its heat-up (and its first overshoot), the samples dense, and no net
 * trend across the window. It then reports either a sustained oscillation (several cycles around
 * the window mean, each with a peak-to-peak swing above a threshold) or a sustained offset from
 * the target. A heat-up, a cool-down, one disturbance (a fan kick) or a slow drift give no verdict.
 *
 * Only big trouble counts: a PID that wobbles a degree or two around its target is normal, so an
 * oscillation needs a 5 °C swing and an offset 5 °C, the same margin as Klipper's own
 * verify_heater hysteresis.
 */

/** One history sample; `time` in seconds, oldest first. */
export interface HeaterSample {
    time: number
    temperature: number | null
    target: number | null
    power?: number | null
}

export type HeaterHealthStatus = 'off' | 'settling' | 'ok' | 'oscillating' | 'offset'

export interface HeaterHealth {
    status: HeaterHealthStatus
    target: number | null
    /** Half the typical peak-to-peak swing per cycle, °C. */
    amplitude: number
    /** Typical peak-to-peak swing per cycle, °C. */
    peakToPeak: number
    /** Seconds per cycle; 0 without cycles. */
    period: number
    /** Complete cycles in the window. */
    cycles: number
    /** Window mean minus target, °C. */
    offset: number
    /** Temperature change across the window from a linear fit, °C. */
    trend: number
    /** Mean heater power 0..1 over the window, null without power samples. */
    meanPower: number | null
    /** Seconds of history the verdict is based on. */
    window: number
}

export interface HeaterHealthOptions {
    /** Seconds the target must be unchanged before any verdict. */
    minSteady: number
    /** Seconds skipped after the heater first reaches its target (overshoot). */
    settle: number
    /** Seconds before the window when the heater never reached its target. */
    settleUnreached: number
    /** Longest window, seconds. */
    window: number
    /** Shortest window that gives a verdict, seconds. */
    minWindow: number
    /** Longest gap between samples, seconds; a longer one starts the history again. */
    maxGap: number
    /** Within this distance of the target the heater counts as arrived, °C. */
    arriveBand: number
    /** Distance from the window mean that counts as above or below it, °C. */
    hysteresis: number
    /** Complete cycles needed for an oscillation. */
    minCycles: number
    /** Typical peak-to-peak swing needed for an oscillation, °C. */
    minPeakToPeak: number
    /** Largest spread of the cycle lengths (standard deviation / mean) for an oscillation. */
    maxCycleSpread: number
    /** Largest net trend across the window for an oscillation, °C (or a quarter of the swing, if more). */
    maxTrendOscillation: number
    /** Mean offset from the target that counts, °C. */
    minOffset: number
    /** Largest net trend across the window for an offset, °C. */
    maxTrendOffset: number
}

export const HEATER_HEALTH_DEFAULTS: HeaterHealthOptions = {
    minSteady: 60,
    settle: 15,
    settleUnreached: 30,
    window: 120,
    minWindow: 90,
    maxGap: 3.5,
    arriveBand: 1,
    hysteresis: 0.4,
    minCycles: 3,
    minPeakToPeak: 5,
    maxCycleSpread: 0.5,
    maxTrendOscillation: 1,
    minOffset: 5,
    maxTrendOffset: 0.4,
}

const TARGET_EPS = 0.05

function result(status: HeaterHealthStatus, target: number | null, extra: Partial<HeaterHealth> = {}): HeaterHealth {
    return {
        status,
        target,
        amplitude: 0,
        peakToPeak: 0,
        period: 0,
        cycles: 0,
        offset: 0,
        trend: 0,
        meanPower: null,
        window: 0,
        ...extra,
    }
}

function median(values: number[]): number {
    if (!values.length) return 0
    const sorted = [...values].sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/** Least-squares slope of y over x. */
function slope(xs: number[], ys: number[]): number {
    const n = xs.length
    const mx = xs.reduce((a, b) => a + b, 0) / n
    const my = ys.reduce((a, b) => a + b, 0) / n
    let num = 0
    let den = 0
    for (let i = 0; i < n; i++) {
        num += (xs[i] - mx) * (ys[i] - my)
        den += (xs[i] - mx) ** 2
    }
    return den ? num / den : 0
}

interface Cycles {
    count: number
    peakToPeak: number
    period: number
    /** Standard deviation / mean of the cycle lengths: low for a real oscillation, high for noise. */
    spread: number
}

/**
 * Counts cycles of the residuals with a hysteresis band: a cycle runs from one rise above +band
 * to the next. Its swing is the spread of the temperatures in between.
 */
function countCycles(times: number[], temps: number[], residuals: number[], band: number): Cycles {
    let side: -1 | 0 | 1 = 0
    const rises: number[] = []
    for (let i = 0; i < residuals.length; i++) {
        const r = residuals[i]
        if (r > band && side !== 1) {
            if (side === -1) rises.push(i)
            side = 1
        } else if (r < -band && side !== -1) side = -1
    }
    const swings: number[] = []
    const lengths: number[] = []
    for (let k = 1; k < rises.length; k++) {
        const part = temps.slice(rises[k - 1], rises[k] + 1)
        swings.push(Math.max(...part) - Math.min(...part))
        lengths.push(times[rises[k]] - times[rises[k - 1]])
    }
    const count = lengths.length
    const period = count ? lengths.reduce((a, b) => a + b, 0) / count : 0
    const spread = count ? Math.sqrt(lengths.reduce((a, b) => a + (b - period) ** 2, 0) / count) / period : 0
    return { count, peakToPeak: median(swings), period, spread }
}

const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits

/** Judges a heater from its recent history (1 sample/s, oldest first, a few minutes long). */
export function analyzeHeater(samples: HeaterSample[], options: Partial<HeaterHealthOptions> = {}): HeaterHealth {
    const o = { ...HEATER_HEALTH_DEFAULTS, ...options }
    const last = samples[samples.length - 1]
    const target = last?.target ?? null
    if (!last || target === null || target <= 0) return result('off', target)
    if (last.temperature === null) return result('settling', target)

    // Back to where the target was set (or the history has a hole)
    let start = samples.length - 1
    while (start > 0) {
        const prev = samples[start - 1]
        const cur = samples[start]
        if (prev.temperature === null || prev.target === null) break
        if (Math.abs(prev.target - target) > TARGET_EPS) break
        if (cur.time - prev.time > o.maxGap) break
        start--
    }
    const steady = samples.slice(start)
    const tEnd = last.time
    if (tEnd - steady[0].time < o.minSteady) return result('settling', target)

    // Skip the heat-up (or cool-down) and the first overshoot
    let arrived = -1
    for (let i = 0; i < steady.length; i++) {
        const d = (steady[i].temperature as number) - target
        const prev = i > 0 ? (steady[i - 1].temperature as number) - target : d
        if (Math.abs(d) <= o.arriveBand || (i > 0 && Math.sign(d) !== Math.sign(prev))) {
            arrived = i
            break
        }
    }
    const from =
        arrived >= 0 ? steady[arrived].time + o.settle : Math.max(steady[0].time + o.settleUnreached, tEnd - o.window)
    const windowStart = Math.max(from, tEnd - o.window)
    const win = steady.filter((s) => s.time >= windowStart)
    const duration = win.length ? tEnd - win[0].time : 0
    if (duration < o.minWindow || win.length < duration * 0.7) return result('settling', target)

    const times = win.map((s) => s.time)
    const temps = win.map((s) => s.temperature as number)
    const mean = temps.reduce((a, b) => a + b, 0) / temps.length
    const k = slope(times, temps)
    const tMid = (times[0] + times[times.length - 1]) / 2
    const residuals = temps.map((t, i) => t - (mean + k * (times[i] - tMid)))
    const trend = k * duration
    const powers = win.map((s) => s.power).filter((p): p is number => typeof p === 'number')
    const meanPower = powers.length ? powers.reduce((a, b) => a + b, 0) / powers.length : null
    const cycles = countCycles(times, temps, residuals, o.hysteresis)

    const stats: Partial<HeaterHealth> = {
        amplitude: round(cycles.peakToPeak / 2),
        peakToPeak: round(cycles.peakToPeak),
        period: round(cycles.period, 1),
        cycles: cycles.count,
        offset: round(mean - target),
        trend: round(trend),
        meanPower: meanPower === null ? null : round(meanPower, 3),
        window: round(duration, 0),
    }

    if (
        cycles.count >= o.minCycles &&
        cycles.peakToPeak >= o.minPeakToPeak &&
        cycles.spread <= o.maxCycleSpread &&
        // a big swing makes the fitted trend noisier, so the allowance grows with it
        Math.abs(trend) <= Math.max(o.maxTrendOscillation, cycles.peakToPeak * 0.25)
    )
        return result('oscillating', target, stats)

    const offset = mean - target
    const sameSide = temps.filter((t) => Math.sign(t - target) === Math.sign(offset) && Math.abs(t - target) >= 1)
    if (Math.abs(offset) >= o.minOffset && Math.abs(trend) <= o.maxTrendOffset && sameSide.length >= temps.length * 0.9)
        return result('offset', target, stats)

    return result('ok', target, stats)
}

export interface PidValues {
    kp: number
    ki: number
    kd: number
}

/**
 * Reads Klipper's PID_CALIBRATE result, e.g.
 * "// PID parameters: pid_Kp=22.865 pid_Ki=1.292 pid_Kd=101.178". Null when the text has none.
 */
export function parsePidResult(text: string): PidValues | null {
    const num = '([-+]?\\d+(?:\\.\\d+)?(?:e[-+]?\\d+)?)'
    const match = new RegExp(`pid_kp\\s*=\\s*${num}\\s+pid_ki\\s*=\\s*${num}\\s+pid_kd\\s*=\\s*${num}`, 'i').exec(text)
    if (!match) return null
    const [kp, ki, kd] = match.slice(1, 4).map(Number)
    if (![kp, ki, kd].every(Number.isFinite)) return null
    return { kp, ki, kd }
}

/** M106 S value (0-255) for a part-cooling fan speed in percent. */
export function fanSpeedToM106(percent: number): number {
    return Math.round((Math.min(100, Math.max(0, percent)) / 100) * 255)
}

/** The G-code a calibration sends: the fan first (when set), then PID_CALIBRATE. */
export function pidCalibrationScript(heater: string, target: number, fanPercent: number | null): string[] {
    const lines: string[] = []
    if (fanPercent !== null) lines.push(`M106 S${fanSpeedToM106(fanPercent)}`)
    lines.push(`PID_CALIBRATE HEATER=${heater} TARGET=${Math.round(target)}`)
    return lines
}
