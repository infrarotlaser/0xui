<template>
    <div
        class="ss-meter"
        :data-tone="tone || null"
        role="progressbar"
        :aria-valuenow="Math.round(clamped * 100)"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="label">
        <i :style="{ transform: `scaleX(${clamped})` }" />
    </div>
</template>

<script lang="ts">
/** A 6px progress bar. The fill scales on the GPU, so progress never jitters text around it. */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import type { SsTone } from '@/components/ss/SsBadge.vue'

@Component
export default class SsMeter extends Vue {
    /** 0 to 1 */
    @Prop({ type: Number, required: true }) declare readonly value: number
    @Prop({ type: String, default: '' }) declare readonly tone: SsTone
    @Prop({ type: String, default: null }) declare readonly label: string | null

    get clamped(): number {
        return Math.min(1, Math.max(0, this.value || 0))
    }
}
</script>

<style scoped>
.ss-meter {
    height: 6px;
    border-radius: 3px;
    background: var(--ss-ink-2);
    overflow: hidden;
}
.ss-meter > i {
    display: block;
    height: 100%;
    border-radius: 3px;
    background: var(--ss-accent);
    transform-origin: 0 50%;
    transition:
        transform 0.9s cubic-bezier(0.45, 0, 0.2, 1),
        background-color 0.3s ease;
}
.ss-meter[data-tone='success'] > i {
    background: var(--ss-success);
}
.ss-meter[data-tone='warning'] > i {
    background: var(--ss-warning);
}
.ss-meter[data-tone='danger'] > i {
    background: var(--ss-danger);
}
</style>
