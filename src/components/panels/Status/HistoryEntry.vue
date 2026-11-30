<template>
    <div class="st-entry">
        <ss-list-row @context="openContextMenu">
            <template #lead>
                <ss-file-thumb
                    :small="smallThumbnail"
                    :big="bigThumbnail"
                    :alt="job.filename"
                    :background="bigThumbnailBackground" />
            </template>
            <span v-if="job.count > 1" class="st-count">{{ job.count }}x</span>
            {{ job.filename }}
            <template v-if="description" #sub>{{ description }}</template>
            <template #trail>
                <ss-tooltip :text="statusName">
                    <template #activator="{ on, attrs }">
                        <span
                            class="st-status"
                            :data-tone="status.tone"
                            :data-missing="job.exists ? null : ''"
                            v-bind="attrs"
                            v-on="on">
                            <ss-icon :icon="status.icon" :size="16" />
                        </span>
                    </template>
                </ss-tooltip>
            </template>
        </ss-list-row>

        <ss-menu v-model="showContextMenu" :items="menuItems" :position="contextMenuPos" :label="job.filename" />
        <add-batch-to-queue-dialog v-model="addBatchToQueueDialogBool" :show-toast="true" :filename="job.filename" />
        <start-print-dialog
            v-if="job.exists && file"
            v-model="startPrintDialogBool"
            :file="file"
            :current-path="currentPath" />
    </div>
</template>

<script lang="ts">
/**
 * One history row (Mainsail StatusPanelHistoryEntry): result icon, filament
 * and time; right-click or long-press opens reprint, add to queue, batch and
 * delete. Fixes upstream's status color and kg weight (see FIXES.md).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { ListPlus, Printer, Trash2 } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { FileStateFileThumbnail, FileStateGcodefile } from '@/store/files/types'
import { ServerHistoryStateJobWithCount } from '@/store/server/history/types'
import StartPrintDialog from '@/components/dialogs/StartPrintDialog.vue'
import AddBatchToQueueDialog from '@/components/dialogs/AddBatchToQueueDialog.vue'
import SsFileThumb from '@/components/ss/SsFileThumb.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsListRow, { SsContextPoint } from '@/components/ss/SsListRow.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'
import { defaultBigThumbnailBackground, thumbnailBigMin } from '@/store/variables'
import { escapePath, formatPrintTime } from '@/plugins/helpers'
import { CLOSE_CONTEXT_MENU, EventBus } from '@/plugins/eventBus'
import { isSmallThumbnail, printStatusIcon } from '@/components/panels/Status/listHelpers'

@Component({
    components: { AddBatchToQueueDialog, SsFileThumb, SsIcon, SsListRow, SsMenu, SsTooltip, StartPrintDialog },
})
export default class StatusPanelHistoryEntry extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly job: ServerHistoryStateJobWithCount

    showContextMenu = false
    contextMenuPos: SsContextPoint = { x: 0, y: 0 }

    addBatchToQueueDialogBool = false
    startPrintDialogBool = false

    get file(): FileStateGcodefile | undefined {
        return this.$store.getters['files/getFile']('gcodes/' + this.job.filename) ?? undefined
    }

    get currentPath(): string {
        const lastSlash = this.job.filename.lastIndexOf('/')
        return lastSlash > 0 ? '/' + this.job.filename.slice(0, lastSlash) : ''
    }

    get smallThumbnail(): string | null {
        const thumb = this.job.metadata?.thumbnails?.find(isSmallThumbnail)
        return thumb ? this.createThumbnailUrl(thumb) : null
    }

    get bigThumbnail(): string | null {
        const thumb = this.job.metadata?.thumbnails?.find((t) => t.width >= thumbnailBigMin)
        return thumb ? this.createThumbnailUrl(thumb) : null
    }

    get bigThumbnailBackground(): string | null {
        const bg: string = this.$store.state.gui.uiSettings.bigThumbnailBackground ?? defaultBigThumbnailBackground
        return bg.toLowerCase() === defaultBigThumbnailBackground.toLowerCase() ? null : bg
    }

    get status() {
        return printStatusIcon(this.job.status)
    }

    get statusName(): string {
        if (!this.$t(`History.StatusValues.${this.job.status}`, 'en')) return this.job.status.replace(/_/g, ' ')

        return this.$t(`History.StatusValues.${this.job.status}`).toString()
    }

    get description(): string {
        const filamentArray = [this.filamentLength, this.filamentWeight].filter(Boolean)
        const filament = filamentArray.length ? filamentArray.join(' / ') : '--'
        const output = [`${this.$t('Panels.StatusPanel.Filament')}: ${filament}`]

        if (this.estimatedTime !== '--')
            output.push(`${this.$t('Panels.StatusPanel.PrintTime')}: ${this.estimatedTime}`)
        else if (this.totalTime) output.push(`${this.$t('Panels.StatusPanel.TotalTime')}: ${this.totalTime}`)

        return output.join(', ')
    }

    get filamentLength(): string | null {
        const length = this.job.filament_used
        if (length === 0) return null
        if (length >= 1000) return (length / 1000).toFixed(1) + ' m'
        return length.toFixed(0) + ' mm'
    }

    get filamentWeight(): string | null {
        const metadataFilamentLength = this.job.metadata?.filament_total ?? 0
        const metadataFilamentWeight = this.job.metadata?.filament_weight_total ?? 0
        if (metadataFilamentLength === 0 || metadataFilamentWeight === 0) return null

        const weight = this.job.filament_used * (metadataFilamentWeight / metadataFilamentLength)
        if (weight === 0) return null
        // Upstream divided window.length here, so 1 kg and more showed "0.0 kg"
        if (weight >= 1000) return (weight / 1000).toFixed(1) + ' kg'
        return weight.toFixed(0) + ' g'
    }

    get estimatedTime(): string {
        const totalSeconds = this.job.print_duration ?? 0
        if (totalSeconds == 0) return '--'
        return formatPrintTime(totalSeconds)
    }

    get totalTime(): string | null {
        const totalSeconds: number = this.job.total_duration ?? 0
        if (totalSeconds === 0) return null
        return formatPrintTime(totalSeconds)
    }

    get isJobQueueAvailable(): boolean {
        return this.moonrakerComponents.includes('job_queue')
    }

    get menuItems(): SsMenuItem[] {
        const items: SsMenuItem[] = []
        if (this.job.exists && this.file) {
            items.push({
                label: this.$t('History.Reprint').toString(),
                icon: Printer,
                disabled: this.printerIsPrinting || !this.klipperReadyForGui,
                action: () => (this.startPrintDialogBool = true),
            })
        }
        if (this.job.exists && this.isJobQueueAvailable) {
            items.push(
                { label: this.$t('Files.AddToQueue').toString(), icon: ListPlus, action: this.addToQueue },
                {
                    label: this.$t('Files.AddBatchToQueue').toString(),
                    icon: ListPlus,
                    action: () => (this.addBatchToQueueDialogBool = true),
                }
            )
        }
        if (items.length) items.push({ divider: true })
        items.push({
            label: this.$t('Buttons.Delete').toString(),
            icon: Trash2,
            tone: 'danger',
            action: this.deleteJob,
        })
        return items
    }

    mounted(): void {
        EventBus.$on(CLOSE_CONTEXT_MENU, this.closeContextMenu)
    }

    beforeDestroy(): void {
        EventBus.$off(CLOSE_CONTEXT_MENU, this.closeContextMenu)
    }

    openContextMenu(point: SsContextPoint): void {
        EventBus.$emit(CLOSE_CONTEXT_MENU)
        this.contextMenuPos = point
        this.showContextMenu = true
    }

    closeContextMenu(): void {
        this.showContextMenu = false
    }

    addToQueue(): void {
        this.$store.dispatch('server/jobQueue/addToQueue', [this.job.filename])
        this.$toast.info(this.$t('History.AddToQueueSuccessful', { filename: this.job.filename }).toString())
    }

    deleteJob(): void {
        this.$socket.emit(
            'server.history.delete_job',
            { uid: this.job.job_id },
            { action: 'server/history/getDeletedJobs' }
        )
    }

    createThumbnailUrl(thumbnail: FileStateFileThumbnail): string {
        const slash = this.job.filename.lastIndexOf('/')
        const relativeUrl = slash !== -1 ? this.job.filename.substring(0, slash + 1) : ''

        return `${this.apiUrl}/server/files/gcodes/${escapePath(relativeUrl + thumbnail.relative_path)}?timestamp=${
            this.job.metadata.modified
        }`
    }
}
</script>

<style scoped src="./list.css"></style>
