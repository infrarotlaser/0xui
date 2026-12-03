<template>
    <div
        class="ptoast"
        :data-open="open ? '' : null"
        :inert="open ? null : ''"
        :style="{ '--ptoast-stack': stack }"
        role="status"
        aria-live="polite">
        <div class="ptoast__card">
            <div class="ptoast__row">
                <ss-icon v-if="icon" :icon="icon" :size="16" />
                <span class="ptoast__text">
                    <span class="ptoast__title">{{ title }}</span>
                    <strong v-if="subtitle" class="ptoast__sub">{{ subtitle }}</strong>
                </span>
                <ss-button
                    v-if="cancellable"
                    icon-only
                    size="sm"
                    variant="ghost"
                    :icon="icons.X"
                    :label="cancelLabel || $t('Buttons.Cancel')"
                    @click="$emit('cancel')" />
            </div>
            <ss-meter v-if="percent !== null && percent !== undefined" :value="percent / 100" :label="title" />
            <div v-else-if="busy && open" class="ptoast__indeterminate" role="progressbar" :aria-label="title">
                <i />
            </div>
            <div v-if="stats" class="ptoast__stats">{{ stats }}</div>
        </div>
    </div>
</template>

<script lang="ts">
/**
 * A small progress card in the bottom-right corner, the redesign's stand-in
 * for Vuetify snackbars (same look as the shell's upload card). `percent`
 * 0-100 shows a bar, null with `busy` an indeterminate one. `stack` lifts it
 * above other cards (0, 1, ...).
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import { X } from 'lucide'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsMeter from '@/components/ss/SsMeter.vue'

@Component({ components: { SsButton, SsIcon, SsMeter } })
export default class ProgressToast extends Vue {
    @Prop({ type: Boolean, default: false }) declare readonly open: boolean
    @Prop({ type: String, required: true }) declare readonly title: string
    @Prop({ type: String, default: '' }) declare readonly subtitle: string
    @Prop({ type: String, default: '' }) declare readonly stats: string
    @Prop({ type: Number, default: null }) declare readonly percent: number | null
    @Prop({ type: Boolean, default: false }) declare readonly busy: boolean
    @Prop({ type: Boolean, default: false }) declare readonly cancellable: boolean
    @Prop({ type: String, default: '' }) declare readonly cancelLabel: string
    @Prop({ type: [Array, String], default: null }) declare readonly icon: SsIconSource | null
    @Prop({ type: Number, default: 0 }) declare readonly stack: number

    icons = { X }
}
</script>

<style scoped>
.ptoast {
    position: fixed;
    right: max(16px, env(safe-area-inset-right, 0px));
    bottom: calc(16px + env(safe-area-inset-bottom, 0px) + var(--ptoast-stack, 0) * 96px);
    z-index: 250;
    width: min(340px, calc(100vw - 32px));
    pointer-events: none;
}
.ptoast__card {
    display: grid;
    gap: 10px;
    padding: 12px 10px 12px 14px;
    border-radius: var(--ss-r-win);
    background: var(--ss-raised-2);
    box-shadow: var(--ss-shadow-satellite);
    font-family: var(--ss-font);
    opacity: 0;
    transform: translateY(12px) scale(0.97);
    transition:
        opacity 0.2s ease,
        transform var(--ss-d-bouncy) var(--ss-e-bouncy);
}
.ptoast[data-open] {
    pointer-events: auto;
}
.ptoast[data-open] .ptoast__card {
    opacity: 1;
    transform: none;
}
.ptoast__row {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--ss-text-strong);
    font-size: 13px;
}
.ptoast__row :deep(.ss-icon) {
    flex: none;
    color: var(--ss-icon);
}
.ptoast__text {
    display: grid;
    flex: 1;
    min-width: 0;
}
.ptoast__title {
    font-weight: 500;
}
.ptoast__sub {
    overflow: hidden;
    color: var(--ss-text);
    font-size: 12px;
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.ptoast__stats {
    color: var(--ss-text);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
}
.ptoast__indeterminate {
    position: relative;
    height: 6px;
    overflow: hidden;
    border-radius: 3px;
    background: var(--ss-ink-2);
}
.ptoast__indeterminate i {
    position: absolute;
    inset: 0;
    width: 35%;
    border-radius: 3px;
    background: var(--ss-accent);
    animation: ptoast-slide 1.2s cubic-bezier(0.45, 0, 0.2, 1) infinite;
}
@keyframes ptoast-slide {
    from {
        transform: translateX(-100%);
    }
    to {
        transform: translateX(300%);
    }
}
:root[data-motion='reduce'] .ptoast__indeterminate i {
    animation: none;
    width: 100%;
    opacity: 0.5;
}
@media (max-width: 767px) {
    .ptoast {
        bottom: calc(80px + env(safe-area-inset-bottom, 0px) + var(--ptoast-stack, 0) * 96px);
    }
}
</style>
