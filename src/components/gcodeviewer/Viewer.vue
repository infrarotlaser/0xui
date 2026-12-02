<template>
    <div class="gcv">
        <ss-panel
            :title="panelTitle"
            card-class="gcode-viewer-panel"
            :margin-bottom="false"
            :menu-items="settingsItems">
            <template #buttons>
                <ss-button
                    v-show="reloadRequired"
                    size="sm"
                    variant="primary"
                    :icon="icons.RotateCw"
                    @click="reloadViewer">
                    <span class="gcv__reload-text">{{ $t('GCodeViewer.ReloadRequired') }}</span>
                </ss-button>
                <ss-button
                    variant="ghost"
                    icon-only
                    :icon="icons.ScanEye"
                    :label="$t('Ss.Viewer.ResetCamera')"
                    @click="resetCamera" />
            </template>
            <div class="gcv__body">
                <div class="gcv__stage" :class="{ withScrubber: showScrubber, 'gcv__stage--code': showGCode }">
                    <div ref="viewerCanvasContainer" class="gcv__canvas"></div>
                    <div v-show="showGCode" class="gcv__code">
                        <div class="viewer">
                            <CodeStream
                                ref="gcodestream"
                                :shown="showGCode"
                                :currentline.sync="scrubPosition"
                                :document="fileData"
                                :is-simulating="!printerIsPrinting" />
                        </div>
                    </div>
                </div>

                <div v-show="showScrubber" class="gcv__scrubber">
                    <div class="gcv__track">
                        <ss-slider
                            v-model="scrubPosition"
                            :animated="false"
                            :min="0"
                            :max="scrubFileSize || 1"
                            :step="1"
                            :label="$t('Ss.Viewer.FilePosition')"
                            @input="scrubPlaying = false" />
                        <span class="gcv__pos">{{ scrubPosition }} / {{ scrubFileSize }}</span>
                    </div>
                    <div class="gcv__transport">
                        <ss-button
                            variant="primary"
                            icon-only
                            :icon="scrubPlaying ? icons.Pause : icons.Play"
                            :label="scrubPlaying ? $t('Ss.Viewer.Pause') : $t('Ss.Viewer.Play')"
                            @click="scrubPlaying = !scrubPlaying" />
                        <ss-button
                            icon-only
                            :icon="icons.FastForward"
                            :label="$t('Ss.Viewer.ToEnd')"
                            @click="fastForward" />
                        <ss-segmented
                            v-model="scrubSpeed"
                            :options="speedOptions"
                            :label="$t('Ss.Viewer.PlaybackSpeed')" />
                    </div>
                </div>

                <div class="gcv__controls">
                    <div class="gcv__load">
                        <template v-if="loadedFile === null">
                            <ss-button
                                v-if="sdCardFilePath !== '' && sdCardFilePath !== loadedFile"
                                variant="primary"
                                :icon="icons.FileDown"
                                @click="loadCurrentFile">
                                {{ $t('GCodeViewer.LoadCurrentFile') }}
                            </ss-button>
                            <ss-button :icon="icons.FolderOpen" @click="chooseFile">
                                {{ $t('GCodeViewer.LoadLocal') }}
                            </ss-button>
                        </template>
                        <template v-else>
                            <div v-if="showTrackingButton" class="gcv__tracking">
                                <span>{{ $t('GCodeViewer.Tracking') }}</span>
                                <ss-toggle v-model="tracking" :label="$t('GCodeViewer.Tracking').toString()" />
                            </div>
                            <ss-button :icon="icons.Eraser" @click="clearLoadedFile">
                                {{ $t('GCodeViewer.ClearLoadedFile') }}
                            </ss-button>
                        </template>
                    </div>
                    <ss-select
                        v-model="colorMode"
                        class="gcv__select"
                        :items="colorModes"
                        :label="$t('GCodeViewer.ColorMode')" />
                    <ss-select
                        v-model="renderQuality"
                        class="gcv__select"
                        :items="renderQualities"
                        item-text="label"
                        :label="$t('GCodeViewer.RenderQuality')" />
                </div>
                <input
                    ref="fileInput"
                    :accept="'.g,.gcode,.gc,.gco,.nc,.ngc,.tap'"
                    hidden
                    multiple
                    type="file"
                    @change="fileSelected" />
            </div>
        </ss-panel>

        <progress-toast
            :open="loading"
            :title="`${$t('GCodeViewer.Rendering')} – ${loadingPercent}%`"
            :subtitle="loadedFile || ''"
            :icon="icons.Box"
            :percent="loadingPercent"
            cancellable
            @cancel="cancelRendering()" />
        <progress-toast
            :open="downloadSnackbar.status"
            :title="downloadTitle"
            :subtitle="downloadSnackbar.filename"
            :icon="icons.Download"
            :percent="downloadSnackbar.total > 0 ? downloadSnackbar.percent : null"
            busy
            cancellable
            @cancel="cancelDownload" />
        <ss-confirm-dialog
            v-model="excludeObject.bool"
            :title="$t('Panels.StatusPanel.ExcludeObject.ExcludeObjectHeadline')"
            :text="$t('Panels.StatusPanel.ExcludeObject.ExcludeObjectText', { name: excludeObject.name })"
            :action-label="$t('Panels.StatusPanel.ExcludeObject.ExcludeObject')"
            :action-icon="icons.SquareX"
            @action="cancelObject" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import BaseMixin from '../mixins/base'
import GCodeViewer from '@sindarius/gcodeviewer'
import axios, { AxiosProgressEvent, CancelTokenSource } from 'axios'
import { escapePath, formatFilesize } from '@/plugins/helpers'
import ProgressToast from '@/components/gcodeviewer/ProgressToast.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import SsSegmented from '@/components/ss/SsSegmented.vue'
import SsSelect from '@/components/ss/SsSelect.vue'
import SsSlider from '@/components/ss/SsSlider.vue'
import SsToggle from '@/components/ss/SsToggle.vue'
import CodeStream from '@/components/gcodeviewer/CodeStream.vue'
import type { GCodeViewerInstance } from '@/store/gcodeviewer/types'
import {
    Box,
    Download,
    Eraser,
    FastForward,
    FileDown,
    FolderOpen,
    Pause,
    Play,
    RotateCw,
    ScanEye,
    SquareX,
} from 'lucide'
import { Debounce } from 'vue-debounce-decorator'
import { prefersReducedMotion } from '@/plugins/stageshow'

interface downloadSnackbar {
    status: boolean
    filename: string
    percent: number
    speed: number
    total: number
    cancelTokenSource: CancelTokenSource | null
}

interface PrintableObject {
    name: string
    polygon: [number, number][]
}

interface ViewerObjectMetadata {
    cancelled?: boolean
    name?: string
}

let viewer: GCodeViewerInstance | null = null
/**
 * G-code viewer (Mainsail Viewer): the @sindarius/gcodeviewer canvas with the
 * file loader (current print or local file), live tracking, the scrubber
 * with play / fast-forward / speed, color mode, render quality and the
 * render options (now in the panel menu), the G-code stream beside it, and
 * object exclusion from the 3D view. Canvas, viewer and loaded file survive
 * route changes through the gcodeviewer store, as upstream.
 */
@Component({
    components: {
        CodeStream,
        ProgressToast,
        SsButton,
        SsConfirmDialog,
        SsPanel,
        SsSegmented,
        SsSelect,
        SsSlider,
        SsToggle,
    },
})
export default class Viewer extends Mixins(BaseMixin) {
    icons = { Box, Download, Eraser, FastForward, FileDown, FolderOpen, Pause, Play, RotateCw, ScanEye, SquareX }

    formatFilesize = formatFilesize

    isBusy = false
    loading = false
    loadingPercent = 0

    tracking = false
    loadedFile: string | null = null

    reloadRequired = false
    fileSize = 0
    /** The quality value (2-6), High by default; upstream mixed the option object and its value. */
    renderQuality = 4

    scrubPosition = 0
    scrubPlaying = false
    scrubSpeed = 1
    scrubFileSize = 0

    /** Live tracking: the nozzle glides between position reports instead of jumping to each one. */
    liveShown: number[] | null = null
    liveFrom: number[] = [0, 0, 0]
    liveTo: number[] = [0, 0, 0]
    liveStart = 0
    liveDuration = 250
    liveLastSample = 0
    liveFrame: number | null = null

    downloadSnackbar: downloadSnackbar = {
        status: false,
        filename: '',
        percent: 0,
        speed: 0,
        total: 0,
        cancelTokenSource: null,
    }

    excludeObject = {
        bool: false,
        name: '',
    }

    fileData: string = ''

    resizeObserver: ResizeObserver | null = null

    @Prop({ type: String, default: '', required: false }) declare filename: string
    @Ref('fileInput') declare fileInput: HTMLInputElement
    @Ref('viewerCanvasContainer') declare viewerCanvasContainer: HTMLElement

    get renderQualities(): { label: string; value: number }[] {
        return [
            { label: this.$t('GCodeViewer.Low').toString(), value: 2 },
            { label: this.$t('GCodeViewer.Medium').toString(), value: 3 },
            { label: this.$t('GCodeViewer.High').toString(), value: 4 },
            { label: this.$t('GCodeViewer.Ultra').toString(), value: 5 },
            { label: this.$t('GCodeViewer.Max').toString(), value: 6 },
        ]
    }

    get speedOptions(): { value: number; label: string }[] {
        // 1x is real time: the nozzle moves at the feed rates in the file
        return [1, 2, 5, 10, 25, 100].map((value) => ({ value, label: `${value}x` }))
    }

    get downloadTitle(): string {
        const base = this.$t('GCodeViewer.Downloading').toString()
        if (this.downloadSnackbar.total <= 0) return base
        return `${base} – ${Math.round(this.downloadSnackbar.percent)} % @ ${this.formatFilesize(
            Math.round(this.downloadSnackbar.speed)
        )}/s`
    }

    /** Upstream's settings menu (cog beside the selects), now the panel menu. */
    get settingsItems(): SsMenuItem[] {
        const t = (key: string) => this.$t(key).toString()
        const toggle = (label: string, value: boolean, set: (v: boolean) => void): SsMenuItem => ({
            label: t(label),
            selected: value,
            keepOpen: true,
            action: () => set(!value),
        })
        const items: SsMenuItem[] = [
            { header: true, label: t('Ss.Show') },
            toggle('GCodeViewer.ShowToolhead', this.showCursor, (v) => (this.showCursor = v)),
            toggle('GCodeViewer.ShowTravelMoves', this.showTravelMoves, (v) => (this.showTravelMoves = v)),
            toggle('GCodeViewer.ShowGCode', this.showGCode, (v) => (this.showGCode = v)),
        ]
        if (this.loadedFile === this.sdCardFilePath && this.printing_objects.length)
            items.push(
                toggle(
                    'GCodeViewer.ShowObjectSelection',
                    this.showObjectSelection,
                    (v) => (this.showObjectSelection = v)
                )
            )
        items.push(
            { divider: true },
            { header: true, label: t('Ss.Viewer.Rendering') },
            toggle('GCodeViewer.HDRendering', !!this.hdRendering, (v) => (this.hdRendering = v)),
            toggle('GCodeViewer.ForceLineRendering', !!this.forceLineRendering, (v) => (this.forceLineRendering = v)),
            toggle('GCodeViewer.Transparency', !!this.transparency, (v) => (this.transparency = v)),
            toggle('GCodeViewer.VoxelMode', !!this.voxelMode, (v) => (this.voxelMode = v)),
            toggle('GCodeViewer.SpecularLighting', !!this.specularLighting, (v) => (this.specularLighting = v)),
            toggle('GCodeViewer.CNCMode', !!this.cncMode, (v) => (this.cncMode = v))
        )
        return items
    }

    async mounted() {
        this.loadedFile = this.$store.state.gcodeviewer?.loadedFileBackup ?? null
        viewer = this.$store.state.gcodeviewer?.viewerBackup ?? null
        await this.init()

        if (this.loadedFile !== null && viewer) this.scrubFileSize = viewer.fileSize
        if (viewer) this.fileData = viewer.fileData

        this.resizeObserver = new ResizeObserver(() => this.handleResize())
        this.resizeObserver.observe(this.viewerCanvasContainer)
    }

    beforeDestroy() {
        if (viewer) {
            viewer.gcodeProcessor.loadingProgressCallback = null
            this.$store.dispatch('gcodeviewer/setLoadedFileBackup', this.loadedFile)
            this.$store.dispatch('gcodeviewer/setViewerBackup', viewer)
        }

        // the viewer outlives this page (kept as a backup), so its playback must not call back into it
        viewer?.stopSimulation()
        if (viewer) {
            viewer.simulationUpdatePosition = () => {}
            viewer.simulationStopped = () => {}
        }
        this.scrubPlaying = false
        if (this.liveFrame !== null) cancelAnimationFrame(this.liveFrame)
        this.liveFrame = null

        this.resizeObserver?.disconnect()
    }

    @Debounce(200)
    handleResize() {
        this.$nextTick(() => {
            viewer?.resize()
        })
    }

    get panelTitle() {
        let title = this.$t('GCodeViewer.Title').toString()

        if (this.loadedFile) title += `: ${this.loadedFile}`

        return title
    }

    get filePosition() {
        return this.printerIsPrinting ? this.$store.state.printer.virtual_sdcard.file_position : 0
    }

    get sdCardFilePath() {
        return this.$store.state.printer.print_stats?.filename ?? ''
    }

    get livePosition() {
        return this.$store.state.printer.motion_report?.live_position ?? [0, 0, 0, 0]
    }

    get gcodeOffset() {
        return this.$store.state.printer?.gcode_move?.homing_origin ?? [0, 0, 0]
    }

    get currentPosition() {
        return [
            this.livePosition[0] - this.gcodeOffset[0],
            this.livePosition[1] - this.gcodeOffset[1],
            this.livePosition[2] - this.gcodeOffset[2],
            this.livePosition[3],
        ]
    }

    get showTrackingButton() {
        return this.printerIsPrinting && this.sdCardFilePath === this.loadedFile
    }

    get printing_objects(): PrintableObject[] {
        return this.$store.state.printer?.exclude_object?.objects ?? []
    }

    @Watch('printing_objects')
    printing_objectsChanged() {
        this.refreshPrintingObjects()
    }

    get excluded_objects() {
        return this.$store.state.printer.exclude_object?.excluded_objects ?? []
    }

    @Watch('excluded_objects')
    excluded_objectsChanged() {
        this.refreshPrintingObjects()
    }

    get nozzle_diameter() {
        return this.$store.state.printer.configfile?.settings?.extruder?.nozzle_diameter ?? 0.4
    }

    async init() {
        let canvasElement = this.$store.state.gcodeviewer?.canvasBackup ?? null

        if (canvasElement === null) {
            canvasElement = document.createElement('canvas')
            canvasElement.className = 'viewer'
            this.viewerCanvasContainer.appendChild(canvasElement)
            await this.$store.dispatch('gcodeviewer/setCanvasBackup', canvasElement)
        } else {
            this.viewerCanvasContainer.appendChild(canvasElement)
            if (viewer?.gcodeProcessor) {
                viewer.gcodeProcessor.updateFilePosition(viewer?.fileSize)
            }
        }

        if (viewer === null) await this.viewerInit(canvasElement)

        this.registerProgressCallback()

        if (this.$route.query?.filename && this.loadedFile !== this.$route.query?.filename?.toString()) {
            //TODO: test without sleep
            await this.sleep(1000) //Give the store a chance to initialize before loading the file.
            await this.loadFile(this.$route.query.filename.toString())
        }
    }

    async viewerInit(element: HTMLCanvasElement) {
        viewer = new GCodeViewer(element)
        await viewer.init()
        viewer.setBackgroundColor(this.backgroundColor)
        viewer.bed.setBedColor(this.gridColor)
        viewer.setCursorVisiblity(this.showCursor)
        viewer.setZClipPlane(1000000, -1000000)
        viewer.axes.show(this.showAxes)
        viewer.bed.setDelta(this.kinematics.includes('delta'))

        if (this.bedMaxSize !== null) {
            viewer.bed.buildVolume.x.max = this.bedMaxSize[0]
            viewer.bed.buildVolume.y.max = this.bedMaxSize[1]
            viewer.bed.buildVolume.z.max = this.bedMaxSize[2]
        }

        if (this.bedMinSize !== null) {
            viewer.bed.buildVolume.x.min = this.bedMinSize[0]
            viewer.bed.buildVolume.y.min = this.bedMinSize[1]
            viewer.bed.buildVolume.z.min = this.bedMinSize[2]
        }

        viewer.gcodeProcessor.useHighQualityExtrusion(this.hdRendering)
        viewer.gcodeProcessor.updateForceWireMode(this.forceLineRendering || this.cncMode)
        viewer.gcodeProcessor.setAlpha(this.transparency)
        viewer.gcodeProcessor.setVoxelMode(this.voxelMode)
        viewer.gcodeProcessor.voxelWidth = this.voxelWidth
        viewer.gcodeProcessor.voxelHeight = this.voxelHeight
        viewer.gcodeProcessor.useSpecularColor(this.specularLighting)
        viewer.gcodeProcessor.setLiveTracking(false)
        viewer.gcodeProcessor.g1AsExtrusion = this.cncMode
        viewer.buildObjects.objectCallback = this.objectCallback

        this.loadToolColors(this.extruderColors)

        if (viewer.lastLoadFailed()) {
            this.renderQuality = 2
            viewer.updateRenderQuality(1)
            viewer.clearLoadFlag()
        }
    }

    registerProgressCallback() {
        if (viewer === null) return

        viewer.gcodeProcessor.loadingProgressCallback = (progress: number) => {
            this.loadingPercent = Math.ceil(progress * 100)
            this.loading = this.loadingPercent <= 99
        }
    }

    async cancelRendering() {
        if (viewer === null) return

        viewer.gcodeProcessor.cancelLoad = true
        await this.sleep(1000)
    }

    clearLoadedFile() {
        if (viewer === null) return

        this.scrubPlaying = false
        this.scrubFileSize = 0
        viewer.clearScene(true)
        this.loadedFile = null
        this.tracking = false
    }

    chooseFile() {
        if (this.isBusy) return

        this.fileInput.click()
    }

    finishLoad() {
        this.loading = false
        if (viewer === null) return

        viewer.setCursorVisiblity(this.showCursor)

        this.refreshPrintingObjects()
        this.scrubFileSize = viewer.fileSize

        viewer.gcodeProcessor.updateFilePosition(viewer.fileSize)
    }

    refreshPrintingObjects() {
        if (this.loadedFile !== this.sdCardFilePath || this.printing_objects.length === 0) return

        const objects: {
            cancelled: boolean
            name: string
            x: number[]
            y: number[]
        }[] = []
        this.printing_objects.forEach((object) => {
            const xValues = object.polygon.map((point) => point[0])
            const yValues = object.polygon.map((point) => point[1])

            objects.push({
                cancelled: this.excluded_objects.includes(object.name),
                name: object.name,
                x: [Math.min(...xValues), Math.max(...xValues)],
                y: [Math.min(...yValues), Math.max(...yValues)],
            })
        })

        viewer?.buildObjects.loadObjectBoundaries(objects)
        viewer?.buildObjects.showObjectSelection(this.showObjectSelection)
    }

    async fileSelected(e: Event) {
        const input = e.target as HTMLInputElement | null
        if (input === null || viewer === null) return

        const reader = new FileReader()
        reader.addEventListener('load', async (event: ProgressEvent<FileReader>) => {
            const blob = event.target?.result
            if (typeof blob === 'string') {
                this.fileSize = blob.length
                // Do something with result
                await viewer?.processFile(blob)
                this.fileData = viewer?.fileData ?? ''
            }
            this.finishLoad()
        })
        this.tracking = false

        const selectedFile = input.files?.[0]
        if (selectedFile) {
            this.loadedFile = selectedFile.name
            reader.readAsText(selectedFile)
        }
        input.value = ''
    }

    async loadFile(filename: string) {
        this.downloadSnackbar.status = true
        this.downloadSnackbar.speed = 0
        this.downloadSnackbar.filename = filename.startsWith('gcodes/') ? filename.slice(7) : filename
        const CancelToken = axios.CancelToken
        const cancelTokenSource = CancelToken.source()
        this.downloadSnackbar.cancelTokenSource = cancelTokenSource

        const text = await axios
            .get(this.apiUrl + '/server/files/' + escapePath(filename), {
                cancelToken: cancelTokenSource.token,
                responseType: 'blob',
                onDownloadProgress: (progressEvent: AxiosProgressEvent) => {
                    this.downloadSnackbar.percent = (progressEvent.progress ?? 0) * 100
                    this.downloadSnackbar.speed = progressEvent.rate ?? 0
                    this.downloadSnackbar.total = progressEvent.total ?? 0
                },
            })
            .then((res) => res.data.text())
            .catch((e) => {
                window.console.error(e.message)
            })
        this.downloadSnackbar.status = false
        // Upstream marked the file as loaded and processed undefined after a failed or cancelled download
        if (typeof text !== 'string') return
        this.loadedFile = this.downloadSnackbar.filename

        if (viewer === null) return

        viewer.updateRenderQuality(this.renderQuality)
        await viewer.processFile(text)
        this.fileData = viewer.fileData
        this.loadingPercent = 100
        this.finishLoad()
        this.scrubFileSize = viewer.fileSize
    }

    cancelDownload() {
        this.downloadSnackbar.cancelTokenSource?.cancel('User canceled download gcode file')
    }

    async sleep(ms: number) {
        await new Promise((resolve) => setTimeout(resolve, ms))
    }

    async loadCurrentFile() {
        await this.loadFile('gcodes/' + this.sdCardFilePath)
        this.loadedFile = this.sdCardFilePath
    }

    async reloadViewer() {
        if (this.loadedFile === null || viewer === null) return

        if (this.loading) {
            //if we are actively loading signal a cancel and wait a second
            //This prevents a timing issue that can happen if a user changes settings and then
            //hits the reload viewer button. Will eventually move this to api
            viewer.gcodeProcessor.cancelLoad = true
            await this.sleep(1000)
        }

        this.reloadRequired = false
        this.loading = true
        this.loadingPercent = 0
        await viewer.reload()
        this.fileData = viewer.fileData
        this.loadingPercent = 100
        this.finishLoad()
    }

    resetCamera() {
        viewer?.resetCamera()
    }

    setReloadRequiredFlag() {
        if (this.loadedFile && this.loadedFile != '') {
            this.reloadRequired = true
        }
    }

    @Watch('renderQuality')
    async renderQualityChanged(newVal: number) {
        if (viewer && viewer.renderQuality !== newVal) {
            viewer.updateRenderQuality(newVal)
            await this.reloadViewer()
        }
    }

    /**
     * Live tracking: Moonraker reports the toolhead a few times a second. The nozzle glides from
     * where it is to each new report over the time the printer took, so it moves continuously at
     * the real speed, one report behind. The first report, a long gap or reduced motion jump.
     */
    @Watch('currentPosition')
    currentPositionChanged(newVal: number[]) {
        if (!viewer || !this.tracking || this.scrubPlaying) return

        const now = performance.now()
        const target = newVal.slice(0, 3)
        const interval = this.liveLastSample ? now - this.liveLastSample : 0
        this.liveLastSample = now
        if (!this.liveShown || interval === 0 || interval > 1500 || prefersReducedMotion()) {
            this.liveShown = target
            this.placeNozzle(target)
            return
        }
        this.liveFrom = this.liveShown.slice()
        this.liveTo = target
        this.liveStart = now
        this.liveDuration = interval
        if (this.liveFrame === null) this.liveFrame = requestAnimationFrame(this.liveStep)
    }

    liveStep(now: number): void {
        const k = Math.min(1, (now - this.liveStart) / this.liveDuration)
        const position = this.liveFrom.map((from, i) => from + (this.liveTo[i] - from) * k)
        this.liveShown = position
        this.placeNozzle(position)
        this.liveFrame = k < 1 && this.tracking ? requestAnimationFrame(this.liveStep) : null
    }

    placeNozzle(position: number[]): void {
        viewer?.updateToolPosition([
            { axes: 'X', position: position[0] },
            { axes: 'Y', position: position[1] },
            { axes: 'Z', position: position[2] },
        ])
    }

    @Watch('filePosition')
    filePositionChanged(newVal: number) {
        if (!viewer || !this.tracking || this.scrubPlaying) return

        const offset = 350
        if (newVal > 0 && this.printerIsPrinting && this.tracking && newVal > offset) {
            viewer.gcodeProcessor.updateFilePosition(newVal - offset)
            this.scrubPosition = newVal - offset
            return
        }

        viewer.gcodeProcessor.updateFilePosition(viewer.fileSize)
    }

    @Watch('tracking')
    async trackingChanged(newVal: boolean) {
        if (viewer === null) return

        if (newVal) {
            this.scrubPlaying = false
            //Force renderers reload.
            viewer.gcodeProcessor.updateFilePosition(0)
            viewer?.forceRender()
            return
        }

        viewer.gcodeProcessor.setLiveTracking(false)
        await this.reloadViewer()
    }

    @Watch('printerIsPrinting')
    printerIsPrintingChanged() {
        this.tracking = false
    }

    get showCursor(): boolean {
        return this.$store.state.gui.gcodeViewer.showCursor ?? false
    }

    set showCursor(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.showCursor', value: newVal })
    }

    @Watch('showCursor')
    showCursorChanged(newVal: boolean) {
        viewer?.setCursorVisiblity(newVal)
    }

    get showTravelMoves(): boolean {
        return this.$store.state.gui.gcodeViewer.showTravelMoves ?? false
    }

    set showTravelMoves(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.showTravelMoves', value: newVal })
    }

    get showGCode(): boolean {
        return this.$store.state.gui.gcodeViewer.showGCode ?? false
    }

    set showGCode(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.showGCode', value: newVal })
        if (newVal && viewer) {
            this.fileData = viewer.fileData
        }
        this.handleResize()
    }

    @Watch('showTravelMoves')
    showTravelMovesChanged(newVal: boolean) {
        viewer?.toggleTravels(newVal)
    }

    get showObjectSelection(): boolean {
        return this.$store.state.gui.gcodeViewer.showObjectSelection ?? false
    }

    set showObjectSelection(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.showObjectSelection', value: newVal })
    }

    @Watch('showObjectSelection')
    showObjectSelectionChanged(newVal: boolean) {
        viewer?.buildObjects.showObjectSelection(newVal)
    }

    get hdRendering() {
        return this.$store.state.gui.gcodeViewer.hdRendering
    }

    set hdRendering(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.hdRendering', value: newVal })
    }

    @Watch('hdRendering')
    async hdRenderingChanged(newVal: boolean) {
        if (viewer === null) return

        viewer.gcodeProcessor.useHighQualityExtrusion(newVal)
        await this.reloadViewer()
    }

    get forceLineRendering() {
        return this.$store.state.gui.gcodeViewer.forceLineRendering
    }

    set forceLineRendering(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.forceLineRendering', value: newVal })
    }

    @Watch('forceLineRendering')
    async forceLineRenderingChanged(newVal: boolean) {
        if (viewer === null) return

        viewer.gcodeProcessor.updateForceWireMode(newVal || this.cncMode)
        await this.reloadViewer()
    }

    get transparency() {
        return this.$store.state.gui.gcodeViewer.transparency
    }

    set transparency(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.transparency', value: newVal })
    }

    @Watch('transparency')
    async transparencyChanged(newVal: boolean) {
        if (viewer === null) return

        viewer.gcodeProcessor.setAlpha(newVal)
        await this.reloadViewer()
    }

    get voxelMode() {
        return this.$store.state.gui.gcodeViewer.voxelMode
    }

    set voxelMode(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.voxelMode', value: newVal })
    }

    @Watch('voxelMode')
    async voxelModeChanged(newVal: boolean) {
        if (viewer === null) return

        viewer.gcodeProcessor.setVoxelMode(newVal)
        viewer.gcodeProcessor.voxelWidth = this.voxelWidth
        viewer.gcodeProcessor.voxelHeight = this.voxelHeight
        await this.reloadViewer()
    }

    get voxelWidth() {
        return this.$store.state.gui.gcodeViewer.voxelWidth ?? 1
    }

    set voxelWidth(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.voxelWidth', value: newVal })
    }

    get voxelHeight() {
        return this.$store.state.gui.gcodeViewer.voxelHeight ?? 1
    }

    set voxelHeight(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.voxelHeight', value: newVal })
    }

    get specularLighting() {
        return this.$store.state.gui.gcodeViewer.specularLighting
    }

    set specularLighting(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.specularLighting', value: newVal })
    }

    @Watch('specularLighting')
    async specularLightingChanged(newVal: boolean) {
        if (viewer === null) return

        viewer.gcodeProcessor.useSpecularColor(newVal)
        //await this.reloadViewer()
    }

    get cncMode() {
        return this.$store.state.gui.gcodeViewer.cncMode
    }

    set cncMode(newVal) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.cncMode', value: newVal })
        if (viewer === null) return

        viewer.gcodeProcessor.g1AsExtrusion = newVal
        viewer.gcodeProcessor.updateForceWireMode(this.forceLineRendering || newVal)
        this.reloadViewer()
    }

    get extruderColors() {
        return this.$store.state.gui.gcodeViewer?.extruderColors ?? false
    }

    loadToolColors(colors: string[]) {
        if (!viewer || colors.length === 0) return

        viewer?.gcodeProcessor.resetTools()
        colors.forEach((color: string) => {
            viewer?.gcodeProcessor.addTool(color, this.nozzle_diameter)
        })
        this.setReloadRequiredFlag()
    }

    @Watch('extruderColors')
    extruderColorsChanged(newVal: string[]) {
        if (viewer && newVal && newVal.length) {
            this.loadToolColors(newVal)
            this.setReloadRequiredFlag()
        }
    }

    get colorModes(): { text: string; value: number }[] {
        return [
            { text: this.$t('Ss.Viewer.ColorModes.Extruder').toString(), value: 0 },
            { text: this.$t('Ss.Viewer.ColorModes.FeedRate').toString(), value: 1 },
            { text: this.$t('Ss.Viewer.ColorModes.Feature').toString(), value: 2 },
        ]
    }

    get colorMode(): number {
        return this.$store.state.gui.gcodeViewer?.colorMode ?? 2
    }

    set colorMode(newVal: number) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.colorMode', value: newVal })

        if (viewer && viewer.gcodeProcessor.colorMode !== newVal) {
            viewer.gcodeProcessor.setColorMode(newVal)
            this.reloadViewer()
        }
    }

    get backgroundColor() {
        return this.$store.state.gui.gcodeViewer?.backgroundColor ?? '#111113'
    }

    @Watch('backgroundColor')
    backgroundColorChanged(newVal: string) {
        if (viewer === null) return

        viewer.setBackgroundColor(newVal)
    }

    get gridColor() {
        return this.$store.state.gui.gcodeViewer?.gridColor ?? '#B3B3B3'
    }

    @Watch('gridColor')
    gridColorChanged(newVal: string) {
        if (viewer === null) return
        viewer.bed.setBedColor(newVal)
    }

    get showAxes() {
        return this.$store.state.gui.gcodeViewer?.showAxes ?? true
    }

    @Watch('showAxes')
    showAxesChanged(newVal: boolean) {
        if (viewer === null) return

        viewer.axes.show(newVal)
    }

    get minFeed() {
        return this.$store.state.gui.gcodeViewer?.minFeed ?? 20
    }

    @Watch('minFeed')
    minFeedChanged(newVal: number) {
        if (viewer === null) return

        viewer.gcodeProcessor.updateColorRate(newVal * 60, this.maxFeed * 60)
    }

    get maxFeed() {
        return this.$store.state.gui.gcodeViewer?.maxFeed ?? 100
    }

    @Watch('maxFeed')
    maxFeedChanged(newVal: number) {
        if (viewer === null) return

        viewer.gcodeProcessor.updateColorRate(this.minFeed * 60, newVal * 60)
    }

    get minFeedColor() {
        return this.$store.state.gui.gcodeViewer?.minFeedColor ?? '#0000FF'
    }

    @Watch('minFeedColor')
    minFeedColorUpdated(newVal: string) {
        if (viewer === null) return

        viewer.gcodeProcessor.updateMinFeedColor(newVal)
        this.setReloadRequiredFlag()
    }

    get maxFeedColor() {
        return this.$store.state.gui.gcodeViewer?.maxFeedColor ?? '#FF0000'
    }

    @Watch('maxFeedColor')
    maxFeedColorUpdated(newVal: string) {
        if (viewer === null) return

        viewer.gcodeProcessor.updateMaxFeedColor(newVal)
        this.setReloadRequiredFlag()
    }

    get kinematics() {
        return (
            this.$store.state.printer.configfile?.settings?.printer?.kinematics ??
            this.$store.state.gui?.gcodeViewer?.klipperCache?.kinematics ??
            ''
        )
    }

    get bedMaxSize() {
        return (
            this.$store.state.printer.toolhead?.axis_maximum ??
            this.$store.state.gui?.gcodeViewer?.klipperCache?.axis_maximum ??
            null
        )
    }

    get bedMinSize() {
        return (
            this.$store.state.printer.toolhead?.axis_minimum ??
            this.$store.state.gui?.gcodeViewer?.klipperCache?.axis_minimum ??
            null
        )
    }

    @Watch('kinematics', { immediate: true })
    kinematicsChanged(newVal: string) {
        if (viewer === null || !newVal) return

        viewer.bed.setDelta(newVal.includes('delta'))
    }

    @Watch('bedMinSize', { deep: true, immediate: true })
    bedMinSizeChanged(newVal: number[] | null) {
        if (newVal === null || viewer === null || viewer.bed === null) return

        viewer.bed.buildVolume.x.min = newVal[0]
        viewer.bed.buildVolume.y.min = newVal[1]
        viewer.bed.buildVolume.z.min = newVal[2]
    }

    @Watch('bedMaxSize', { deep: true, immediate: true })
    bedMaxSizeChanged(newVal: number[] | null) {
        if (newVal === null || viewer === null || viewer.bed === null) return

        viewer.bed.buildVolume.x.max = newVal[0]
        viewer.bed.buildVolume.y.max = newVal[1]
        viewer.bed.buildVolume.z.max = newVal[2]
    }

    get progressColor() {
        return this.$store.state.gui.gcodeViewer?.progressColor ?? '#FFFFFF'
    }

    @Watch('progressColor')
    progressColorChanged(newVal: string) {
        viewer?.setProgressColor(newVal)
    }

    /**
     * Playback runs the viewer's own simulation: the nozzle travels every move at its feed rate
     * (times the playback speed) and the scrubber follows. Upstream jumped 100 bytes every 200 ms.
     */
    @Watch('scrubPlaying')
    scrubPlayingChanged(to: boolean): void {
        if (viewer === null) {
            if (to) this.scrubPlaying = false
            return
        }
        if (!to) {
            viewer.stopSimulation()
            return
        }

        if (this.scrubPosition >= this.scrubFileSize) this.scrubPosition = 0
        viewer.gcodeProcessor.updateFilePosition(this.scrubPosition)
        viewer.simulationMultiplier = this.scrubSpeed
        viewer.simulationUpdatePosition = (position: number) => {
            this.scrubPosition = position
        }
        viewer.simulationStopped = () => {
            this.scrubPlaying = false
        }
        viewer.startSimulation()
    }

    @Watch('scrubSpeed')
    scrubSpeedChanged(to: number): void {
        if (viewer) viewer.simulationMultiplier = to
    }

    get showScrubber() {
        return !this.tracking && this.scrubFileSize > 0
    }

    @Debounce(200)
    @Watch('scrubPosition')
    updateScrubPosition(to: number): void {
        if (viewer === null || this.tracking || this.scrubPlaying) return

        viewer.gcodeProcessor.updateFilePosition(to)
        viewer.simulateToolPosition()
    }

    fastForward(): void {
        if (viewer === null) return

        this.scrubPlaying = false
        this.scrubPosition = this.scrubFileSize
        viewer.gcodeProcessor.updateFilePosition(this.scrubPosition)
    }

    objectCallback(metadata: ViewerObjectMetadata | null) {
        if (metadata?.cancelled === false) {
            this.excludeObject.name = metadata.name ?? 'UNKNOWN'
            this.excludeObject.bool = true
        }
    }

    cancelObject() {
        this.$socket.emit('printer.gcode.script', { script: 'EXCLUDE_OBJECT NAME=' + this.excludeObject.name })
    }
}
</script>

<!-- The canvas lives outside the component's DOM (kept in the store across routes), so this can't be scoped -->
<style>
.gcv .viewer {
    width: 100%;
    height: calc(var(--app-height) - 250px);
    overflow: hidden;
    border-radius: var(--ss-r-md);
    background: var(--ss-well);
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
}
.gcv .withScrubber .viewer {
    height: calc(var(--app-height) - 330px);
}
@media (max-width: 959px) {
    .gcv .viewer {
        height: calc(var(--app-height) - 320px);
    }
    .gcv .withScrubber .viewer {
        height: calc(var(--app-height) - 400px);
    }
}
@media (max-width: 599px) {
    .gcv .viewer,
    .gcv .withScrubber .viewer {
        height: max(280px, calc(var(--app-height) - 460px));
    }
}
</style>

<style scoped>
.gcv__body {
    display: grid;
    gap: 12px;
    padding: 4px 16px 16px;
    font-family: var(--ss-font);
}
.gcv__stage {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
}
.gcv__stage--code {
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
}
.gcv__canvas,
.gcv__code {
    min-width: 0;
}
.gcv__scrubber {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 12px;
    align-items: center;
}
.gcv__track {
    display: grid;
    gap: 4px;
}
.gcv__pos {
    color: var(--ss-text-faint);
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
}
.gcv__transport {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}
.gcv__controls {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) repeat(2, minmax(0, 1fr));
    gap: 12px;
    align-items: end;
}
.gcv__load {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}
.gcv__tracking {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: var(--ss-control);
    padding: 0 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
    color: var(--ss-text-strong);
    font-size: 13px;
}
@media (max-width: 959px) {
    .gcv__controls {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .gcv__load {
        grid-column: 1 / -1;
    }
    .gcv__stage--code {
        grid-template-columns: minmax(0, 1fr);
    }
    .gcv__scrubber {
        grid-template-columns: minmax(0, 1fr);
    }
}
@media (max-width: 599px) {
    .gcv__reload-text {
        display: none;
    }
    .gcv__controls {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
