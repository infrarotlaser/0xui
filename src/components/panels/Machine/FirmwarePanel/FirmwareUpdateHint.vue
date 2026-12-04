<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Machine.UpdatePanel.AreYouSure')"
        :width="600"
        persistent
        card-class="machine-firmware-update-hint-dialog">
        <p class="fwu__alert">{{ $t('Ss.Firmware.UpdateHintText', { mcus: mcus.join(', ') }) }}</p>
        <ss-checkbox v-model="checkboxUpdateQuestion">{{ $t('Machine.UpdatePanel.IUnderstandTheRisks') }}</ss-checkbox>
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Machine.UpdatePanel.Abort') }}</ss-button>
            <ss-button variant="primary" :disabled="!checkboxUpdateQuestion" @click="startUpdate">
                {{ $t('Machine.UpdatePanel.StartUpdate') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Confirm a firmware update: what gets flashed and that Klipper stops meanwhile,
 * "I understand the risks", then start. Closes before the update starts, so it
 * never sits over the progress dialog or starts twice.
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'
import SsDialog from '@/components/ss/SsDialog.vue'

@Component({ components: { SsButton, SsCheckbox, SsDialog } })
export default class FirmwareUpdateHint extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: Array, required: true }) declare readonly mcus: string[]

    checkboxUpdateQuestion = false

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean): void {
        if (newVal) this.checkboxUpdateQuestion = false
    }

    startUpdate(): void {
        this.closeDialog()
        this.$emit('do-update')
    }

    closeDialog(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.fwu__alert {
    margin: 0 0 12px;
    padding: 12px 14px;
    border-radius: var(--ss-r-md);
    background: var(--ss-warning-soft);
    color: var(--ss-warning-text);
    font: 13px/1.5 var(--ss-font);
}
</style>
