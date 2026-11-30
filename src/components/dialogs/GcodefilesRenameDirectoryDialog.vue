<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Files.RenameDirectory')"
        :width="400"
        card-class="gcodefiles-rename-directory-dialog">
        <template #icon><ss-icon :icon="icons.PenLine" :size="18" class="dlg-icon" /></template>
        <form id="gcodefiles-rename-directory-dialog-form" @submit.prevent="submit">
            <ss-text-field ref="inputField" v-model="name" :label="$t('Files.Name')" :error="touched ? error : ''" />
        </form>
        <template #actions>
            <ss-button variant="ghost" @click="closePrompt">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button
                variant="primary"
                type="submit"
                form="gcodefiles-rename-directory-dialog-form"
                :disabled="!!error">
                {{ $t('Files.Rename') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Rename a folder in the current G-code folder (Mainsail
 * GcodefilesRenameDirectoryDialog), via server.files.move.
 * Unlike upstream, Enter can't submit an empty or existing name.
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { PenLine } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import GcodefilesMixin from '@/components/mixins/gcodefiles'
import { FileStateGcodefile } from '@/store/files/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

@Component({ components: { SsButton, SsDialog, SsIcon, SsTextField } })
export default class GcodefilesRenameDirectoryDialog extends Mixins(BaseMixin, GcodefilesMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: Object, required: true }) declare readonly item: FileStateGcodefile

    icons = { PenLine }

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
        this.name = this.item.filename
        this.touched = false
        window.setTimeout(() => (this.$refs.inputField as SsTextField | undefined)?.focus(true), 60)
    }

    @Watch('name')
    onNameChanged(newVal: string): void {
        if (newVal !== this.item.filename) this.touched = true
    }

    submit(): void {
        this.touched = true
        if (this.error) return
        this.$socket.emit(
            'server.files.move',
            {
                source: 'gcodes' + this.currentPath + '/' + this.item.filename,
                dest: 'gcodes' + this.currentPath + '/' + this.name,
            },
            { action: 'files/getMove' }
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
