<template>
    <e-chart
        ref="historyFilamentUsage"
        v-observe-visibility="visibilityChanged"
        :option="chartOptions"
        :autoresize="true"
        :init-options="{ renderer: 'svg' }"
        style="height: 175px; width: 100%"></e-chart>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Ref, Watch } from 'vue-property-decorator'
import BaseMixin from '../mixins/base'
import type { ECharts } from 'echarts/core'
import type { ECBasicOption, TopLevelFormatterParams } from 'echarts/types/dist/shared.d'
import type { EChartRef } from '@/types/echarts'
import { ChartTokens, readChartTokens } from '@/components/panels/History/historyHelpers'
import HistoryMixin from '@/components/mixins/history'
import { ServerHistoryStateJob } from '@/store/server/history/types'

/**
 * Filament per day over the last 14 days (Mainsail HistoryFilamentUsage),
 * of the selected jobs when there are some. Bars in the accent color.
 */
@Component
export default class HistoryFilamentUsage extends Mixins(BaseMixin, HistoryMixin) {
    @Ref('historyFilamentUsage') readonly historyFilamentUsage!: EChartRef | undefined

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

    formatTooltip(params: TopLevelFormatterParams): string {
        const entry = Array.isArray(params) ? params[0] : params
        if (!Array.isArray(entry?.data) || typeof entry.data[0] !== 'number' || typeof entry.data[1] !== 'number')
            return ''

        const marker = typeof entry.marker === 'string' ? entry.marker : ''
        const outputDate = this.formatDate(entry.data[0])
        const outputValue = Math.round(entry.data[1] * 10) / 10

        return `${marker}${outputDate}: ${outputValue}m`
    }

    get chartOptions(): ECBasicOption {
        const t = this.tokens
        return {
            animation: false,
            textStyle: { fontFamily: t.font },
            grid: { top: 22, right: 8, bottom: 24, left: 36 },
            tooltip: {
                trigger: 'axis',
                borderWidth: 0,
                backgroundColor: t.tooltipBg,
                extraCssText: 'border-radius: 10px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);',
                textStyle: { color: t.textStrong, fontSize: 12, fontFamily: t.font },
                axisPointer: { type: 'shadow', shadowStyle: { color: t.lineFaint } },
                formatter: (params: TopLevelFormatterParams) => this.formatTooltip(params),
            },
            xAxis: {
                type: 'time',
                min: new Date().setHours(0, 0, 0) - 60 * 60 * 24 * 14 * 1000,
                max: new Date().setHours(0, 0, 0),
                minInterval: 60 * 60 * 24 * 1000,
                ...this.axisStyle,
                splitLine: { show: false },
            },
            yAxis: {
                name: this.$t('History.HistoryFilamentUsage'),
                type: 'value',
                minInterval: 10,
                maxInterval: 100,
                nameLocation: 'end',
                nameGap: 8,
                nameTextStyle: { color: t.textFaint, fontSize: 10, align: 'left' },
                ...this.axisStyle,
            },
            color: [t.accent],
            series: [
                {
                    type: 'bar',
                    data: this.filamentUsageArray,
                    showSymbol: false,
                    barMaxWidth: 18,
                    itemStyle: { borderRadius: [3, 3, 0, 0], opacity: 0.85 },
                    emphasis: { itemStyle: { opacity: 1 } },
                },
            ],
        }
    }

    get filamentUsageArray(): [number, number][] {
        const output: [number, number][] = []
        const startDate = new Date()
        startDate.setDate(startDate.getDate() - 14)
        startDate.setHours(0, 0, 0, 0)

        let jobsFiltered = [
            ...this.allJobs.filter(
                (job: ServerHistoryStateJob) => new Date(job.start_time * 1000) >= startDate && job.filament_used > 0
            ),
        ]
        if (this.selectedJobs.length)
            jobsFiltered = [
                ...this.selectedJobs.filter(
                    (job: ServerHistoryStateJob) =>
                        new Date(job.start_time * 1000) >= startDate && job.filament_used > 0
                ),
            ]

        for (let i = 0; i <= 14; i++) {
            const tmpDate = new Date(startDate.getTime())
            tmpDate.setDate(tmpDate.getDate() + i)
            tmpDate.setHours(0, 0, 0, 0)

            output.push([tmpDate.getTime(), 0])
        }

        if (jobsFiltered.length) {
            jobsFiltered.forEach((current) => {
                const currentStartDate = new Date(current.start_time * 1000).setHours(0, 0, 0, 0)
                const index = output.findIndex((element) => element[0] === currentStartDate)
                if (index !== -1) output[index][1] += Math.round(current.filament_used) / 1000
            })
        }

        return output.sort((a, b) => {
            return b[0] - a[0]
        })
    }

    get chart(): ECharts | null {
        return this.historyFilamentUsage?.chart ?? null
    }

    beforeDestroy() {
        if (typeof window === 'undefined') return
        if (this.chart) this.chart.dispose()
    }

    @Watch('filamentUsageArray')
    filamentUsageArrayChanged(newVal: [number, number][]) {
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
