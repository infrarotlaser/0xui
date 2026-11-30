<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('History.AddMaintenance')"
        :width="560"
        persistent
        card-class="history-add-maintenance-dialog">
        <template #icon><ss-icon :icon="icons.NotebookPen" :size="18" class="hmd__icon" /></template>
        <history-maintenance-form ref="form" v-model="form" />
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" :disabled="!isValid" @click="save">{{ $t('Buttons.Save') }}</ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * New maintenance entry (Mainsail HistoryListPanelAddMaintenance): stored
 * with the current print time and filament totals as its starting point.
 */
import { Component, Mixins, VModel, Watch } from 'vue-property-decorator'
import { NotebookPen } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import HistoryMaintenanceForm from '@/components/panels/History/HistoryMaintenanceForm.vue'
import {
    emptyMaintenanceForm,
    MaintenanceFormValues,
    maintenanceFormValid,
    reminderFromForm,
} from '@/components/panels/History/maintenanceForm'

@Component({ components: { HistoryMaintenanceForm, SsButton, SsDialog, SsIcon } })
export default class HistoryListPanelAddMaintenance extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean

    icons = { NotebookPen }

    form: MaintenanceFormValues = emptyMaintenanceForm()

    get totalFilamentUsed(): number {
        return this.$store.state.server.history.job_totals?.total_filament_used ?? 0
    }

    get totalPrinttime(): number {
        return this.$store.state.server.history.job_totals?.total_print_time ?? 0
    }

    get isValid(): boolean {
        return maintenanceFormValid(this.form)
    }

    @Watch('showDialog')
    onShowChanged(): void {
        if (!this.showDialog) return
        this.form = emptyMaintenanceForm()
        window.setTimeout(() => (this.$refs.form as HistoryMaintenanceForm | undefined)?.focus(), 60)
    }

    closeDialog(): void {
        this.showDialog = false
    }

    save(): void {
        if (!this.isValid) return
        this.$store.dispatch('gui/maintenance/store', {
            entry: {
                name: this.form.name,
                note: this.form.note,
                // divided by 1000 to get seconds, because history entries are also in seconds
                start_time: new Date().getTime() / 1000,
                end_time: null,
                start_filament: this.totalFilamentUsed,
                end_filament: null,
                start_printtime: this.totalPrinttime,
                end_printtime: null,
                reminder: reminderFromForm(this.form),
            },
        })
        this.closeDialog()
    }
}
</script>

<style scoped>
.hmd__icon {
    color: var(--ss-icon);
}
</style>
