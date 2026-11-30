<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Heightmap.BedMeshCalibrate')"
        :width="400"
        persistent
        card-class="heightmap-calibrate-dialog">
        <template #icon><ss-icon :icon="icons.ScanLine" :size="18" class="dlg-icon" /></template>
        <form id="heightmap-calibrate" @submit.prevent="calibrateMesh">
            <ss-text-field ref="input" v-model="name" :label="$t('Heightmap.Name')" :error="error" />
        </form>
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" type="submit" form="heightmap-calibrate" :disabled="!!error">
                {{ $t('Heightmap.Calibrate') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Probe a new mesh into a profile (Mainsail HeightmapCalibrateMeshDialog):
 * `BED_MESH_CALIBRATE PROFILE="name"`, "default" prefilled. Unlike upstream,
 * Enter can't send an empty or non-ASCII name.
 */
import { Component, Mixins, VModel, Watch } from 'vue-property-decorator'
import { ScanLine } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTextField from '@/components/ss/SsTextField.vue'
import { isAscii } from '@/components/panels/Heightmap/heightmapHelpers'

@Component({ components: { SsButton, SsDialog, SsIcon, SsTextField } })
export default class HeightmapCalibrateMeshDialog extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean

    icons = { ScanLine }

    name = ''

    get error(): string {
        if (!this.name) return this.$t('Heightmap.InvalidNameEmpty').toString()
        if (!isAscii(this.name)) return this.$t('Heightmap.InvalidNameAscii').toString()
        return ''
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean): void {
        if (!newVal) return
        this.name = 'default'
        window.setTimeout(() => (this.$refs.input as SsTextField | undefined)?.focus(true), 60)
    }

    calibrateMesh(): void {
        if (this.error) return
        const gcode = `BED_MESH_CALIBRATE PROFILE="${this.name}"`
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, { loading: 'bedMeshCalibrate' })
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
