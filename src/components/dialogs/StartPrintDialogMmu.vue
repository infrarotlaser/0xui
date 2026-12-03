<template>
    <div class="spd-mmu">
        <p class="spd-mmu__summary">{{ summary }}</p>
        <ss-button :icon="icons.Route" @click="showEditTtgMapDialog = true">
            {{ $t('Panels.MmuPanel.EditTtgMap') }}
        </ss-button>
        <mmu-edit-ttg-map-dialog v-model="showEditTtgMapDialog" :file="file" />
    </div>
</template>

<script lang="ts">
/** The MMU part of the start dialog (Mainsail StartPrintDialogMmu): single or multi color hint, and the TTG map. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Route } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { TOOL_GATE_BYPASS } from '@/components/mixins/mmu'
import { FileStateGcodefile } from '@/store/files/types'
import SsButton from '@/components/ss/SsButton.vue'
import MmuEditTtgMapDialog from '@/components/dialogs/MmuEditTtgMapDialog.vue'

@Component({ components: { SsButton, MmuEditTtgMapDialog } })
export default class StartPrintDialogMmu extends Mixins(BaseMixin, MmuMixin) {
    icons = { Route }

    showEditTtgMapDialog = false

    @Prop({ required: true }) readonly file!: FileStateGcodefile

    get summary() {
        const referencedTools = this.file.referenced_tools ?? ''
        const numTools = referencedTools.length

        if (numTools <= 1 && this.mmuGate !== TOOL_GATE_BYPASS) {
            return this.$t('Panels.MmuPanel.StartPrintDialogMmu.SingleColor')
        }

        return this.$t('Panels.MmuPanel.StartPrintDialogMmu.MultiColor', { numTools: numTools })
    }
}
</script>

<style scoped>
.spd-mmu {
    display: grid;
    justify-items: center;
    gap: 12px;
    padding: 14px 20px 16px;
    font-family: var(--ss-font);
}
.spd-mmu__summary {
    margin: 0;
    color: var(--ss-text);
    font-size: 12.5px;
    line-height: 1.45;
    text-align: center;
}
</style>
