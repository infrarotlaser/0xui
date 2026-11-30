<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Heightmap.RenameBedMeshProfile')"
        :width="400"
        persistent
        card-class="heightmap-rename-dialog">
        <template #icon><ss-icon :icon="icons.Pencil" :size="18" class="dlg-icon" /></template>
        <form id="heightmap-rename" @submit.prevent="renameProfile">
            <ss-text-field ref="input" v-model="newName" :label="$t('Heightmap.Name')" :error="error" />
        </form>
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" type="submit" form="heightmap-rename" :disabled="!!error">
                {{ $t('Heightmap.Rename') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Rename a bed mesh profile (Mainsail HeightmapRenameProfileDialog): Klipper
 * has no rename, so it saves under the new name and removes the old one.
 * Same rules as upstream (not empty, not "default", not taken, ASCII); unlike
 * upstream, Enter can't submit a name those rules reject.
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { Pencil } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTextField from '@/components/ss/SsTextField.vue'
import { isAscii } from '@/components/panels/Heightmap/heightmapHelpers'

@Component({ components: { SsButton, SsDialog, SsIcon, SsTextField } })
export default class HeightmapRenameProfileDialog extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: String, required: true }) declare readonly name: string

    icons = { Pencil }

    newName = ''

    get profileNames(): string[] {
        return Object.keys(this.$store.state.printer.bed_mesh?.profiles ?? {})
    }

    get error(): string {
        const value = this.newName
        if (!value) return this.$t('Heightmap.InvalidNameEmpty').toString()
        if (value === 'default') return this.$t('Heightmap.InvalidNameReserved').toString()
        if (this.profileNames.includes(value) && value !== this.name)
            return this.$t('Heightmap.InvalidNameAlreadyExists').toString()
        if (!isAscii(value)) return this.$t('Heightmap.InvalidNameAscii').toString()
        return ''
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean): void {
        if (!newVal) return
        this.newName = this.name
        window.setTimeout(() => (this.$refs.input as SsTextField | undefined)?.focus(true), 60)
    }

    renameProfile(): void {
        if (this.name === this.newName) {
            this.closeDialog()
            return
        }
        if (this.error) return

        const gcode = `BED_MESH_PROFILE SAVE="${this.newName}"\nBED_MESH_PROFILE REMOVE="${this.name}"`
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, { loading: 'bedMeshRename' })
        this.closeDialog()
    }

    closeDialog(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.dlg-icon {
    color: var(--ss-icon);
}
</style>
