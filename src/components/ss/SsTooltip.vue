<template>
    <span class="ss-tip-host">
        <span class="ss-tip-host">
            <slot name="activator" :on="activatorOn" :attrs="activatorAttrs" />
        </span>
        <div
            v-show="rendered"
            ref="layer"
            data-ss-layer
            class="ss-tip-layer"
            :data-open="visible ? '' : null"
            :style="{ zIndex }">
            <div :id="tipId" ref="tip" role="tooltip" class="ss-tip" :style="tipStyle">
                <slot>{{ text }}</slot>
            </div>
        </div>
    </span>
</template>

<script lang="ts">
/**
 * A short label shown on hover or keyboard focus after a brief delay, above
 * its trigger when there is room. Use `v-on="on" v-bind="attrs"` on the
 * activator. `disabled` keeps it from opening.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import { placePopover } from '@/components/ss/utils/placement'
import { attachToBody, detach, forceReflow, nextLayerZ, releaseLayerZ } from '@/components/ss/utils/layer'

const OPEN_DELAY_MS = 400
let uid = 0

@Component
export default class SsTooltip extends Vue {
    @Prop({ type: String, default: '' }) declare readonly text: string
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean
    @Prop({ type: Boolean, default: false }) declare readonly below: boolean
    @Prop({ type: Number, default: 280 }) declare readonly maxWidth: number

    tipId = `ss-tip-${++uid}`
    rendered = false
    visible = false
    zIndex = 0
    place = { left: 0, top: 0 }
    timer: number | null = null
    activatorEl: HTMLElement | null = null

    get activatorOn(): Record<string, (e: Event) => void> {
        return {
            mouseenter: (e: Event) => this.schedule(e.currentTarget as HTMLElement),
            mouseleave: () => this.hide(),
            focusin: (e: Event) => this.schedule(e.currentTarget as HTMLElement),
            focusout: () => this.hide(),
        }
    }

    get activatorAttrs(): Record<string, string | null> {
        return { 'aria-describedby': this.visible ? this.tipId : null }
    }

    get tipStyle(): Record<string, string> {
        return { left: `${this.place.left}px`, top: `${this.place.top}px`, maxWidth: `${this.maxWidth}px` }
    }

    mounted(): void {
        attachToBody(this.$refs.layer as HTMLElement)
    }

    beforeDestroy(): void {
        if (this.timer) window.clearTimeout(this.timer)
        detach(this.$refs.layer as HTMLElement)
    }

    schedule(el: HTMLElement): void {
        if (this.disabled) return
        this.activatorEl = el
        if (this.timer) window.clearTimeout(this.timer)
        this.timer = window.setTimeout(this.show, OPEN_DELAY_MS)
    }

    show(): void {
        if (!this.activatorEl || this.disabled) return
        this.zIndex = nextLayerZ()
        this.rendered = true
        this.$nextTick(() => {
            const tip = this.$refs.tip as HTMLElement
            const r = this.activatorEl!.getBoundingClientRect()
            const p = placePopover(
                { left: r.left, top: r.top, width: r.width, height: r.height },
                { width: tip.offsetWidth, height: tip.offsetHeight },
                { width: window.innerWidth, height: window.innerHeight },
                { preferAbove: !this.below }
            )
            this.place = { left: p.left, top: p.top }
            forceReflow(tip)
            this.visible = true
        })
    }

    hide(): void {
        if (this.timer) window.clearTimeout(this.timer)
        this.timer = null
        this.visible = false
        this.rendered = false
        releaseLayerZ()
    }
}
</script>

<style scoped>
.ss-tip-host {
    display: contents;
}
.ss-tip-layer {
    position: fixed;
    inset: 0;
    pointer-events: none;
}
.ss-tip {
    position: fixed;
    padding: 6px 9px;
    border-radius: var(--ss-r-sm);
    background: var(--ss-raised-2);
    box-shadow: var(--ss-shadow-satellite);
    color: var(--ss-text-strong);
    font: 400 12px/1.35 var(--ss-font);
    -webkit-font-smoothing: antialiased;
    opacity: 0;
    transform: translateY(2px);
    transition:
        opacity 0.14s ease,
        transform 0.2s ease;
}
.ss-tip-layer[data-open] .ss-tip {
    opacity: 1;
    transform: none;
}
</style>
