<template>
    <div class="st-entry">
        <ss-list-row clickable @click="showPrintDialog = true" @context="openContextMenu">
            <template #lead>
                <ss-file-thumb
                    :small="thumbnails.small"
                    :big="thumbnails.big"
                    :alt="item.filename"
                    :background="bigThumbnailBackground" />
            </template>
            {{ item.filename }}
            <template v-if="existsMetadata" #sub>{{ description }}</template>
            <template v-if="item.last_status" #trail>
                <ss-tooltip :text="item.last_status.replace(/_/g, ' ')">
                    <template #activator="{ on, attrs }">
                        <span class="st-status" :data-tone="status.tone" v-bind="attrs" v-on="on">
                            <ss-icon :icon="status.icon" :size="16" />
                        </span>
                    </template>
                </ss-tooltip>
            </template>
        </ss-list-row>

        <ss-menu v-model="contextMenuShow" :items="menuItems" :position="contextMenuPos" :label="filename" />
        <start-print-dialog v-model="showPrintDialog" :file="item" current-path="" />
        <add-batch-to-queue-dialog v-model="showAddBatchToQueueDialog" :filename="filename" />
        <gcodefiles-rename-file-dialog v-model="showRenameFileDialog" :item="item" from-root />
        <ss-confirm-dialog
            v-model="showDeleteDialog"
            :title="$t('Files.Delete')"
            :text="$t('Files.DeleteSingleFileQuestion', { name: filename })"
            :action-label="$t('Buttons.Delete')"
            :action-icon="icons.Trash2"
            danger
            @action="removeFile" />
    </div>
</template>

<script lang="ts">
/**
 * One recent file (Mainsail StatusPanelGcodefilesEntry): click opens the start
 * print dialog; right-click or long-press opens print, add to queue, batch,
 * preheat, 3D view, download, edit, rename and delete.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Box, Download, FilePen, Flame, ListPlus, PenLine, Play, Trash2 } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import { FileStateGcodefile } from '@/store/files/types'
import StartPrintDialog from '@/components/dialogs/StartPrintDialog.vue'
import AddBatchToQueueDialog from '@/components/dialogs/AddBatchToQueueDialog.vue'
import GcodefilesRenameFileDialog from '@/components/dialogs/GcodefilesRenameFileDialog.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsFileThumb from '@/components/ss/SsFileThumb.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsListRow, { SsContextPoint } from '@/components/ss/SsListRow.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'
import { escapePath, formatPrintTime } from '@/plugins/helpers'
import { defaultBigThumbnailBackground } from '@/store/variables'
import { CLOSE_CONTEXT_MENU, EventBus } from '@/plugins/eventBus'
import { gcodeThumbnails, printStatusIcon } from '@/components/panels/Status/listHelpers'

@Component({
    components: {
        AddBatchToQueueDialog,
        GcodefilesRenameFileDialog,
        SsConfirmDialog,
        SsFileThumb,
        SsIcon,
        SsListRow,
        SsMenu,
        SsTooltip,
        StartPrintDialog,
    },
})
export default class StatusPanelGcodefilesEntry extends Mixins(BaseMixin, ControlMixin) {
    @Prop({ type: Object, required: true }) declare readonly item: FileStateGcodefile

    icons = { Trash2 }

    contextMenuShow = false
    contextMenuPos: SsContextPoint = { x: 0, y: 0 }

    showPrintDialog = false
    showAddBatchToQueueDialog = false
    showRenameFileDialog = false
    showDeleteDialog = false

    get existsMetadata(): boolean {
        return this.item?.metadataPulled ?? false
    }

    get description(): string {
        let filament = '--'
        if (this.item.filament_total || this.item.filament_weight_total) {
            filament = ''
            if (this.item.filament_total && this.item.filament_total > 1000)
                filament += `${(this.item.filament_total / 1000).toFixed(2)} m`
            else if (this.item.filament_total) filament += `${this.item.filament_total.toFixed(0)} mm`

            if (this.item.filament_total && this.item.filament_weight_total) filament += ' / '

            if (this.item.filament_weight_total) filament += this.item.filament_weight_total.toFixed(0) + ' g'
        }

        const printTime = this.item.estimated_time ? formatPrintTime(this.item.estimated_time) : '--'

        return [
            `${this.$t('Panels.StatusPanel.Filament')}: ${filament}`,
            `${this.$t('Panels.StatusPanel.PrintTime')}: ${printTime}`,
        ].join(', ')
    }

    get status() {
        return printStatusIcon(this.item.last_status ?? '')
    }

    get thumbnails() {
        return gcodeThumbnails(this.item, this.apiUrl)
    }

    get bigThumbnailBackground(): string | null {
        const bg: string = this.$store.state.gui.uiSettings.bigThumbnailBackground ?? defaultBigThumbnailBackground
        return bg.toLowerCase() === defaultBigThumbnailBackground.toLowerCase() ? null : bg
    }

    get filename(): string {
        return this.item.filename.slice(this.item.filename.lastIndexOf('/') + 1)
    }

    get menuItems(): SsMenuItem[] {
        const hasQueue = this.moonrakerComponents.includes('job_queue')
        const items: SsMenuItem[] = [
            {
                label: this.$t('Files.PrintStart').toString(),
                icon: Play,
                disabled: this.printerIsPrinting || !this.klipperReadyForGui,
                action: () => (this.showPrintDialog = true),
            },
        ]
        if (hasQueue) {
            items.push(
                { label: this.$t('Files.AddToQueue').toString(), icon: ListPlus, action: this.addToQueue },
                {
                    label: this.$t('Files.AddBatchToQueue').toString(),
                    icon: ListPlus,
                    action: () => (this.showAddBatchToQueueDialog = true),
                }
            )
        }
        if (this.item.preheat_gcode !== null) {
            items.push({
                label: this.$t('Files.Preheat').toString(),
                icon: Flame,
                disabled: ['error', 'printing', 'paused'].includes(this.printer_state),
                action: () => this.doSend(this.item.preheat_gcode ?? ''),
            })
        }
        items.push(
            { label: this.$t('Files.View3D').toString(), icon: Box, action: this.view3D },
            { label: this.$t('Files.Download').toString(), icon: Download, action: this.downloadFile },
            { label: this.$t('Files.EditFile').toString(), icon: FilePen, action: this.editFile },
            {
                label: this.$t('Files.Rename').toString(),
                icon: PenLine,
                action: () => (this.showRenameFileDialog = true),
            },
            { divider: true },
            {
                label: this.$t('Files.Delete').toString(),
                icon: Trash2,
                tone: 'danger',
                action: () => (this.showDeleteDialog = true),
            }
        )
        return items
    }

    mounted(): void {
        EventBus.$on(CLOSE_CONTEXT_MENU, this.closeContextMenu)
    }

    beforeDestroy(): void {
        EventBus.$off(CLOSE_CONTEXT_MENU, this.closeContextMenu)
    }

    openContextMenu(point: SsContextPoint): void {
        EventBus.$emit(CLOSE_CONTEXT_MENU)
        this.contextMenuPos = point
        this.contextMenuShow = true
    }

    closeContextMenu(): void {
        this.contextMenuShow = false
    }

    addToQueue(): void {
        this.$store.dispatch('server/jobQueue/addToQueue', [this.item.filename])
    }

    view3D(): void {
        this.$router.push({ path: '/viewer', query: { filename: 'gcodes/' + this.item.filename } })
    }

    downloadFile(): void {
        window.open(this.apiUrl + '/server/files/gcodes/' + escapePath(this.item.filename))
    }

    editFile(): void {
        const pos = this.item.filename.lastIndexOf('/')
        this.$store.dispatch('editor/openFile', {
            root: 'gcodes',
            path: pos > 0 ? this.item.filename.slice(0, pos + 1) : '',
            filename: pos > 0 ? this.item.filename.slice(pos + 1) : this.item.filename,
            size: this.item.size,
            permissions: this.item.permissions,
        })
    }

    removeFile(): void {
        this.$socket.emit(
            'server.files.delete_file',
            { path: 'gcodes/' + this.item.filename },
            { action: 'files/getDeleteFile' }
        )
    }
}
</script>

<style scoped src="./list.css"></style>
