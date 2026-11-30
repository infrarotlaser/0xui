<template>
    <tr
        v-longpress:600="showContextMenuAction"
        class="file-row"
        :class="{ 'file-row--drop': isHover }"
        draggable="true"
        @click="goToDirectory"
        @contextmenu="showContextMenuAction($event)"
        @dragenter.prevent="isHover = true"
        @dragleave.prevent="isHover = false"
        @drop="onDrop"
        @dragover="onDragOver"
        @dragstart="onDragStart"
        @drag="onDrag">
        <td class="gfr__sel">
            <ss-checkbox :value="isSelected" :label="item.filename" @input="select($event)" />
        </td>
        <td class="gfr__thumb">
            <span class="gfr__folder"><ss-icon :icon="icons.Folder" :size="17" /></span>
        </td>
        <td class="gfr__name" :colspan="tableColumns.length + 2">
            <span class="gfr__filename" :title="item.filename">{{ item.filename }}</span>

            <ss-menu v-model="showContextMenu" :items="menuItems" :position="contextMenuPos" :label="item.filename" />
            <gcodefiles-rename-directory-dialog v-model="showRenameDirectoryDialog" :item="item" />
            <ss-confirm-dialog
                v-model="showDeleteDirectoryDialog"
                :title="$t('Files.DeleteDirectory')"
                :text="$t('Files.DeleteDirectoryQuestion', { name: item.filename })"
                :action-label="$t('Buttons.Delete')"
                :action-icon="icons.Trash2"
                danger
                @action="deleteDirectory" />
        </td>
    </tr>
</template>

<script lang="ts">
/**
 * A folder in the file list (Mainsail GcodefilesPanelTableRowDirectory):
 * click opens it (and clears the selection, whose paths are relative),
 * right-click or long-press offers rename and delete; files dropped on it
 * move into it.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import type { LongpressEvent } from '@/directives/longpress'
import { Folder, PenLine, Trash2 } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import GcodefilesMixin from '@/components/mixins/gcodefiles'
import { FileStateGcodefile } from '@/store/files/types'
import { CLOSE_CONTEXT_MENU, EventBus } from '@/plugins/eventBus'
import GcodefilesRenameDirectoryDialog from '@/components/dialogs/GcodefilesRenameDirectoryDialog.vue'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import { SsContextPoint } from '@/components/ss/SsListRow.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'

@Component({ components: { GcodefilesRenameDirectoryDialog, SsCheckbox, SsConfirmDialog, SsIcon, SsMenu } })
export default class GcodefilesPanelTableRowDirectory extends Mixins(BaseMixin, GcodefilesMixin) {
    @Prop({ type: Object, required: true }) declare readonly item: FileStateGcodefile
    @Prop({ type: Boolean, required: true }) declare readonly isSelected: boolean
    @Prop({ type: Function, required: true }) declare readonly select: (value: boolean) => void

    icons = { Folder, Trash2 }

    showContextMenu = false
    contextMenuPos: SsContextPoint = { x: 0, y: 0 }
    showRenameDirectoryDialog = false
    showDeleteDirectoryDialog = false
    isHover = false

    get menuItems(): SsMenuItem[] {
        return [
            {
                label: this.$t('Files.Rename').toString(),
                icon: PenLine,
                action: () => (this.showRenameDirectoryDialog = true),
            },
            { divider: true },
            {
                label: this.$t('Files.Delete').toString(),
                icon: Trash2,
                tone: 'danger',
                action: () => (this.showDeleteDirectoryDialog = true),
            },
        ]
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

    goToDirectory(): void {
        // reset selectedFiles when changing directory to prevent wrong absolute paths
        this.selectedFiles = []
        this.currentPath += '/' + this.item.filename
    }

    deleteDirectory(): void {
        this.$socket.emit(
            'server.files.delete_directory',
            { path: 'gcodes' + this.currentPath + '/' + this.item.filename, force: true },
            { action: 'files/getDeleteDir' }
        )
    }

    onDrop(e: DragEvent): void {
        e.preventDefault()
        this.isHover = false
        const dragFilename = e.dataTransfer?.getData('filename')
        // Upstream also "moved" a folder onto itself; ignore that
        if (!dragFilename || dragFilename === this.item.filename) return

        const source = [this.currentPath, dragFilename].join('/')
        const dest = [this.currentPath, this.item.filename, dragFilename].join('/')
        this.$socket.emit(
            'server.files.move',
            { source: 'gcodes' + source, dest: 'gcodes' + dest },
            { action: 'files/getMove' }
        )
    }

    // this function is important to disable the browser default function to activate the onDrop function
    onDragOver(e: DragEvent): void {
        e.preventDefault()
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
