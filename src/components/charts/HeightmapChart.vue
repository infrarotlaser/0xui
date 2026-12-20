<template>
    <e-chart
        ref="heightmap"
        :option="chartOptions"
        :init-options="{ renderer: 'canvas' }"
        :autoresize="true"
        class="hm-chart"
        :style="{ height: `${height}px` }" />
</template>

<script lang="ts">
/**
 * The 3D bed mesh (Mainsail HeightmapChart, ECharts GL surfaces): probed
 * points, the interpolated mesh and a flat reference plane from the
 * [bed_mesh] config. The flat plane is its own transparent surface at Z 0,
 * so it never changes the scan. Same legend, visual map, Z scale, axis
 * ranges and default orientation as upstream; colors and font come from the
 * stageshow tokens instead of the Vuetify theme.
 */
import { Component, Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { VisualMapComponent } from 'echarts/components'
import { Grid3DComponent } from 'echarts-gl/components'
import { SurfaceChart } from 'echarts-gl/charts'
import type { ECharts } from 'echarts/core'
import type { CallbackDataParams } from 'echarts/types/dist/shared.d'
import type { EChartRef } from '@/types/echarts'
import BaseMixin from '@/components/mixins/base'
import BedmeshMixin from '@/components/mixins/bedmesh'
import { matrixToPoints, stepSize } from '@/components/panels/Heightmap/heightmapHelpers'

use([CanvasRenderer, VisualMapComponent, Grid3DComponent, SurfaceChart])

interface HeightmapSerie {
    type: string
    name: string
    data: number[][]
    dataShape?: number[]
    shading?: string
    itemStyle?: {
        opacity?: number
        color?: number[] | string
    }
    wireframe: {
        show: boolean
        lineStyle?: { color: string; width: number; opacity: number }
    }
}

type HeightmapTooltipData = CallbackDataParams & {
    seriesName: string
    encode: Record<string, number[]>
    data: number[]
}

interface ChartTokens {
    text: string
    textFaint: string
    textStrong: string
    line: string
    tooltipBg: string
    flat: string
    font: string
}

const FALLBACK: ChartTokens = {
    text: '#9d9da1',
    textFaint: '#6c6c70',
    textStrong: '#ececee',
    line: 'rgba(255, 255, 255, 0.08)',
    tooltipBg: '#2a2a2f',
    flat: '#b8b8bf',
    font: 'Inter, system-ui, sans-serif',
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
        tooltipBg: get('--ss-raised-2', FALLBACK.tooltipBg),
        flat: get('--ss-heat-chamber', FALLBACK.flat),
        font: get('--ss-font', FALLBACK.font),
    }
}

@Component
export default class HeightmapChart extends Mixins(BaseMixin, BedmeshMixin) {
    @Prop({ type: Boolean, default: false }) declare readonly showProbed: boolean
    @Prop({ type: Boolean, default: false }) declare readonly showMesh: boolean
    @Prop({ type: Boolean, default: false }) declare readonly showFlat: boolean
    @Prop({ type: Boolean, default: false }) declare readonly wireframe: boolean
    @Prop({ type: Boolean, default: false }) declare readonly scaleGradient: boolean
    @Prop({ type: Number, default: 1 }) declare readonly scaleZMax: number
    @Prop({ type: Number, default: 600 }) declare readonly height: number

    @Ref('heightmap') readonly heightmap!: EChartRef | undefined

    tokens: ChartTokens = readTokens()
    appliedScaleZMax = 1

    get chart(): ECharts | null {
        return this.heightmap?.chart ?? null
    }

    get hasMesh(): boolean {
        return (this.bed_mesh?.probed_matrix?.[0]?.length ?? 0) > 0
    }

    get chartOptions() {
        const t = this.tokens
        const axisName = { color: t.text, fontFamily: t.font }
        return {
            textStyle: { fontFamily: t.font },
            tooltip: {
                backgroundColor: t.tooltipBg,
                borderWidth: 0,
                extraCssText: 'border-radius: 10px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);',
                textStyle: { color: t.textStrong, fontSize: 12, fontFamily: t.font },
                padding: [10, 12],
                formatter: this.tooltipFormatter,
            },
            darkMode: true,
            animation: false,
            legend: {
                show: false,
                selected: this.selected,
            },
            visualMap: {
                show: true,
                min: this.visualMapRange[0],
                max: this.visualMapRange[1],
                calculable: true,
                dimension: 2,
                inRange: { color: this.colorMap },
                seriesIndex: this.visualMapSeriesIndex,
                right: this.isMobile ? 6 : 14,
                top: 16,
                bottom: 16,
                itemWidth: this.isMobile ? 8 : 12,
                itemHeight: Math.max(120, this.height - 70),
                precision: 3,
                textStyle: { color: t.text, fontSize: 11, fontFamily: t.font },
            },
            xAxis3D: {
                type: 'value',
                nameTextStyle: axisName,
                min: this.rangeX[0],
                max: this.rangeX[1],
                minInterval: 1,
            },
            yAxis3D: {
                type: 'value',
                nameTextStyle: axisName,
                min: this.rangeY[0],
                max: this.rangeY[1],
            },
            zAxis3D: {
                type: 'value',
                min: this.appliedScaleZMax * -1,
                max: this.appliedScaleZMax,
                nameTextStyle: axisName,
                axisPointer: {
                    label: {
                        formatter: (value: string | number) => {
                            const val = typeof value === 'string' ? parseFloat(value) : value
                            return val.toFixed(2)
                        },
                    },
                },
            },
            grid3D: {
                // phones: keep the axis labels out from under the color scale
                right: this.isMobile ? 44 : 0,
                axisLabel: { textStyle: { color: t.textFaint, fontFamily: t.font } },
                axisLine: { lineStyle: { color: t.line } },
                axisTick: { lineStyle: { color: t.line } },
                splitLine: { lineStyle: { color: t.line } },
                axisPointer: {
                    lineStyle: { color: t.textStrong },
                    label: { textStyle: { color: t.textStrong, fontFamily: t.font } },
                },
                boxWidth: 100 * this.scaleX,
                boxDepth: 100 * this.scaleY,
                viewControl: {
                    // a little further back than upstream (200) so the near axis labels stay inside the chart
                    // (phones further still, their chart is about as wide as it is tall)
                    distance: this.isMobile ? 265 : 220,
                    // ECharts' defaults (1) need several drags to turn the mesh around
                    rotateSensitivity: 2.5,
                    zoomSensitivity: 1.5,
                    panSensitivity: 1.5,
                    ...this.defaultOrientation,
                },
            },
            series: this.series,
        }
    }

    get selected(): Record<'probed' | 'mesh' | 'flat', boolean> {
        return {
            probed: this.showProbed,
            mesh: this.showMesh,
            flat: this.showFlat,
        }
    }

    get series(): HeightmapSerie[] {
        if (!this.hasMesh) return []
        return [this.seriesProbed, this.seriesMesh, this.seriesFlat]
    }

    get seriesProbed(): HeightmapSerie {
        const matrix: number[][] = this.bed_mesh.probed_matrix ?? []
        return {
            type: 'surface',
            name: 'probed',
            data: matrixToPoints(matrix, this.mesh_min, this.mesh_max),
            dataShape: [matrix.length, matrix[0]?.length ?? 0],
            itemStyle: { opacity: 1 },
            wireframe: { show: this.wireframe },
        }
    }

    get seriesMesh(): HeightmapSerie {
        const matrix: number[][] = this.bed_mesh.mesh_matrix ?? []
        return {
            type: 'surface',
            name: 'mesh',
            data: matrixToPoints(matrix, this.mesh_min, this.mesh_max),
            dataShape: [matrix.length, matrix[0]?.length ?? 0],
            itemStyle: { opacity: 1 },
            wireframe: { show: this.wireframe },
        }
    }

    /** The configured mesh area at Z 0, drawn see-through as a reference. */
    get seriesFlat(): HeightmapSerie {
        const serie: HeightmapSerie = {
            type: 'surface',
            name: 'flat',
            data: [],
            shading: 'color',
            itemStyle: { color: this.tokens.flat, opacity: 0.22 },
            wireframe: {
                show: this.wireframe,
                lineStyle: { color: this.tokens.flat, width: 1, opacity: 0.35 },
            },
        }

        const config = this.$store.state.printer.configfile?.settings?.bed_mesh
        if (!config) return serie

        let probeCount: number[] = [1, 1]
        if (config.probe_count && typeof config.probe_count === 'string') {
            probeCount = config.probe_count.split(',').map((v: string) => parseInt(v, 10))
        } else if (config.probe_count) {
            probeCount = config.probe_count.length < 2 ? [config.probe_count, config.probe_count] : config.probe_count
        } else if (config.round_probe_count) {
            probeCount = [config.round_probe_count, config.round_probe_count]
        }
        if (probeCount.length < 2) probeCount = [probeCount[0], probeCount[0]]

        let meshMin = config.mesh_min ?? [0, 0]
        let meshMax = config.mesh_max ?? [200, 200]
        if ('mesh_radius' in config) {
            // delta: the radius around 0/0
            meshMin = [config.mesh_radius * -1, config.mesh_radius * -1]
            meshMax = [config.mesh_radius, config.mesh_radius]
        }

        const xCount = Number(probeCount[0])
        const yCount = Number(probeCount[1])
        const xMin = parseFloat(meshMin[0])
        const xMax = parseFloat(meshMax[0])
        const yMin = parseFloat(meshMin[1])
        const yMax = parseFloat(meshMax[1])
        const xStep = stepSize(xMin, xMax, xCount)
        const yStep = stepSize(yMin, yMax, yCount)

        const data: number[][] = []
        for (let y = 0; y < yCount; y++) {
            for (let x = 0; x < xCount; x++) data.push([xMin + xStep * x, yMin + yStep * y, 0])
        }

        serie.data = data
        serie.dataShape = [yCount, xCount]
        return serie
    }

    get colorMap(): string[] {
        return this.$store.getters['gui/heightmap/getActiveColorSchemeList']
    }

    get visualMapSeriesIndex(): number[] {
        if (this.showProbed) return [0]
        if (this.showMesh) return [1]
        return []
    }

    get visualMapRange(): number[] {
        if (!this.scaleGradient) return [-0.1, 0.1]
        return this.heightmapLimit
    }

    get heightmapLimit(): number[] {
        const points: number[] = []
        if (this.showProbed) for (const row of this.bed_mesh.probed_matrix ?? []) points.push(...row)
        if (this.showMesh) for (const row of this.bed_mesh.mesh_matrix ?? []) points.push(...row)
        return [Math.min(0, ...points), Math.max(0, ...points)]
    }

    /** Upstream read axis_minimum[0] without a fallback (a crash before the toolhead is known). */
    get rangeX(): number[] {
        const axisMinimum = this.$store.state.printer.toolhead?.axis_minimum ?? [0, 0]
        const axisMaximum = this.$store.state.printer.toolhead?.axis_maximum ?? [0, 0]
        return [axisMinimum[0] ?? 0, axisMaximum[0] ?? 0]
    }

    get rangeY(): number[] {
        const axisMinimum = this.$store.state.printer.toolhead?.axis_minimum ?? [0, 0]
        const axisMaximum = this.$store.state.printer.toolhead?.axis_maximum ?? [0, 0]
        return [axisMinimum[1] ?? 0, axisMaximum[1] ?? 0]
    }

    get minRangeXY(): number {
        return Math.min(this.rangeX[1] - this.rangeX[0], this.rangeY[1] - this.rangeY[0])
    }

    get scaleX(): number {
        if (this.minRangeXY === 0) return 1
        return (this.rangeX[1] - this.rangeX[0]) / this.minRangeXY
    }

    get scaleY(): number {
        if (this.minRangeXY === 0) return 1
        return (this.rangeY[1] - this.rangeY[0]) / this.minRangeXY
    }

    get defaultOrientation(): { alpha: number; beta: number } {
        const orientation = this.$store.state.gui.heightmap.defaultOrientation ?? 'rightFront'
        switch (orientation) {
            case 'leftFront':
                return { alpha: 25, beta: -40 }
            case 'front':
                return { alpha: 25, beta: 0 }
            case 'top':
                return { alpha: 90, beta: 0 }
            default:
                return { alpha: 25, beta: 40 }
        }
    }

    @Watch('scaleZMax')
    scaleZMaxChanged(newVal: number): void {
        this.appliedScaleZMax = newVal
        this.chart?.setOption({ zAxis3D: { min: newVal * -1, max: newVal } })
    }

    created(): void {
        this.appliedScaleZMax = this.scaleZMax
    }

    beforeDestroy(): void {
        if (typeof window === 'undefined') return
        this.chart?.dispose()
    }

    tooltipFormatter(data: HeightmapTooltipData): string {
        const output: string[] = [`<b>${data.seriesName}</b>`]
        Object.keys(data.encode)
            .sort()
            .forEach((axisName: string) => {
                const value = data.data[data.encode[axisName][0]].toFixed(axisName === 'z' ? 3 : 1)
                output.push(`<b>${axisName.toUpperCase()}</b>: ${value} mm`)
            })
        return output.join('<br />')
    }
}
</script>

<style scoped>
.hm-chart {
    width: 100%;
    overflow: hidden;
}
</style>
