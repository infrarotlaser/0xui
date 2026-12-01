<template>
    <div
        ref="wheel"
        class="ss-wheel"
        :style="{ width: `${size}px`, height: `${size}px` }"
        role="slider"
        tabindex="0"
        :aria-label="label"
        :aria-valuetext="value"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onUp"
        @pointercancel="onUp"
        @keydown="onKey">
        <canvas ref="canvas" class="ss-wheel__canvas" />
        <span class="ss-wheel__knob" :style="knobStyle" />
    </div>
</template>

<script lang="ts">
/**
 * A hue/saturation wheel at full value. Emits `input` with a hex color while
 * dragging and `change` on release; arrow keys move hue (left/right) and
 * saturation (up/down).
 */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'
import { hexToHsv, hexToRgb, hsToWheelPoint, hsvToHex, wheelPointToHs } from '@/components/ss/utils/color'

const EDGE_FEATHER = 0.015
const KEY_HUE_STEP = 5
const KEY_SAT_STEP = 0.05

@Component
export default class SsColorWheel extends Vue {
    @Prop({ type: String, required: true }) declare readonly value: string
    @Prop({ type: Number, default: 216 }) declare readonly size: number
    @Prop({ type: String, default: null }) declare readonly label: string | null

    dragging = false
    /** The color under the knob: follows `value`, and the pointer while dragging (a parent that
     * listens to `change` only doesn't feed `input` back, so `value` stays put until release). */
    current = ''

    get hs(): { h: number; s: number } {
        const { h, s } = hexToHsv(this.current || this.value)
        return { h, s }
    }

    get knobStyle(): Record<string, string> {
        const r = this.size / 2
        const { x, y } = hsToWheelPoint(this.hs.h, this.hs.s, r)
        return { transform: `translate(${r + x}px, ${r + y}px)`, background: this.current || this.value }
    }

    @Watch('value', { immediate: true })
    onValueChanged(newVal: string): void {
        if (!this.dragging) this.current = newVal
    }

    @Watch('size')
    onSizeChanged(): void {
        this.paint()
    }

    mounted(): void {
        this.paint()
    }

    paint(): void {
        const canvas = this.$refs.canvas as HTMLCanvasElement
        const dpr = window.devicePixelRatio || 1
        const px = Math.round(this.size * dpr)
        canvas.width = canvas.height = px
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        const img = ctx.createImageData(px, px)
        const r = px / 2
        for (let y = 0; y < px; y++) {
            for (let x = 0; x < px; x++) {
                const dx = x - r
                const dy = y - r
                const dist = Math.hypot(dx, dy) / r
                if (dist > 1) continue
                const { h, s } = wheelPointToHs(dx, dy, r)
                const [cr, cg, cb] = hexToRgb(hsvToHex(h, s, 1))
                const i = (y * px + x) * 4
                img.data[i] = cr
                img.data[i + 1] = cg
                img.data[i + 2] = cb
                img.data[i + 3] = dist > 1 - EDGE_FEATHER ? Math.round(((1 - dist) / EDGE_FEATHER) * 255) : 255
            }
        }
        ctx.putImageData(img, 0, 0)
    }

    pick(e: PointerEvent): void {
        const rect = (this.$refs.wheel as HTMLElement).getBoundingClientRect()
        const r = this.size / 2
        const { h, s } = wheelPointToHs(e.clientX - rect.left - r, e.clientY - rect.top - r, r)
        this.current = hsvToHex(h, s, 1)
        this.$emit('input', this.current)
    }

    onDown(e: PointerEvent): void {
        this.dragging = true
        ;(this.$refs.wheel as HTMLElement).setPointerCapture(e.pointerId)
        this.pick(e)
    }

    onMove(e: PointerEvent): void {
        if (this.dragging) this.pick(e)
    }

    onUp(): void {
        if (!this.dragging) return
        this.dragging = false
        this.$emit('change', this.current)
    }

    onKey(e: KeyboardEvent): void {
        let { h, s } = this.hs
        if (e.key === 'ArrowLeft') h = (h - KEY_HUE_STEP + 360) % 360
        else if (e.key === 'ArrowRight') h = (h + KEY_HUE_STEP) % 360
        else if (e.key === 'ArrowUp') s = Math.min(1, s + KEY_SAT_STEP)
        else if (e.key === 'ArrowDown') s = Math.max(0, s - KEY_SAT_STEP)
        else return
        e.preventDefault()
        const hex = hsvToHex(h, s, 1)
        this.current = hex
        this.$emit('input', hex)
        this.$emit('change', hex)
    }
}
</script>

<style scoped>
.ss-wheel {
    position: relative;
    margin: 0 auto;
    border-radius: 50%;
    touch-action: none;
    cursor: crosshair;
}
.ss-wheel:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 4px;
}
.ss-wheel__canvas {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 50%;
}
.ss-wheel__knob {
    position: absolute;
    top: 0;
    left: 0;
    width: 22px;
    height: 22px;
    margin: -11px 0 0 -11px;
    border: 3px solid #fff;
    border-radius: 50%;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
    pointer-events: none;
}
</style>
