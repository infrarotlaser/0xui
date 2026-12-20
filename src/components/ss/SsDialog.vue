<template>
    <div class="ss-dialog-host">
        <div
            v-show="rendered"
            ref="layer"
            data-ss-layer
            class="ss-dlg"
            :class="{ 'ss-dlg--sheet': sheetMode }"
            :data-open="visible ? '' : null"
            :style="{ zIndex }"
            @keydown="onKeydown">
            <div class="ss-dlg__scrim" @click="onScrim" />
            <div
                ref="card"
                class="ss-dlg__card"
                :class="cardClass"
                role="dialog"
                aria-modal="true"
                :aria-labelledby="title ? titleId : null"
                :style="{ width: sheetMode ? '' : `min(${width}px, calc(100vw - 32px))` }">
                <header v-if="title || $slots.title || !hideClose" class="ss-dlg__head">
                    <slot name="icon" />
                    <div :id="titleId" class="ss-dlg__title">
                        <slot name="title">{{ title }}</slot>
                    </div>
                    <slot name="header-actions" />
                    <button
                        v-if="!hideClose"
                        type="button"
                        class="ss-dlg__close"
                        :aria-label="$t('Buttons.Close')"
                        :title="$t('Buttons.Close')"
                        @click="close">
                        <ss-icon :icon="closeIcon" :size="18" />
                    </button>
                </header>
                <div class="ss-dlg__body" :class="{ 'ss-dlg__body--flush': flush }">
                    <slot v-if="rendered" />
                </div>
                <footer v-if="$slots.actions" class="ss-dlg__actions">
                    <slot name="actions" />
                </footer>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
/**
 * A modal dialog: centered card on desktop, bottom sheet below the mobile
 * breakpoint unless `centered`. Traps focus, closes on Escape and on the scrim
 * unless `persistent`, restores focus on close and locks page scrolling while open.
 * v-model: `value` / `input`.
 */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'
import { X } from 'lucide'
import SsIcon from '@/components/ss/SsIcon.vue'
import {
    attachToBody,
    detach,
    focusables,
    forceReflow,
    isSheetViewport,
    nextLayerZ,
    releaseLayerZ,
    trapTab,
} from '@/components/ss/utils/layer'

const CLOSE_MS = 320
let openDialogs = 0
let uid = 0

@Component({ components: { SsIcon } })
export default class SsDialog extends Vue {
    @Prop({ type: Boolean, default: false }) declare readonly value: boolean
    @Prop({ type: String, default: '' }) declare readonly title: string
    @Prop({ type: Number, default: 400 }) declare readonly width: number
    @Prop({ type: Boolean, default: false }) declare readonly persistent: boolean
    @Prop({ type: Boolean, default: false }) declare readonly hideClose: boolean
    /** Body without padding, for lists and maps that run to the edges. */
    @Prop({ type: Boolean, default: false }) declare readonly flush: boolean
    /** Stays a centered card on phones, for messages on an otherwise empty screen. */
    @Prop({ type: Boolean, default: false }) declare readonly centered: boolean
    @Prop({ type: String, default: '' }) declare readonly cardClass: string

    closeIcon = X
    titleId = `ss-dialog-title-${++uid}`
    rendered = false
    visible = false
    sheetMode = false
    zIndex = 0
    returnFocus: HTMLElement | null = null
    closeTimer: number | null = null

    @Watch('value')
    onValueChanged(newVal: boolean): void {
        if (newVal) this.show()
        else this.hide()
    }

    mounted(): void {
        attachToBody(this.$refs.layer as HTMLElement)
        if (this.value) this.show()
    }

    beforeDestroy(): void {
        if (this.visible) this.unlockScroll()
        if (this.closeTimer) window.clearTimeout(this.closeTimer)
        detach(this.$refs.layer as HTMLElement)
        releaseLayerZ()
    }

    show(): void {
        if (this.visible) return
        if (this.closeTimer) window.clearTimeout(this.closeTimer)
        this.returnFocus = (document.activeElement as HTMLElement) ?? null
        this.sheetMode = !this.centered && isSheetViewport()
        this.zIndex = nextLayerZ()
        this.rendered = true
        this.lockScroll()
        this.$nextTick(() => {
            forceReflow(this.$refs.card as HTMLElement)
            this.visible = true
            const card = this.$refs.card as HTMLElement
            const first = focusables(card).find((el) => !el.classList.contains('ss-dlg__close')) ?? card
            first.focus({ preventScroll: true })
        })
    }

    hide(): void {
        if (!this.visible) return
        this.visible = false
        this.unlockScroll()
        this.closeTimer = window.setTimeout(() => {
            this.rendered = false
            releaseLayerZ()
        }, CLOSE_MS)
        if (this.returnFocus && document.contains(this.returnFocus)) this.returnFocus.focus({ preventScroll: true })
    }

    close(): void {
        this.$emit('input', false)
        this.$emit('close')
    }

    onScrim(): void {
        if (!this.persistent) this.close()
    }

    onKeydown(e: KeyboardEvent): void {
        if (e.key === 'Escape') {
            e.stopPropagation()
            if (!this.persistent) this.close()
            return
        }
        trapTab(e, this.$refs.card as HTMLElement)
    }

    lockScroll(): void {
        if (openDialogs++ === 0) document.documentElement.style.overflow = 'hidden'
    }

    unlockScroll(): void {
        if (--openDialogs <= 0) {
            openDialogs = 0
            document.documentElement.style.overflow = ''
        }
    }
}
</script>

<style scoped>
.ss-dialog-host {
    display: contents;
}
.ss-dlg {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    padding: 16px;
    font-family: var(--ss-font);
    color: var(--ss-text-strong);
    -webkit-font-smoothing: antialiased;
}
.ss-dlg__scrim {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.55);
    opacity: 0;
    transition: opacity 0.22s ease;
}
.ss-dlg[data-open] .ss-dlg__scrim {
    opacity: 1;
}
/* While it fades out, presses go through to the page underneath */
.ss-dlg:not([data-open]) {
    pointer-events: none;
}
.ss-dlg__card {
    position: relative;
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - 32px);
    border-radius: var(--ss-r-win);
    background: var(--ss-raised);
    box-shadow: var(--ss-shadow-float);
    outline: none;
    opacity: 0;
    transform: scale(0.96) translateY(8px);
    transition:
        opacity 0.18s ease,
        transform var(--ss-d-smooth) var(--ss-e-smooth);
}
.ss-dlg[data-open] .ss-dlg__card {
    opacity: 1;
    transform: none;
}
.ss-dlg__head {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 52px;
    padding: 8px 8px 0 18px;
}
.ss-dlg__title {
    flex: 1;
    min-width: 0;
    font-size: 15px;
    font-weight: 600;
    letter-spacing: -0.01em;
}
.ss-dlg__close {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border: 0;
    border-radius: var(--ss-r-md);
    background: none;
    color: var(--ss-icon);
    cursor: pointer;
    flex: none;
}
@media (hover: hover) {
    .ss-dlg__close:hover {
        background: var(--ss-ink-2);
    }
}
.ss-dlg__body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 8px 18px 18px;
    font-size: 13px;
    line-height: 1.45;
    color: var(--ss-text);
}
.ss-dlg__body--flush {
    padding: 0;
}
.ss-dlg__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
    padding: 0 18px 18px;
}

/* Bottom sheet below the mobile breakpoint */
.ss-dlg--sheet {
    /* of the height that is visible: 100vh also counts what the browser's address bar covers */
    --ss-sheet-max: calc(var(--app-height, 100vh) * 0.92);
    /* what is left for the body under the title, for content that fills the sheet */
    --ss-sheet-body: calc(var(--ss-sheet-max) - 52px - env(safe-area-inset-bottom, 0px));
    place-items: end stretch;
    padding: 0;
}
.ss-dlg--sheet .ss-dlg__card {
    width: 100%;
    max-height: var(--ss-sheet-max);
    padding-bottom: env(safe-area-inset-bottom, 0px);
    border-radius: 16px 16px 0 0;
    transform: translateY(105%);
}
.ss-dlg--sheet[data-open] .ss-dlg__card {
    transform: none;
}
</style>
