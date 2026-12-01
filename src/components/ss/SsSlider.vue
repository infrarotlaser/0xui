<template>
    <div
        class="ss-slider"
        :data-warn="warn ? '' : null"
        :data-disabled="disabled ? '' : null"
        :data-pressed="pressed ? '' : null"
        :data-dragging="dragging || !animated ? '' : null"
        :style="{ '--p': fraction }">
        <div class="ss-slider__track">
            <div class="ss-slider__fill" />
        </div>
        <div class="ss-slider__rail">
            <div class="ss-slider__knob"><span class="ss-slider__thumb" /></div>
        </div>
        <input
            class="ss-slider__input"
            type="range"
            :value="value"
            :min="min"
            :max="max"
            :step="step"
            :disabled="disabled"
            :aria-label="label"
            @input="onInput"
            @change="onChange"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
            @lostpointercapture="onPointerUp" />
    </div>
</template>

<script lang="ts">
/**
 * A range slider with an accent fill and a white thumb that grows while held.
 * `input` fires while dragging, `change` on release. Command logic (debounce,
 * off_below snapping, touch lock) lives in the panel that uses it.
 *
 * Motion: the native range input stays on top (invisible) for pointer, keyboard
 * and screen readers; the track, fill and thumb are drawn underneath so they can
 * move on the kit's springs. A tap on the track, a step button, an arrow key or a
 * value pushed by the printer glides there; a drag follows the pointer 1:1.
 */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'

/** Pointer travel (px) after which a press counts as a drag. */
const DRAG_SLOP = 3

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
    /** Off for values that stream (a playback position), so the thumb doesn't trail behind. */
    @Prop({ type: Boolean, default: true }) declare readonly animated: boolean

    /** The value drawn: the prop, or the pointer's while it moves (parents that only listen to `change` don't feed it back). */
    live = 0
    pressed = false
    dragging = false
    pressX = 0

    get fraction(): number {
        if (this.max === this.min) return 0
        return Math.min(1, Math.max(0, (this.live - this.min) / (this.max - this.min)))
    }

    @Watch('value', { immediate: true })
    onValueChanged(newVal: number): void {
        if (!this.dragging) this.live = newVal
    }

    onInput(e: Event): void {
        this.live = Number((e.target as HTMLInputElement).value)
        this.$emit('input', this.live)
    }

    onChange(e: Event): void {
        this.$emit('change', Number((e.target as HTMLInputElement).value))
    }

    onPointerDown(e: PointerEvent): void {
        if (this.disabled) return
        this.pressed = true
        this.pressX = e.clientX
    }

    onPointerMove(e: PointerEvent): void {
        if (this.pressed && !this.dragging && Math.abs(e.clientX - this.pressX) > DRAG_SLOP) this.dragging = true
    }

    onPointerUp(): void {
        // `live` keeps the released position; the next value from the parent (or the printer) springs from there
        this.pressed = false
        this.dragging = false
    }
}
</script>

<style scoped>
.ss-slider {
    --fill: var(--ss-accent);
    --thumb: 20px;
    position: relative;
    display: block;
    width: 100%;
    height: 22px;
}
.ss-slider[data-warn] {
    --fill: var(--ss-danger);
}
.ss-slider[data-disabled] {
    opacity: 0.45;
}

/* The track, and its fill as a scale from the left so it can spring */
.ss-slider__track {
    position: absolute;
    top: 50%;
    left: 0;
    right: 0;
    height: 4px;
    margin-top: -2px;
    overflow: hidden;
    border-radius: 2px;
    background: var(--ss-ink-4);
}
.ss-slider__fill {
    position: absolute;
    inset: 0;
    background: var(--fill);
    transform: scaleX(var(--p));
    transform-origin: left center;
    transition:
        transform var(--ss-d-snappy) var(--ss-e-snappy),
        background-color 0.2s ease;
}

/* The thumb travels the rail: the track minus half a thumb on each side, like the native thumb */
.ss-slider__rail {
    position: absolute;
    top: 0;
    bottom: 0;
    left: calc(var(--thumb) / 2);
    right: calc(var(--thumb) / 2);
    pointer-events: none;
}
.ss-slider__knob {
    position: absolute;
    inset: 0;
    transform: translateX(calc(var(--p) * 100%));
    transition: transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.ss-slider__thumb {
    position: absolute;
    top: 50%;
    left: 0;
    width: var(--thumb);
    height: var(--thumb);
    margin: calc(var(--thumb) / -2) 0 0 calc(var(--thumb) / -2);
    border-radius: 50%;
    background: #fff;
    box-shadow:
        0 1px 3px rgba(0, 0, 0, 0.4),
        0 0 0 0.5px rgba(0, 0, 0, 0.2);
    transition:
        transform var(--ss-d-bouncy) var(--ss-e-bouncy),
        box-shadow 0.2s ease;
}
.ss-slider[data-pressed] .ss-slider__thumb {
    transform: scale(1.15);
    box-shadow:
        0 2px 8px rgba(0, 0, 0, 0.45),
        0 0 0 0.5px rgba(0, 0, 0, 0.2);
}
/* A drag follows the pointer without lag */
.ss-slider[data-dragging] .ss-slider__fill,
.ss-slider[data-dragging] .ss-slider__knob {
    transition: none;
}

/* The native input: invisible, on top, its thumb the same size so the hit area matches */
.ss-slider__input {
    -webkit-appearance: none;
    appearance: none;
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    background: transparent;
    opacity: 0;
    cursor: pointer;
}
.ss-slider__input::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: var(--thumb);
    height: var(--thumb);
}
.ss-slider__input::-moz-range-thumb {
    width: var(--thumb);
    height: var(--thumb);
    border: 0;
}
.ss-slider__input:disabled {
    cursor: default;
}
.ss-slider:has(.ss-slider__input:focus-visible) {
    outline: 2px solid var(--ss-accent);
    outline-offset: 4px;
    border-radius: 4px;
}
@media (pointer: coarse) {
    .ss-slider {
        --thumb: 26px;
        height: 36px;
    }
}
</style>
