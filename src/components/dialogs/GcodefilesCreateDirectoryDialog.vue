<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Files.NewDirectory')"
        :width="400"
        card-class="gcodefiles-new-directory-dialog">
        <template #icon><ss-icon :icon="icons.FolderPlus" :size="18" class="dlg-icon" /></template>
        <form id="gcodefiles-new-directory-dialog-form" @submit.prevent="submit">
            <ss-text-field ref="inputField" v-model="name" :label="$t('Files.Name')" :error="touched ? error : ''" />
        </form>
        <template #actions>
            <ss-button variant="ghost" @click="closePrompt">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" type="submit" form="gcodefiles-new-directory-dialog-form" :disabled="!!error">
                {{ $t('Files.Create') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * New folder in the current G-code folder (Mainsail GcodefilesCreateDirectoryDialog),
 * via server.files.post_directory.
 * Unlike upstream, Enter can't submit an empty or existing name.
 */
import { Component, Mixins, VModel, Watch } from 'vue-property-decorator'
import { FolderPlus } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import GcodefilesMixin from '@/components/mixins/gcodefiles'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

@Component({ components: { SsButton, SsDialog, SsIcon, SsTextField } })
export default class GcodefilesCreateDirectoryDialog extends Mixins(BaseMixin, GcodefilesMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean

    icons = { FolderPlus }

    name = ''
    touched = false

    get error(): string {
        if (!this.name) return this.$t('Files.InvalidNameEmpty').toString()
        if (this.existsFilename(this.name)) return this.$t('Files.InvalidNameAlreadyExists').toString()
        return ''
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean): void {
        if (!newVal) return
        this.name = ''
        this.touched = false
        window.setTimeout(() => (this.$refs.inputField as SsTextField | undefined)?.focus(true), 60)
    }

    @Watch('name')
    onNameChanged(newVal: string): void {
        if (newVal !== '') this.touched = true
    }

    submit(): void {
        this.touched = true
        if (this.error) return
        this.$socket.emit(
            'server.files.post_directory',
            { path: 'gcodes' + this.currentPath + '/' + this.name },
            { action: 'files/getCreateDir' }
        )
        this.closePrompt()
    }

    closePrompt(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.dlg-icon {
    color: var(--ss-icon);
}
</style>
