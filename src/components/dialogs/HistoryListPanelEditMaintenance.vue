<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('History.EditMaintenance')"
        :width="560"
        persistent
        card-class="history-edit-maintenance-dialog">
        <template #icon><ss-icon :icon="icons.Notebook" :size="18" class="hmd__icon" /></template>
        <history-maintenance-form ref="form" v-model="form" />
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" :disabled="!isValid" @click="save">{{ $t('Buttons.Save') }}</ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Edit a maintenance entry's name, note and reminder (Mainsail
 * HistoryListPanelEditMaintenance), saved with gui/maintenance/update.
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { Notebook } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { GuiMaintenanceStateEntry } from '@/store/gui/maintenance/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import HistoryMaintenanceForm from '@/components/panels/History/HistoryMaintenanceForm.vue'
import {
    emptyMaintenanceForm,
    MaintenanceFormValues,
    maintenanceFormFrom,
    maintenanceFormValid,
    reminderFromForm,
} from '@/components/panels/History/maintenanceForm'

@Component({ components: { HistoryMaintenanceForm, SsButton, SsDialog, SsIcon } })
export default class HistoryListPanelEditMaintenance extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: Object, required: true }) declare readonly item: GuiMaintenanceStateEntry

    icons = { Notebook }

    form: MaintenanceFormValues = emptyMaintenanceForm()

    get isValid(): boolean {
        return maintenanceFormValid(this.form)
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean): void {
        if (!newVal || !this.item) return
        this.form = maintenanceFormFrom(this.item)
    }

    closeDialog(): void {
        this.showDialog = false
    }

    save(): void {
        if (!this.isValid) return
        // Remove type from item, this is not needed and comes from the history list
        const item = { ...this.item } as GuiMaintenanceStateEntry & { type?: string; select_id?: string }
        delete item.type
        delete item.select_id

        item.name = this.form.name
        item.note = this.form.note
        item.reminder = reminderFromForm(this.form)

        this.$store.dispatch('gui/maintenance/update', item)
        this.closeDialog()
    }
}
</script>

<style scoped>
.hmd__icon {
    color: var(--ss-icon);
}
</style>
