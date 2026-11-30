<template>
    <ss-list-row>
        <template #lead>
            <span class="st-icon-tile"><ss-icon :icon="icons.Files" :size="18" /></span>
        </template>
        {{ headline }}
        <template #sub>{{ description }}</template>
    </ss-list-row>
</template>

<script lang="ts">
/**
 * The status card's last job queue row when more than five jobs wait
 * (Mainsail JobqueueEntryRest): how many more, their filament and time.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Files } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { ServerJobQueueStateJob } from '@/store/server/jobQueue/types'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsListRow from '@/components/ss/SsListRow.vue'
import { formatQueueTime, queueSums } from '@/components/panels/Status/listHelpers'

@Component({ components: { SsIcon, SsListRow } })
export default class StatusPanelJobqueueEntryRest extends Mixins(BaseMixin) {
    @Prop({ type: Array, required: true }) declare readonly jobs: ServerJobQueueStateJob[]

    icons = { Files }

    get sums() {
        return queueSums(this.jobs)
    }

    get headline(): string {
        return this.$tc('Panels.StatusPanel.JobqueueMoreFiles', this.sums.count, { count: this.sums.count })
    }

    get description(): string {
        const filament =
            [this.sums.filamentLengthText, this.sums.filamentWeightText].filter(Boolean).join(' / ') || '--'
        const time = formatQueueTime(this.sums.estimatedTime)

        return `${this.$t('Panels.StatusPanel.Filament')}: ${filament}, ${this.$t('Panels.StatusPanel.PrintTime')}: ${time}`
    }
}
</script>

<style scoped src="./list.css"></style>
