import { describe, expect, it } from 'vitest'
import fixture from '../fixtures/extruder-oscillation-150.json'
import {
    analyzeHeater,
    fanSpeedToM106,
    HeaterSample,
    parsePidResult,
    pidCalibrationScript,
} from '@/plugins/heaterHealth'

/** Deterministic noise (mulberry32). */
function rng(seed: number): () => number {
    let a = seed
    return () => {
        a |= 0
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

/** Gaussian-ish noise clipped to ±limit, like a thermistor at rest. */
function noise(random: () => number, limit = 0.3): number {
    const g = (random() + random() + random() - 1.5) * 0.25
    return Math.max(-limit, Math.min(limit, g))
}

/** Samples as the UI stores them: once a second, rounded to 0.1 °C. */
function build(length: number, temp: (t: number) => number, target: (t: number) => number): HeaterSample[] {
    return Array.from({ length }, (_, t) => ({
        time: t,
        temperature: Math.round(temp(t) * 10) / 10,
        target: target(t),
        power: 0.3,
    }))
}

/** Runs the detector on every prefix, as the UI does while history arrives. */
function everyPrefix(samples: HeaterSample[], from = 1) {
    const out = []
    for (let end = from; end <= samples.length; end++)
        out.push(analyzeHeater(samples.slice(Math.max(0, end - 300), end)))
    return out
}

const firing = (status: string) => status === 'oscillating' || status === 'offset'

/** The fixture with its swing around 150 °C made four times larger (about ±3 °C) once the heater arrives (74 s). */
function bigSwingSamples(): HeaterSample[] {
    return fixtureSamples().map((s) =>
        s.time >= 74 && s.temperature !== null ? { ...s, temperature: 150 + 4 * (s.temperature - 150) } : s
    )
}

function fixtureSamples(): HeaterSample[] {
    return fixture.temperatures.map((temperature: number, i: number) => ({
        time: i,
        temperature,
        target: fixture.targets[i],
        power: fixture.powers[i],
    }))
}

describe('analyzeHeater', () => {
    it('measures the real ±1 °C swing at 150 °C but calls it normal', () => {
        const health = analyzeHeater(fixtureSamples().slice(-300))

        expect(health.status).toBe('ok')
        expect(health.target).toBe(150)
        expect(health.amplitude).toBeGreaterThanOrEqual(0.7)
        expect(health.amplitude).toBeLessThanOrEqual(1.1)
        expect(health.period).toBeGreaterThan(3)
        expect(health.period).toBeLessThan(6)
        expect(health.cycles).toBeGreaterThanOrEqual(20)
        expect(health.offset).toBeGreaterThan(0.3)
        expect(health.offset).toBeLessThan(1)
    })

    it('never fires anywhere in the real ±1 °C fixture', () => {
        expect(everyPrefix(fixtureSamples()).some((r) => firing(r.status))).toBe(false)
    })

    it('flags a ±3 °C swing on the real heater', () => {
        const health = analyzeHeater(bigSwingSamples().slice(-300))

        expect(health.status).toBe('oscillating')
        expect(health.peakToPeak).toBeGreaterThanOrEqual(5)
    })

    it('stays quiet through a big-swing heat-up and first overshoot, then fires', () => {
        const samples = bigSwingSamples()
        const results = everyPrefix(samples)
        // the target is set at 60 s and first reached at about 74 s
        const firstFire = results.findIndex((r) => firing(r.status)) + 1

        expect(firstFire).toBeGreaterThan(74 + 15 + 90 - 1)
        expect(firstFire).toBeLessThan(240)
        expect(results.slice(firstFire).every((r) => r.status === 'oscillating')).toBe(true)
    })

    it('never fires on a clean hold with ordinary ±0.3 °C noise', () => {
        for (const seed of [1, 2, 3, 4, 5]) {
            const random = rng(seed)
            const samples = build(
                900,
                () => 150 + noise(random),
                () => 150
            )
            const results = everyPrefix(samples)

            expect(results.some((r) => firing(r.status))).toBe(false)
            expect(results[results.length - 1].status).toBe('ok')
        }
    })

    it('never fires on a slow PID wobble below the swing threshold', () => {
        const random = rng(7)
        const samples = build(
            600,
            (t) => 245 + 0.45 * Math.sin((2 * Math.PI * t) / 20) + noise(random, 0.15),
            () => 245
        )

        expect(everyPrefix(samples).some((r) => firing(r.status))).toBe(false)
    })

    it('never fires on an ordinary ±1.5 °C PID swing', () => {
        const random = rng(8)
        const samples = build(
            400,
            (t) => 150 + 1.5 * Math.sin((2 * Math.PI * t) / 20) + noise(random, 0.1),
            () => 150
        )

        expect(everyPrefix(samples).some((r) => firing(r.status))).toBe(false)
    })

    it('flags a slow ±3 °C swing with a 20 s period', () => {
        const random = rng(8)
        const samples = build(
            400,
            (t) => 150 + 3 * Math.sin((2 * Math.PI * t) / 20) + noise(random, 0.1),
            () => 150
        )
        const health = analyzeHeater(samples)

        expect(health.status).toBe('oscillating')
        expect(health.amplitude).toBeGreaterThan(2.6)
        expect(health.amplitude).toBeLessThan(3.4)
        expect(health.period).toBeGreaterThan(17)
        expect(health.period).toBeLessThan(23)
    })

    it('clears itself once the swing stops at the same target', () => {
        const random = rng(16)
        // swings for 5 minutes, then holds cleanly (as after a calibration and SAVE_CONFIG)
        const samples = build(
            700,
            (t) => 150 + (t < 300 ? 3 * Math.sin((2 * Math.PI * t) / 20) : 0) + noise(random, 0.1),
            () => 150
        )
        const results = everyPrefix(samples)

        expect(results[299].status).toBe('oscillating')
        const cleared = results.findIndex((r, i) => i >= 300 && r.status === 'ok')
        expect(cleared).toBeGreaterThan(300)
        expect(cleared).toBeLessThan(300 + 120)
        expect(results.slice(cleared).every((r) => r.status === 'ok')).toBe(true)
    })

    it('never fires during a hotend heat-up ramp', () => {
        const random = rng(9)
        const samples = build(
            200,
            (t) => Math.min(245, 25 + 2.5 * t) + noise(random),
            () => 245
        )

        expect(everyPrefix(samples).some((r) => firing(r.status))).toBe(false)
    })

    it('never fires during a slow bed heat-up and its asymptotic approach', () => {
        const random = rng(10)
        // 25 -> 110 °C: a linear ramp, then an exponential approach (tau 200 s)
        const samples = build(
            1200,
            (t) => {
                if (t < 300) return 25 + 0.25 * t + noise(random)
                return 110 - 10 * Math.exp(-(t - 300) / 200) + noise(random)
            },
            () => 110
        )

        expect(everyPrefix(samples).some((r) => firing(r.status))).toBe(false)
    })

    it('never fires during a cool-down to a lower non-zero target', () => {
        const random = rng(11)
        const samples = build(
            700,
            (t) => (t < 100 ? 250 : 200 + 50 * Math.exp(-(t - 100) / 60)) + noise(random),
            (t) => (t < 100 ? 250 : 200)
        )
        const results = everyPrefix(samples)

        expect(results.some((r) => firing(r.status))).toBe(false)
        expect(results[results.length - 1].status).toBe('ok')
    })

    it('never fires for a single disturbance like a fan kick', () => {
        const random = rng(12)
        // a 3 °C dip that the PID recovers with one damped overshoot
        const kick = (t: number) => {
            if (t < 200) return 0
            const s = t - 200
            return -3.2 * Math.exp(-s / 8) * Math.cos((2 * Math.PI * s) / 40)
        }
        const samples = build(
            500,
            (t) => 245 + kick(t) + noise(random),
            () => 245
        )

        expect(everyPrefix(samples).some((r) => firing(r.status))).toBe(false)
    })

    it('never fires while the temperature drifts slowly', () => {
        const random = rng(13)
        // 0.6 °C a minute away from the target, for eight minutes
        const samples = build(
            600,
            (t) => 60 + Math.max(0, (t - 120) * 0.01) + noise(random),
            () => 60
        )

        expect(everyPrefix(samples).some((r) => firing(r.status))).toBe(false)
    })

    it('does not count a drift that stopped 4 °C off target', () => {
        const random = rng(13)
        const samples = build(
            600,
            (t) => 60 + Math.min(4, Math.max(0, (t - 120) * 0.012)) + noise(random),
            () => 60
        )

        expect(everyPrefix(samples).some((r) => firing(r.status))).toBe(false)
    })

    it('calls a drift that stopped 6 °C off target an offset', () => {
        const random = rng(13)
        const samples = build(
            700,
            (t) => 60 + Math.min(6, Math.max(0, (t - 120) * 0.012)) + noise(random),
            () => 60
        )
        const results = everyPrefix(samples)

        // the drift ends at 620 s; the window needs to be flat before it counts
        expect(results.slice(0, 620).some((r) => firing(r.status))).toBe(false)
        expect(results[results.length - 1].status).toBe('offset')
    })

    it('gives no verdict right after a target change mid-window', () => {
        const samples = fixtureSamples().slice(-300)
        // the last 50 s run at a new target: the same swing is not judged yet
        samples.forEach((s, i) => {
            if (i >= 250) {
                s.target = 155
                s.temperature = (s.temperature as number) + 5
            }
        })
        const health = analyzeHeater(samples)

        expect(health.status).toBe('settling')
        expect(health.target).toBe(155)
    })

    it('flags a sustained offset and reports it', () => {
        const random = rng(14)
        const samples = build(
            400,
            (t) => (t < 60 ? 25 + 1.3 * t : 104 + noise(random)),
            () => 110
        ).map((s) => ({ ...s, power: 1 }))
        const health = analyzeHeater(samples)

        expect(health.status).toBe('offset')
        expect(health.offset).toBeCloseTo(-6, 0)
        expect(health.meanPower).toBe(1)
    })

    it('does not count an offset that lasted under a minute', () => {
        const random = rng(15)
        const samples = build(
            400,
            (t) => (t >= 340 ? 104 : 110) + noise(random),
            () => 110
        )

        expect(analyzeHeater(samples).status).not.toBe('offset')
    })

    it('says off without a target and gives no verdict across holes in the history', () => {
        expect(analyzeHeater([]).status).toBe('off')
        expect(
            analyzeHeater(
                build(
                    200,
                    () => 24,
                    () => 0
                )
            ).status
        ).toBe('off')

        const withNulls = fixtureSamples()
            .slice(-300)
            .map((s, i) => (i === 240 ? { ...s, temperature: null } : s))
        expect(analyzeHeater(withNulls).status).toBe('settling')

        // a throttled tab: one sample every 10 s
        const sparse = fixtureSamples()
            .slice(-300)
            .filter((s) => s.time % 10 === 0)
        expect(analyzeHeater(sparse).status).toBe('settling')
    })
})

describe('parsePidResult', () => {
    it("reads Klipper's result message", () => {
        const message =
            '// PID parameters: pid_Kp=22.865 pid_Ki=1.292 pid_Kd=101.178\n' +
            '// The SAVE_CONFIG command will update the printer config file\n' +
            '// with these parameters and restart the printer.'

        expect(parsePidResult(message)).toEqual({ kp: 22.865, ki: 1.292, kd: 101.178 })
    })

    it('accepts other spacing and case, and ignores other lines', () => {
        expect(parsePidResult('PID parameters: pid_kp = 58.437 pid_ki = 2.347 pid_kd = 363.769')).toEqual({
            kp: 58.437,
            ki: 2.347,
            kd: 363.769,
        })
        expect(parsePidResult('// The SAVE_CONFIG command will update the printer config file')).toBeNull()
        expect(parsePidResult('!! pid_calibrate interrupted')).toBeNull()
    })
})

describe('pidCalibrationScript', () => {
    it('sends the fan first when set, then the calibration', () => {
        expect(pidCalibrationScript('extruder', 245, 25)).toEqual([
            'M106 S64',
            'PID_CALIBRATE HEATER=extruder TARGET=245',
        ])
        expect(pidCalibrationScript('heater_bed', 100, null)).toEqual(['PID_CALIBRATE HEATER=heater_bed TARGET=100'])
        expect(fanSpeedToM106(100)).toBe(255)
        expect(fanSpeedToM106(0)).toBe(0)
        expect(fanSpeedToM106(140)).toBe(255)
    })
})
