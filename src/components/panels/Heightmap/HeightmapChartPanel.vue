<template>
    <ss-panel card-class="heightmap-map-panel" :title="$t('Heightmap.Heightmap')" :icon="icons.Grid3x3">
        <template #buttons-title>
            <!-- phones have no room for the name beside the buttons; the current mesh card below shows it -->
            <ss-badge v-if="is_active && !isMobile" class="hmc__badge">{{ name }}</ss-badge>
            <ss-badge v-else-if="!is_active" tone="warning" dot>{{ $t('Ss.Heightmap.NoMesh') }}</ss-badge>
        </template>
        <template #buttons>
            <ss-button
                size="sm"
                variant="ghost"
                icon-only
                :icon="icons.House"
                :label="$t('Heightmap.TitleHomeAll')"
                :class="homedAxes.includes('xyz') ? 'hmc__homed' : 'hmc__unhomed'"
                :disabled="printerIsPrinting"
                :loading="loadings.includes('homeAll')"
                @click="homePrinter" />
            <ss-button
                v-if="is_active"
                size="sm"
                variant="ghost"
                :icon="icons.Eraser"
                :icon-only="isMobile"
                :label="$t('Heightmap.Clear')"
                :title="$t('Heightmap.TitleClear')"
                :loading="loadings.includes('bedMeshClear')"
                @click="clearBedMesh">
                {{ $t('Heightmap.Clear') }}
            </ss-button>
            <ss-button
                size="sm"
                variant="primary"
                :icon="icons.ScanLine"
                :title="$t('Heightmap.TitleCalibrate')"
                :disabled="printerIsPrinting"
                :loading="loadings.includes('bedMeshCalibrate')"
                @click="calibrateDialog = true">
                {{ $t('Heightmap.Calibrate') }}
            </ss-button>
        </template>

        <div v-if="!is_active" class="hmc__empty">
            <ss-icon :icon="icons.Grid3x3" :size="28" />
            <p>{{ $t('Heightmap.NoBedMeshHasBeenLoadedYet') }}</p>
        </div>
        <template v-else>
            <div class="hmc__opts" role="group" :aria-label="$t('Ss.Heightmap.ViewOptions')">
                <label v-for="opt in options" :key="opt.key" class="hmc__opt">
                    <ss-toggle :value="opt.value" :label="opt.label" @input="opt.set" />
                    <span>{{ opt.label }}</span>
                </label>
            </div>
            <div ref="viz" class="hmc__viz">
                <heightmap-chart
                    :show-probed="showProbed"
                    :show-mesh="showMesh"
                    :show-flat="showFlat"
                    :wireframe="wireframe"
                    :scale-gradient="scaleGradient"
                    :scale-z-max="scaleZMax"
                    :height="chartHeight" />
            </div>
            <div class="hmc__scale">
                <span class="hmc__scale-label">{{ $t('Heightmap.ScaleZMax') }}</span>
                <ss-slider
                    class="hmc__slider"
                    :value="zDraft"
                    :min="heightmapRangeLimit[0]"
                    :max="heightmapRangeLimit[1]"
                    :step="0.1"
                    :label="$t('Heightmap.ScaleZMax')"
                    @input="zDraft = $event"
                    @change="scaleZMax = $event" />
                <span class="hmc__scale-value">± {{ zDraft.toFixed(1) }} mm</span>
            </div>
        </template>
        <heightmap-calibrate-mesh-dialog v-model="calibrateDialog" />
    </ss-panel>
</template>

<script lang="ts">
/**
 * The bed mesh panel (Mainsail HeightmapChartPanel): home all, clear and
 * calibrate in the header, the 3D mesh with probed / mesh / flat reference /
 * wireframe / scale gradient toggles, and the Z scale. Same commands,
 * loading keys and view.heightmap settings as upstream. The Z scale saves
 * its setting when the slider is released (upstream wrote it on every step
 * of the drag).
 */
import { Component, Mixins, Watch } from 'vue-property-decorator'
import { Eraser, Grid3x3, House, ScanLine } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import BedmeshMixin from '@/components/mixins/bedmesh'
import HeightmapChart from '@/components/charts/HeightmapChart.vue'
import HeightmapCalibrateMeshDialog from '@/components/dialogs/HeightmapCalibrateMeshDialog.vue'
import SsBadge from '@/components/ss/SsBadge.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import SsSlider from '@/components/ss/SsSlider.vue'
import SsToggle from '@/components/ss/SsToggle.vue'

@Component({
    components: {
        HeightmapCalibrateMeshDialog,
        HeightmapChart,
        SsBadge,
        SsButton,
        SsIcon,
        SsPanel,
        SsSlider,
        SsToggle,
    },
})
export default class HeightmapChartPanel extends Mixins(BaseMixin, ControlMixin, BedmeshMixin) {
    icons = { Eraser, Grid3x3, House, ScanLine }

    calibrateDialog = false
    zDraft = 0.5
    chartHeight = 520

    get showProbed(): boolean {
        return this.$store.state.gui.view.heightmap.probed ?? true
    }

    set showProbed(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.heightmap.probed', value: newVal })
    }

    get showMesh(): boolean {
        return this.$store.state.gui.view.heightmap.mesh ?? true
    }

    set showMesh(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.heightmap.mesh', value: newVal })
    }

    get showFlat(): boolean {
        return this.$store.state.gui.view.heightmap.flat ?? true
    }

    set showFlat(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.heightmap.flat', value: newVal })
    }

    get wireframe(): boolean {
        return this.$store.state.gui.view.heightmap.wireframe ?? true
    }

    set wireframe(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.heightmap.wireframe', value: newVal })
    }

    get scaleGradient(): boolean {
        return this.$store.state.gui.view.heightmap.scaleGradient ?? false
    }

    set scaleGradient(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.heightmap.scaleGradient', value: newVal })
    }

    get scaleZMax(): number {
        return this.$store.state.gui.view.heightmap.scaleZMax ?? 0.5
    }

    set scaleZMax(newVal: number) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.heightmap.scaleZMax', value: newVal })
    }

    get options(): { key: string; label: string; value: boolean; set: (v: boolean) => void }[] {
        return [
            {
                key: 'probed',
                label: this.$t('Heightmap.Probed').toString(),
                value: this.showProbed,
                set: (v) => (this.showProbed = v),
            },
            {
                key: 'mesh',
                label: this.$t('Heightmap.Mesh').toString(),
                value: this.showMesh,
                set: (v) => (this.showMesh = v),
            },
            {
                key: 'flat',
                label: this.$t('Ss.Heightmap.FlatReference').toString(),
                value: this.showFlat,
                set: (v) => (this.showFlat = v),
            },
            {
                key: 'wireframe',
                label: this.$t('Heightmap.Wireframe').toString(),
                value: this.wireframe,
                set: (v) => (this.wireframe = v),
            },
            {
                key: 'scaleGradient',
                label: this.$t('Heightmap.ScaleGradient').toString(),
                value: this.scaleGradient,
                set: (v) => (this.scaleGradient = v),
            },
        ]
    }

    get heightmapRangeLimit(): number[] {
        const minRange = Math.round(Math.max(Math.abs(this.min), Math.abs(this.max)) * 10) / 10
        const maxRange = Math.max(minRange, 1)

        return [minRange, maxRange]
    }

    @Watch('scaleZMax', { immediate: true })
    onScaleZMax(newVal: number): void {
        this.zDraft = newVal
    }

    mounted(): void {
        this.updateChartHeight()
        window.addEventListener('resize', this.updateChartHeight)
    }

    beforeDestroy(): void {
        window.removeEventListener('resize', this.updateChartHeight)
    }

    /**
     * Like the prototype: about half the window tall, between 320 and 600 px.
     * Phones go by the width: the window's height changes whenever the browser
     * bar slides away, and a chart taller than wide cuts off its axis labels.
     */
    updateChartHeight(): void {
        let height = window.innerHeight * 0.58
        if (this.isMobile) height = Math.min(height, (document.documentElement.clientWidth - 56) * 1.1)
        this.chartHeight = Math.round(Math.min(600, Math.max(320, height)))
    }

    homePrinter(): void {
        const gcode = 'G28'
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, { loading: 'homeAll' })
    }

    clearBedMesh(): void {
        const gcode = 'BED_MESH_CLEAR'
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, { loading: 'bedMeshClear' })
    }
}
</script>

<style scoped>
.hmc__badge {
    flex: 0 1 auto;
    min-width: 0;
    max-width: 26ch;
}
.hmc__homed :deep(.ss-icon) {
    color: var(--ss-accent-text);
}
.hmc__unhomed :deep(.ss-icon) {
    color: var(--ss-warning-text);
}
.hmc__empty {
    display: grid;
    justify-items: center;
    gap: 10px;
    padding: 36px 18px 42px;
    color: var(--ss-icon-faint);
    font: 13px var(--ss-font);
}
.hmc__empty p {
    margin: 0;
    color: var(--ss-text-faint);
}
.hmc__opts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 18px;
    padding: 2px 16px 12px;
}
.hmc__opt {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 28px;
    color: var(--ss-text);
    font: 12.5px var(--ss-font);
    cursor: pointer;
    user-select: none;
}
.hmc__viz {
    position: relative;
    margin: 0 16px;
    overflow: hidden;
    border-radius: var(--ss-r-lg);
    background: radial-gradient(90% 80% at 50% 30%, #18181c, var(--ss-well));
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
}
.hmc__scale {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    padding: 14px 16px 16px;
    font-family: var(--ss-font);
}
.hmc__scale-label {
    color: var(--ss-text);
    font-size: 12.5px;
}
.hmc__scale-value {
    min-width: 7ch;
    color: var(--ss-text-strong);
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    text-align: right;
}
@media (max-width: 599px) {
    .hmc__scale {
        grid-template-columns: minmax(0, 1fr) auto;
    }
    .hmc__scale-label {
        grid-column: 1 / -1;
    }
}
</style>
