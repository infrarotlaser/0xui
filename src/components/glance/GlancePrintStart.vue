<template>
    <div class="g-start" role="status">
        <span class="g-start__title">{{ $t('Ss.Glance.Preparing') }}</span>
        <span class="g-start__step">{{ step }}</span>
        <span v-if="count" class="g-start__count">{{ count }}</span>
    </div>
</template>

<script lang="ts">
/**
 * What the printer does while PRINT_START runs, before the first layer.
 * Shows the step it gets as `message` (display_status.message), and which step of the
 * start macro that is, found the same way as the print card does (Status/printStart.ts).
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import { currentStepIndex, parseStartSteps, START_MACROS } from '@/components/panels/Status/printStart'

@Component
export default class GlancePrintStart extends Vue {
    /** The current step, e.g. "Heating bed"; null or empty shows a generic line. */
    @Prop({ type: String, default: null }) declare readonly message: string | null

    /** "Step 3 of 8" when the message is one of the start macro's own steps. */
    get count(): string | null {
        const settings = this.$store.state.printer.configfile?.settings ?? {}
        const name = START_MACROS.find((n) => typeof settings[`gcode_macro ${n}`]?.gcode === 'string')
        if (!name) return null
        const steps = parseStartSteps(settings[`gcode_macro ${name}`].gcode)
        const index = currentStepIndex(steps, this.message)
        return index >= 0 ? (this.$t('Ss.PrintStart.StepOf', { n: index + 1, total: steps.length }) as string) : null
    }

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
.g-start__count {
    color: var(--ss-text-faint);
    font-size: clamp(13px, 1.8vmin, 18px);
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
