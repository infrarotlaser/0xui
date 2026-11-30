<template>
    <ss-dialog v-model="showDialog" :title="panelTitle" :width="560" persistent card-class="history-note-dialog">
        <template #icon><ss-icon :icon="icon" :size="18" class="hnd__icon" /></template>
        <history-textarea ref="note" v-model="note" :label="$t('History.Note')" :rows="5" />
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" @click="saveNote">{{ $t('Buttons.Save') }}</ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Add or edit a print job's note (Mainsail HistoryListPanelNoteDialog),
 * saved with server/history/saveHistoryNote.
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { NotebookPen, StickyNote } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { ServerHistoryStateJob } from '@/store/server/history/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import HistoryTextarea from '@/components/panels/History/HistoryTextarea.vue'

@Component({ components: { HistoryTextarea, SsButton, SsDialog, SsIcon } })
export default class HistoryListPanelNoteDialog extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: String, required: true }) declare readonly type: 'create' | 'edit'
    @Prop({ type: Object, required: true }) declare readonly job: ServerHistoryStateJob

    note = ''

    get panelTitle(): string {
        if (this.type === 'create') return this.$t('History.CreateNote').toString()
        return this.$t('History.EditNote').toString()
    }

    get icon(): SsIconSource {
        return this.type === 'create' ? StickyNote : NotebookPen
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean): void {
        if (!newVal) return
        this.note = this.job.note ?? ''
        window.setTimeout(() => (this.$refs.note as HistoryTextarea | undefined)?.focus(), 60)
    }

    saveNote(): void {
        this.$store.dispatch('server/history/saveHistoryNote', { job_id: this.job?.job_id, note: this.note })
        this.closeDialog()
    }

    closeDialog(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.hnd__icon {
    color: var(--ss-icon);
}
</style>
