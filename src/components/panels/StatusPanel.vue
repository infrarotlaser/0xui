<template>
    <div class="status-wrap">
        <min-settings-panel />
        <klippy-state-panel />
        <ss-panel
            v-if="klipperReadyForGui"
            :icon="icons.Info"
            :title="$t('Panels.StatusPanel.Headline')"
            collapsible
            hero
            card-class="status-panel"
            :menu-items="moreActions">
            <template #buttons-title>
                <ss-badge :tone="stateTone" dot :pulse="printer_state === 'printing'" class="st__state">
                    {{ stateTitle }}
                </ss-badge>
            </template>

            <div class="st">
                <div v-if="current_filename" class="st__top">
                    <ss-popover v-if="thumbnailBig" :width="320" align="start" :label="current_filename">
                        <template #activator="{ on, attrs }">
                            <button
                                type="button"
                                class="st__thumb"
                                :style="thumbStyle"
                                :aria-label="current_filename"
                                v-bind="attrs"
                                v-on="on">
                                <img :src="thumbnailBig" alt="" />
                            </button>
                        </template>
                        <div class="st__preview" :style="thumbStyle">
                            <img :src="thumbnailBig" :alt="current_filename" />
                        </div>
                    </ss-popover>
                    <div v-else class="st__thumb" :style="thumbStyle">
                        <img v-if="thumbnailSmall" :src="thumbnailSmall" alt="" />
                        <ss-icon v-else :icon="icons.FileBox" :size="28" />
                    </div>

                    <div class="st__meta">
                        <div class="st__name" :title="current_filename">{{ current_filename }}</div>
                        <div class="st__sub">
                            <template v-for="(part, i) in subParts">
                                <span v-if="i" :key="`d${i}`" class="st__dot" aria-hidden="true" />
                                <span :key="`p${i}`">{{ part }}</span>
                            </template>
                        </div>
                    </div>

                    <div v-if="isActive" class="st__pct">
                        <ss-roll :value="printPercent" />
                        <small>%</small>
                    </div>
                </div>

                <ss-meter v-if="current_filename" :value="printPercentRaw" :tone="meterTone" :label="stateTitle" />

                <!-- Printing, paused, error, cancelled -->
                <template v-if="current_filename && printer_state !== 'complete' && printer_state !== 'standby'">
                    <!-- Before the first extrusion the stats are all zero: show what PRINT_START is doing -->
                    <status-panel-print-start v-if="preparing" />
                    <template v-else>
                        <div class="st__stats">
                            <ss-tooltip :text="requestedSpeedText" :disabled="live_velocity === null">
                                <template #activator="{ on, attrs }">
                                    <div class="st__stat" tabindex="0" v-bind="attrs" v-on="on">
                                        <span class="st__label">{{ $t('Panels.StatusPanel.Speed') }}</span>
                                        <span class="st__val"><ss-roll :value="speedText" /></span>
                                    </div>
                                </template>
                            </ss-tooltip>
                            <ss-tooltip :text="`${$t('Panels.StatusPanel.Max')}: ${outputMaxFlow}`">
                                <template #activator="{ on, attrs }">
                                    <div class="st__stat" tabindex="0" v-bind="attrs" v-on="on">
                                        <span class="st__label">{{ $t('Panels.StatusPanel.Flow') }}</span>
                                        <span class="st__val"><ss-roll :value="flowText" /></span>
                                    </div>
                                </template>
                            </ss-tooltip>
                            <ss-tooltip :text="filamentTooltip" :disabled="!filamentTooltip">
                                <template #activator="{ on, attrs }">
                                    <div class="st__stat" tabindex="0" v-bind="attrs" v-on="on">
                                        <span class="st__label">{{ outputFilamentTitle }}</span>
                                        <span class="st__val"><ss-roll :value="outputFilamentUsed" /></span>
                                    </div>
                                </template>
                            </ss-tooltip>
                            <ss-tooltip :text="objectHeightText" :disabled="!objectHeightText">
                                <template #activator="{ on, attrs }">
                                    <div class="st__stat" tabindex="0" v-bind="attrs" v-on="on">
                                        <span class="st__label">{{ $t('Panels.StatusPanel.Layer') }}</span>
                                        <span class="st__val">
                                            {{ $t('Ss.Status.LayerOf', { current: current_layer, max: max_layers }) }}
                                        </span>
                                    </div>
                                </template>
                            </ss-tooltip>
                        </div>
                        <div class="st__stats">
                            <ss-tooltip :text="estimateTooltip">
                                <template #activator="{ on, attrs }">
                                    <div class="st__stat" tabindex="0" v-bind="attrs" v-on="on">
                                        <span class="st__label">{{ $t('Panels.StatusPanel.Estimate') }}</span>
                                        <span class="st__val">
                                            <ss-roll :value="formatDurationOrDash(estimated_time_avg)" />
                                        </span>
                                    </div>
                                </template>
                            </ss-tooltip>
                            <div class="st__stat">
                                <span class="st__label">{{ $t('Panels.StatusPanel.Slicer') }}</span>
                                <span class="st__val">
                                    <ss-roll :value="formatDurationOrDash(estimated_time_slicer)" />
                                </span>
                            </div>
                            <ss-tooltip :text="totalTooltip">
                                <template #activator="{ on, attrs }">
                                    <div class="st__stat" tabindex="0" v-bind="attrs" v-on="on">
                                        <span class="st__label">{{ $t('Panels.StatusPanel.Total') }}</span>
                                        <span class="st__val">
                                            <ss-roll :value="formatDurationOrDash(print_time_total)" />
                                        </span>
                                    </div>
                                </template>
                            </ss-tooltip>
                            <div class="st__stat">
                                <span class="st__label">{{ $t('Panels.StatusPanel.ETA') }}</span>
                                <span class="st__val">{{ eta }}</span>
                            </div>
                        </div>
                    </template>
                </template>

                <!-- Complete -->
                <div v-else-if="current_filename && printer_state === 'complete'" class="st__stats">
                    <div class="st__stat">
                        <span class="st__label">{{ $t('Panels.StatusPanel.Filament') }}</span>
                        <span class="st__val">{{ filamentUsedText }}</span>
                    </div>
                    <div class="st__stat">
                        <span class="st__label">{{ $t('Panels.StatusPanel.Slicer') }}</span>
                        <span class="st__val">{{ formatDurationOrDash(current_file.estimated_time ?? 0) }}</span>
                    </div>
                    <div class="st__stat">
                        <span class="st__label">{{ $t('Panels.StatusPanel.Print') }}</span>
                        <span class="st__val">{{ formatDurationOrDash(print_time) }}</span>
                    </div>
                    <div class="st__stat">
                        <span class="st__label">{{ $t('Panels.StatusPanel.Total') }}</span>
                        <span class="st__val">{{ formatDurationOrDash(print_time_total) }}</span>
                    </div>
                </div>

                <div v-if="print_stats_message" class="st__msg st__msg--warn">
                    <ss-icon :icon="icons.TriangleAlert" :size="16" />
                    <span>{{ print_stats_message }}</span>
                </div>
                <!-- while preparing, the print-start status shows this message as its current step -->
                <div v-if="display_message && !preparing" class="st__msg">
                    <ss-icon :icon="icons.MessageSquareText" :size="16" />
                    <span>{{ display_message }}</span>
                    <ss-button
                        icon-only
                        size="sm"
                        variant="ghost"
                        :icon="icons.X"
                        :label="$t('Ss.Status.ClearMessage')"
                        @click="clearDisplayMessage" />
                </div>

                <status-panel-exclude-object
                    v-if="!preparing"
                    :show-dialog.sync="boolShowObjects"
                    @update:showDialog="updateShowDialog" />

                <div v-if="actions.length" class="st__actions">
                    <ss-button
                        v-for="action in actions"
                        :key="action.loadingName"
                        :variant="action.variant"
                        :icon="action.icon"
                        :loading="loadings.includes(action.loadingName)"
                        @click="action.click">
                        {{ action.text }}
                    </ss-button>
                </div>

                <status-panel-tune v-if="isActive" />
            </div>

            <ss-tabs v-model="activeTab" :tabs="tabs" :label="$t('Panels.StatusPanel.Headline')" class="st__tabs" />
            <div class="st__tab">
                <status-panel-gcodefiles v-if="activeTab === 'files' && displayFilesTab" />
                <status-panel-history v-else-if="activeTab === 'history' && displayHistoryTab" />
                <status-panel-jobqueue v-else-if="activeTab === 'jobqueue'" />
            </div>
        </ss-panel>

        <status-panel-pause-at-layer-dialog :show-dialog.sync="boolShowPauseAtLayer" />
        <ss-confirm-dialog
            v-model="showCancelJobDialog"
            :title="$t('CancelJobDialog.CancelJob')"
            :text="$t('CancelJobDialog.AreYouSure')"
            :action-label="$t('Buttons.Yes')"
            :cancel-label="$t('Buttons.No')"
            danger
            @action="cancelJob" />
    </div>
</template>

<script lang="ts">
/**
 * The print status card (Mainsail StatusPanel). Mainsail's "status" tab
 * (live speed, flow, filament, layer, estimates) is the card's body; the
 * files, history and job queue tabs stay as tabs. Actions, loading keys,
 * confirmations and estimate calculations match Mainsail; the tune row adds
 * speed, flow and Z offset while a print runs. Differences: docs/redesign/FIXES.md.
 */
import { Component, Mixins, Watch } from 'vue-property-decorator'
import {
    Brush,
    Ellipsis,
    FileBox,
    Files,
    History,
    Info,
    Layers,
    ListOrdered,
    MessageSquareText,
    Pause,
    Play,
    Printer,
    SquareDashedMousePointer,
    Square,
    TriangleAlert,
    X,
} from 'lucide'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import MinSettingsPanel from '@/components/panels/MinSettingsPanel.vue'
import KlippyStatePanel from '@/components/panels/KlippyStatePanel.vue'
import StatusPanelGcodefiles from '@/components/panels/Status/Gcodefiles.vue'
import StatusPanelHistory from '@/components/panels/Status/History.vue'
import StatusPanelJobqueue from '@/components/panels/Status/Jobqueue.vue'
import StatusPanelExcludeObject from '@/components/panels/Status/ExcludeObject.vue'
import StatusPanelPauseAtLayerDialog from '@/components/panels/Status/PauseAtLayerDialog.vue'
import StatusPanelTune from '@/components/panels/Status/StatusPanelTune.vue'
import StatusPanelPrintStart from '@/components/panels/Status/StatusPanelPrintStart.vue'
import { isPreparing } from '@/components/panels/Status/printStart'
import SsBadge, { SsTone } from '@/components/ss/SsBadge.vue'
import SsButton, { SsButtonVariant } from '@/components/ss/SsButton.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsMeter from '@/components/ss/SsMeter.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import SsPopover from '@/components/ss/SsPopover.vue'
import SsRoll from '@/components/ss/SsRoll.vue'
import SsTabs, { SsTab } from '@/components/ss/SsTabs.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'
import { PrinterStateMacro } from '@/store/printer/types'
import { FileStateFileThumbnail } from '@/store/files/types'
import { defaultBigThumbnailBackground, thumbnailBigMin, thumbnailSmallMax, thumbnailSmallMin } from '@/store/variables'
import { escapePath, formatFilamentTypes } from '@/plugins/helpers'

/** The metadata fields of printer.current_file this card reads. */
interface CurrentFileMeta {
    filename?: string
    modified?: number
    thumbnails?: FileStateFileThumbnail[]
    filament_type?: string
    layer_height?: number
    object_height?: number
    filament_total?: number
    estimated_time?: number
    filament_change_count?: number
}

interface StatusAction {
    text: string
    variant: SsButtonVariant
    icon: SsIconSource
    loadingName: string
    show: () => boolean
    click: () => void
}

@Component({
    components: {
        MinSettingsPanel,
        KlippyStatePanel,
        StatusPanelGcodefiles,
        StatusPanelHistory,
        StatusPanelJobqueue,
        StatusPanelExcludeObject,
        StatusPanelPauseAtLayerDialog,
        StatusPanelTune,
        StatusPanelPrintStart,
        SsBadge,
        SsButton,
        SsConfirmDialog,
        SsIcon,
        SsMenu,
        SsMeter,
        SsPanel,
        SsPopover,
        SsRoll,
        SsTabs,
        SsTooltip,
    },
})
export default class StatusPanel extends Mixins(BaseMixin, AfcMixin) {
    icons = { Ellipsis, FileBox, Info, MessageSquareText, TriangleAlert, X }

    showCancelJobDialog = false
    boolShowObjects = false
    boolShowPauseAtLayer = false
    activeTab = 'files'
    maxFlow = 0

    /* ---------- state ---------- */

    get current_filename(): string {
        return this.$store.state.printer.print_stats?.filename ?? ''
    }

    get current_file(): CurrentFileMeta {
        return this.$store.state.printer.current_file ?? {}
    }

    get isActive(): boolean {
        return ['printing', 'paused'].includes(this.printer_state)
    }

    /** PRINT_START still running: printing, but nothing extruded yet. */
    get preparing(): boolean {
        const ps = this.$store.state.printer.print_stats ?? {}
        return isPreparing(this.printer_state, ps.print_duration ?? 0, ps.filament_used ?? 0)
    }

    get printPercentRaw(): number {
        return this.$store.getters['printer/getPrintPercent'] ?? 0
    }

    get printPercent(): number {
        return Math.floor(this.printPercentRaw * 100)
    }

    /** Mainsail's printerStateOutput without the percent, which the card shows large. */
    get stateTitle(): string {
        if (this.printer_state === '') return this.$t('Panels.StatusPanel.Unknown') as string
        const idle = this.$store.state.printer.idle_timeout?.state
        if (this.printer_state === 'standby' && idle === 'Printing') return 'Busy'
        return this.printer_state.charAt(0).toUpperCase() + this.printer_state.slice(1)
    }

    get stateTone(): SsTone {
        const tones: Record<string, SsTone> = {
            printing: 'accent',
            paused: 'warning',
            complete: 'success',
            error: 'danger',
            standby: 'success',
        }
        return tones[this.printer_state] ?? ''
    }

    get meterTone(): SsTone {
        const tones: Record<string, SsTone> = { paused: 'warning', complete: 'success', error: 'danger' }
        return tones[this.printer_state] ?? ''
    }

    get subParts(): string[] {
        const f = this.current_file
        const parts: string[] = []
        const material = formatFilamentTypes(f.filament_type)
        if (material) parts.push(material)
        if (f.layer_height) parts.push(`${Number(f.layer_height).toFixed(2)} mm`)
        if (this.max_layers)
            parts.push(
                `${this.$t('Panels.StatusPanel.Layer')} ${this.$t('Ss.Status.LayerOf', { current: this.current_layer, max: this.max_layers })}`
            )
        return parts
    }

    /* ---------- thumbnails (PrintstatusThumbnail rules) ---------- */

    get thumbnails(): FileStateFileThumbnail[] {
        return this.current_file.thumbnails ?? []
    }

    thumbUrl(thumb: FileStateFileThumbnail | undefined): string {
        if (!thumb?.relative_path) return ''
        const filename: string = this.current_file.filename ?? ''
        const dir = filename.lastIndexOf('/') !== -1 ? filename.substring(0, filename.lastIndexOf('/') + 1) : ''
        return `${this.apiUrl}/server/files/gcodes/${escapePath(dir + thumb.relative_path)}?timestamp=${this.current_file.modified}`
    }

    get thumbnailBig(): string {
        if (!(this.$store.state.gui.uiSettings.boolBigThumbnail ?? true)) return ''
        return this.thumbUrl(this.thumbnails.find((t) => t.width >= thumbnailBigMin))
    }

    get thumbnailSmall(): string {
        return this.thumbUrl(
            this.thumbnails.find(
                (t) =>
                    t.width >= thumbnailSmallMin &&
                    t.width <= thumbnailSmallMax &&
                    t.height >= thumbnailSmallMin &&
                    t.height <= thumbnailSmallMax
            )
        )
    }

    get thumbStyle(): Record<string, string> {
        const bg = this.$store.state.gui.uiSettings.bigThumbnailBackground ?? defaultBigThumbnailBackground
        return bg !== defaultBigThumbnailBackground ? { background: bg } : {}
    }

    /* ---------- live values (PrintstatusPrinting rules) ---------- */

    get live_velocity(): number | null {
        const v = this.$store.state.printer.motion_report?.live_velocity
        return typeof v === 'number' ? Math.abs(Math.round(v)) : null
    }

    get requested_speed(): number {
        const speed = this.$store.state.printer.gcode_move?.speed ?? 0
        const factor = this.$store.state.printer.gcode_move?.speed_factor ?? 0
        const max = this.$store.state.printer.toolhead?.max_velocity ?? 0
        return Math.round(Math.min(max, (speed / 60) * factor))
    }

    get speedText(): string {
        return `${this.live_velocity ?? this.requested_speed} mm/s`
    }

    get requestedSpeedText(): string {
        return `${this.$t('Panels.StatusPanel.Requested')}: ${this.requested_speed} mm/s`
    }

    get filament_diameter(): number {
        return this.$store.state.printer.configfile?.settings?.extruder?.filament_diameter ?? 1.75
    }

    get liveFlow(): number | null {
        const v = this.$store.state.printer.motion_report?.live_extruder_velocity
        if (typeof v !== 'number') return null
        return Math.pow(this.filament_diameter / 2, 2) * Math.PI * Math.max(0, v)
    }

    get flowText(): string {
        return this.liveFlow === null ? '--' : `${this.liveFlow.toFixed(1)} mm³/s`
    }

    get outputMaxFlow(): string {
        return this.maxFlow ? `${this.maxFlow.toFixed(1)} mm³/s` : '--'
    }

    get max_layers(): number {
        return this.$store.getters['printer/getPrintMaxLayers'] ?? 0
    }

    get current_layer(): number {
        return this.$store.getters['printer/getPrintCurrentLayer'] ?? 0
    }

    get objectHeightText(): string {
        const h = this.current_file.object_height ?? 0
        return h > 0 ? `${this.$t('Panels.StatusPanel.ObjectHeight')}: ${h} mm` : ''
    }

    get print_time(): number {
        return this.$store.state.printer.print_stats?.print_duration ?? 0
    }

    get print_time_total(): number {
        return this.$store.state.printer.print_stats?.total_duration ?? 0
    }

    get filament_used(): number {
        return this.$store.state.printer.print_stats?.filament_used ?? 0
    }

    get filamentUsedText(): string {
        return this.filament_used >= 1000
            ? `${(this.filament_used / 1000).toFixed(2)} m`
            : `${this.filament_used.toFixed(2)} mm`
    }

    get showToolchange(): boolean {
        return (
            this.afcExists &&
            (this.current_file.filament_change_count ?? 0) > 10 &&
            this.afcCurrentToolchange !== undefined
        )
    }

    get outputFilamentTitle(): string {
        return (
            this.showToolchange ? this.$t('Panels.StatusPanel.Toolchange') : this.$t('Panels.StatusPanel.Filament')
        ) as string
    }

    get outputFilamentUsed(): string {
        if (this.showToolchange) return `${this.afcCurrentToolchange} / ${this.current_file.filament_change_count}`
        return this.filamentUsedText
    }

    get filamentTooltip(): string {
        const total = this.current_file.filament_total
        if (!total) return ''
        const pct = Math.round((this.filament_used / total) * 100)
        return `${(this.filament_used / 1000).toFixed(2)} / ${(total / 1000).toFixed(2)} m = ${pct} %`
    }

    get estimated_time_avg(): number {
        return this.$store.getters['printer/getEstimatedTimeAvg']
    }

    get estimated_time_slicer(): number {
        return this.$store.getters['printer/getEstimatedTimeSlicer']
    }

    get estimateTooltip(): string {
        const file = this.formatDurationOrDash(this.$store.getters['printer/getEstimatedTimeFile'])
        const filament = this.formatDurationOrDash(this.$store.getters['printer/getEstimatedTimeFilament'])
        return `${this.$t('Panels.StatusPanel.File')}: ${file} · ${this.$t('Panels.StatusPanel.Filament')}: ${filament}`
    }

    get totalTooltip(): string {
        const diff = this.formatDurationOrDash(this.print_time_total - this.print_time)
        return `${this.$t('Panels.StatusPanel.Print')}: ${this.formatDurationOrDash(this.print_time)} · ${this.$t('Panels.StatusPanel.Difference')}: ${diff}`
    }

    get eta(): string {
        return this.$store.getters['printer/getEstimatedTimeETAFormat']
    }

    /* ---------- messages ---------- */

    get display_message(): string | null {
        return this.$store.state.printer.display_status?.message ?? null
    }

    get print_stats_message(): string | null {
        return this.$store.state.printer.print_stats?.message ?? null
    }

    /* ---------- actions (toolbar buttons and the multi-function menu) ---------- */

    get printing_objects(): unknown[] {
        return this.$store.state.printer.exclude_object?.objects ?? []
    }

    get macros(): PrinterStateMacro[] {
        return this.$store.getters['printer/getMacros'] ?? []
    }

    get displayPauseAtLayerButton(): boolean {
        const layerCount = this.$store.state.printer.print_stats?.info?.total_layer ?? null
        const exists = this.macros.some((m) => m.name === 'SET_PAUSE_AT_LAYER' || m.name === 'SET_PAUSE_NEXT_LAYER')
        return layerCount !== null && exists
    }

    get canExcludeObjects(): boolean {
        return this.isActive && this.printing_objects.length > 1
    }

    get canPauseAtLayer(): boolean {
        return this.isActive && this.displayPauseAtLayerButton
    }

    get allActions(): StatusAction[] {
        return [
            {
                text: this.$t('Panels.StatusPanel.PausePrint') as string,
                variant: 'default',
                icon: Pause,
                loadingName: 'statusPrintPause',
                show: () => this.printer_state === 'printing',
                click: this.btnPauseJob,
            },
            {
                text: this.$t('Panels.StatusPanel.ResumePrint') as string,
                variant: 'primary',
                icon: Play,
                loadingName: 'statusPrintResume',
                show: () => this.printer_state === 'paused',
                click: this.btnResumeJob,
            },
            {
                text: this.$t('Panels.StatusPanel.CancelPrint') as string,
                variant: 'danger',
                icon: Square,
                loadingName: 'statusPrintCancel',
                show: () =>
                    this.$store.state.gui.uiSettings.displayCancelPrint
                        ? this.isActive
                        : this.printer_state === 'paused',
                click: this.btnCancelJob,
            },
            {
                text: this.$t('Panels.StatusPanel.ReprintJob') as string,
                variant: 'primary',
                icon: Printer,
                loadingName: 'statusPrintReprint',
                show: () => ['error', 'complete', 'cancelled'].includes(this.printer_state),
                click: this.btnReprintJob,
            },
            {
                text: this.$t('Panels.StatusPanel.ClearPrintStats') as string,
                variant: 'default',
                icon: Brush,
                loadingName: 'statusPrintClear',
                show: () => ['error', 'complete', 'cancelled'].includes(this.printer_state),
                click: this.btnClearJob,
            },
        ]
    }

    get actions(): StatusAction[] {
        return this.allActions.filter((a) => a.show())
    }

    get moreActions(): SsMenuItem[] {
        const items: SsMenuItem[] = []
        if (this.canExcludeObjects)
            items.push({
                label: this.$t('Panels.StatusPanel.ExcludeObject.ExcludeObject') as string,
                icon: SquareDashedMousePointer,
                action: this.btnExcludeObject,
            })
        if (this.canPauseAtLayer)
            items.push({
                label: this.$t('Panels.StatusPanel.PauseAtLayer.PauseAtLayer') as string,
                icon: Layers,
                action: this.btnPauseAtLayer,
            })
        return items
    }

    /* ---------- tabs ---------- */

    get jobsCount(): number {
        return this.$store.getters['server/jobQueue/getJobsCount']
    }

    get displayFilesTab(): boolean {
        return (this.$store.state.gui.uiSettings.dashboardFilesLimit ?? 5) > 0
    }

    get displayHistoryTab(): boolean {
        return (this.$store.state.gui.uiSettings.dashboardHistoryLimit ?? 5) > 0
    }

    get tabs(): SsTab[] {
        const tabs: SsTab[] = []
        if (this.displayFilesTab)
            tabs.push({ value: 'files', icon: Files, title: this.$t('Ss.Status.RecentFiles') as string })
        if (this.displayHistoryTab)
            tabs.push({ value: 'history', icon: History, title: this.$t('Ss.Status.RecentHistory') as string })
        tabs.push({
            value: 'jobqueue',
            icon: ListOrdered,
            title: this.$t('Ss.Status.JobQueue') as string,
            badge: this.jobsCount,
            badgeActive: this.jobsCount > 0,
        })
        return tabs
    }

    @Watch('liveFlow')
    onLiveFlow(newVal: number | null): void {
        if (newVal && newVal > this.maxFlow) this.maxFlow = newVal
    }

    mounted(): void {
        if (!this.displayFilesTab) this.activeTab = this.displayHistoryTab ? 'history' : 'jobqueue'
    }

    formatDurationOrDash(seconds: number): string {
        if (!seconds) return '--'
        const prefix = seconds < 0 ? '-' : ''
        let abs = Math.abs(seconds)
        const h = Math.floor(abs / 3600)
        abs %= 3600
        const m = ('0' + Math.floor(abs / 60)).slice(-2)
        const s = ('0' + Math.floor(abs % 60)).slice(-2)
        return `${prefix}${h}:${m}:${s}`
    }

    clearDisplayMessage(): void {
        this.$socket.emit('printer.gcode.script', { script: 'M117' })
    }

    updateShowDialog(newVal: boolean): void {
        this.boolShowObjects = newVal
    }

    btnPauseJob(): void {
        this.$socket.emit('printer.print.pause', {}, { loading: 'statusPrintPause' })
    }

    btnResumeJob(): void {
        this.$socket.emit('printer.print.resume', {}, { loading: 'statusPrintResume' })
    }

    btnExcludeObject(): void {
        this.boolShowObjects = true
    }

    btnPauseAtLayer(): void {
        this.boolShowPauseAtLayer = true
    }

    btnCancelJob(): void {
        if (this.$store.state.gui.uiSettings.confirmOnCancelJob) {
            this.showCancelJobDialog = true
            return
        }
        this.cancelJob()
    }

    cancelJob(): void {
        this.$socket.emit('printer.print.cancel', {}, { loading: 'statusPrintCancel' })
    }

    btnClearJob(): void {
        this.$socket.emit('printer.gcode.script', { script: 'SDCARD_RESET_FILE' }, { loading: 'statusPrintClear' })
    }

    btnReprintJob(): void {
        this.$socket.emit('printer.print.start', { filename: this.current_filename }, { loading: 'statusPrintReprint' })
    }
}
</script>

<style scoped>
.st {
    container-type: inline-size;
    display: grid;
    /* long file and object names ellipsize instead of widening the card's content */
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    padding: 6px 18px 18px;
}
.st__top {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 16px;
}
.st__thumb {
    display: grid;
    place-items: center;
    width: 92px;
    height: 92px;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 12px;
    background: radial-gradient(120% 90% at 50% 20%, #1d1d22, var(--ss-well));
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
    color: var(--ss-icon);
    flex: none;
}
button.st__thumb {
    cursor: zoom-in;
}
.st__thumb img {
    width: 100%;
    height: 100%;
    object-fit: contain;
}
.st__preview {
    padding: 10px;
    background: var(--ss-well);
}
.st__preview img {
    display: block;
    width: 100%;
    height: auto;
}
.st__meta {
    display: grid;
    gap: 6px;
    min-width: 0;
}
.st__state {
    margin-left: 4px;
}
.st__name {
    overflow: hidden;
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.01em;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.st__sub {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    color: var(--ss-text);
    font-size: 12.5px;
}
.st__dot {
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: var(--ss-text-faint);
}
.st__pct {
    display: flex;
    align-items: baseline;
    font-size: 46px;
    font-weight: 600;
    letter-spacing: -0.03em;
    line-height: 1;
}
.st__pct small {
    margin-left: 2px;
    color: var(--ss-text);
    font-size: 22px;
    letter-spacing: 0;
}
.st__stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
}
.st__stat {
    display: grid;
    gap: 3px;
    min-width: 0;
    border-radius: var(--ss-r-sm);
    outline: none;
}
.st__stat:focus-visible {
    box-shadow: 0 0 0 2px var(--ss-accent);
}
.st__label {
    color: var(--ss-text);
    font-size: 12px;
}
.st__val {
    overflow: hidden;
    font-size: 15px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.st__msg {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 6px 8px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
    color: var(--ss-text);
    font-size: 13px;
}
.st__msg span {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
}
.st__msg :deep(.ss-icon) {
    color: var(--ss-icon);
}
.st__msg--warn :deep(.ss-icon) {
    color: var(--ss-warning-text);
}
.st__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}
.st__tabs {
    margin: 0 8px;
}
.st__tab {
    padding-bottom: 6px;
}
/* The reused Vuetify tab contents sit on the card's own surface */
.st__tab :deep(.v-sheet),
.st__tab :deep(.v-card),
.st__tab :deep(.v-data-table) {
    background: transparent !important;
}
@container (max-width: 360px) {
    .st__stats {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
@media (max-width: 599px) {
    .st__top {
        grid-template-columns: auto minmax(0, 1fr);
    }
    .st__thumb {
        width: 72px;
        height: 72px;
    }
    .st__pct {
        grid-column: 1 / -1;
        font-size: 40px;
    }
    .st__stats {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
</style>
