<template>
    <e-chart
        ref="historyPrinttimeAvg"
        v-observe-visibility="visibilityChanged"
        :option="chartOptions"
        :init-options="{ renderer: 'svg' }"
        :autoresize="true"
        style="height: 175px; width: 100%"></e-chart>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Ref, Watch } from 'vue-property-decorator'
import BaseMixin from '../mixins/base'
import type { ECharts } from 'echarts/core'
import type { ECBasicOption } from 'echarts/types/dist/shared.d'
import type { EChartRef } from '@/types/echarts'
import { ChartTokens, readChartTokens } from '@/components/panels/History/historyHelpers'
import { ServerHistoryStateJob } from '@/store/server/history/types'
import HistoryMixin from '@/components/mixins/history'

/**
 * Completed prints of the last 14 days by duration bucket (Mainsail
 * HistoryPrinttimeAvg), of the selected jobs when there are some. Jobs with
 * no print time are left out (upstream counted them as 2-6 h).
 */
@Component
export default class HistoryPrinttimeAvg extends Mixins(BaseMixin, HistoryMixin) {
    @Ref('historyPrinttimeAvg') readonly historyPrinttimeAvg!: EChartRef | undefined

    tokens: ChartTokens = readChartTokens()

    get axisStyle() {
        const t = this.tokens
        return {
            axisLabel: { color: t.textFaint, fontSize: 10, fontFamily: t.font, margin: 8 },
            axisLine: { show: false },
            axisTick: { show: false },
            splitLine: { lineStyle: { color: t.lineFaint } },
        }
    }

    get chartOptions(): ECBasicOption {
        const t = this.tokens
        return {
            animation: false,
            textStyle: { fontFamily: t.font },
            grid: { top: 22, right: 8, bottom: 24, left: 36 },
            tooltip: {
                trigger: 'item',
                borderWidth: 0,
                backgroundColor: t.tooltipBg,
                extraCssText: 'border-radius: 10px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);',
                textStyle: { color: t.textStrong, fontSize: 12, fontFamily: t.font },
            },
            xAxis: {
                type: 'category',
                data: ['0-2h', '2-6h', '6-12h', '12-24h', '>24h'],
                ...this.axisStyle,
                splitLine: { show: false },
            },
            yAxis: {
                name: this.$t('History.HistoryPrinttimeAVG'),
                type: 'value',
                minInterval: 10,
                maxInterval: 100,
                nameLocation: 'end',
                nameGap: 8,
                nameTextStyle: { color: t.textFaint, fontSize: 10, align: 'left' },
                ...this.axisStyle,
            },
            series: [
                {
                    type: 'bar',
                    data: this.printtimeAvgArray,
                    barMaxWidth: 28,
                    itemStyle: { color: t.accent, borderRadius: [3, 3, 0, 0], opacity: 0.85 },
                    emphasis: { itemStyle: { opacity: 1 } },
                },
            ],
        }
    }

    get printtimeAvgArray(): number[] {
        const output: number[] = [0, 0, 0, 0, 0]
        const startDate = new Date(new Date().getTime() - 60 * 60 * 24 * 14 * 1000)

        let jobsFiltered = [
            ...this.allJobs.filter(
                (job: ServerHistoryStateJob) =>
                    new Date(job.start_time * 1000) >= startDate && job.status === 'completed'
            ),
        ]
        if (this.selectedJobs.length)
            jobsFiltered = [
                ...this.selectedJobs.filter(
                    (job: ServerHistoryStateJob) =>
                        new Date(job.start_time * 1000) >= startDate && job.status === 'completed'
                ),
            ]

        if (jobsFiltered.length) {
            const hours = (duration: number) => duration / 3600

            jobsFiltered.forEach((current) => {
                const printHours = hours(current.print_duration)

                if (printHours <= 0) return
                if (printHours <= 2) output[0]++
                else if (printHours <= 6) output[1]++
                else if (printHours <= 12) output[2]++
                else if (printHours <= 24) output[3]++
                else output[4]++
            })
        }

        return output
    }

    get chart(): ECharts | null {
        return this.historyPrinttimeAvg?.chart ?? null
    }

    beforeDestroy() {
        if (typeof window === 'undefined') return
        if (this.chart) this.chart.dispose()
    }

    @Watch('printtimeAvgArray')
    printtimeAvgArrayChanged(newVal: number[]) {
        this.chart?.setOption(
            {
                series: {
                    data: newVal,
                },
            },
            false,
            true
        )
    }

    visibilityChanged(isVisible: boolean) {
        if (isVisible) this.chart?.resize()
    }
}
</script>
