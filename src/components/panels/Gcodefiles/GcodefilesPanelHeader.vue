<template>
    <div class="gfh">
        <gcodefiles-panel-header-path-size />
        <div class="gfh__bar">
            <ss-text-field
                v-model="searchInput"
                class="gfh__search"
                :placeholder="$t('Files.Search')"
                :aria-label="$t('Files.Search')">
                <template #append>
                    <ss-button
                        v-if="searchInput"
                        variant="ghost"
                        size="sm"
                        icon-only
                        :icon="icons.X"
                        :label="$t('Ss.Console.ClearSearch')"
                        @click="searchInput = ''" />
                    <ss-icon v-else :icon="icons.Search" :size="16" class="gfh__searchicon" />
                </template>
            </ss-text-field>
            <div v-if="selectedFiles.length" class="gfh__selection" role="toolbar">
                <span class="gfh__count">{{ $t('Ss.Files.Selected', { count: selectedFiles.length }) }}</span>
                <ss-button
                    size="sm"
                    :icon="icons.Download"
                    :loading="loadings.includes('gcodeDownloadZip')"
                    @click="downloadSelectedFiles">
                    {{ $t('Files.Download') }}
                </ss-button>
                <ss-button size="sm" variant="danger" :icon="icons.Trash2" @click="showDeleteSelectedDialog = true">
                    {{ $t('Files.Delete') }}
                </ss-button>
                <ss-button
                    size="sm"
                    variant="ghost"
                    icon-only
                    :icon="icons.X"
                    :label="$t('Ss.Files.ClearSelection')"
                    @click="selectedFiles = []" />
            </div>
        </div>
        <ss-confirm-dialog
            v-model="showDeleteSelectedDialog"
            :title="$t('Files.Delete')"
            :text="deleteSelectedText"
            :action-label="$t('Buttons.Delete')"
            :action-icon="icons.Trash2"
            danger
            @action="deleteSelectedFiles" />
    </div>
</template>

<script lang="ts">
/**
 * The file browser toolbar (Mainsail GcodefilesPanelHeader): path and free
 * space, search, and with a selection the download (one file directly,
 * several as a zip) and delete actions. Upload, new folder, refresh and the
 * list setup moved to the panel header and menu.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Download, Search, Trash2, X } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import GcodefilesMixin from '@/components/mixins/gcodefiles'
import { FileStateFile } from '@/store/files/types'
import { escapePath, generateTimestamp } from '@/plugins/helpers'
import GcodefilesPanelHeaderPathSize from '@/components/panels/Gcodefiles/GcodefilesPanelHeaderPathSize.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

@Component({ components: { GcodefilesPanelHeaderPathSize, SsButton, SsConfirmDialog, SsIcon, SsTextField } })
export default class GcodefilesPanelHeader extends Mixins(BaseMixin, GcodefilesMixin) {
    icons = { Download, Search, Trash2, X }

    showDeleteSelectedDialog = false

    /** v-text-field's clearable set the search to null; the setting keeps ''. */
    get searchInput(): string {
        return this.search ?? ''
    }

    set searchInput(newVal: string) {
        this.search = newVal
    }

    get deleteSelectedText(): string {
        if (this.selectedFiles.length === 1) {
            return this.$t('Files.DeleteSingleFileQuestion', { name: this.selectedFiles[0].filename }).toString()
        }

        return this.$t('Files.DeleteSelectedQuestion', { count: this.selectedFiles.length }).toString()
    }

    downloadSelectedFiles(): void {
        if (this.selectedFiles.length === 1 && !this.selectedFiles[0].isDirectory) {
            const filepath = `${this.currentPath}/${this.selectedFiles[0].filename}`
            window.open(`${this.apiUrl}/server/files/gcodes${escapePath(filepath)}`)
            this.selectedFiles = []
            return
        }

        const items: string[] = []
        const addElementToItems = (absolutPath: string, directory: FileStateFile[]) => {
            for (const file of directory) {
                const filePath = `${absolutPath}/${file.filename}`
                if (file.isDirectory && file.childrens) {
                    addElementToItems(filePath, file.childrens)
                    continue
                }
                items.push(filePath)
            }
        }
        addElementToItems(`gcodes${this.currentPath}`, this.selectedFiles)

        this.$socket.emit(
            'server.files.zip',
            { items, dest: `config/gcodes-${generateTimestamp()}.zip` },
            { action: 'files/downloadZip', loading: 'gcodeDownloadZip' }
        )
        this.selectedFiles = []
    }

    deleteSelectedFiles(): void {
        this.selectedFiles.forEach((item: FileStateFile) => {
            if (item.isDirectory) {
                this.$socket.emit(
                    'server.files.delete_directory',
                    { path: 'gcodes' + this.currentPath + '/' + item.filename, force: true },
                    { action: 'files/getDeleteDir' }
                )
                return
            }

            this.$socket.emit(
                'server.files.delete_file',
                { path: 'gcodes' + this.currentPath + '/' + item.filename },
                { action: 'files/getDeleteFile' }
            )
        })
        this.selectedFiles = []
    }
}
</script>

<style scoped>
.gfh {
    display: grid;
    gap: 10px;
    padding: 0 8px 4px;
}
.gfh__bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
}
.gfh__search {
    flex: 1 1 220px;
    max-width: 340px;
}
.gfh__searchicon {
    margin-right: 6px;
    color: var(--ss-icon);
}
.gfh__selection {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-left: auto;
}
.gfh__count {
    margin-right: 4px;
    color: var(--ss-text);
    font: 12.5px var(--ss-font);
    font-variant-numeric: tabular-nums;
}
</style>
