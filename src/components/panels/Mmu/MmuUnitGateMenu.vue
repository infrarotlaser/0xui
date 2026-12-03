<template>
    <ss-menu ref="menu" :items="menuItems" :position="position" :width="220" :label="contextMenuHeader" align="start" />
</template>

<script lang="ts">
/**
 * The gate menu (Mainsail MmuUnitGateMenu + MmuUnitGateMenuItem): select,
 * edit the gate map, preload, eject and change tool, with upstream's disabled
 * rules. G-code items send `<COMMAND> GATE=<n>`; the bypass only offers select.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { ArrowDownToLine, ArrowLeftRight, Eject, Shuffle, SquarePen } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, {
    MmuMachineUnit,
    TOOL_GATE_BYPASS,
    FILAMENT_POS_LOADED,
    MmuUnitGateContextMenuItem,
} from '@/components/mixins/mmu'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'

@Component({ components: { SsMenu } })
export default class MmuUnitGateMenu extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ type: Number, required: true }) readonly gateIndex!: number
    @Prop({ required: true }) readonly mmuMachineUnit!: MmuMachineUnit | undefined
    @Prop({ type: Number, required: true }) readonly selectedGate!: number
    @Prop({ type: Object, default: null }) readonly position!: { x: number; y: number } | null

    get gateName() {
        return this.gateIndex === TOOL_GATE_BYPASS
            ? this.$t('Panels.MmuPanel.Bypass').toString()
            : this.gateIndex.toString()
    }

    get contextMenuHeader() {
        if (this.gateIndex >= 0) return `${this.$t('Panels.MmuPanel.Gate').toString()} ${this.gateIndex}`

        return this.gateName
    }

    get canCrossload() {
        return this.mmuMachineUnit?.can_crossload ?? false
    }

    get isLoaded() {
        return this.mmuFilamentPos === FILAMENT_POS_LOADED
    }

    get isSelectedGate() {
        return this.gateIndex === this.selectedGate
    }

    get contextMenuItems(): MmuUnitGateContextMenuItem[] {
        const items: MmuUnitGateContextMenuItem[] = [
            {
                icon: 'select',
                label: this.$t('Panels.MmuPanel.ButtonSelect').toString(),
                loading: '',
                action: { kind: 'call', fn: () => this.selectGate() },
                disabled: () => !this.canSend || this.isSelectedGate || this.printerIsPrintingOnly || this.isLoaded,
            },
            {
                icon: 'edit',
                label: this.$t('Panels.MmuPanel.EditGateMap').toString(),
                loading: '',
                action: { kind: 'call', fn: () => this.editFilament() },
                disabled: () => false,
            },
            {
                icon: 'preload',
                label: this.$t('Panels.MmuPanel.ButtonPreload').toString(),
                loading: 'mmu_preload',
                action: { kind: 'gcode', command: 'MMU_PRELOAD' },
                disabled: () =>
                    !this.canSend ||
                    (!this.isSelectedGate && !this.canCrossload) ||
                    (this.isSelectedGate && this.isLoaded),
            },
            {
                icon: 'eject',
                label: this.$t('Panels.MmuPanel.ButtonEject').toString(),
                loading: 'mmu_eject',
                action: { kind: 'gcode', command: 'MMU_EJECT' },
                disabled: () => !this.canSend || (this.gateIndex !== this.selectedGate && !this.canCrossload),
            },
            {
                icon: 'change',
                label: this.$t('Panels.MmuPanel.ButtonChangeTool').toString(),
                loading: 'mmu_change_tool',
                action: { kind: 'gcode', command: 'MMU_CHANGE_TOOL' },
                disabled: () => !this.canSend || this.isSelectedGate || this.printerIsPrintingOnly,
            },
        ]

        if (this.gateIndex < 0) return items.slice(0, 1)

        return items
    }

    get menuItems(): SsMenuItem[] {
        const icons: Record<string, SsMenuItem['icon']> = {
            select: ArrowLeftRight,
            edit: SquarePen,
            preload: ArrowDownToLine,
            eject: Eject,
            change: Shuffle,
        }
        return [
            { header: true, label: this.contextMenuHeader },
            ...this.contextMenuItems.map((item) => ({
                label: item.label,
                icon: icons[item.icon],
                disabled: this.isDisabled(item),
                action: () => this.runMenuItem(item),
            })),
        ]
    }

    isDisabled(item: MmuUnitGateContextMenuItem): boolean {
        if (!item.disabled) return false

        if (typeof item.disabled === 'function') {
            return item.disabled(this.gateIndex)
        }

        return item.disabled
    }

    runMenuItem(item: MmuUnitGateContextMenuItem) {
        if (this.isDisabled(item)) return

        if (item.action.kind === 'gcode' && 'command' in item.action) {
            if (!this.canSend) return

            this.doSend(`${item.action.command} GATE=${this.gateIndex}`, item.loading)
            return
        }

        if (item.action.kind === 'call' && 'fn' in item.action) {
            item.action.fn(this.gateIndex)
        }
    }

    open() {
        ;(this.$refs.menu as SsMenu).open()
    }

    editFilament() {
        this.$emit('edit-filament', this.gateIndex)
    }

    selectGate() {
        this.$emit('select-gate', this.gateIndex)
    }
}
</script>
