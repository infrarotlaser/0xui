<template>
    <tr
        class="file-row"
        :class="{ 'file-row--drop': isHover }"
        @click="goBackAction"
        @dragenter.prevent="isHover = true"
        @dragleave.prevent="isHover = false"
        @drop="onDrop"
        @dragover="onDragOver">
        <td class="gfr__sel" />
        <td class="gfr__thumb">
            <span class="gfr__folder"><ss-icon :icon="icons.FolderUp" :size="17" /></span>
        </td>
        <td class="gfr__name" :colspan="Math.max(1, filteredHeaders.length - 1)">
            <span class="gfr__filename">..</span>
            <span class="gfr__sub">{{ $t('Ss.Files.ParentFolder') }}</span>
        </td>
    </tr>
</template>

<script lang="ts">
/**
 * The ".." row (Mainsail GcodefilesPanelTableRowBack): click goes up a
 * folder, files dropped on it move up a folder. Upstream's colspan was one
 * column too wide.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { FolderUp } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import GcodefilesMixin from '@/components/mixins/gcodefiles'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsIcon } })
export default class GcodefilesPanelTableRowBack extends Mixins(BaseMixin, GcodefilesMixin) {
    icons = { FolderUp }

    isHover = false

    goBackAction(): void {
        this.currentPath = this.currentPath.substring(0, this.currentPath.lastIndexOf('/'))
    }

    onDrop(e: DragEvent): void {
        e.preventDefault()
        this.isHover = false
        const dragFilename = e.dataTransfer?.getData('filename')
        if (!dragFilename) return

        const source = [this.currentPath, dragFilename].join('/')
        const dest = [this.currentPath, '..', dragFilename].join('/')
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
}
</script>

<style scoped src="@/components/panels/Gcodefiles/rows.css"></style>
