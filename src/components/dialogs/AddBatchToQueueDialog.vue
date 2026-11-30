<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Files.AddToQueue')"
        :width="400"
        card-class="gcode-files-add-to-queue-dialog">
        <template #icon><ss-icon :icon="icons.ListPlus" :size="18" class="dlg-icon" /></template>
        <form id="add-batch-to-queue" class="dlg-form" @submit.prevent="addBatchToQueueAction">
            <ss-text-field
                ref="inputField"
                v-model="input"
                type="number"
                :min="1"
                :label="$t('Files.Count')"
                :error="error">
                <template #append>
                    <ss-button
                        variant="ghost"
                        size="sm"
                        icon-only
                        :icon="icons.Minus"
                        :label="$t('Ss.Decrease', { label: $t('Files.Count') })"
                        :disabled="count <= 1"
                        @click="setCount(count - 1)" />
                    <ss-button
                        variant="ghost"
                        size="sm"
                        icon-only
                        :icon="icons.Plus"
                        :label="$t('Ss.Increase', { label: $t('Files.Count') })"
                        @click="setCount(count + 1)" />
                </template>
            </ss-text-field>
        </form>
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" type="submit" form="add-batch-to-queue" :disabled="!!error">
                {{ $t('Files.AddToQueue') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Add a file to the job queue n times (Mainsail AddBatchToQueueDialog).
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { ListPlus, Minus, Plus } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTextField from '@/components/ss/SsTextField.vue'
import { countError } from '@/components/dialogs/jobQueueCount'

@Component({ components: { SsButton, SsDialog, SsIcon, SsTextField } })
export default class AddBatchToQueueDialog extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: Boolean, default: false }) declare readonly showToast: boolean
    @Prop({ type: String, required: true }) declare readonly filename: string

    icons = { ListPlus, Minus, Plus }

    // The field's raw text; validated before sending
    input = '1'

    get count(): number {
        return parseInt(this.input, 10) || 0
    }

    get error(): string {
        return countError(this.input, (key) => this.$t(key).toString())
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean): void {
        if (!newVal) return
        this.input = '1'
        window.setTimeout(() => (this.$refs.inputField as SsTextField | undefined)?.focus(true), 60)
    }

    setCount(n: number): void {
        this.input = String(Math.max(1, n))
    }

    async addBatchToQueueAction(): Promise<void> {
        if (this.error) return
        let filename = this.filename
        if (filename.startsWith('/')) filename = filename.slice(1)

        await this.$store.dispatch('server/jobQueue/addToQueue', Array(this.count).fill(filename))
        if (this.showToast) this.$toast.info(this.$t('History.AddToQueueSuccessful', { filename }).toString())
        this.closeDialog()
    }

    closeDialog(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.dlg-form {
    display: grid;
    gap: 12px;
}
.dlg-icon {
    color: var(--ss-icon);
}
</style>
