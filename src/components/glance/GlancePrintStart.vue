<template>
    <div class="g-start" role="status">
        <span class="g-start__title">{{ $t('Ss.Glance.Preparing') }}</span>
        <span class="g-start__step">{{ step }}</span>
    </div>
</template>

<script lang="ts">
/**
 * What the printer does while PRINT_START runs, before the first layer.
 * Shows the step it gets as `message` (today display_status.message, M117);
 * kept on its own so a shared print-start status can replace the prop source.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'

@Component
export default class GlancePrintStart extends Vue {
    /** The current step, e.g. "Heating bed"; null or empty shows a generic line. */
    @Prop({ type: String, default: null }) declare readonly message: string | null

    get step(): string {
        const text = (this.message ?? '').trim()
        return text || (this.$t('Ss.Glance.PreparingGeneric') as string)
    }
}
</script>

<style scoped>
.g-start {
    display: grid;
    gap: 6px;
    min-width: 0;
}
.g-start__title {
    color: var(--ss-accent-text);
    font-size: clamp(28px, 6vmin, 64px);
    font-weight: 500;
    line-height: 1.05;
    letter-spacing: -0.02em;
}
.g-start__step {
    overflow: hidden;
    color: var(--ss-text-strong);
    font-size: clamp(16px, 2.8vmin, 28px);
    line-height: 1.3;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
}
</style>
