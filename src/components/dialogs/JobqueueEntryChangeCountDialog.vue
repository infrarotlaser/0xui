<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('JobQueue.ChangeCount')"
        :width="400"
        card-class="jobqueue-change-count-dialog">
        <template #icon><ss-icon :icon="icons.Hash" :size="18" class="dlg-icon" /></template>
        <form id="jobqueue-change-count" class="dlg-form" @submit.prevent="update">
            <ss-text-field
                ref="inputField"
                v-model="input"
                type="number"
                :min="1"
                :label="$t('JobQueue.Count')"
                :error="error">
                <template #append>
                    <ss-button
                        variant="ghost"
                        size="sm"
                        icon-only
                        :icon="icons.Minus"
                        :label="$t('Ss.Decrease', { label: $t('JobQueue.Count') })"
                        :disabled="count <= 1"
                        @click="setCount(count - 1)" />
                    <ss-button
                        variant="ghost"
                        size="sm"
                        icon-only
                        :icon="icons.Plus"
                        :label="$t('Ss.Increase', { label: $t('JobQueue.Count') })"
                        @click="setCount(count + 1)" />
                </template>
            </ss-text-field>
        </form>
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" type="submit" form="jobqueue-change-count" :disabled="!!error">
                {{ $t('JobQueue.ChangeCount') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * How often a queued job runs (Mainsail JobqueueEntryChangeCountDialog).
 * Unlike upstream, an empty or zero count can't be sent.
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { Hash, Minus, Plus } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { ServerJobQueueStateJob } from '@/store/server/jobQueue/types'
import { countError } from '@/components/dialogs/jobQueueCount'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

@Component({ components: { SsButton, SsDialog, SsIcon, SsTextField } })
export default class JobqueueEntryChangeCountDialog extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: Object, required: true }) declare readonly job: ServerJobQueueStateJob

    icons = { Hash, Minus, Plus }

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
        this.input = String((this.job.combinedIds?.length ?? 0) + 1)
        window.setTimeout(() => (this.$refs.inputField as SsTextField | undefined)?.focus(true), 60)
    }

    setCount(n: number): void {
        this.input = String(Math.max(1, n))
    }

    update(): void {
        if (this.error) return
        this.$store.dispatch('server/jobQueue/changeCount', { job_id: this.job.job_id, count: this.count })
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
