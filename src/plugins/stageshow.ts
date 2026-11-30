/**
 * Stageshow motion: SwiftUI-style springs (response, damping) solved into CSS
 * `linear()` easing curves, so CSS transitions keep spring physics and stay
 * interruptible (a transition retargets from wherever it currently is).
 */

export interface SpringCurve {
    /** CSS easing function, e.g. `linear(0, 0.12, …, 1)` */
    easing: string
    /** Settle time in milliseconds */
    duration: number
}

/** The springs the design system uses, as [response in seconds, damping fraction]. */
export const springs: Record<'snappy' | 'smooth' | 'bouncy' | 'roll', [number, number]> = {
    snappy: [0.32, 0.86],
    smooth: [0.5, 1],
    bouncy: [0.42, 0.72],
    roll: [0.42, 0.9],
}

/**
 * Simulates a unit spring from 0 to 1 and samples it into `samples + 1` points.
 * `response` is the period of the undamped oscillation, `damping` the damping
 * fraction (1 = critically damped, < 1 overshoots).
 */
export function solveSpring(response: number, damping: number, samples = 40): SpringCurve {
    const omega = (2 * Math.PI) / response
    const dt = 1 / 240
    let x = 0
    let v = 0
    let t = 0
    let calm = 0
    const points = [0]

    while (t < 2.5) {
        const a = -omega * omega * (x - 1) - 2 * damping * omega * v
        v += a * dt
        x += v * dt
        t += dt
        points.push(x)

        if (Math.abs(x - 1) < 0.0015 && Math.abs(v) < 0.02) {
            if (++calm > 10) break
        } else calm = 0
    }

    const out: number[] = []
    for (let i = 0; i <= samples; i++) {
        out.push(+points[Math.round((i / samples) * (points.length - 1))].toFixed(4))
    }
    out[0] = 0
    out[samples] = 1

    return { easing: `linear(${out.join(', ')})`, duration: Math.round(t * 1000) }
}

/** Writes `--ss-e-<name>` and `--ss-d-<name>` on the root element, if the browser supports `linear()`. */
export function installSprings(root: HTMLElement = document.documentElement): boolean {
    if (typeof CSS === 'undefined' || !CSS.supports('transition-timing-function', 'linear(0, 1)')) return false

    for (const [name, [response, damping]] of Object.entries(springs)) {
        const curve = solveSpring(response, damping)
        root.style.setProperty(`--ss-e-${name}`, curve.easing)
        root.style.setProperty(`--ss-d-${name}`, `${curve.duration}ms`)
    }

    return true
}

/** Whether the user asked the system to reduce motion. */
export function prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}
