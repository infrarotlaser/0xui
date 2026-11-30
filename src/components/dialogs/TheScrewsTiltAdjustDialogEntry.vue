<template>
    <li class="ste">
        <span class="ste__text">
            <span class="ste__name">{{ outputName }}</span>
            <span class="ste__sub">{{ subTitle }}</span>
        </span>
        <span v-if="!is_base" class="ste__turn" :data-dir="sign || null">
            <ss-icon v-if="sign === 'CCW'" :icon="icons.RotateCcw" :size="14" />
            <ss-icon v-if="sign === 'CW'" :icon="icons.RotateCw" :size="14" />
            {{ adjust }}
        </span>
        <span v-else class="ste__turn ste__turn--base">{{ $t('ScrewsTiltAdjust.Base') }}</span>
    </li>
</template>

<script lang="ts">
/** One screw of the screws tilt results: name, position and Z, the turn (CW/CCW hh:mm) or base. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { RotateCcw, RotateCw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsIcon from '@/components/ss/SsIcon.vue'

interface ScrewsTiltAdjustResult {
    z: number
    sign?: string
    adjust?: string
    is_base: boolean
}

@Component({ components: { SsIcon } })
export default class TheScrewsTiltAdjustDialogEntry extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly name: string
    @Prop({ required: true }) declare readonly result: ScrewsTiltAdjustResult

    icons = { RotateCcw, RotateCw }

    get settings(): Record<string, unknown> {
        return this.$store.state.printer.configfile?.settings?.screws_tilt_adjust ?? {}
    }

    get outputName(): string {
        return (this.settings[this.name + '_name'] as string) ?? 'Unknown'
    }

    get coordinates(): number[] {
        return (this.settings[this.name] as number[]) ?? [0, 0]
    }

    get subTitle(): string {
        return `(X: ${this.coordinates[0] ?? 0}, Y: ${this.coordinates[1] ?? 0}, Z: ${this.result.z.toFixed(3)})`
    }

    get sign(): string {
        return this.result.sign ?? ''
    }

    get adjust(): string {
        return this.result.adjust ?? '00:00'
    }

    get is_base(): boolean {
        return this.result.is_base ?? false
    }
}
</script>

<style scoped>
.ste {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 52px;
    border-bottom: 1px solid var(--ss-line-faint);
}
.ste:last-child {
    border-bottom: 0;
}
.ste__text {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
}
.ste__name {
    color: var(--ss-text-strong);
    font-size: 13px;
    font-weight: 500;
}
.ste__sub {
    color: var(--ss-text-faint);
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
}
.ste__turn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: var(--ss-r-pill);
    background: var(--ss-accent-soft);
    color: var(--ss-accent-text);
    font: 600 13px var(--ss-mono);
}
.ste__turn--base {
    background: var(--ss-ink-2);
    color: var(--ss-text);
    font-family: var(--ss-font);
}
</style>
