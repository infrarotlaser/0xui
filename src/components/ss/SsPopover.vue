<template>
    <span class="ss-pop-host">
        <!-- The activator gets its own wrapper: the layer below is moved to <body>, and Vue
             must never need it as a reference node when the activator's content changes -->
        <span class="ss-pop-host">
            <slot name="activator" :on="activatorOn" :attrs="activatorAttrs" :open="isOpen" />
        </span>
        <div
            v-show="rendered"
            ref="layer"
            data-ss-layer
            class="ss-layer"
            :class="sheetMode ? 'ss-layer--sheet' : 'ss-layer--pop'"
            :data-open="visible ? '' : null"
            :data-closing="closing ? '' : null"
            :data-dragging="drag.active ? '' : null"
            :style="{ zIndex }">
            <div v-if="sheetMode" class="ss-layer__scrim" @click="close" />
            <div
                ref="panel"
                class="ss-pop"
                :class="contentClass"
                role="dialog"
                :aria-modal="sheetMode ? 'true' : null"
                :aria-label="label"
                tabindex="-1"
                :style="panelStyle"
                @keydown="onKeydown">
                <div
                    v-if="sheetMode"
                    class="ss-pop__grab"
                    @pointerdown="dragStart"
                    @pointermove="dragMove"
                    @pointerup="dragEnd"
                    @pointercancel="dragEnd" />
                <slot v-if="rendered" :close="close" :sheet="sheetMode" />
            </div>
        </div>
    </span>
</template>

<script lang="ts">
/**
 * A popover that grows out of the control that opened it, or a bottom sheet
 * (draggable to dismiss) below Mainsail's mobile breakpoint. Renders into
 * document.body, closes on Escape and outside presses, returns focus to its
 * trigger, and keeps its place when its content or the window resizes.
 *
 * Trigger it from the `activator` slot (`v-on="on" v-bind="attrs"`), from an
 * element passed as `anchor`, or at a point (`position`, for context menus).
 * v-model: `value` / `input` (open state).
 */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'
import { placePopover, PopoverAlign } from '@/components/ss/utils/placement'
import {
    attachToBody,
    detach,
    focusables,
    forceReflow,
    isSheetViewport,
    nextLayerZ,
    releaseLayerZ,
} from '@/components/ss/utils/layer'

const CLOSE_MS = 320
const DISMISS_FRACTION = 0.3
const DISMISS_VELOCITY = 0.6

@Component
export default class SsPopover extends Vue {
    @Prop({ type: Boolean, default: false }) declare readonly value: boolean
    @Prop({ type: String, default: 'center' }) declare readonly align: PopoverAlign
    @Prop({ type: Boolean, default: false }) declare readonly preferAbove: boolean
    /** Width in px; `null` sizes to content. */
    @Prop({ type: Number, default: 280 }) declare readonly width: number | null
    /** `auto`: a sheet below the mobile breakpoint. */
    @Prop({ type: String, default: 'auto' }) declare readonly sheet: 'auto' | 'never' | 'always'
    @Prop({ type: String, default: null }) declare readonly label: string | null
    @Prop({ type: Boolean, default: true }) declare readonly focusFirst: boolean
    @Prop({ default: null }) declare readonly anchor: HTMLElement | null
    @Prop({ type: Object, default: null }) declare readonly position: { x: number; y: number } | null
    @Prop({ type: String, default: '' }) declare readonly contentClass: string

    isOpen = false
    rendered = false
    visible = false
    closing = false
    sheetMode = false
    zIndex = 0
    place = { left: 0, top: 0, originX: 0, originY: 0 }
    drag = { active: false, startY: 0, startT: 0, dy: 0 }
    activatorEl: HTMLElement | null = null
    returnFocus: HTMLElement | null = null
    closeTimer: number | null = null
    resizeObserver: ResizeObserver | null = null

    get activatorOn(): Record<string, (e: Event) => void> {
        return { click: (e: Event) => this.toggle(e.currentTarget as HTMLElement) }
    }

    get activatorAttrs(): Record<string, string> {
        return { 'aria-haspopup': 'dialog', 'aria-expanded': String(this.isOpen) }
    }

    get panelStyle(): Record<string, string> {
        if (this.sheetMode) return { '--ss-drag': `${this.drag.dy}px` }
        return {
            left: `${this.place.left}px`,
            top: `${this.place.top}px`,
            width: this.width ? `min(${this.width}px, calc(100vw - 24px))` : '',
            transformOrigin: `${this.place.originX}px ${this.place.originY}px`,
        }
    }

    @Watch('value')
    onValueChanged(newVal: boolean): void {
        if (newVal && !this.isOpen) this.open(this.anchor)
        if (!newVal && this.isOpen) this.close()
    }

    mounted(): void {
        attachToBody(this.$refs.layer as HTMLElement)
        if (this.value) this.open(this.anchor)
    }

    beforeDestroy(): void {
        this.removeListeners()
        if (this.closeTimer) window.clearTimeout(this.closeTimer)
        detach(this.$refs.layer as HTMLElement)
        releaseLayerZ()
    }

    toggle(el: HTMLElement | null): void {
        if (this.isOpen) this.close()
        else this.open(el)
    }

    open(el: HTMLElement | null = null): void {
        if (this.closeTimer) window.clearTimeout(this.closeTimer)
        this.activatorEl = el ?? this.anchor
        this.returnFocus = (document.activeElement as HTMLElement) ?? null
        this.sheetMode = this.sheet === 'always' || (this.sheet === 'auto' && isSheetViewport())
        this.zIndex = nextLayerZ()
        this.isOpen = true
        this.closing = false
        this.rendered = true
        this.drag.dy = 0
        this.$emit('input', true)
        this.$nextTick(() => {
            this.reposition()
            forceReflow(this.$refs.panel as HTMLElement)
            this.visible = true
            this.addListeners()
            // with nothing to focus inside, the panel itself takes focus, so Escape closes this layer
            // and not the one it was opened from
            const panel = this.$refs.panel as HTMLElement
            if (this.focusFirst) (focusables(panel)[0] ?? panel).focus({ preventScroll: true })
        })
    }

    close(): void {
        if (!this.isOpen) return
        this.isOpen = false
        this.visible = false
        this.closing = true
        this.removeListeners()
        this.$emit('input', false)
        this.$emit('close')
        this.closeTimer = window.setTimeout(() => {
            this.rendered = false
            this.closing = false
            releaseLayerZ()
        }, CLOSE_MS)
        const target = this.activatorEl ?? this.returnFocus
        if (target && document.contains(target)) target.focus({ preventScroll: true })
    }

    reposition(): void {
        if (this.sheetMode || !this.rendered) return
        const panel = this.$refs.panel as HTMLElement
        const anchor = this.position
            ? { left: this.position.x, top: this.position.y, width: 0, height: 0 }
            : (this.activatorEl?.getBoundingClientRect() ?? { left: 0, top: 0, width: 0, height: 0 })
        const p = placePopover(
            { left: anchor.left, top: anchor.top, width: anchor.width, height: anchor.height },
            { width: panel.offsetWidth, height: panel.offsetHeight },
            { width: window.innerWidth, height: window.innerHeight },
            { align: this.position ? 'start' : this.align, preferAbove: this.preferAbove }
        )
        this.place = { left: p.left, top: p.top, originX: p.originX, originY: p.originY }
    }

    addListeners(): void {
        document.addEventListener('pointerdown', this.onOutside, true)
        window.addEventListener('resize', this.onResize)
        window.addEventListener('scroll', this.reposition, true)
        this.resizeObserver = new ResizeObserver(() => this.reposition())
        this.resizeObserver.observe(this.$refs.panel as Element)
    }

    removeListeners(): void {
        document.removeEventListener('pointerdown', this.onOutside, true)
        window.removeEventListener('resize', this.onResize)
        window.removeEventListener('scroll', this.reposition, true)
        this.resizeObserver?.disconnect()
        this.resizeObserver = null
    }

    onOutside(e: Event): void {
        const target = e.target as Node
        if ((this.$refs.layer as HTMLElement).contains(target)) return
        if (this.activatorEl?.contains(target)) return
        // A press inside a layer opened later (a nested menu) belongs to that layer; a press in
        // the dialog this popover was opened from (lower z-index) is outside and closes it
        const layer = (target as HTMLElement).closest?.('[data-ss-layer]') as HTMLElement | null
        if (layer && Number(layer.style.zIndex) > this.zIndex) return
        this.close()
    }

    onResize(): void {
        // A sheet opened on a phone stays a sheet; a popover follows its trigger
        this.reposition()
    }

    onKeydown(e: KeyboardEvent): void {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        this.close()
    }

    dragStart(e: PointerEvent): void {
        this.drag = { active: true, startY: e.clientY, startT: performance.now(), dy: 0 }
        ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    }

    dragMove(e: PointerEvent): void {
        if (!this.drag.active) return
        this.drag.dy = Math.max(0, e.clientY - this.drag.startY)
    }

    dragEnd(): void {
        if (!this.drag.active) return
        const height = (this.$refs.panel as HTMLElement).offsetHeight
        const velocity = this.drag.dy / Math.max(1, performance.now() - this.drag.startT)
        const dismiss = this.drag.dy > height * DISMISS_FRACTION || velocity > DISMISS_VELOCITY
        this.drag.active = false
        if (dismiss) this.close()
        else this.drag.dy = 0
    }
}
</script>

<style scoped>
.ss-pop-host {
    display: contents;
}
.ss-layer {
    position: fixed;
    inset: 0;
    pointer-events: none;
    font-family: var(--ss-font);
    color: var(--ss-text-strong);
    -webkit-font-smoothing: antialiased;
}
.ss-pop {
    position: fixed;
    outline: none;
    pointer-events: auto;
    overflow: auto;
    background: var(--ss-raised);
    box-shadow: var(--ss-shadow-satellite);
}

/* Popover: scales out of its trigger on a bouncy spring */
.ss-layer--pop .ss-pop {
    max-width: calc(100vw - 24px);
    max-height: calc(100vh - 24px);
    border-radius: var(--ss-r-win);
    opacity: 0;
    transform: scale(0.92);
    transition:
        opacity 0.16s ease,
        transform var(--ss-d-bouncy) var(--ss-e-bouncy);
}
.ss-layer--pop[data-open] .ss-pop {
    opacity: 1;
    transform: none;
}
/* A closing layer lets presses through while it fades, to the control underneath */
.ss-layer[data-closing],
.ss-layer[data-closing] .ss-pop {
    pointer-events: none;
}
.ss-layer--pop[data-closing] .ss-pop {
    transition:
        opacity 0.14s ease,
        transform 0.2s ease;
}

/* Sheet: rises from the bottom edge, follows the finger while dragged */
.ss-layer--sheet {
    pointer-events: auto;
}
.ss-layer__scrim {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    opacity: 0;
    transition: opacity 0.25s ease;
}
.ss-layer--sheet[data-open] .ss-layer__scrim {
    opacity: 1;
}
.ss-layer--sheet .ss-pop {
    left: 0;
    right: 0;
    bottom: 0;
    max-height: 88vh;
    padding: 0 max(4px, env(safe-area-inset-right, 0px)) env(safe-area-inset-bottom, 0px)
        max(4px, env(safe-area-inset-left, 0px));
    border-radius: 16px 16px 0 0;
    box-shadow: var(--ss-shadow-float);
    transform: translateY(105%);
    transition: transform var(--ss-d-smooth) var(--ss-e-smooth);
}
.ss-layer--sheet[data-open] .ss-pop {
    transform: translateY(var(--ss-drag, 0px));
}
.ss-layer--sheet[data-dragging] .ss-pop {
    transition: none;
}
.ss-pop__grab {
    width: 36px;
    height: 5px;
    margin: 8px auto 4px;
    border-radius: 3px;
    background: var(--ss-ink-5);
    touch-action: none;
    cursor: grab;
}
</style>
