<template>
    <div
        class="g-ring"
        :class="[`g-ring--${tone}`, { 'g-ring--busy': busy }]"
        role="progressbar"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="busy ? null : Math.round(clamped * 100)"
        :aria-label="label">
        <svg class="g-ring__svg" viewBox="0 0 120 120" aria-hidden="true">
            <circle class="g-ring__track" cx="60" cy="60" :r="radius" />
            <circle
                class="g-ring__bar"
                cx="60"
                cy="60"
                :r="radius"
                :stroke-dasharray="circumference"
                :stroke-dashoffset="offset" />
        </svg>
        <div class="g-ring__center">
            <slot />
        </div>
    </div>
</template>

<script lang="ts">
/**
 * A large progress ring for the glance view. `busy` turns it into a slow
 * sweeping arc while the print has not started (PRINT_START); with reduced
 * motion the arc stands still.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'

export type GlanceTone = 'accent' | 'warning' | 'success' | 'danger' | 'muted'

const RADIUS = 54
const BUSY_FRACTION = 0.18

@Component
export default class GlanceRing extends Vue {
    /** 0 to 1. */
    @Prop({ type: Number, required: true }) declare readonly value: number
    @Prop({ type: String, default: 'accent' }) declare readonly tone: GlanceTone
    @Prop({ type: Boolean, default: false }) declare readonly busy: boolean
    @Prop({ type: String, default: null }) declare readonly label: string | null

    radius = RADIUS
    circumference = 2 * Math.PI * RADIUS

    get clamped(): number {
        return Math.min(1, Math.max(0, this.value || 0))
    }

    get offset(): number {
        const shown = this.busy ? BUSY_FRACTION : this.clamped
        return this.circumference * (1 - shown)
    }
}
</script>

<style scoped>
.g-ring {
    --g-ring-color: var(--ss-accent);
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    aspect-ratio: 1;
}
.g-ring--warning {
    --g-ring-color: var(--ss-warning);
}
.g-ring--success {
    --g-ring-color: var(--ss-success);
}
.g-ring--danger {
    --g-ring-color: var(--ss-danger);
}
.g-ring--muted {
    --g-ring-color: var(--ss-text-faint);
}
.g-ring__svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    transform: rotate(-90deg);
}
.g-ring__track,
.g-ring__bar {
    fill: none;
    stroke-width: 7;
}
.g-ring__track {
    stroke: var(--ss-ink-2);
}
.g-ring__bar {
    stroke: var(--g-ring-color);
    stroke-linecap: round;
    transition:
        stroke-dashoffset var(--ss-d-smooth) var(--ss-e-smooth),
        stroke 0.6s ease;
}
.g-ring--busy .g-ring__svg {
    animation: g-ring-sweep 2.4s linear infinite;
}
.g-ring__center {
    position: relative;
    display: grid;
    place-items: center;
    text-align: center;
}
@keyframes g-ring-sweep {
    from {
        transform: rotate(-90deg);
    }
    to {
        transform: rotate(270deg);
    }
}
:root[data-motion='reduce'] .g-ring--busy .g-ring__svg {
    animation: none;
}
</style>
