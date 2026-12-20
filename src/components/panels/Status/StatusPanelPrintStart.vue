<template>
    <section class="ps" :aria-label="$t('Ss.PrintStart.Title')">
        <div class="ps__head">
            <span class="ps__title">{{ $t('Ss.PrintStart.Title') }}</span>
            <span v-if="steps.length && current >= 0" class="ps__count">
                {{ $t('Ss.PrintStart.StepOf', { n: current + 1, total: steps.length }) }}
            </span>
            <span class="ps__elapsed"><ss-roll :value="elapsedText" /></span>
        </div>

        <div class="ps__now">
            <span class="ps__icon" :data-kind="kind"><ss-icon :icon="kindIcon(kind)" :size="18" /></span>
            <div class="ps__text">
                <div class="ps__label">{{ label }}</div>
                <div v-if="detail" class="ps__detail"><ss-roll :value="detail" /></div>
            </div>
        </div>
        <ss-meter v-if="progress !== null" :value="progress" :label="label" class="ps__meter" />
        <div v-else class="ps__busy" aria-hidden="true" />

        <ol v-if="steps.length > 1" class="ps__steps">
            <li
                v-for="(step, i) in steps"
                :key="i"
                class="ps__step"
                :data-state="stepState(i)"
                :title="stepState(i) === 'skipped' ? $t('Ss.PrintStart.Skipped') : null">
                <span class="ps__mark" aria-hidden="true">
                    <ss-icon v-if="stepState(i) === 'done'" :icon="icons.Check" :size="12" />
                </span>
                <span class="ps__name">{{ stepLabel(step, i) }}</span>
            </li>
        </ol>
    </section>
</template>

<script lang="ts">
/**
 * PRINT_START status in the print card, shown before the first extrusion: the start macro's
 * current step (its own message, matched in the macro's text), a measured detail and progress
 * where there is one (heater or sensor against its goal, a dwell's countdown, leveling passes),
 * the steps done, skipped and to come, and the time since the print started. Logic in
 * printStart.ts.
 */
import { Component, Mixins, Watch } from 'vue-property-decorator'
import { Check, Flame, Grid3x3, Heater, Hourglass, House, Play, Scale, Thermometer } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsMeter from '@/components/ss/SsMeter.vue'
import SsRoll from '@/components/ss/SsRoll.vue'
import {
    currentStepIndex,
    levelProgress,
    numberIn,
    parseStartSteps,
    START_MACROS,
    StartStep,
    StartStepKind,
    towards,
} from '@/components/panels/Status/printStart'
import type { ServerStateEvent } from '@/store/server/types'

const KIND_ICONS: Record<StartStepKind, SsIconSource> = {
    home: House,
    bed: Heater,
    hotend: Flame,
    sensor: Thermometer,
    dwell: Hourglass,
    level: Scale,
    mesh: Grid3x3,
    other: Play,
}

interface StepEntry {
    index: number
    /** ms timestamp the step began (as seen here) */
    at: number
    /** the measured value when it began: a temperature for heating steps */
    from: number | null
}

@Component({ components: { SsIcon, SsMeter, SsRoll } })
export default class StatusPanelPrintStart extends Mixins(BaseMixin) {
    icons = { Check }
    now = Date.now()
    timer: ReturnType<typeof setInterval> | null = null
    /** The display message when preparing began, when it is the previous print's last step. */
    staleMessage: string | null = null
    entry: StepEntry | null = null
    /** Indices seen as current, and the real message each one showed. */
    seen: Record<number, string> = {}
    startedAt = new Date()

    get macroGcode(): string {
        const settings = this.$store.state.printer.configfile?.settings ?? {}
        for (const name of START_MACROS) {
            const gcode = settings[`gcode_macro ${name}`]?.gcode
            if (typeof gcode === 'string') return gcode
        }
        return ''
    }

    get steps(): StartStep[] {
        return parseStartSteps(this.macroGcode)
    }

    get message(): string | null {
        const message = this.$store.state.printer.display_status?.message ?? null
        return message && message !== this.staleMessage ? message : null
    }

    /** The current step: the one the display message announces, or the unnamed first step before any message. */
    get current(): number {
        const index = currentStepIndex(this.steps, this.message)
        if (index >= 0) return index
        if (!this.message && this.steps[0]?.template === '') return 0
        return -1
    }

    get step(): StartStep | null {
        return this.current >= 0 ? this.steps[this.current] : null
    }

    /** What is happening: the matched step's kind, or what the printer is visibly doing. */
    get kind(): StartStepKind {
        if (this.step) return this.step.kind
        const bed = this.$store.state.printer.heater_bed
        if (bed?.target > 0 && bed.temperature < bed.target - 1) return 'bed'
        const ex = this.extruderObject
        if (ex?.target > 0 && Math.abs(ex.temperature - ex.target) > 1) return 'hotend'
        if ((this.$store.state.printer.toolhead?.homed_axes ?? '') !== 'xyz') return 'home'
        return 'other'
    }

    get extruderObject(): { temperature: number; target: number } | undefined {
        const name = this.$store.state.printer.toolhead?.extruder ?? 'extruder'
        return this.$store.state.printer[name]
    }

    get label(): string {
        if (this.message) return this.message
        if (this.step?.template) return this.fillTemplate(this.step.template, this.step.kind)
        return this.kindLabel(this.kind)
    }

    /** The measured value of the current step, and its goal. */
    get measure(): { value: number; goal: number; name: string } | null {
        const p = this.$store.state.printer
        if (this.kind === 'bed' && p.heater_bed?.target > 0)
            return {
                value: p.heater_bed.temperature,
                goal: p.heater_bed.target,
                name: this.$t('Ss.PrintStart.Bed').toString(),
            }
        if (this.kind === 'hotend' && this.extruderObject && this.extruderObject.target > 0)
            return {
                value: this.extruderObject.temperature,
                goal: this.extruderObject.target,
                name: this.$t('Ss.PrintStart.Nozzle').toString(),
            }
        if (this.kind === 'sensor' && this.step?.sensor) {
            const sensor = p[this.step.sensor]
            const goal = this.step.minimum ?? numberIn(this.message)
            if (sensor && typeof sensor.temperature === 'number' && goal !== null)
                return { value: sensor.temperature, goal, name: this.sensorName(this.step.sensor) }
        }
        return null
    }

    get level() {
        return this.kind === 'level' ? levelProgress(this.recentLines) : null
    }

    get recentLines(): string[] {
        const events: ServerStateEvent[] = this.$store.state.server.events ?? []
        return events.filter((e) => new Date(e.date) >= this.startedAt).map((e) => e.message)
    }

    get stepSeconds(): number {
        return this.entry ? Math.max(0, (this.now - this.entry.at) / 1000) : 0
    }

    get detail(): string | null {
        const m = this.measure
        if (m)
            return this.$t('Ss.PrintStart.TempOf', {
                name: m.name,
                value: m.value.toFixed(1),
                goal: Math.round(m.goal),
            }).toString()
        if (this.kind === 'dwell' && this.step?.dwellSeconds)
            return this.$t('Ss.PrintStart.Left', {
                left: this.clock(Math.max(0, this.step.dwellSeconds - this.stepSeconds)),
            }).toString()
        if (this.level)
            return this.$t('Ss.PrintStart.LevelPass', {
                pass: this.level.pass + 1,
                max: this.level.maxPasses,
                range: this.level.range.toFixed(3),
                tolerance: this.level.tolerance.toFixed(4),
            }).toString()
        if (this.kind === 'home') {
            const homed = this.$store.state.printer.toolhead?.homed_axes ?? ''
            return homed === 'xyz' ? null : this.$t('Ss.PrintStart.Homing').toString()
        }
        if (this.kind === 'mesh' || this.kind === 'level') return this.$t('Ss.PrintStart.Probing').toString()
        return null
    }

    /** Progress, only where it can be measured; otherwise null (a calm busy line instead). */
    get progress(): number | null {
        const m = this.measure
        if (m) return towards(this.entry?.from ?? m.value, m.value, m.goal)
        if (this.kind === 'dwell' && this.step?.dwellSeconds)
            return Math.min(1, this.stepSeconds / this.step.dwellSeconds)
        return null
    }

    get elapsedText(): string {
        return this.clock(this.$store.state.printer.print_stats?.total_duration ?? 0)
    }

    @Watch('current', { immediate: true })
    onCurrentChanged(index: number): void {
        if (index < 0 || this.entry?.index === index) return
        this.entry = { index, at: Date.now(), from: this.measure?.value ?? null }
        if (this.message) this.$set(this.seen, index, this.message)
        else if (!(index in this.seen)) this.$set(this.seen, index, '')
    }

    @Watch('measure')
    onMeasure(m: { value: number } | null): void {
        // the heater value at the step's start, taken once the step is known to measure something
        if (m && this.entry && this.entry.from === null) this.entry.from = m.value
    }

    mounted(): void {
        // the previous print's last message is still on the display when the next one starts
        const message = this.$store.state.printer.display_status?.message ?? null
        const last = this.steps.length - 1
        const total = this.$store.state.printer.print_stats?.total_duration ?? 0
        if (message && last >= 0 && currentStepIndex(this.steps, message) === last && total < 30)
            this.staleMessage = message
        this.startedAt = new Date(Date.now() - total * 1000)
        this.timer = setInterval(() => (this.now = Date.now()), 1000)
    }

    beforeDestroy(): void {
        if (this.timer) clearInterval(this.timer)
    }

    /** The first step watched here; the ones before it ran before the page opened. */
    get firstSeen(): number {
        const seen = Object.keys(this.seen).map(Number)
        return seen.length ? Math.min(...seen) : -1
    }

    stepState(i: number): 'done' | 'current' | 'skipped' | 'next' {
        if (i === this.current) return 'current'
        if (this.current >= 0 && i < this.current) {
            // only a step passed over while watching is known to be skipped (an if/else branch)
            return i in this.seen || i < this.firstSeen ? 'done' : 'skipped'
        }
        return 'next'
    }

    /**
     * A step's name: the real message it showed, or its template with the Jinja values filled in
     * where they are known (an upcoming heating step gets the file's first-layer temperature).
     */
    stepLabel(step: StartStep, i: number): string {
        if (this.seen[i]) return this.seen[i]
        if (!step.template) return this.kindLabel(step.kind)
        return this.fillTemplate(step.template, step.kind)
    }

    fillTemplate(template: string, kind: StartStepKind | null = null): string {
        const file = this.$store.state.printer.current_file ?? {}
        const known = kind === 'hotend' ? file.first_layer_extr_temp : kind === 'bed' ? file.first_layer_bed_temp : null
        const value = typeof known === 'number' ? String(Math.round(known)) : '…'
        return template
            .replace(/\{\{.*?\}\}|\{[^{}]*\}/g, value)
            .replace(/\s+/g, ' ')
            .trim()
    }

    kindLabel(kind: StartStepKind): string {
        return this.$t(`Ss.PrintStart.Kinds.${kind}`).toString()
    }

    kindIcon(kind: StartStepKind): SsIconSource {
        return KIND_ICONS[kind]
    }

    sensorName(objectName: string): string {
        const name = objectName.split(' ').slice(1).join(' ') || objectName
        return name.charAt(0).toUpperCase() + name.slice(1).replace(/_/g, ' ')
    }

    clock(seconds: number): string {
        const s = Math.round(seconds)
        const h = Math.floor(s / 3600)
        const m = Math.floor((s % 3600) / 60)
        const r = String(s % 60).padStart(2, '0')
        return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
    }
}
</script>

<style scoped>
.ps {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    padding: 4px 0 2px;
}
.ps__head {
    display: flex;
    align-items: baseline;
    gap: 10px;
}
.ps__title {
    color: var(--ss-text-strong);
    font-size: 13px;
    font-weight: 600;
}
.ps__count {
    color: var(--ss-text-faint);
    font-size: 12px;
}
.ps__elapsed {
    margin-left: auto;
    color: var(--ss-text);
    font-size: 12px;
}
.ps__now {
    display: flex;
    align-items: center;
    gap: 12px;
}
.ps__icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: var(--ss-r-md);
    background: var(--ss-accent-soft);
    color: var(--ss-accent-text);
}
.ps__icon[data-kind='bed'],
.ps__icon[data-kind='hotend'] {
    background: rgba(255, 123, 84, 0.14);
    color: #ff9b7a;
}
.ps__text {
    display: grid;
    gap: 2px;
    min-width: 0;
}
.ps__label {
    overflow: hidden;
    color: var(--ss-text-strong);
    font-size: 17px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.ps__detail {
    color: var(--ss-text);
    font-size: 13px;
}
/* no measurable progress: a slow, calm sweep instead of a bar that would have to guess */
.ps__busy {
    position: relative;
    height: 4px;
    overflow: hidden;
    border-radius: 2px;
    background: var(--ss-ink-3);
}
.ps__busy::after {
    content: '';
    position: absolute;
    inset: 0 auto 0 0;
    width: 30%;
    border-radius: 2px;
    background: var(--ss-accent);
    opacity: 0.7;
    animation: ps-sweep 1.8s var(--ss-e-smooth) infinite;
}
@keyframes ps-sweep {
    from {
        transform: translateX(-100%);
    }
    to {
        transform: translateX(340%);
    }
}
:root[data-motion='reduce'] .ps__busy::after {
    width: 100%;
    animation: none;
    opacity: 0.35;
}
.ps__steps {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
}
.ps__step {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 9px 4px 6px;
    border-radius: 999px;
    background: var(--ss-ink-2);
    color: var(--ss-text-faint);
    font-size: 12px;
    transition:
        background-color 0.2s ease,
        color 0.2s ease;
}
.ps__mark {
    display: grid;
    place-items: center;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1.5px var(--ss-ink-4);
}
.ps__step[data-state='done'] {
    color: var(--ss-text);
}
.ps__step[data-state='done'] .ps__mark {
    background: var(--ss-accent);
    box-shadow: none;
    color: #fff;
}
.ps__step[data-state='current'] {
    background: var(--ss-accent-soft);
    color: var(--ss-text-strong);
}
.ps__step[data-state='current'] .ps__mark {
    box-shadow: inset 0 0 0 4px var(--ss-accent);
}
.ps__step[data-state='skipped'] .ps__name {
    text-decoration: line-through;
    opacity: 0.6;
}
</style>
