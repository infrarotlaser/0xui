<template>
    <div class="g-print" :class="`g-print--${state}`">
        <div class="g-print__ring">
            <glance-ring :value="ringValue" :tone="tone" :busy="preparing" :label="ringLabel">
                <span class="g-print__pct" :class="{ 'g-print__pct--quiet': preparing }">
                    <ss-roll :value="percent" />
                    <small>%</small>
                </span>
            </glance-ring>
        </div>

        <div class="g-print__info">
            <div class="g-print__head">
                <span v-if="!preparing" class="g-print__state" :class="`g-print__state--${tone}`">
                    <i class="g-print__dot" aria-hidden="true" />
                    {{ stateLabel }}
                </span>
                <span class="g-print__file" :title="filename">{{ displayName }}</span>
            </div>

            <glance-print-start v-if="preparing" class="g-print__start" :message="displayMessage" />
            <div v-else class="g-print__stats">
                <div class="g-stat g-stat--lead">
                    <span class="g-stat__label">{{ leadLabel }}</span>
                    <span class="g-stat__val">{{ leadValue }}</span>
                </div>
                <div v-if="isActive || maxLayers" class="g-print__row">
                    <div v-if="isActive" class="g-stat">
                        <span class="g-stat__label">{{ $t('Ss.Glance.Eta') }}</span>
                        <span class="g-stat__val">{{ eta }}</span>
                    </div>
                    <div v-if="maxLayers" class="g-stat">
                        <span class="g-stat__label">{{ $t('Ss.Glance.Layer') }}</span>
                        <span class="g-stat__val">
                            <ss-roll :value="currentLayer" />
                            <small>/ {{ maxLayers }}</small>
                        </span>
                    </div>
                </div>
            </div>

            <p v-if="printMessage" class="g-print__msg">{{ printMessage }}</p>

            <glance-temps class="g-print__temps" />
        </div>
    </div>
</template>

<script lang="ts">
/**
 * The glance view while a job is loaded: progress ring, state, file, time
 * left and ETA, layer, temperatures. Before the first layer (PRINT_START)
 * it shows the preparation step instead of the times.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SsRoll from '@/components/ss/SsRoll.vue'
import GlanceRing, { GlanceTone } from '@/components/glance/GlanceRing.vue'
import GlanceTemps from '@/components/glance/GlanceTemps.vue'
import GlancePrintStart from '@/components/glance/GlancePrintStart.vue'
import { formatRemaining, isActivePrint, isPreparing, shortFileName } from '@/components/glance/glance'

const TONES: Record<string, GlanceTone> = {
    printing: 'accent',
    paused: 'warning',
    complete: 'success',
    cancelled: 'muted',
    error: 'danger',
}

@Component({ components: { SsRoll, GlanceRing, GlanceTemps, GlancePrintStart } })
export default class GlancePrint extends Mixins(BaseMixin) {
    get state(): string {
        return this.printer_state
    }

    get printStats(): Record<string, unknown> {
        return this.$store.state.printer.print_stats ?? {}
    }

    get filename(): string {
        return (this.printStats.filename as string) ?? ''
    }

    get displayName(): string {
        return shortFileName(this.filename)
    }

    get printDuration(): number {
        return (this.printStats.print_duration as number) ?? 0
    }

    get isActive(): boolean {
        return isActivePrint(this.state)
    }

    get preparing(): boolean {
        return isPreparing(this.state, this.printDuration, (this.printStats.filament_used as number) ?? 0)
    }

    get displayMessage(): string | null {
        return this.$store.state.printer.display_status?.message ?? null
    }

    get printMessage(): string {
        if (this.state !== 'error') return ''
        return (this.printStats.message as string) ?? ''
    }

    get tone(): GlanceTone {
        return TONES[this.state] ?? 'accent'
    }

    get stateLabel(): string {
        const key = `Ss.Glance.State.${this.state}`
        return this.$te(key) ? (this.$t(key) as string) : this.state
    }

    get ringValue(): number {
        if (this.state === 'complete') return 1
        return this.$store.getters['printer/getPrintPercent'] ?? 0
    }

    get percent(): number {
        return Math.floor(this.ringValue * 100)
    }

    get ringLabel(): string {
        return this.preparing ? (this.$t('Ss.Glance.Preparing') as string) : `${this.stateLabel} ${this.percent} %`
    }

    get leadLabel(): string {
        return (this.isActive ? this.$t('Ss.Glance.TimeLeft') : this.$t('Ss.Glance.PrintTime')) as string
    }

    get leadValue(): string {
        if (this.isActive) return formatRemaining(this.$store.getters['printer/getEstimatedTimeAvg'])
        return formatRemaining(this.printDuration)
    }

    get eta(): string {
        return this.$store.getters['printer/getEstimatedTimeETAFormat']
    }

    get currentLayer(): number {
        return this.$store.getters['printer/getPrintCurrentLayer'] ?? 0
    }

    get maxLayers(): number {
        return this.$store.getters['printer/getPrintMaxLayers'] ?? 0
    }
}
</script>

<style scoped>
.g-print {
    display: grid;
    grid-template-columns: var(--g-ring-size) minmax(0, 1fr);
    align-items: center;
    gap: clamp(24px, 6vmin, 80px);
    width: 100%;
    max-width: 1280px;
}
.g-print__ring {
    width: var(--g-ring-size);
}
.g-print__pct {
    display: flex;
    align-items: baseline;
    color: var(--ss-text-strong);
    font-size: calc(var(--g-ring-size) * 0.24);
    font-weight: 300;
    line-height: 1;
    letter-spacing: -0.04em;
    transition: color 0.6s ease;
}
.g-print__pct small {
    margin-left: 0.06em;
    color: var(--ss-text);
    font-size: 0.38em;
    font-weight: 400;
    letter-spacing: 0;
}
.g-print__pct--quiet {
    color: var(--ss-text-faint);
}
.g-print__info {
    display: grid;
    gap: clamp(18px, 3.6vmin, 40px);
    min-width: 0;
}
.g-print__head {
    display: grid;
    gap: 8px;
    min-width: 0;
}
.g-print__state {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    font-size: clamp(16px, 2.6vmin, 26px);
    font-weight: 600;
    color: var(--ss-accent-text);
    transition: color 0.6s ease;
}
.g-print__state--warning {
    color: var(--ss-warning-text);
}
.g-print__state--success {
    color: var(--ss-success-text);
}
.g-print__state--danger {
    color: var(--ss-danger-text);
}
.g-print__state--muted {
    color: var(--ss-text);
}
.g-print__dot {
    width: 0.5em;
    height: 0.5em;
    border-radius: 50%;
    background: currentColor;
}
.g-print--printing .g-print__dot {
    animation: g-print-breathe 3.2s ease-in-out infinite;
}
.g-print__file {
    overflow: hidden;
    color: var(--ss-text-strong);
    font-size: clamp(18px, 3.4vmin, 34px);
    font-weight: 500;
    line-height: 1.25;
    word-break: break-word;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
}
/* Time left on its own line, ETA and layer side by side below it */
.g-print__stats {
    display: grid;
    gap: clamp(14px, 3vmin, 36px);
}
.g-print__row {
    display: flex;
    flex-wrap: wrap;
    gap: clamp(14px, 3vmin, 36px) clamp(32px, 6vmin, 72px);
}
.g-stat {
    display: grid;
    gap: 4px;
}
.g-stat__label {
    color: var(--ss-text);
    font-size: clamp(12px, 1.9vmin, 17px);
    font-weight: 500;
}
.g-stat__val {
    color: var(--ss-text-strong);
    font-size: clamp(22px, 4.4vmin, 44px);
    font-weight: 500;
    line-height: 1.05;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}
.g-stat__val small {
    margin-left: 0.25em;
    color: var(--ss-text);
    font-size: 0.6em;
    font-weight: 400;
    letter-spacing: 0;
}
.g-stat--lead .g-stat__val {
    font-size: clamp(30px, 7vmin, 72px);
}
.g-print__msg {
    margin: 0;
    color: var(--ss-danger-text);
    font-size: clamp(14px, 2.2vmin, 20px);
}
@keyframes g-print-breathe {
    0%,
    100% {
        opacity: 1;
    }
    50% {
        opacity: 0.35;
    }
}
:root[data-motion='reduce'] .g-print--printing .g-print__dot {
    animation: none;
}

/* Portrait tablets and phones: ring on top, details below */
@media (orientation: portrait) {
    .g-print {
        grid-template-columns: minmax(0, 1fr);
        justify-items: center;
        align-content: center;
    }
    .g-print__info {
        width: 100%;
        max-width: 720px;
    }
    .g-print__head {
        justify-items: center;
        text-align: center;
    }
    .g-print__stats {
        justify-items: center;
    }
    .g-print__row {
        justify-content: center;
    }
    .g-print__start {
        justify-items: center;
        text-align: center;
    }
    .g-stat {
        justify-items: center;
    }
}
</style>
