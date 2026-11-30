<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Files.RenameFile')"
        :width="400"
        card-class="gcodefiles-rename-file-dialog">
        <template #icon><ss-icon :icon="icons.PenLine" :size="18" class="dlg-icon" /></template>
        <form id="gcodefiles-rename-file" @submit.prevent="renameFileAction">
            <ss-text-field
                ref="inputFieldRenameFile"
                v-model="name"
                :label="$t('Files.Name')"
                :error="touched ? error : ''" />
        </form>
        <template #actions>
            <ss-button variant="ghost" @click="showDialog = false">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" type="submit" form="gcodefiles-rename-file" :disabled="!!error">
                {{ $t('Files.Rename') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Rename a G-code file (Mainsail GcodefilesRenameFileDialog), via
 * `server.files.move`. The Files page passes items relative to its current
 * folder; the dashboard lists pass `from-root`, because their filenames
 * already carry the folder (upstream joined them with the Files page's
 * folder, see FIXES.md).
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { PenLine } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import GcodefilesMixin from '@/components/mixins/gcodefiles'
import { FileStateFile, FileStateGcodefile } from '@/store/files/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

@Component({ components: { SsButton, SsDialog, SsIcon, SsTextField } })
export default class GcodefilesRenameFileDialog extends Mixins(BaseMixin, GcodefilesMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: Object, required: true }) declare readonly item: FileStateGcodefile
    /** `item.filename` is relative to the gcodes root, not to the Files page's folder. */
    @Prop({ type: Boolean, default: false }) declare readonly fromRoot: boolean

    icons = { PenLine }

    name = ''
    touched = false

    /** Folder of the file, '' or '/sub/dir'. */
    get directory(): string {
        if (!this.fromRoot) return this.currentPath
        const slash = this.item.filename.lastIndexOf('/')
        return slash > 0 ? '/' + this.item.filename.slice(0, slash) : ''
    }

    get basename(): string {
        return this.fromRoot ? this.item.filename.slice(this.item.filename.lastIndexOf('/') + 1) : this.item.filename
    }

    get siblings(): FileStateFile[] {
        if (!this.fromRoot) return this.files
        return this.$store.getters['files/getGcodeFiles'](this.directory, true, true) ?? []
    }

    get error(): string {
        if (!this.name) return this.$t('Files.InvalidNameEmpty').toString()
        if (this.siblings.some((file) => file.filename === this.name))
            return this.$t('Files.InvalidNameAlreadyExists').toString()
        return ''
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean): void {
        if (!newVal) return
        this.name = this.basename
        this.touched = false
        window.setTimeout(() => (this.$refs.inputFieldRenameFile as SsTextField | undefined)?.focus(true), 60)
    }

    @Watch('name')
    onNameChanged(newVal: string): void {
        if (newVal !== this.basename) this.touched = true
    }

    renameFileAction(): void {
        if (this.error) return
        this.$socket.emit(
            'server.files.move',
            {
                source: 'gcodes' + this.directory + '/' + this.basename,
                dest: 'gcodes' + this.directory + '/' + this.name,
            },
            { action: 'files/getMove' }
        )
        this.showDialog = false
    }
}
</script>

<style scoped>
.dlg-icon {
    color: var(--ss-icon);
}
</style>
