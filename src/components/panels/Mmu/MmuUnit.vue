<template>
    <div class="mmu-unit" :class="{ 'mmu-unit--clear': unitIndex < 0 }" :style="unitStyle">
        <div class="mmu-unit__gates">
            <mmu-unit-gate
                v-for="gateIndex in numGates"
                :key="gateIndex"
                :gate-index="gateIndex - 1 + firstGateNumber"
                :mmu-machine-unit="mmuMachineUnit"
                :show-details="showDetails"
                :show-context-menu="showContextMenu"
                :unhighlight-spools="unhighlightSpools"
                :selected-gate="selectedGate"
                :has-bypass="hasBypass"
                @edit-filament="editFilament"
                @select-gate="selectGate" />
            <mmu-unit-gate
                v-if="hasBypass"
                :gate-index="TOOL_GATE_BYPASS"
                :mmu-machine-unit="mmuMachineUnit"
                :show-context-menu="showContextMenu"
                :selected-gate="selectedGate"
                @select-gate="selectGate" />
        </div>
        <mmu-unit-footer
            class="mmu-unit__footer"
            :mmu-machine-unit="mmuMachineUnit"
            :show-details="showDetails"
            :show-footer="showFooter"
            :unit-index="unitIndex" />
    </div>
</template>

<script lang="ts">
/**
 * One MMU unit drawn as its housing (Mainsail MmuUnit): a spool per gate on
 * the gate strip, the bypass at the end, and the footer with logo, name and
 * climate. Spools shrink to fit narrow panels instead of wrapping.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { TOOL_GATE_BYPASS } from '@/components/mixins/mmu'
import MmuUnitGate from '@/components/panels/Mmu/MmuUnitGate.vue'
import MmuUnitFooter from '@/components/panels/Mmu/MmuUnitFooter.vue'

@Component({ components: { MmuUnitGate, MmuUnitFooter } })
export default class MmuUnit extends Mixins(BaseMixin, MmuMixin) {
    TOOL_GATE_BYPASS = TOOL_GATE_BYPASS

    @Prop({ required: true }) readonly selectedGate!: number
    @Prop({ required: true }) readonly unitIndex!: number
    @Prop({ default: false }) readonly showDetails!: boolean
    @Prop({ default: true }) readonly showContextMenu!: boolean
    @Prop({ default: true }) readonly showFooter!: boolean
    @Prop({ default: false }) readonly hideBypass!: boolean
    @Prop({ default: false }) readonly unhighlightSpools!: boolean

    get mmuMachineUnit() {
        return this.getMmuMachineUnit(this.unitIndex)
    }

    get numGates() {
        return this.mmuMachineUnit?.num_gates ?? 0
    }

    get firstGateNumber() {
        return this.mmuMachineUnit?.first_gate ?? 0
    }

    get hasBypass() {
        if (this.hideBypass) return false

        return this.mmuMachineUnit?.has_bypass ?? true
    }

    /** Upstream's spool width (56/48/40 px by gate count) is the most a spool takes. */
    get unitStyle() {
        const numSpools = this.numGates + (this.hasBypass ? 1 : 0)
        return { '--mmu-spool-w': `${this.spoolWidth}px`, '--mmu-spools': numSpools }
    }

    editFilament(gateIndex: number) {
        this.$emit('edit-filament', gateIndex)
    }

    selectGate(gateIndex: number) {
        this.$emit('select-gate', gateIndex)
    }
}
</script>

<style scoped>
.mmu-unit {
    display: inline-flex;
    flex-direction: column;
    max-width: 100%;
    min-width: 0;
    padding: 10px 14px 0;
    border-radius: 28px 28px var(--ss-r-lg) var(--ss-r-lg);
    background: var(--mmu-house, var(--ss-raised));
    box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.07),
        inset 0 0 0 1px var(--ss-line-faint);
    overflow: hidden;
}
.mmu-unit--clear {
    background: none;
    box-shadow: none;
}
.mmu-unit__gates {
    position: relative;
    display: flex;
    min-width: 0;
}
/* The gate strip the spools stand in: from housing edge to housing edge, under the gate numbers */
.mmu-unit__gates::after {
    content: '';
    position: absolute;
    left: -14px;
    right: -14px;
    bottom: 0;
    z-index: 2;
    height: 28px;
    border-radius: var(--ss-r-md) var(--ss-r-md) 0 0;
    background: linear-gradient(to bottom, var(--mmu-strip, var(--ss-raised-2)), var(--mmu-house, var(--ss-raised)));
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
.mmu-unit--clear .mmu-unit__gates::after {
    left: 0;
    right: 0;
    border-radius: var(--ss-r-md) var(--ss-r-md) 0 0;
}
.mmu-unit__footer {
    width: 0;
    min-width: 100%;
}
</style>
