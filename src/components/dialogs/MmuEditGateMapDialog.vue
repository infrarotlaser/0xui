<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Panels.MmuPanel.EditGateMapTitle')"
        :width="800"
        persistent
        card-class="mmu-edit-ttg-map-dialog"
        @close="$emit('close')">
        <template #icon><ss-icon :icon="icons.SquarePen" :size="18" class="mmu-dlg__icon" /></template>
        <template #header-actions>
            <ss-button variant="ghost" size="sm" @click="showResetConfirmationDialog = true">
                {{ $t('Panels.MmuPanel.GateMapDialog.Reset') }}
            </ss-button>
        </template>

        <div class="mmu-gm">
            <p class="mmu-dlg__hint">{{ $t('Panels.MmuPanel.GateMapDialog.SelectGate') }}</p>
            <div class="mmu-gm__units">
                <mmu-unit
                    v-for="i in mmuNumUnits"
                    :key="i"
                    :selected-gate="selectedGate"
                    :unit-index="i - 1"
                    :hide-bypass="true"
                    :show-context-menu="false"
                    :unhighlight-spools="true"
                    @select-gate="selectGate" />
            </div>
            <div class="mmu-gm__details">
                <transition name="mmu-fade" mode="out-in">
                    <p v-if="selectedGate === TOOL_GATE_UNKNOWN" key="none" class="mmu-gm__empty">
                        {{ $t('Panels.MmuPanel.GateMapDialog.SelectGate') }}
                    </p>
                    <mmu-edit-gate-map-dialog-gate-details v-else key="details" :selected-gate="selectedGate" />
                </transition>
            </div>
        </div>

        <ss-confirm-dialog
            v-model="showResetConfirmationDialog"
            :title="$t('Panels.MmuPanel.Dialog.AreYouSure')"
            :text="$t('Panels.MmuPanel.GateMapDialog.ResetConfirmation')"
            :action-label="$t('Panels.MmuPanel.GateMapDialog.Reset')"
            danger
            @action="executeResetGateMap" />
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Edit the gate map (Mainsail MmuEditGateMapDialog): pick a gate on the unit
 * drawing, edit its filament below; Escape clears the selection, Reset sends
 * `MMU_GATE_MAP RESET=1` after a confirmation.
 */
import Component from 'vue-class-component'
import { Mixins, VModel, Prop, Watch } from 'vue-property-decorator'
import { SquarePen } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { TOOL_GATE_UNKNOWN } from '@/components/mixins/mmu'
import SsButton from '@/components/ss/SsButton.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import MmuUnit from '@/components/panels/Mmu/MmuUnit.vue'
import MmuEditGateMapDialogGateDetails from '@/components/dialogs/MmuEditGateMapDialogGateDetails.vue'

@Component({
    components: { SsButton, SsConfirmDialog, SsDialog, SsIcon, MmuUnit, MmuEditGateMapDialogGateDetails },
})
export default class MmuEditGateMapDialog extends Mixins(BaseMixin, MmuMixin) {
    TOOL_GATE_UNKNOWN = TOOL_GATE_UNKNOWN

    icons = { SquarePen }

    @VModel({ type: Boolean }) showDialog!: boolean

    @Prop({ required: false, default: null })
    readonly initialGate!: number | null

    showResetConfirmationDialog = false
    selectedGate = TOOL_GATE_UNKNOWN

    @Watch('showDialog')
    onShowDialogChanged(val: boolean) {
        if (!val) return

        if (this.initialGate !== null && this.initialGate !== undefined) {
            this.selectedGate = this.initialGate
        } else {
            this.selectedGate = TOOL_GATE_UNKNOWN
        }
    }

    selectGate(gate: number) {
        this.selectedGate = gate
    }

    /** Escape clears the selected gate; a capture listener, since the dialog keeps Escape to itself. */
    handleEscapePress(event: KeyboardEvent) {
        if (!this.showDialog || this.showResetConfirmationDialog) return
        if (event.key === 'Escape' || event.code === 'Escape') {
            this.selectedGate = TOOL_GATE_UNKNOWN
        }
    }

    mounted() {
        document.addEventListener('keydown', this.handleEscapePress, true)
    }

    beforeDestroy() {
        document.removeEventListener('keydown', this.handleEscapePress, true)
    }

    executeResetGateMap() {
        this.doSend('MMU_GATE_MAP RESET=1')
    }
}
</script>

<style scoped>
.mmu-dlg__icon {
    color: var(--ss-icon);
}
.mmu-gm {
    display: grid;
    gap: 14px;
    font-family: var(--ss-font);
}
.mmu-dlg__hint {
    margin: 0;
    color: var(--ss-text);
    font-size: 12.5px;
}
.mmu-gm__units {
    /* on the raised dialog card the housing steps up one surface */
    --mmu-house: var(--ss-raised-2);
    --mmu-strip: var(--ss-fill);
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
}
.mmu-gm__details {
    position: relative;
    display: grid;
    min-height: 420px;
    padding-top: 14px;
    border-top: 1px solid var(--ss-line-faint);
}
.mmu-gm__empty {
    align-self: center;
    margin: 0;
    color: var(--ss-text-faint);
    font-size: 13px;
    text-align: center;
}
.mmu-fade-enter-active,
.mmu-fade-leave-active {
    transition: opacity 0.18s ease;
}
.mmu-fade-enter,
.mmu-fade-leave-to {
    opacity: 0;
}
</style>
