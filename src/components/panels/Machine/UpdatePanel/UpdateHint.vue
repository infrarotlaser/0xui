<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Machine.UpdatePanel.AreYouSure')"
        :width="600"
        persistent
        card-class="machine-update-hint-dialog">
        <update-hint-alert :repo="repo" @open-commit-history="$emit('open-commit-history')" />
        <ss-checkbox v-model="checkboxUpdateQuestion">{{ $t('Machine.UpdatePanel.IUnderstandTheRisks') }}</ss-checkbox>
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Machine.UpdatePanel.Abort') }}</ss-button>
            <ss-button variant="primary" :disabled="!checkboxUpdateQuestion" @click="doUpdate">
                {{ $t('Machine.UpdatePanel.StartUpdate') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Confirm one update (Mainsail UpdateHint): the warning, "I understand the
 * risks", then start. Unlike upstream the dialog closes when the update
 * starts and the checkbox is cleared each time it opens.
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { ServerUpdateManagerStateGitRepo } from '@/store/server/updateManager/types'
import UpdateHintAlert from '@/components/panels/Machine/UpdatePanel/UpdateHintAlert.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'
import SsDialog from '@/components/ss/SsDialog.vue'

@Component({ components: { SsButton, SsCheckbox, SsDialog, UpdateHintAlert } })
export default class UpdateHint extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ required: true }) declare readonly repo: ServerUpdateManagerStateGitRepo

    checkboxUpdateQuestion = false

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean): void {
        if (newVal) this.checkboxUpdateQuestion = false
    }

    doUpdate(): void {
        this.$emit('do-update')
        this.closeDialog()
    }

    closeDialog(): void {
        this.showDialog = false
    }
}
</script>
