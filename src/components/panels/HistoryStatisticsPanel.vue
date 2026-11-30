<template>
    <ss-panel
        :title="$t('History.Statistics')"
        card-class="history-statistics-panel"
        collapsible
        :loading="loadings.includes('historyLoadAll')"
        :menu-items="menuItems">
        <div class="hs">
            <dl class="hs__tiles">
                <div v-for="total in totals" :key="total.title" class="hs__tile">
                    <dt>{{ total.title }}</dt>
                    <dd>{{ total.value }}</dd>
                </div>
            </dl>
            <div class="hs__charts">
                <section class="hs__chart">
                    <history-all-print-status-chart v-if="togglePrintStatus === 'chart'" :value-name="toggleValue" />
                    <history-all-print-status-table v-else :value-name="toggleValue" />
                    <div class="hs__controls">
                        <ss-segmented
                            :value="togglePrintStatus"
                            :options="printStatusOptions"
                            :label="$t('History.Chart')"
                            @input="togglePrintStatus = $event" />
                        <ss-segmented v-model="toggleValue" :options="toggleValueOptions" :label="$t('History.Jobs')" />
                    </div>
                </section>
                <section class="hs__chart">
                    <history-filament-usage v-if="toggleChart === 'filament_usage'" />
                    <history-printtime-avg v-else-if="toggleChart === 'printtime_avg'" />
                    <div class="hs__controls">
                        <ss-segmented
                            :value="toggleChart"
                            :options="chartOptions"
                            :label="$t('History.FilamentUsage')"
                            @input="toggleChart = $event" />
                    </div>
                </section>
            </div>
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * History statistics (Mainsail HistoryStatisticsPanel): totals (or those of
 * the selected jobs), the print status chart or table by jobs / filament /
 * time, and filament usage or print time distribution of the last 14 days.
 * Totals are tiles like the prototype; "load complete history" is in the
 * panel menu.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { DatabaseZap } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import HistoryMixin from '@/components/mixins/history'
import HistoryAllPrintStatusChart from '@/components/charts/HistoryAllPrintStatusChart.vue'
import HistoryAllPrintStatusTable from '@/components/charts/HistoryAllPrintStatusTable.vue'
import HistoryFilamentUsage from '@/components/charts/HistoryFilamentUsage.vue'
import HistoryPrinttimeAvg from '@/components/charts/HistoryPrinttimeAvg.vue'
import {
    HistoryStatsValueNames,
    ServerHistoryStateJob,
    ServerHistoryStateJobAuxiliaryTotal,
} from '@/store/server/history/types'
import { formatPrintTime } from '@/plugins/helpers'
import { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import SsSegmented, { SsSegmentedOption } from '@/components/ss/SsSegmented.vue'

@Component({
    components: {
        HistoryAllPrintStatusChart,
        HistoryAllPrintStatusTable,
        HistoryFilamentUsage,
        HistoryPrinttimeAvg,
        SsPanel,
        SsSegmented,
    },
})
export default class HistoryStatisticsPanel extends Mixins(BaseMixin, HistoryMixin) {
    formatPrintTime = formatPrintTime

    toggleValue: HistoryStatsValueNames = 'jobs'

    get toggleValueOptions(): SsSegmentedOption[] {
        const options: { label: string; value: HistoryStatsValueNames }[] = [
            { label: this.$t('History.Jobs').toString(), value: 'jobs' },
            { label: this.$t('History.Filament').toString(), value: 'filament' },
            { label: this.$t('History.Time').toString(), value: 'time' },
        ]
        return options
    }

    get existsSelectedJobs() {
        return this.selectedJobs.length > 0
    }

    get totalPrintTime() {
        return this.$store.state.server.history.job_totals?.total_print_time ?? 0
    }

    get selectedPrintTime() {
        let printtime = 0

        this.selectedJobs.forEach((job: ServerHistoryStateJob) => {
            printtime += job.print_duration
        })

        return printtime
    }

    get longestPrintTime() {
        return this.$store.state.server.history.job_totals?.longest_print ?? 0
    }

    get selectedLongestPrintTime() {
        let printtime = 0

        this.selectedJobs.forEach((job: ServerHistoryStateJob) => {
            if (job.print_duration > printtime) printtime = job.print_duration
        })

        return printtime
    }

    get avgPrintTime() {
        if (this.totalJobsCount > 0 && this.totalPrintTime > 0)
            return Math.round(this.totalPrintTime / this.totalJobsCount)

        return 0
    }

    get selectedAvgPrintTime() {
        if (this.selectedJobs.length > 0 && this.selectedPrintTime > 0)
            return Math.round(this.selectedPrintTime / this.selectedJobs.length)

        return 0
    }

    get totalFilamentUsed() {
        return this.$store.state.server.history.job_totals?.total_filament_used ?? 0
    }

    get totalFilamentUsedFormat() {
        const value = Math.round(this.totalFilamentUsed / 100) / 10

        return `${value} m`
    }

    get selectedFilamentUsed() {
        let filamentUsed = 0

        this.selectedJobs.forEach((job: ServerHistoryStateJob) => {
            filamentUsed += job.filament_used
        })

        return filamentUsed
    }

    get selectedFilamentUsedFormat() {
        const value = Math.round(this.selectedFilamentUsed / 100) / 10

        return `${value} m`
    }

    get totalJobsCount() {
        return this.$store.state.server.history.job_totals?.total_jobs ?? 0
    }

    get toggleChart() {
        return this.$store.state.gui.view.history.toggleChartCol3
    }

    set toggleChart(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.history.toggleChartCol3', value: newVal })
    }

    get togglePrintStatus() {
        return this.$store.state.gui.view.history.toggleChartCol2
    }

    set togglePrintStatus(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.history.toggleChartCol2', value: newVal })
    }

    get allLoaded() {
        return this.$store.state.server.history.all_loaded ?? false
    }

    get selectedTotals() {
        const output: { title: string; value: string }[] = [
            {
                title: this.$t('History.SelectedPrinttime') as string,
                value: this.formatPrintTime(this.selectedPrintTime, false),
            },
            {
                title: this.$t('History.LongestPrinttime') as string,
                value: this.formatPrintTime(this.selectedLongestPrintTime, false),
            },
            {
                title: this.$t('History.AvgPrinttime') as string,
                value: this.formatPrintTime(this.selectedAvgPrintTime, false),
            },
            {
                title: this.$t('History.SelectedFilamentUsed') as string,
                value: this.selectedFilamentUsedFormat,
            },
            {
                title: this.$t('History.SelectedJobs') as string,
                value: this.selectedJobs.length.toString(),
            },
        ]

        output.push(...this.auxiliarySelectedTotals)

        return output
    }

    get auxiliarySelectedTotals() {
        const output: { title: string; value: string }[] = []
        this.moonrakerHistoryFields.forEach((historyField) => {
            const value = this.selectedJobs.reduce((acc: number, job: ServerHistoryStateJob) => {
                const historyFieldName = historyField.name.replace('history_field_', '')
                const auxiliary_data = job.auxiliary_data?.find(
                    (auxiliary) => auxiliary.provider === historyField.provider && auxiliary.name === historyFieldName
                )

                if (!auxiliary_data || typeof auxiliary_data.value !== 'number') return acc

                return acc + auxiliary_data.value
            }, 0)

            output.push({
                title: historyField.desc,
                value: `${Math.round(value * 1000) / 1000} ${historyField.unit}`,
            })
        })

        return output
    }

    get genericTotals() {
        const output: { title: string; value: string }[] = [
            {
                title: this.$t('History.TotalPrinttime') as string,
                value: this.formatPrintTime(this.totalPrintTime, false),
            },
            {
                title: this.$t('History.LongestPrinttime') as string,
                value: this.formatPrintTime(this.longestPrintTime, false),
            },
            {
                title: this.$t('History.AvgPrinttime') as string,
                value: this.formatPrintTime(this.avgPrintTime, false),
            },
            {
                title: this.$t('History.TotalFilamentUsed') as string,
                value: this.totalFilamentUsedFormat,
            },
            {
                title: this.$t('History.TotalJobs') as string,
                value: this.totalJobsCount.toString(),
            },
        ]

        // Add auxiliary totals
        output.push(...this.auxiliaryTotals)

        return output
    }

    get auxiliaryTotals() {
        const auxiliaries = this.$store.state.server.history.auxiliary_totals ?? []
        const output: { title: string; value: string }[] = []

        auxiliaries.forEach((auxiliary: ServerHistoryStateJobAuxiliaryTotal) => {
            const historyFieldName = `history_field_${auxiliary.field}`
            const historyField = this.moonrakerHistoryFields.find(
                (historyField) => historyField.provider === auxiliary.provider && historyField.name === historyFieldName
            )
            const value = Math.round((auxiliary.total ?? 0) * 1000) / 1000

            output.push({
                title: historyField?.desc ?? auxiliary.field,
                // upstream printed "undefined" when the field's config was missing
                value: `${value} ${historyField?.unit ?? ''}`.trim(),
            })
        })

        return output
    }

    get totals() {
        return this.existsSelectedJobs ? this.selectedTotals : this.genericTotals
    }

    get printStatusOptions(): SsSegmentedOption[] {
        return [
            { value: 'chart', label: this.$t('History.Chart').toString() },
            { value: 'table', label: this.$t('History.Table').toString() },
        ]
    }

    get chartOptions(): SsSegmentedOption[] {
        return [
            { value: 'filament_usage', label: this.$t('History.FilamentUsage').toString() },
            { value: 'printtime_avg', label: this.$t('History.PrinttimeAvg').toString() },
        ]
    }

    get menuItems(): SsMenuItem[] {
        if (this.allLoaded) return []
        return [
            {
                label: this.$t('History.LoadCompleteHistory').toString(),
                icon: DatabaseZap,
                action: this.refreshHistory,
            },
        ]
    }

    refreshHistory(): void {
        this.$store.dispatch('socket/addLoading', { name: 'historyLoadAll' })
        this.$socket.emit('server.history.list', { start: 0, limit: 50 }, { action: 'server/history/getHistory' })
    }
}
</script>

<style scoped>
.hs {
    container-type: inline-size;
    display: grid;
    gap: 14px;
    padding: 2px 16px 16px;
    font-family: var(--ss-font);
}
.hs__tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 8px;
    margin: 0;
}
.hs__tile {
    display: grid;
    gap: 4px;
    min-width: 0;
    padding: 12px 14px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
}
.hs__tile dt {
    overflow: hidden;
    color: var(--ss-text-faint);
    font-size: 11.5px;
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.hs__tile dd {
    margin: 0;
    color: var(--ss-text-strong);
    font-size: 20px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    letter-spacing: -0.02em;
    white-space: nowrap;
}
.hs__charts {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
}
.hs__chart {
    display: grid;
    gap: 10px;
    align-content: start;
    min-width: 0;
    padding-top: 12px;
    border-top: 1px solid var(--ss-line-faint);
}
.hs__controls {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
}
@container (min-width: 640px) {
    .hs__charts {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
</style>
