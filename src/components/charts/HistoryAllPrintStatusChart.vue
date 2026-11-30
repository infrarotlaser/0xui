<template>
    <e-chart
        ref="historyAllPrintStatus"
        v-observe-visibility="visibilityChanged"
        :option="chartOptions"
        :autoresize="true"
        :init-options="{ renderer: 'svg' }"
        class="w-100"
        style="height: 200px" />
</template>

<script lang="ts">
/**
 * Print results as a donut (Mainsail HistoryAllPrintStatusChart): by job
 * count, filament or time, small slices grouped as "others". Colored by
 * result (completed, cancelled, in progress, errors) from the stageshow
 * tokens instead of Mainsail's greys.
 */
import Component from 'vue-class-component'
import { Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import HistoryStatsMixin from '@/components/mixins/historyStats'
import type { ECBasicOption } from 'echarts/types/dist/shared.d'
import type { ECharts } from 'echarts/core'
import type { EChartRef } from '@/types/echarts'
import { formatPrintTime } from '@/plugins/helpers'
import { HistoryStatsValueNames, ServerHistoryStateAllPrintStatusEntry } from '@/store/server/history/types'
import { ChartTokens, readChartTokens, statusColor } from '@/components/panels/History/historyHelpers'

@Component
export default class HistoryAllPrintStatusChart extends Mixins(BaseMixin, HistoryStatsMixin) {
    @Prop({ type: String, default: 'jobs' }) valueName!: HistoryStatsValueNames
    @Ref('historyAllPrintStatus') readonly historyAllPrintStatus!: EChartRef | undefined

    tokens: ChartTokens = readChartTokens()

    get chartData(): ServerHistoryStateAllPrintStatusEntry[] {
        return this.groupedPrintStatusArray.map((entry) => ({
            ...entry,
            itemStyle: {
                ...entry.itemStyle,
                opacity: 1,
                color: statusColor(entry.name, this.tokens),
                borderColor: this.tokens.surface,
                borderWidth: 2,
                borderRadius: 4,
            },
        }))
    }

    get chartOptions(): ECBasicOption {
        return {
            animation: false,
            textStyle: { fontFamily: this.tokens.font },
            grid: { top: 10, right: 0, bottom: 0, left: 10 },
            tooltip: {
                trigger: 'item',
                borderWidth: 0,
                backgroundColor: this.tokens.tooltipBg,
                extraCssText: 'border-radius: 10px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);',
                textStyle: { color: this.tokens.textStrong, fontSize: 12, fontFamily: this.tokens.font },
                valueFormatter: (value: unknown) => this.formatValue(value),
            },
            series: [
                {
                    type: 'pie',
                    data: this.chartData,
                    avoidLabelOverlap: false,
                    minAngle: 5,
                    radius: ['42%', '64%'],
                    emphasis: { scale: true, scaleSize: 4 },
                    label: { color: this.tokens.text, fontSize: 11, fontFamily: this.tokens.font },
                    labelLine: { lineStyle: { color: this.tokens.line } },
                },
            ],
        }
    }

    get chart(): ECharts | null {
        return this.historyAllPrintStatus?.chart ?? null
    }

    @Watch('chartData')
    chartDataChanged(newVal: ServerHistoryStateAllPrintStatusEntry[]): void {
        this.chart?.setOption({ series: { data: newVal } }, false, true)
    }

    beforeDestroy(): void {
        if (typeof window === 'undefined') return
        this.chart?.dispose()
    }

    formatValue(value: unknown): string {
        const rawValue = Array.isArray(value) ? value[0] : value
        const numericValue = Number.isFinite(Number(rawValue)) ? Number(rawValue) : 0
        if (this.valueName === 'filament') {
            if (numericValue > 1000) return Math.round(numericValue / 1000).toString() + ' m'
            return numericValue.toString() + ' mm'
        }
        if (this.valueName === 'time') return formatPrintTime(numericValue, false)
        return numericValue.toString()
    }

    visibilityChanged(isVisible: boolean): void {
        if (isVisible) this.chart?.resize()
    }
}
</script>
