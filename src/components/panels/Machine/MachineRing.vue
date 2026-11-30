<template>
    <div class="mr" :data-tone="tone || null">
        <svg class="mr__svg" viewBox="0 0 44 44" role="img" :aria-label="`${label}: ${Math.round(value)} %`">
            <circle class="mr__track" cx="22" cy="22" r="18" />
            <circle
                class="mr__bar"
                cx="22"
                cy="22"
                r="18"
                :stroke-dasharray="`${circumference} ${circumference}`"
                :stroke-dashoffset="offset" />
        </svg>
        <span class="mr__value">{{ Math.round(value) }}</span>
        <span v-if="label" class="mr__label">{{ label }}</span>
    </div>
</template>

<script lang="ts">
/**
 * A small ring gauge for load, CPU and memory (replaces v-progress-circular
 * on the Machine page). `color` takes Mainsail's progress colors: primary,
 * warning, error.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'

const R = 18

@Component
export default class MachineRing extends Vue {
    @Prop({ type: Number, default: 0 }) declare readonly value: number
    @Prop({ type: String, default: 'primary' }) declare readonly color: string
    @Prop({ type: String, default: '' }) declare readonly label: string

    circumference = 2 * Math.PI * R

    get offset(): number {
        const v = Math.min(100, Math.max(0, this.value || 0))
        return this.circumference * (1 - v / 100)
    }

    get tone(): string {
        if (this.color === 'error') return 'danger'
        if (this.color === 'warning') return 'warning'
        return ''
    }
}
</script>

<style scoped>
.mr {
    --tone: var(--ss-accent);
    position: relative;
    display: grid;
    justify-items: center;
    gap: 4px;
    width: 56px;
    font-family: var(--ss-font);
}
.mr[data-tone='warning'] {
    --tone: var(--ss-warning);
}
.mr[data-tone='danger'] {
    --tone: var(--ss-danger);
}
.mr__svg {
    width: 52px;
    height: 52px;
    transform: rotate(-90deg);
}
.mr__track {
    fill: none;
    stroke: var(--ss-ink-2);
    stroke-width: 5;
}
.mr__bar {
    fill: none;
    stroke: var(--tone);
    stroke-linecap: round;
    stroke-width: 5;
    transition: stroke-dashoffset var(--ss-d-smooth) var(--ss-e-smooth);
}
.mr__value {
    position: absolute;
    top: 0;
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    color: var(--ss-text-strong);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
}
.mr__label {
    color: var(--ss-text-faint);
    font-size: 11px;
}
</style>
