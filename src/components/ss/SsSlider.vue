<template>
    <input
        class="ss-slider"
        type="range"
        :value="value"
        :min="min"
        :max="max"
        :step="step"
        :disabled="disabled"
        :aria-label="label"
        :data-warn="warn ? '' : null"
        :style="{ '--p': `${percent}%` }"
        @input="onInput"
        @change="onChange" />
</template>

<script lang="ts">
/**
 * A range slider with an accent fill and a white thumb that grows while held.
 * `input` fires while dragging, `change` on release. Command logic (debounce,
 * off_below snapping, touch lock) lives in the panel that uses it.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'

@Component
export default class SsSlider extends Vue {
    @Prop({ type: Number, required: true }) declare readonly value: number
    @Prop({ type: Number, default: 0 }) declare readonly min: number
    @Prop({ type: Number, default: 100 }) declare readonly max: number
    @Prop({ type: Number, default: 1 }) declare readonly step: number
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean
    /** Paints the fill as a warning, e.g. a fan set below its off_below threshold. */
    @Prop({ type: Boolean, default: false }) declare readonly warn: boolean
    @Prop({ type: String, default: null }) declare readonly label: string | null

    get percent(): number {
        if (this.max === this.min) return 0
        return Math.min(100, Math.max(0, ((this.value - this.min) / (this.max - this.min)) * 100))
    }

    onInput(e: Event): void {
        this.$emit('input', Number((e.target as HTMLInputElement).value))
    }

    onChange(e: Event): void {
        this.$emit('change', Number((e.target as HTMLInputElement).value))
    }
}
</script>

<style scoped>
.ss-slider {
    --fill: var(--ss-accent);
    -webkit-appearance: none;
    appearance: none;
    display: block;
    width: 100%;
    height: 22px;
    margin: 0;
    background: transparent;
    cursor: pointer;
}
.ss-slider[data-warn] {
    --fill: var(--ss-danger);
}
.ss-slider::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--fill) var(--p), var(--ss-ink-4) var(--p));
}
.ss-slider::-moz-range-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--fill) var(--p), var(--ss-ink-4) var(--p));
}
.ss-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 20px;
    height: 20px;
    margin-top: -8px;
    border-radius: 50%;
    background: #fff;
    box-shadow:
        0 1px 3px rgba(0, 0, 0, 0.4),
        0 0 0 0.5px rgba(0, 0, 0, 0.2);
    transition: transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.ss-slider::-moz-range-thumb {
    width: 20px;
    height: 20px;
    border: 0;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
}
.ss-slider:active::-webkit-slider-thumb {
    transform: scale(1.12);
}
.ss-slider:disabled {
    opacity: 0.45;
    cursor: default;
}
.ss-slider:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 4px;
    border-radius: 4px;
}
@media (pointer: coarse) {
    .ss-slider {
        height: 36px;
    }
    .ss-slider::-webkit-slider-thumb {
        width: 26px;
        height: 26px;
        margin-top: -11px;
    }
}
</style>
