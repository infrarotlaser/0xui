<template>
    <ss-panel :title="$t('Files.GCodeFiles')" card-class="gcode-files-panel" :menu-items="menuItems">
        <template #buttons>
            <ss-button
                size="sm"
                variant="primary"
                :icon="icons.Upload"
                :loading="loadings.includes('gcodeUpload')"
                :title="$t('Files.UploadNewGcode')"
                @click="clickUploadButton">
                {{ $t('Ss.Files.Upload') }}
            </ss-button>
            <ss-button
                size="sm"
                variant="ghost"
                icon-only
                :icon="icons.FolderPlus"
                :label="$t('Files.CreateNewDirectory')"
                @click="showCreateDirectoryDialog = true" />
        </template>

        <input
            ref="fileUpload"
            type="file"
            :accept="gcodeInputFileAccept.join(', ')"
            class="gfp__input"
            multiple
            @change="uploadFile" />
        <div class="gfp">
            <gcodefiles-panel-header />
            <gcodefiles-panel-table />
        </div>

        <gcodefiles-create-directory-dialog v-model="showCreateDirectoryDialog" />
        <gcodefiles-panel-header-settings v-model="showColumnsDialog" />
    </ss-panel>
</template>

<script lang="ts">
/**
 * The G-code file browser (Mainsail GcodefilesPanel): upload and new folder
 * in the header, refresh, hidden/printed files and the column setup in the
 * panel menu; the toolbar (path, free space, search, selection actions)
 * and the file table below.
 */
import { Component, Mixins, Ref } from 'vue-property-decorator'
import { Columns3, FolderPlus, RefreshCw, Upload } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import GcodefilesMixin from '@/components/mixins/gcodefiles'
import { validGcodeExtensions } from '@/store/variables'
import GcodefilesCreateDirectoryDialog from '@/components/dialogs/GcodefilesCreateDirectoryDialog.vue'
import GcodefilesPanelHeader from '@/components/panels/Gcodefiles/GcodefilesPanelHeader.vue'
import GcodefilesPanelHeaderSettings from '@/components/panels/Gcodefiles/GcodefilesPanelHeaderSettings.vue'
import GcodefilesPanelTable from '@/components/panels/Gcodefiles/GcodefilesPanelTable.vue'
import SsButton from '@/components/ss/SsButton.vue'
import { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

@Component({
    components: {
        GcodefilesCreateDirectoryDialog,
        GcodefilesPanelHeader,
        GcodefilesPanelHeaderSettings,
        GcodefilesPanelTable,
        SsButton,
        SsPanel,
    },
})
export default class GcodefilesPanel extends Mixins(BaseMixin, GcodefilesMixin) {
    @Ref('fileUpload') readonly fileUpload!: HTMLInputElement

    icons = { FolderPlus, Upload }

    showCreateDirectoryDialog = false
    showColumnsDialog = false

    get gcodeInputFileAccept(): string[] {
        if (this.isIOS) return []
        return validGcodeExtensions
    }

    get menuItems(): SsMenuItem[] {
        return [
            {
                label: this.$t('Files.RefreshCurrentDirectory').toString(),
                icon: RefreshCw,
                action: this.refreshFileList,
            },
            { divider: true },
            { header: true, label: this.$t('Files.SetupCurrentList').toString() },
            {
                label: this.$t('Files.HiddenFiles').toString(),
                selected: this.showHiddenFiles,
                keepOpen: true,
                action: () => (this.showHiddenFiles = !this.showHiddenFiles),
            },
            {
                label: this.$t('Files.PrintedFiles').toString(),
                selected: this.showPrintedFiles,
                keepOpen: true,
                action: () => (this.showPrintedFiles = !this.showPrintedFiles),
            },
            {
                label: this.$t('Ss.Files.Columns').toString(),
                icon: Columns3,
                action: () => (this.showColumnsDialog = true),
            },
        ]
    }

    clickUploadButton(): void {
        this.fileUpload.click()
    }

    async uploadFile(): Promise<void> {
        if (this.fileUpload.files === null || this.fileUpload.files.length === 0) return
        const files = [...this.fileUpload.files]
        this.fileUpload.value = ''

        this.$store.dispatch('socket/addLoading', { name: 'gcodeUpload' })
        this.$store.dispatch('files/uploadSetCurrentNumber', 0)
        // Upstream read fileUpload.files after clearing the input, so the total was always 0
        this.$store.dispatch('files/uploadSetMaxNumber', files.length)

        for (const file of files) {
            this.$store.dispatch('files/uploadIncrementCurrentNumber')
            const path = this.currentPath.slice(0, 1) === '/' ? this.currentPath.slice(1) : this.currentPath
            const result = await this.$store.dispatch('files/uploadFile', { file, path, root: 'gcodes' })

            if (result !== false)
                this.$toast.success(this.$t('Files.SuccessfullyUploaded', { filename: result }).toString())
        }

        this.$store.dispatch('socket/removeLoading', { name: 'gcodeUpload' })
    }

    refreshFileList(): void {
        this.$socket.emit(
            'server.files.get_directory',
            { path: 'gcodes' + this.currentPath },
            { action: 'files/getDirectory' }
        )
    }
}
</script>

<style scoped>
.gfp {
    container-type: inline-size;
    display: grid;
    gap: 6px;
    padding: 2px 8px 8px;
}
.gfp__input {
    display: none;
}
</style>
