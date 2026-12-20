<template>
    <tr
        v-longpress:600="showContextMenuAction"
        class="file-row"
        draggable="true"
        @click="clickOnRow"
        @contextmenu="showContextMenuAction($event)"
        @dragstart="onDragStart"
        @drag="onDrag">
        <td class="gfr__sel">
            <ss-checkbox :value="isSelected" :label="item.filename" @input="select($event)" />
        </td>
        <td class="gfr__thumb">
            <ss-file-thumb
                :small="thumbnails.small"
                :big="thumbnails.big"
                :alt="item.filename"
                :background="bigThumbnailBackground" />
        </td>
        <td class="gfr__name">
            <span class="gfr__filename" :title="item.filename">{{ item.filename }}</span>
            <span v-if="subline" class="gfr__sub">{{ subline }}</span>

            <ss-menu v-model="showContextMenu" :items="menuItems" :position="contextMenuPos" :label="item.filename" />
            <start-print-dialog v-model="showStartPrintDialog" :file="item" :current-path="currentPath" />
            <add-batch-to-queue-dialog v-model="showAddBatchToQueueDialog" :filename="item.full_filename" />
            <gcodefiles-rename-file-dialog v-model="showRenameFileDialog" :item="item" />
            <gcodefiles-duplicate-file-dialog v-model="showDuplicateFileDialog" :item="item" />
            <ss-confirm-dialog
                v-model="showDeleteFileDialog"
                :title="$t('Files.Delete')"
                :text="$t('Files.DeleteSingleFileQuestion', { name: item.filename })"
                :action-label="$t('Buttons.Delete')"
                :action-icon="icons.Trash2"
                danger
                @action="deleteFile" />
        </td>
        <td class="gfr__status">
            <ss-tooltip v-if="item.last_status" :text="item.last_status.replace(/_/g, ' ')">
                <template #activator="{ on, attrs }">
                    <span class="gfr__badge" :data-tone="status.tone" v-bind="attrs" v-on="on">
                        <span v-if="item.count_printed > 0" class="gfr__count">{{ item.count_printed }}</span>
                        <ss-icon :icon="status.icon" :size="15" />
                    </span>
                </template>
            </ss-tooltip>
        </td>
        <template v-for="col in tableColumns">
            <gcodefiles-panel-table-row-file-metadata-slicer
                v-if="col.value === 'slicer'"
                :key="col.value"
                :item="item" />
            <gcodefiles-panel-table-row-file-metadata-filaments
                v-else-if="col.value === 'filaments'"
                :key="col.value"
                :item="item" />
            <gcodefiles-panel-table-row-file-metadata-filament-strings
                v-else-if="['filament_name', 'filament_type'].includes(col.value)"
                :key="col.value"
                :item="item"
                :column="col.value" />
            <gcodefiles-panel-table-row-file-metadata v-else :key="col.value" :col="col" :item="item" />
        </template>
    </tr>
</template>

<script lang="ts">
/**
 * One file in the list (Mainsail GcodefilesPanelTableRowFile): click opens
 * the start print dialog for G-code files when the printer can print;
 * right-click or long-press opens print, queue, batch, preheat, 3D view,
 * scan metadata, download, edit, rename, duplicate and delete; rows drag
 * onto folders to move. Like the prototype, the name carries a second line
 * with material, layer height and time when those columns are hidden.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import type { LongpressEvent } from '@/directives/longpress'
import { Box, Copy, Download, FilePen, Flame, ListPlus, PenLine, Play, ScanSearch, Trash2 } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import GcodefilesMixin from '@/components/mixins/gcodefiles'
import { FileStateGcodefile } from '@/store/files/types'
import { defaultBigThumbnailBackground, validGcodeExtensions } from '@/store/variables'
import { escapePath, formatFilamentTypes, formatPrintTime } from '@/plugins/helpers'
import { CLOSE_CONTEXT_MENU, EventBus } from '@/plugins/eventBus'
import { gcodeThumbnails, printStatusIcon } from '@/components/panels/Status/listHelpers'
import AddBatchToQueueDialog from '@/components/dialogs/AddBatchToQueueDialog.vue'
import GcodefilesDuplicateFileDialog from '@/components/dialogs/GcodefilesDuplicateFileDialog.vue'
import GcodefilesRenameFileDialog from '@/components/dialogs/GcodefilesRenameFileDialog.vue'
import StartPrintDialog from '@/components/dialogs/StartPrintDialog.vue'
import GcodefilesPanelTableRowFileMetadata from '@/components/panels/Gcodefiles/GcodefilesPanelTableRowFileMetadata.vue'
import GcodefilesPanelTableRowFileMetadataFilaments from '@/components/panels/Gcodefiles/GcodefilesPanelTableRowFileMetadataFilaments.vue'
import GcodefilesPanelTableRowFileMetadataFilamentStrings from '@/components/panels/Gcodefiles/GcodefilesPanelTableRowFileMetadataFilamentStrings.vue'
import GcodefilesPanelTableRowFileMetadataSlicer from '@/components/panels/Gcodefiles/GcodefilesPanelTableRowFileMetadataSlicer.vue'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsFileThumb from '@/components/ss/SsFileThumb.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import { SsContextPoint } from '@/components/ss/SsListRow.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'

@Component({
    components: {
        AddBatchToQueueDialog,
        GcodefilesDuplicateFileDialog,
        GcodefilesPanelTableRowFileMetadata,
        GcodefilesPanelTableRowFileMetadataFilaments,
        GcodefilesPanelTableRowFileMetadataFilamentStrings,
        GcodefilesPanelTableRowFileMetadataSlicer,
        GcodefilesRenameFileDialog,
        SsCheckbox,
        SsConfirmDialog,
        SsFileThumb,
        SsIcon,
        SsMenu,
        SsTooltip,
        StartPrintDialog,
    },
})
export default class GcodefilesPanelTableRowFile extends Mixins(BaseMixin, ControlMixin, GcodefilesMixin) {
    @Prop({ type: Object, required: true }) declare readonly item: FileStateGcodefile
    @Prop({ type: Boolean, required: true }) declare readonly isSelected: boolean
    @Prop({ type: Function, required: true }) declare readonly select: (value: boolean) => void

    icons = { Trash2 }

    showContextMenu = false
    contextMenuPos: SsContextPoint = { x: 0, y: 0 }

    showStartPrintDialog = false
    showAddBatchToQueueDialog = false
    showRenameFileDialog = false
    showDuplicateFileDialog = false
    showDeleteFileDialog = false

    get isGcodeFile(): boolean {
        const format = this.item.filename.slice(this.item.filename.lastIndexOf('.'))
        return validGcodeExtensions.includes(format)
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

    /** Material, layer height and print time, each only when its column is hidden. */
    get subline(): string {
        const visible = this.tableColumns.map((col) => col.value)
        const parts: string[] = []
        const material = formatFilamentTypes(this.item.filament_type)
        if (!visible.includes('filament_type') && material) parts.push(material)
        if (!visible.includes('layer_height') && this.item.layer_height)
            parts.push(`${this.item.layer_height.toFixed(2)} mm`)
        if (!visible.includes('estimated_time') && this.item.estimated_time)
            parts.push(formatPrintTime(this.item.estimated_time))
        return parts.join(' · ')
    }

    get printBlocked(): boolean {
        return ['error', 'printing', 'paused'].includes(this.printer_state)
    }

    get menuItems(): SsMenuItem[] {
        const hasQueue = this.moonrakerComponents.includes('job_queue')
        const items: SsMenuItem[] = []
        if (this.isGcodeFile)
            items.push({
                label: this.$t('Files.PrintStart').toString(),
                icon: Play,
                disabled: !this.klipperReadyForGui || this.printBlocked,
                action: () => (this.showStartPrintDialog = true),
            })
        if (hasQueue)
            items.push(
                {
                    label: this.$t('Files.AddToQueue').toString(),
                    icon: ListPlus,
                    disabled: !this.isGcodeFile,
                    action: this.addToQueue,
                },
                {
                    label: this.$t('Files.AddBatchToQueue').toString(),
                    icon: ListPlus,
                    disabled: !this.isGcodeFile,
                    action: () => (this.showAddBatchToQueueDialog = true),
                }
            )
        if (this.item.preheat_gcode !== null)
            items.push({
                label: this.$t('Files.Preheat').toString(),
                icon: Flame,
                disabled: this.printBlocked,
                action: () => this.doSend(this.item.preheat_gcode ?? ''),
            })
        items.push(
            { label: this.$t('Files.View3D').toString(), icon: Box, disabled: !this.isGcodeFile, action: this.view3D },
            {
                label: this.$t('Files.ScanMeta').toString(),
                icon: ScanSearch,
                disabled: !this.isGcodeFile,
                action: this.scanMeta,
            },
            { label: this.$t('Files.Download').toString(), icon: Download, action: this.downloadFile },
            { label: this.$t('Files.EditFile').toString(), icon: FilePen, action: this.editFile },
            {
                label: this.$t('Files.Rename').toString(),
                icon: PenLine,
                action: () => (this.showRenameFileDialog = true),
            },
            {
                label: this.$t('Files.Duplicate').toString(),
                icon: Copy,
                action: () => (this.showDuplicateFileDialog = true),
            },
            { divider: true },
            {
                label: this.$t('Files.Delete').toString(),
                icon: Trash2,
                tone: 'danger',
                action: () => (this.showDeleteFileDialog = true),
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

    showContextMenuAction(e: MouseEvent | LongpressEvent): void {
        e?.preventDefault()
        EventBus.$emit(CLOSE_CONTEXT_MENU)
        this.contextMenuPos = {
            x: e?.clientX || e?.pageX || window.innerWidth / 2,
            y: e?.clientY || e?.pageY || window.innerHeight / 2,
        }
        this.showContextMenu = true
    }

    closeContextMenu(): void {
        this.showContextMenu = false
    }

    clickOnRow(e: MouseEvent): void {
        // Clicks inside the row's layers (menus, dialogs) are not row clicks
        if ((e.target as HTMLElement | null)?.closest?.('[data-ss-layer]')) return
        if (!this.isGcodeFile || this.printBlocked) return
        this.showStartPrintDialog = true
    }

    addToQueue(): void {
        let filename = [this.currentPath, this.item.filename].join('/')
        if (filename.startsWith('/')) filename = filename.slice(1)
        this.$store.dispatch('server/jobQueue/addToQueue', [filename])
    }

    view3D(): void {
        this.$router.push({
            path: '/viewer',
            query: { filename: 'gcodes' + this.currentPath + '/' + this.item.filename },
        })
    }

    scanMeta(): void {
        this.$store.dispatch('files/scanMetadata', { filename: 'gcodes' + this.currentPath + '/' + this.item.filename })
    }

    downloadFile(): void {
        const filename = this.currentPath + '/' + this.item.filename
        window.open(this.apiUrl + '/server/files/gcodes' + escapePath(filename))
    }

    editFile(): void {
        this.$store.dispatch('editor/openFile', {
            root: 'gcodes',
            path: this.currentPath,
            filename: this.item.filename,
            size: this.item.size,
            permissions: this.item.permissions,
        })
    }

    deleteFile(): void {
        this.$socket.emit(
            'server.files.delete_file',
            { path: 'gcodes' + this.currentPath + '/' + this.item.filename },
            { action: 'files/getDeleteFile' }
        )
    }

    onDragStart(e: DragEvent): void {
        if (e.dataTransfer === null) return
        e.dataTransfer.setData('filename', this.item.filename)
        e.dataTransfer.effectAllowed = 'move'
    }

    onDrag(e: DragEvent): void {
        e.preventDefault()
        e.stopPropagation()
    }
}
</script>

<style scoped src="@/components/panels/Gcodefiles/rows.css"></style>
