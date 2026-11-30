<template>
    <e-chart
        ref="tempchart"
        v-observe-visibility="visibilityChanged"
        :option="chartOptions"
        :init-options="{ renderer: 'svg' }"
        :autoresize="true"
        :style="tempchartStyle"
        class="w-100 temp-chart"
        role="img"
        :aria-label="$t('Panels.TemperaturePanel.TemperaturesInChart')"
        @mouseenter.native="hoverChart = true"
        @mouseleave.native="hoverChart = false" />
</template>

<script lang="ts">
/**
 * Temperature history chart (Mainsail TempChart): same ECharts setup and
 * data flow (series and source from printer/tempHistory, legend from the
 * dataset settings, PWM axis when power/speed series show, autoscale,
 * re-init of the temperature store when the history runs short). Colors and
 * font come from the stageshow tokens instead of the Vuetify theme.
 */
import { Component, Mixins, Ref, Watch } from 'vue-property-decorator'
import type { ECharts } from 'echarts/core'
import type { ECBasicOption, TopLevelFormatterParams, TooltipPositionCallback } from 'echarts/types/dist/shared.d'
import { Clock } from 'lucide'
import { convertName } from '@/plugins/helpers'
import BaseMixin from '@/components/mixins/base'
import { PrinterTempHistoryStateSerie, PrinterTempHistoryStateSourceEntry } from '@/store/printer/tempHistory/types'
import type { EChartRef } from '@/types/echarts'
import { datasetTypesInPercents } from '@/store/variables'

interface TempChartTooltipPosition {
    top: number
    left?: number
    right?: number
}

interface ChartTokens {
    text: string
    textFaint: string
    textStrong: string
    line: string
    lineFaint: string
    tooltipBg: string
    font: string
}

const FALLBACK: ChartTokens = {
    text: '#9d9da1',
    textFaint: '#6c6c70',
    textStrong: '#ececee',
    line: 'rgba(255, 255, 255, 0.08)',
    lineFaint: 'rgba(255, 255, 255, 0.05)',
    tooltipBg: '#2a2a2f',
    font: 'Inter, system-ui, sans-serif',
}

/** A vertical fade of the series color, like the prototype's heater areas. */
function gradient(color: string) {
    return {
        type: 'linear',
        x: 0,
        y: 0,
        x2: 0,
        y2: 1,
        colorStops: [
            { offset: 0, color: withAlpha(color, 0.16) },
            { offset: 0.7, color: withAlpha(color, 0) },
        ],
    }
}

function withAlpha(color: string, alpha: number): string {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})/i.exec(color)
    if (!m) return color
    return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alpha})`
}

function readTokens(): ChartTokens {
    if (typeof window === 'undefined') return FALLBACK
    const css = getComputedStyle(document.documentElement)
    const get = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
    return {
        text: get('--ss-text', FALLBACK.text),
        textFaint: get('--ss-text-faint', FALLBACK.textFaint),
        textStrong: get('--ss-text-strong', FALLBACK.textStrong),
        line: get('--ss-line', FALLBACK.line),
        lineFaint: get('--ss-line-faint', FALLBACK.lineFaint),
        tooltipBg: get('--ss-raised-2', FALLBACK.tooltipBg),
        font: get('--ss-font', FALLBACK.font),
    }
}

/** Lucide icon nodes as an inline SVG string (the tooltip is HTML, not a Vue tree). */
function iconSvg(nodes: [string, Record<string, string | number>][], size: number): string {
    const children = nodes
        .map(([tag, attrs]) => {
            const attr = Object.entries(attrs)
                .map(([k, v]) => `${k}="${v}"`)
                .join(' ')
            return `<${tag} ${attr}/>`
        })
        .join('')
    return (
        `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" ` +
        `stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ` +
        `style="flex:none" aria-hidden="true">${children}</svg>`
    )
}

@Component
export default class TempChart extends Mixins(BaseMixin) {
    @Ref('tempchart') readonly tempchart!: EChartRef | undefined

    hoverChart = false
    isVisible = true
    tokens: ChartTokens = readTokens()

    get chartOptions(): ECBasicOption {
        return {
            renderer: 'svg',
            animation: false,
            textStyle: { fontFamily: this.tokens.font },
            tooltip: this.tooltip,
            grid: {
                top: 12,
                right: this.gridRight,
                bottom: 24,
                left: 34,
            },
            legend: {
                animation: false,
                show: false,
                selected: this.selectedLegends,
            },
            xAxis: {
                type: 'time',
                splitNumber: 5,
                minInterval: 60 * 1000,
                splitLine: { show: false },
                axisLine: { show: false },
                axisTick: { show: false },
                axisLabel: {
                    color: this.tokens.textFaint,
                    fontSize: 10,
                    margin: 10,
                    formatter: this.timeFormat,
                },
            },
            yAxis: this.yAxis,
            media: this.media,
            dataset: {
                source: [],
            },
            series: this.series,
        }
    }

    get tooltip() {
        return {
            animation: false,
            trigger: 'axis',
            backgroundColor: this.tokens.tooltipBg,
            borderWidth: 0,
            extraCssText: 'border-radius: 10px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);',
            textStyle: {
                color: this.tokens.textStrong,
                fontSize: 12,
                fontFamily: this.tokens.font,
            },
            padding: [10, 12],
            formatter: (params: TopLevelFormatterParams) => this.tooltipFormatter(params),
            confine: true,
            className: 'echarts-tooltip',
            position: this.tooltipPosition,
            axisPointer: {
                lineStyle: { color: this.tokens.line },
            },
        }
    }

    get yAxis() {
        return [
            {
                type: 'value',
                min: 0,
                max: (value: { max: number }) => {
                    if (!this.autoscale) return this.maxTemp
                    return Math.ceil((value.max + 5) / 20) * 20
                },
                minInterval: 20,
                maxInterval: 100,
                nameLocation: 'end',
                nameGap: 5,
                nameTextStyle: {
                    color: this.tokens.textFaint,
                    fontSize: 10,
                    align: 'left',
                },
                splitLine: {
                    lineStyle: { color: this.tokens.lineFaint },
                },
                axisLabel: {
                    color: this.tokens.textFaint,
                    fontSize: 10,
                    formatter: '{value}',
                    showMinLabel: true,
                    margin: 8,
                },
                axisLine: { show: false },
            },
            {
                show: this.boolDisplayPwmAxis,
                name: 'PWM [%]',
                min: 0,
                max: 1,
                minInterval: 0.25,
                type: 'value',
                nameLocation: 'end',
                nameGap: 5,
                nameTextStyle: {
                    color: this.tokens.textFaint,
                    fontSize: 10,
                    align: 'right',
                },
                splitLine: {
                    show: false,
                },
                axisLabel: {
                    color: this.tokens.textFaint,
                    fontSize: 10,
                    formatter: (value: number) => value * 100,
                    showMinLabel: true,
                    rotate: 90,
                    margin: 5,
                },
                axisLine: {
                    show: true,
                    lineStyle: { color: this.tokens.line },
                },
            },
        ]
    }

    get media() {
        return [
            {
                query: {
                    minWidth: 500,
                },
                option: {
                    grid: {
                        right: this.optionGridRight,
                        left: 34,
                    },
                    yAxis: [
                        {
                            maxInterval: 50,
                            axisLabel: {
                                showMinLabel: true,
                                showMaxLabel: true,
                            },
                        },
                        {
                            maxInterval: 25,
                            axisLabel: {
                                showMinLabel: false,
                                rotate: 0,
                            },
                        },
                    ],
                },
            },
        ]
    }

    get chart(): ECharts | null {
        return this.tempchart?.chart ?? null
    }

    get maxHistory(): number {
        return this.$store.getters['printer/tempHistory/getTemperatureStoreSize']
    }

    /**
     * The store's series, drawn like the prototype: heaters as a solid line
     * over a soft gradient, sensors thinner, targets as a faint dashed line
     * instead of a filled band. Data, colors and legend stay the store's.
     */
    get series(): PrinterTempHistoryStateSerie[] {
        const series: PrinterTempHistoryStateSerie[] = this.$store.state.printer.tempHistory.series ?? []
        const withTarget = new Set(
            series.filter((s) => s.name.endsWith('-target')).map((s) => s.name.slice(0, -'-target'.length))
        )
        return series.map((serie) => {
            const color = serie.lineStyle?.color ?? serie.color
            if (serie.name.endsWith('-temperature')) {
                const heater = withTarget.has(serie.name.slice(0, -'-temperature'.length))
                const line = { color, width: heater ? 1.8 : 1.3, opacity: heater ? 1 : 0.7 }
                return {
                    ...serie,
                    lineStyle: line,
                    emphasis: { ...serie.emphasis, lineStyle: line },
                    areaStyle: heater ? { color: gradient(color), opacity: 1 } : undefined,
                }
            }
            if (serie.name.endsWith('-target')) {
                const line = { color, width: 1, opacity: 0.55, type: [2, 4] }
                return {
                    ...serie,
                    lineStyle: line,
                    emphasis: { ...serie.emphasis, lineStyle: line, areaStyle: undefined },
                    areaStyle: undefined,
                }
            }
            return serie
        }) as PrinterTempHistoryStateSerie[]
    }

    get source(): PrinterTempHistoryStateSourceEntry[] {
        return this.$store.state.printer.tempHistory.source ?? []
    }

    get autoscale(): boolean {
        return this.$store.state.gui.view.tempchart.autoscale ?? true
    }

    get maxTemp(): number {
        return this.$store.getters['printer/getMaxTemp'] ?? 300
    }

    get boolDisplayPwmAxis(): boolean {
        return this.$store.getters['printer/tempHistory/getBoolDisplayPwmAxis']
    }

    get selectedLegends(): Record<string, boolean> {
        return this.$store.getters['printer/tempHistory/getSelectedLegends']
    }

    get timeFormat(): string {
        return this.hours12Format ? '{hh}:{mm}' : '{HH}:{mm}'
    }

    get tempchartHeight(): number {
        return this.$store.state.gui.uiSettings.tempchartHeight ?? 250
    }

    get tempchartStyle(): Record<string, string> {
        return { height: this.tempchartHeight + 'px' }
    }

    get gridRight(): number {
        return this.boolDisplayPwmAxis ? 25 : 15
    }

    get optionGridRight(): number {
        return this.boolDisplayPwmAxis ? 35 : 15
    }

    @Watch('selectedLegends')
    selectedLegendsChanged(newVal: Record<string, boolean>): void {
        if (this.chart?.isDisposed() === true) return

        this.chart?.setOption({ legend: { selected: newVal } })
    }

    @Watch('source')
    sourceChanged(newVal: PrinterTempHistoryStateSourceEntry[]): void {
        // skip while the chart isn't ready, is off screen or hovered
        if (!this.chart || !this.isVisible || this.hoverChart) return

        this.chart?.setOption({ dataset: { source: newVal } })

        const limitDate = new Date(Date.now() - this.maxHistory * 1000)
        const newSource = newVal.filter((entry) => entry.date >= limitDate)

        // reset tempHistory if working sources are smaller than 80%
        if (newVal.length > 0 && newSource.length < this.maxHistory * 0.8) {
            this.$socket.emit(
                'server.temperature_store',
                { include_monitors: true },
                { action: 'printer/tempHistory/init' }
            )
        }
    }

    beforeDestroy(): void {
        if (typeof window === 'undefined') return
        this.chart?.dispose()
    }

    visibilityChanged(isVisible: boolean): void {
        this.isVisible = isVisible
    }

    // tooltip pinned to the right while hovering the left half, and vice versa
    tooltipPosition: TooltipPositionCallback = (point, _params, _el, _rect, size) => {
        const position: TempChartTooltipPosition = { top: 60 }
        const side: 'left' | 'right' = point[0] < size.viewSize[0] / 2 ? 'right' : 'left'
        position[side] = 5

        return position
    }

    tooltipFormatter(params: TopLevelFormatterParams): string {
        const entries = Array.isArray(params) ? params : [params]
        if (!entries.length) return ''

        let outputTime = ''
        const axisPayload = entries[0] as { axisValue?: string | number; axisValueLabel?: string }
        if (typeof axisPayload.axisValue === 'number') outputTime = this.formatTime(axisPayload.axisValue)
        else if (typeof axisPayload.axisValue === 'string') {
            const parsedAxisDate = Date.parse(axisPayload.axisValue)
            outputTime = Number.isNaN(parsedAxisDate) ? axisPayload.axisValue : this.formatTime(parsedAxisDate)
        } else if (typeof axisPayload.axisValueLabel === 'string') outputTime = axisPayload.axisValueLabel

        const t = this.tokens
        let outputRows = ''
        for (const entry of entries) {
            if (
                typeof entry.seriesName !== 'string' ||
                typeof entry.marker !== 'string' ||
                typeof entry.value !== 'object' ||
                entry.value === null ||
                !entry.seriesName.endsWith('-temperature')
            )
                continue

            const value = entry.value as Record<string, number | null>
            const baseSeriesName = entry.seriesName.substring(0, entry.seriesName.lastIndexOf('-'))
            let displayName = baseSeriesName
            if (displayName.indexOf(' ') !== -1) displayName = displayName.substring(displayName.indexOf(' ') + 1)

            let reading = ''
            const seriesNameTemperature = `${baseSeriesName}-temperature`
            const seriesNameTarget = `${baseSeriesName}-target`
            if (seriesNameTemperature in value) {
                const temperatureValue = value[seriesNameTemperature]
                reading += temperatureValue !== null ? temperatureValue.toFixed(1) : '--'
            }
            if (seriesNameTarget in value) {
                const targetValue = value[seriesNameTarget]
                reading += ' / ' + (targetValue !== null ? targetValue.toFixed(1) : '--')
            }
            reading += '°C'
            datasetTypesInPercents.forEach((attrKey) => {
                const seriesName = `${baseSeriesName}-${attrKey}`
                if (!(seriesName in value) || value[seriesName] === null) return
                reading += ` [ ${((value[seriesName] ?? 0) * 100).toFixed(0)}% ]`
            })

            outputRows +=
                '<div style="display:flex;align-items:center;gap:16px;line-height:1.7">' +
                `<span style="display:flex;align-items:center;gap:6px;color:${t.text}">${entry.marker}${convertName(displayName)}</span>` +
                `<span style="margin-left:auto;font-weight:600;font-variant-numeric:tabular-nums">${reading}</span>` +
                '</div>'
        }

        if (!outputRows) return ''

        const header =
            `<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;padding-bottom:6px;` +
            `border-bottom:1px solid ${t.line};color:${t.text}">` +
            iconSvg(Clock as unknown as [string, Record<string, string | number>][], 12) +
            `<span style="font-weight:600;color:${t.textStrong}">${outputTime}</span>` +
            '</div>'

        return header + outputRows
    }
}
</script>

<style scoped>
.temp-chart :deep(.echarts-tooltip) {
    min-width: 200px;
}
</style>
