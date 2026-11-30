<template>
    <div class="st-entry jobqueue-list-entry">
        <ss-list-row @context="openContextMenu">
            <template #lead>
                <span v-if="showHandle" class="handle" :aria-label="$t('Ss.Status.DragToReorder')">
                    <ss-icon :icon="icons.GripVertical" :size="16" />
                </span>
                <ss-file-thumb
                    :small="thumbnails.small"
                    :big="thumbnails.big"
                    :alt="job.filename"
                    :background="bigThumbnailBackground" />
            </template>
            <span v-if="job.combinedIds?.length" class="st-count">{{ job.combinedIds.length + 1 }}x</span>
            {{ job.filename }}
            <template v-if="description" #sub>{{ description }}</template>
            <template v-if="showPrintButton && !printerIsPrinting" #trail>
                <ss-button
                    variant="ghost"
                    size="sm"
                    icon-only
                    :icon="icons.Play"
                    :label="$t('JobQueue.StartPrint')"
                    class="jq__play"
                    @click="startJobqueue" />
            </template>
        </ss-list-row>

        <ss-menu v-model="showContextMenu" :items="menuItems" :position="contextMenuPos" :label="job.filename" />
        <jobqueue-entry-change-count-dialog v-model="showChangeCountDialog" :job="job" />
    </div>
</template>

<script lang="ts">
/**
 * One queued job (Mainsail JobqueueEntry), used by the status card and the
 * job queue panel (which passes `show-handle` for dragging by `.handle`).
 * The first row can start the queue; right-click or long-press opens start
 * this job, change count and remove.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { GripVertical, Hash, ListX, Play } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { ServerJobQueueStateJob } from '@/store/server/jobQueue/types'
import JobqueueEntryChangeCountDialog from '@/components/dialogs/JobqueueEntryChangeCountDialog.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsFileThumb from '@/components/ss/SsFileThumb.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsListRow, { SsContextPoint } from '@/components/ss/SsListRow.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import { defaultBigThumbnailBackground } from '@/store/variables'
import { CLOSE_CONTEXT_MENU, EventBus } from '@/plugins/eventBus'
import { formatQueueTime, gcodeThumbnails } from '@/components/panels/Status/listHelpers'

@Component({
    components: { JobqueueEntryChangeCountDialog, SsButton, SsFileThumb, SsIcon, SsListRow, SsMenu },
})
export default class StatusPanelJobqueueEntry extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly job: ServerJobQueueStateJob
    @Prop({ type: Boolean, default: false }) declare readonly showPrintButton: boolean
    @Prop({ type: Boolean, default: false }) declare readonly showHandle: boolean

    icons = { GripVertical, Play }

    showContextMenu = false
    contextMenuPos: SsContextPoint = { x: 0, y: 0 }
    showChangeCountDialog = false

    get thumbnails() {
        return gcodeThumbnails(this.job, this.apiUrl)
    }

    get bigThumbnailBackground(): string | null {
        const bg: string = this.$store.state.gui.uiSettings.bigThumbnailBackground ?? defaultBigThumbnailBackground
        return bg.toLowerCase() === defaultBigThumbnailBackground.toLowerCase() ? null : bg
    }

    get description(): string | false {
        if (!this.job?.metadata?.metadataPulled) return false

        const filamentArray = [this.filamentLength, this.filamentWeight].filter(Boolean)
        const filament = filamentArray.length ? filamentArray.join(' / ') : '--'
        const time = formatQueueTime(this.job.metadata?.estimated_time ?? 0)

        return `${this.$t('Panels.StatusPanel.Filament')}: ${filament}, ${this.$t('Panels.StatusPanel.PrintTime')}: ${time}`
    }

    get filamentLength(): string | null {
        const length = this.job.metadata?.filament_total ?? 0
        if (length === 0) return null
        if (length >= 1000) return (length / 1000).toFixed(1) + ' m'
        return length.toFixed(0) + ' mm'
    }

    get filamentWeight(): string | null {
        const weight = this.job.metadata?.filament_weight_total ?? 0
        if (weight === 0) return null
        // Upstream divided window.length here, so 1 kg and more showed "0.0 kg"
        if (weight >= 1000) return (weight / 1000).toFixed(1) + ' kg'
        return weight.toFixed(0) + ' g'
    }

    get menuItems(): SsMenuItem[] {
        return [
            { label: this.$t('JobQueue.StartPrint').toString(), icon: Play, action: this.printJob },
            {
                label: this.$t('JobQueue.ChangeCount').toString(),
                icon: Hash,
                action: () => (this.showChangeCountDialog = true),
            },
            { label: this.$t('JobQueue.RemoveFromQueue').toString(), icon: ListX, action: this.removeFromJobqueue },
        ]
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

    printJob(): void {
        this.$store.dispatch('server/jobQueue/startByJobId', this.job.job_id)
    }

    startJobqueue(): void {
        this.$store.dispatch('server/jobQueue/start')
    }

    removeFromJobqueue(): void {
        this.$store.dispatch('server/jobQueue/deleteFromQueue', [...(this.job.combinedIds ?? []), this.job.job_id])
    }
}
</script>

<style scoped src="./list.css"></style>
<style scoped>
.handle {
    display: grid;
    place-items: center;
    width: 20px;
    margin-right: 4px;
    color: var(--ss-icon-faint);
    cursor: grab;
    touch-action: none;
}
.handle:active {
    cursor: grabbing;
}
.st-entry :deep(.ss-row__lead) {
    display: flex;
    align-items: center;
}
.jq__play {
    color: var(--ss-success-text);
}
.jq__play :deep(.ss-icon) {
    color: var(--ss-success-text);
}
</style>
