<template>
    <tr
        :key="item.job_id"
        v-longpress:600="showContextMenu"
        class="hj"
        :data-missing="item.exists ? null : ''"
        @contextmenu="showContextMenu($event)"
        @click="detailsDialogBool = true">
        <td class="ss-dt__sel hj__sel" @click.stop>
            <ss-checkbox :value="isSelected" :label="item.filename" @input="select($event)" />
        </td>
        <td class="hj__thumb">
            <span v-if="!item.exists" class="hj__icon" :title="$t('Ss.History.FileMissing')">
                <ss-icon :icon="icons.FileX2" :size="18" />
            </span>
            <ss-file-thumb v-else :small="smallThumbnail" :big="bigThumbnail" :alt="item.filename" />
        </td>
        <td class="hj__name">{{ item.filename }}</td>
        <td class="hj__status">
            <ss-tooltip v-if="'note' in item && item.note" :max-width="320">
                <template #activator="{ on, attrs }">
                    <span class="hj__note" tabindex="0" v-bind="attrs" v-on="on">
                        <ss-icon :icon="icons.StickyNote" :size="15" />
                    </span>
                </template>
                <span class="hj__notetext">{{ item.note }}</span>
            </ss-tooltip>
            <ss-tooltip :text="statusName">
                <template #activator="{ on, attrs }">
                    <span class="hj__state" :data-tone="status.tone" tabindex="0" v-bind="attrs" v-on="on">
                        <ss-icon :icon="status.icon" :size="16" />
                    </span>
                </template>
            </ss-tooltip>
        </td>
        <td v-for="col in tableFields" :key="col.value" class="hj__cell">
            <template v-if="col.value === 'slicer'">
                <span class="hj__slicer">{{ outputValue(col, item) }}</span>
                <small v-if="item.metadata && item.metadata.slicer_version" class="hj__sub">
                    {{ item.metadata.slicer_version }}
                </small>
            </template>
            <template v-else>{{ outputValue(col, item) }}</template>
        </td>

        <ss-menu v-model="contextMenuBool" :items="menuItems" :position="contextMenuPos" :label="item.filename" />
        <history-list-panel-details-dialog v-model="detailsDialogBool" :job="item" />
        <history-list-panel-note-dialog v-model="noteDialogBool" :type="noteDialogType" :job="item" />
        <add-batch-to-queue-dialog v-model="addBatchToQueueDialogBool" :show-toast="true" :filename="item.filename" />
        <start-print-dialog
            v-if="item.exists && file"
            v-model="startPrintDialogBool"
            :file="file"
            :current-path="currentPath" />
    </tr>
</template>

<script lang="ts">
/**
 * One print job row of the history list (Mainsail HistoryListEntryJob):
 * thumbnail, file name, note and result, then the visible columns. Click
 * opens the details; right-click or long-press opens details, note,
 * reprint, add to queue, batch and delete. Text is rendered as text (upstream
 * used v-html for the note and values).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { FileX2, ListPlus, NotebookPen, Printer, StickyNote, TextSearch, Trash2 } from 'lucide'
import type { LongpressEvent } from '@/directives/longpress'
import BaseMixin from '@/components/mixins/base'
import { FileStateFileThumbnail, FileStateGcodefile } from '@/store/files/types'
import { HistoryListPanelCol, ServerHistoryStateJob } from '@/store/server/history/types'
import { thumbnailBigMin } from '@/store/variables'
import { escapePath, formatFilesize, formatPrintTime } from '@/plugins/helpers'
import { CLOSE_CONTEXT_MENU, EventBus } from '@/plugins/eventBus'
import { isSmallThumbnail, printStatusIcon } from '@/components/panels/Status/listHelpers'
import AddBatchToQueueDialog from '@/components/dialogs/AddBatchToQueueDialog.vue'
import HistoryListPanelDetailsDialog from '@/components/dialogs/HistoryListPanelDetailsDialog.vue'
import HistoryListPanelNoteDialog from '@/components/dialogs/HistoryListPanelNoteDialog.vue'
import StartPrintDialog from '@/components/dialogs/StartPrintDialog.vue'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'
import SsFileThumb from '@/components/ss/SsFileThumb.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'
import type { SsContextPoint } from '@/components/ss/SsListRow.vue'

@Component({
    components: {
        AddBatchToQueueDialog,
        HistoryListPanelDetailsDialog,
        HistoryListPanelNoteDialog,
        SsCheckbox,
        SsFileThumb,
        SsIcon,
        SsMenu,
        SsTooltip,
        StartPrintDialog,
    },
})
export default class HistoryListEntryJob extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly item: ServerHistoryStateJob
    @Prop({ type: Array, required: true }) declare readonly tableFields: HistoryListPanelCol[]
    @Prop({ type: Boolean, required: true }) declare readonly isSelected: boolean

    icons = { FileX2, StickyNote }

    detailsDialogBool = false
    contextMenuBool = false
    contextMenuPos: SsContextPoint = { x: 0, y: 0 }
    noteDialogBool = false
    noteDialogType: 'create' | 'edit' = 'create'
    addBatchToQueueDialogBool = false
    startPrintDialogBool = false

    get file(): FileStateGcodefile | undefined {
        return this.$store.getters['files/getFile']('gcodes/' + this.item.filename) ?? undefined
    }

    get currentPath(): string {
        const lastSlash = this.item.filename.lastIndexOf('/')
        return lastSlash > 0 ? '/' + this.item.filename.slice(0, lastSlash) : ''
    }

    get smallThumbnail(): string | null {
        const thumb = this.item.metadata?.thumbnails?.find(isSmallThumbnail)
        return thumb ? this.createThumbnailUrl(thumb) : null
    }

    get bigThumbnail(): string | null {
        const thumb = this.item.metadata?.thumbnails?.find((t) => t.width >= thumbnailBigMin)
        return thumb ? this.createThumbnailUrl(thumb) : null
    }

    get status() {
        return printStatusIcon(this.item.status)
    }

    get statusName(): string {
        if (!this.$te(`History.StatusValues.${this.item.status}`, 'en')) return this.item.status.replace(/_/g, ' ')
        return this.$t(`History.StatusValues.${this.item.status}`).toString()
    }

    get isJobQueueAvailable(): boolean {
        return this.moonrakerComponents.includes('job_queue')
    }

    get menuItems(): SsMenuItem[] {
        const items: SsMenuItem[] = [
            {
                label: this.$t('History.Details').toString(),
                icon: TextSearch,
                action: () => (this.detailsDialogBool = true),
            },
            this.item.note
                ? { label: this.$t('History.EditNote').toString(), icon: NotebookPen, action: this.editNote }
                : { label: this.$t('History.AddNote').toString(), icon: StickyNote, action: this.createNote },
        ]
        if (this.item.exists && this.file)
            items.push({
                label: this.$t('History.Reprint').toString(),
                icon: Printer,
                disabled: this.printerIsPrinting || !this.klipperReadyForGui,
                action: () => (this.startPrintDialogBool = true),
            })
        if (this.item.exists && this.isJobQueueAvailable)
            items.push(
                { label: this.$t('Files.AddToQueue').toString(), icon: ListPlus, action: this.addToQueue },
                {
                    label: this.$t('Files.AddBatchToQueue').toString(),
                    icon: ListPlus,
                    action: () => (this.addBatchToQueueDialogBool = true),
                }
            )
        items.push(
            { divider: true },
            { label: this.$t('Buttons.Delete').toString(), icon: Trash2, tone: 'danger', action: this.deleteJob }
        )
        return items
    }

    mounted(): void {
        EventBus.$on(CLOSE_CONTEXT_MENU, this.closeContextMenu)
    }

    beforeDestroy(): void {
        EventBus.$off(CLOSE_CONTEXT_MENU, this.closeContextMenu)
    }

    select(newVal: boolean): void {
        this.$emit('select', newVal)
    }

    showContextMenu(e: MouseEvent | LongpressEvent): void {
        e?.preventDefault()
        EventBus.$emit(CLOSE_CONTEXT_MENU)
        this.contextMenuPos = { x: e?.clientX || e?.pageX || 0, y: e?.clientY || e?.pageY || 0 }
        this.contextMenuBool = true
    }

    closeContextMenu(): void {
        this.contextMenuBool = false
    }

    createNote(): void {
        this.noteDialogType = 'create'
        this.noteDialogBool = true
    }

    editNote(): void {
        this.noteDialogType = 'edit'
        this.noteDialogBool = true
    }

    addToQueue(): void {
        this.$store.dispatch('server/jobQueue/addToQueue', [this.item.filename])
        this.$toast.info(this.$t('History.AddToQueueSuccessful', { filename: this.item.filename }).toString())
    }

    deleteJob(): void {
        this.$socket.emit(
            'server.history.delete_job',
            { uid: this.item.job_id },
            { action: 'server/history/getDeletedJobs' }
        )
    }

    outputValue(col: HistoryListPanelCol, item: ServerHistoryStateJob): string {
        const key = col.value
        let value: string | number | null = null
        if (key in item) {
            const raw = item[key as keyof ServerHistoryStateJob]
            if (typeof raw === 'string' || typeof raw === 'number') value = raw
        } else if (key in (item.metadata ?? {})) {
            const raw = item.metadata[key]
            if (typeof raw === 'string' || typeof raw === 'number') value = raw
        }

        if (key.startsWith('history_field_')) {
            const fieldName = key.replace('history_field_', '')
            const field = item.auxiliary_data?.find((field) => field.name === fieldName)
            if (field && !Array.isArray(field.value)) return `${Math.round(field.value * 1000) / 1000} ${field.units}`
        }

        if (value === null) return '--'
        if (typeof value !== 'number') return value

        switch (col.outputType) {
            case 'filesize':
                return formatFilesize(value)
            case 'date':
                return this.formatDateTime(value * 1000)
            case 'time':
                return formatPrintTime(value, false)
            case 'temp':
                return value.toFixed() + ' °C'
            case 'length':
                if (value > 1000) return (value / 1000).toFixed(2) + ' m'
                return value.toFixed(2) + ' mm'
            default:
                return String(value)
        }
    }

    createThumbnailUrl(thumbnail: FileStateFileThumbnail): string {
        const slash = this.item.filename.lastIndexOf('/')
        const relativeUrl = slash !== -1 ? this.item.filename.substring(0, slash + 1) : ''

        return `${this.apiUrl}/server/files/gcodes/${escapePath(relativeUrl + thumbnail.relative_path)}?timestamp=${
            this.item.metadata.modified
        }`
    }
}
</script>

<style scoped src="@/components/panels/History/historyRows.css"></style>
