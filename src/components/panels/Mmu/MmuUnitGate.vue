<template>
    <div
        class="mmu-gate"
        :class="{ 'mmu-gate--menu': showContextMenu }"
        role="button"
        tabindex="0"
        :aria-label="ariaLabel"
        :aria-haspopup="showContextMenu ? 'menu' : null"
        :aria-pressed="showContextMenu ? null : String(isSelected)"
        @click="handleClickGate"
        @keydown.enter.prevent="handleClickGate"
        @keydown.space.prevent="handleClickGate"
        @contextmenu.prevent>
        <mmu-unit-gate-spool
            class="mmu-gate__spool"
            :gate-index="gateIndex"
            :show-details="showDetails"
            :is-selected="isSelected"
            :unhighlight-spools="unhighlightSpools" />
        <span class="mmu-gate__number" :class="gateNumberClass">{{ gateName }}</span>
        <mmu-unit-gate-menu
            v-if="showContextMenu"
            ref="menu"
            :gate-index="gateIndex"
            :mmu-machine-unit="mmuMachineUnit"
            :position="menuPosition"
            :selected-gate="selectedGate"
            @select-gate="selectGate"
            @edit-filament="$emit('edit-filament', $event)" />
    </div>
</template>

<script lang="ts">
/**
 * One gate of a unit (Mainsail MmuUnitGate): its spool on the gate strip and
 * the gate number, ringed by availability (green available, amber unknown)
 * and filled with the accent when selected. A press opens the gate menu where
 * the panel shows one, otherwise it selects the gate (dialogs).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { MmuMachineUnit, TOOL_GATE_BYPASS } from '@/components/mixins/mmu'
import MmuUnitGateMenu from '@/components/panels/Mmu/MmuUnitGateMenu.vue'
import MmuUnitGateSpool from '@/components/panels/Mmu/MmuUnitGateSpool.vue'

@Component({ components: { MmuUnitGateMenu, MmuUnitGateSpool } })
export default class MmuUnitGate extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ required: true }) readonly gateIndex!: number
    @Prop({ required: false }) readonly mmuMachineUnit!: MmuMachineUnit
    @Prop({ default: false }) readonly showDetails!: boolean
    @Prop({ default: false }) readonly showContextMenu!: boolean
    @Prop({ required: true }) readonly selectedGate!: number
    @Prop({ default: false }) readonly unhighlightSpools!: boolean
    @Prop({ default: false }) readonly hasBypass!: boolean

    menuPosition: { x: number; y: number } | null = null

    get gateName() {
        return this.gateIndex === TOOL_GATE_BYPASS ? this.$t('Panels.MmuPanel.Bypass') : this.gateIndex.toString()
    }

    get ariaLabel() {
        if (this.gateIndex === TOOL_GATE_BYPASS) return this.$t('Panels.MmuPanel.Bypass').toString()

        return `${this.$t('Panels.MmuPanel.Gate')} ${this.gateIndex}`
    }

    get gateStatus() {
        return this.mmu?.gate_status[this.gateIndex] ?? 0
    }

    get gateNumberClass() {
        return {
            'is-selected': this.isSelected,
            'is-unknown': this.gateStatus < 0,
            'is-available': this.gateStatus > 0,
            'is-bypass': this.gateIndex === TOOL_GATE_BYPASS,
        }
    }

    get isSelected() {
        return this.selectedGate === this.gateIndex
    }

    handleClickGate(e: MouseEvent | KeyboardEvent) {
        if (this.showContextMenu) return this.openContextMenu(e)

        this.selectGate()
    }

    selectGate() {
        this.$emit('select-gate', this.gateIndex)
    }

    /** Opens the menu where the pointer is (the gate's center for the keyboard). */
    openContextMenu(e: MouseEvent | KeyboardEvent) {
        e.preventDefault()
        const rect = (this.$el as HTMLElement).getBoundingClientRect()
        const pointer = e instanceof MouseEvent && e.detail > 0
        this.menuPosition = {
            x: pointer ? e.clientX : rect.left + rect.width / 2,
            y: pointer ? e.clientY : rect.top + rect.height / 2,
        }
        this.$nextTick(() => (this.$refs.menu as MmuUnitGateMenu | undefined)?.open())
    }
}
</script>

<style scoped>
.mmu-gate {
    display: flex;
    flex: 0 1 var(--mmu-spool-w, 56px);
    flex-direction: column;
    align-items: center;
    min-width: 0;
    cursor: pointer;
    outline: none;
    -webkit-tap-highlight-color: transparent;
}
.mmu-gate--menu {
    cursor: context-menu;
}
.mmu-gate__spool {
    position: relative;
    z-index: 1;
    margin-bottom: -22px;
}
.mmu-gate__number {
    position: relative;
    z-index: 3;
    width: 80%;
    margin: 6px 0 4px;
    border-radius: var(--ss-r-sm);
    box-shadow: inset 0 0 0 1.5px var(--ss-ink-4);
    color: var(--ss-text-faint);
    font: 600 13px/18px var(--ss-font);
    font-variant-numeric: tabular-nums;
    text-align: center;
    transition:
        background-color 0.2s ease,
        box-shadow 0.2s ease,
        color 0.2s ease;
}
.mmu-gate__number.is-available {
    box-shadow: inset 0 0 0 1.5px var(--ss-success);
    color: var(--ss-text-strong);
}
.mmu-gate__number.is-unknown {
    box-shadow: inset 0 0 0 1.5px var(--ss-warning);
    color: var(--ss-warning-text);
}
.mmu-gate__number.is-bypass {
    width: 100%;
    overflow: hidden;
    box-shadow: none;
    color: var(--ss-text);
    font-size: 8.5px;
    letter-spacing: 0.02em;
    text-overflow: clip;
    text-transform: uppercase;
    white-space: nowrap;
}
.mmu-gate__number.is-selected {
    background: var(--ss-accent);
    box-shadow: none;
    color: var(--ss-on-accent);
}
.mmu-gate:focus-visible .mmu-gate__number {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
}
</style>
