<template>
    <div class="jobqueue-entry-sum">
        <span>{{ $t('Panels.StatusPanel.Filament') }}: {{ filamentOutput }},</span>
        <span>{{ $t('Panels.StatusPanel.PrintTime') }}: {{ estimatedTime }},</span>
        <span>{{ $t('Panels.StatusPanel.ETA') }}: {{ eta }}</span>
    </div>
</template>

<script lang="ts">
/**
 * Totals under the job queue panel (Mainsail JobqueueEntrySum): filament,
 * print time and the ETA of the whole queue after the current print.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { ServerJobQueueStateJob } from '@/store/server/jobQueue/types'
import { formatQueueTime, QueueSums, queueSums } from '@/components/panels/Status/listHelpers'

@Component
export default class StatusPanelJobqueueEntrySum extends Mixins(BaseMixin) {
    @Prop({ type: Array, required: true }) declare readonly jobs: ServerJobQueueStateJob[]

    get sums(): QueueSums {
        return queueSums(this.jobs)
    }

    get filamentOutput(): string {
        return [this.sums.filamentLengthText, this.sums.filamentWeightText].filter(Boolean).join(' / ') || '--'
    }

    get estimatedTime(): string {
        return formatQueueTime(this.sums.estimatedTime)
    }

    get currentPrintEta(): number {
        const eta = this.$store.getters['printer/getEstimatedTimeETA']
        if (eta) return eta

        // While preheating there is no ETA yet: use the current file's estimate from now
        if (this.printerIsPrinting && this.$store.state.printer.print_stats?.print_duration === 0) {
            return Date.now() + (this.$store.state.printer.current_file?.estimated_time ?? 0) * 1000
        }

        return Date.now()
    }

    get eta(): string {
        if (this.sums.estimatedTime === 0) return '--'

        const eta = this.currentPrintEta + this.sums.estimatedTime * 1000
        const hours12Format = this.$store.getters['gui/getHours12Format'] ?? false
        const date = new Date(eta)
        let am = true
        let h: string | number = date.getHours()

        if (hours12Format && h > 11) am = false
        if (hours12Format && h > 12) h -= 12
        if (hours12Format && h == 0) h += 12
        if (h < 10) h = '0' + h

        const m = date.getMinutes() >= 10 ? date.getMinutes() : '0' + date.getMinutes()

        const diff = eta - new Date().getTime()
        let output = h + ':' + m
        if (hours12Format) output += ` ${am ? 'AM' : 'PM'}`
        if (diff > 60 * 60 * 24 * 1000) output += `+${Math.trunc(diff / (60 * 60 * 24 * 1000))}`

        return output
    }
}
</script>

<style scoped>
.jobqueue-entry-sum {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 8px;
    padding: 10px 18px;
    border-top: 1px solid var(--ss-line-faint);
    color: var(--ss-text-faint);
    font: 11.5px var(--ss-font);
    font-variant-numeric: tabular-nums;
}
.jobqueue-entry-sum span {
    white-space: nowrap;
}
</style>
