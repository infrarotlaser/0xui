<template>
    <button type="button" class="ttg-tool" :class="cardClasses" :aria-pressed="String(isSelected)" @click="selectTool">
        <span class="ttg-tool__title">{{ title }}</span>
        <span class="ttg-tool__body">
            <mmu-unit-gate-spool class="ttg-tool__spool" svg-class="ttg-tool__svg" :gate-index="gate" />
            <span class="ttg-tool__info">
                <span class="ttg-tool__gate">
                    <span>{{ $t('Panels.MmuPanel.TtgMapDialog.Gate') }}</span>
                    <strong>#{{ gate }}</strong>
                </span>
                <span class="ttg-tool__es">
                    <span class="ttg-tool__inf">&infin;</span>
                    {{ endlessSpoolText }}
                </span>
            </span>
        </span>
    </button>
</template>

<script lang="ts">
/** A tool card of the TTG dialog (Mainsail MmuEditTtgMapDialogTool): its gate's spool, the gate and its endless spool gates. */
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { TOOL_GATE_BYPASS, TOOL_GATE_UNKNOWN } from '@/components/mixins/mmu'
import MmuUnitGateSpool from '@/components/panels/Mmu/MmuUnitGateSpool.vue'

@Component({ components: { MmuUnitGateSpool } })
export default class MmuEditTtgMapDialogTool extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ required: true }) readonly gate!: number
    @Prop({ required: true }) readonly tool!: number
    @Prop({ default: false }) readonly isSelected!: boolean
    @Prop({ default: false }) readonly isDisabled!: boolean

    get title() {
        if (this.tool === TOOL_GATE_BYPASS) return this.$t('Panels.MmuPanel.Bypass')
        if (this.tool === TOOL_GATE_UNKNOWN) return `T?`

        return `T${this.tool}`
    }

    get endlessSpoolText() {
        const currentGroup = this.endlessSpoolGroups[this.gate]

        const eSGates = this.endlessSpoolGroups
            .map((_, i) => (this.gate + i) % this.endlessSpoolGroups.length)
            .filter((idx) => idx !== this.gate && this.endlessSpoolGroups[idx] === currentGroup)

        return eSGates.join(', ') || this.$t('Panels.MmuPanel.TtgMapDialog.None')
    }

    get cardClasses() {
        return {
            'is-selected': this.isSelected,
            'is-disabled': this.isDisabled,
        }
    }

    selectTool() {
        this.$emit('select-tool', this.tool)
    }
}
</script>

<style scoped>
.ttg-tool {
    display: grid;
    gap: 2px;
    min-width: 0;
    padding: 6px 8px 8px;
    border: 0;
    border-radius: var(--ss-r-lg);
    background: var(--ss-raised-2);
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
    color: var(--ss-text-strong);
    font-family: var(--ss-font);
    text-align: center;
    cursor: pointer;
    transition:
        background-color 0.15s ease,
        box-shadow 0.15s ease,
        opacity 0.2s ease,
        transform var(--ss-d-snappy) var(--ss-e-snappy);
}
@media (hover: hover) {
    .ttg-tool:hover {
        background: var(--ss-fill);
    }
}
.ttg-tool:active {
    transform: scale(0.97);
}
.ttg-tool:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
}
.ttg-tool.is-selected {
    background: var(--ss-accent-soft);
    box-shadow: inset 0 0 0 1.5px var(--ss-accent);
}
.ttg-tool.is-disabled {
    opacity: 0.5;
}
.ttg-tool__title {
    font-size: 16px;
    font-weight: 700;
}
.ttg-tool__body {
    display: grid;
    grid-template-columns: 40% minmax(0, 1fr);
    align-items: center;
    gap: 4px;
}
.ttg-tool__spool :deep(.ttg-tool__svg) {
    width: 100%;
}
.ttg-tool__info {
    display: grid;
    gap: 6px;
    min-width: 0;
}
.ttg-tool__gate {
    display: grid;
    color: var(--ss-text);
    font-size: 12px;
}
.ttg-tool__gate strong {
    color: var(--ss-text-strong);
    font-size: 14px;
}
.ttg-tool__es {
    overflow: hidden;
    padding-top: 4px;
    border-top: 1px solid var(--ss-line-faint);
    color: var(--ss-text-faint);
    font-size: 11px;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.ttg-tool__inf {
    position: relative;
    top: 1px;
}
</style>
