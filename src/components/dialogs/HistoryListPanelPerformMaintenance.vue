<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('History.PerformMaintenance')"
        :width="420"
        persistent
        card-class="history-perform-maintenance-dialog">
        <template #icon><ss-icon :icon="icons.BookCheck" :size="18" class="hmd__icon" /></template>
        <history-textarea ref="note" v-model="note" :label="$t('History.AddANote')" />
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button v-if="showPerformButton" variant="primary" :icon="icons.Check" @click="perform">
                {{ performButtonText }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Mark a maintenance entry as performed with an optional note (Mainsail
 * HistoryListPanelPerformMaintenance); a repeating entry is rescheduled by
 * gui/maintenance/perform. Unlike upstream it also closes itself.
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { BookCheck, Check } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { GuiMaintenanceStateEntry } from '@/store/gui/maintenance/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import HistoryTextarea from '@/components/panels/History/HistoryTextarea.vue'

@Component({ components: { HistoryTextarea, SsButton, SsDialog, SsIcon } })
export default class HistoryListPanelPerformMaintenance extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: Object, required: true }) declare readonly item: GuiMaintenanceStateEntry

    icons = { BookCheck, Check }

    note = ''

    get showPerformButton(): boolean {
        if (this.item.end_time) return false
        return !!this.item.reminder?.type
    }

    get performButtonText(): string {
        if (this.item.reminder?.type === 'repeat') return this.$t('History.PerformedAndReschedule').toString()
        return this.$t('History.Performed').toString()
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean): void {
        if (!newVal) return
        this.note = ''
        window.setTimeout(() => (this.$refs.note as HistoryTextarea | undefined)?.focus(), 60)
    }

    closeDialog(): void {
        this.showDialog = false
    }

    perform(): void {
        this.$store.dispatch('gui/maintenance/perform', { id: this.item.id, note: this.note })
        this.closeDialog()
        this.$emit('close-details-dialog')
    }
}
</script>

<style scoped>
.hmd__icon {
    color: var(--ss-icon);
}
</style>
