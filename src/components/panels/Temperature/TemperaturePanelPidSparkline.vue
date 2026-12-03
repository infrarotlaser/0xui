<template>
    <div class="pspark">
        <svg class="pspark__svg" :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" role="img" :aria-label="label">
            <line
                v-if="targetY !== null"
                class="pspark__target"
                x1="0"
                :x2="W"
                :y1="targetY"
                :y2="targetY"
                vector-effect="non-scaling-stroke" />
            <polyline
                v-if="points"
                class="pspark__line"
                :points="points"
                :style="{ stroke: color }"
                vector-effect="non-scaling-stroke" />
        </svg>
        <div class="pspark__scale" aria-hidden="true">
            <span>{{ maxLabel }}</span>
            <span>{{ minLabel }}</span>
        </div>
    </div>
</template>

<script lang="ts">
/**
 * The last minutes of one heater's temperature as a line, with its target as a dashed line, for
 * the calibration dialog. Reads the temperature history the chart uses (1 sample/s).
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import { PrinterTempHistoryStateSourceEntry } from '@/store/printer/tempHistory/types'

const W = 300
const H = 72

@Component
export default class TemperaturePanelPidSparkline extends Vue {
    @Prop({ type: String, required: true }) declare readonly objectName: string
    @Prop({ type: String, default: '#ffffff' }) declare readonly color: string
    @Prop({ type: Number, default: null }) declare readonly target: number | null
    /** Seconds shown. */
    @Prop({ type: Number, default: 180 }) declare readonly seconds: number
    @Prop({ type: String, default: '' }) declare readonly label: string

    W = W
    H = H

    get temps(): number[] {
        const source: PrinterTempHistoryStateSourceEntry[] = this.$store.state.printer?.tempHistory?.source ?? []
        const key = `${this.objectName}-temperature`
        return source
            .slice(-this.seconds)
            .map((entry) => entry[key])
            .filter((v): v is number => typeof v === 'number')
    }

    /** Range with the target in it and at least 4 °C tall, so noise doesn't look like a swing. */
    get range(): { min: number; max: number } {
        const values = this.target ? [...this.temps, this.target] : this.temps
        if (!values.length) return { min: 0, max: 1 }
        let min = Math.min(...values)
        let max = Math.max(...values)
        if (max - min < 4) {
            const mid = (max + min) / 2
            min = mid - 2
            max = mid + 2
        }
        const pad = (max - min) * 0.08
        return { min: min - pad, max: max + pad }
    }

    y(value: number): number {
        const { min, max } = this.range
        return H - ((value - min) / (max - min)) * H
    }

    get points(): string {
        const n = this.temps.length
        if (n < 2) return ''
        // the newest sample sits at the right edge; a short history starts part-way in
        const step = W / (this.seconds - 1)
        const x0 = W - (n - 1) * step
        return this.temps.map((t, i) => `${(x0 + i * step).toFixed(1)},${this.y(t).toFixed(1)}`).join(' ')
    }

    get targetY(): number | null {
        return this.target ? this.y(this.target) : null
    }

    get maxLabel(): string {
        return `${Math.round(this.range.max)}°`
    }

    get minLabel(): string {
        return `${Math.round(this.range.min)}°`
    }
}
</script>

<style scoped>
.pspark {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-rows: 72px;
    gap: 8px;
}
/* a fixed height: from its viewBox alone the svg would grow with the dialog width */
.pspark__svg {
    display: block;
    width: 100%;
    height: 72px;
    overflow: visible;
    border-radius: var(--ss-r-sm);
    background: var(--ss-well);
}
.pspark__line {
    fill: none;
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
}
.pspark__target {
    stroke: var(--ss-text-faint);
    stroke-width: 1;
    stroke-dasharray: 4 4;
}
.pspark__scale {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    color: var(--ss-text-faint);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
}
</style>
