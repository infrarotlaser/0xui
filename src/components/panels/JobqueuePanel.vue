<template>
    <ss-panel :title="$t('JobQueue.JobQueue')" card-class="jobqueue-panel">
        <template #buttons-title>
            <ss-badge v-if="jobsCount">{{ jobsCount }}</ss-badge>
        </template>
        <template #buttons>
            <ss-button
                v-if="queueState === 'paused'"
                size="sm"
                variant="primary"
                :icon="icons.Play"
                :loading="loadings.includes('startJobqueue')"
                :disabled="!klipperReadyForGui"
                @click="startJobqueue">
                {{ $t('JobQueue.Start') }}
            </ss-button>
            <ss-button
                v-if="['ready', 'loading'].includes(queueState)"
                size="sm"
                :icon="icons.Pause"
                :loading="loadings.includes('pauseJobqueue')"
                class="jq__pause"
                @click="pauseJobqueue">
                {{ $t('JobQueue.Pause') }}
            </ss-button>
        </template>

        <div v-if="jobs.length" class="jq">
            <draggable
                v-model="joblist"
                handle=".handle"
                class="jobqueue-list"
                ghost-class="ghost"
                group="jobs"
                :force-fallback="true"
                @end="updateOrder">
                <jobqueue-entry v-for="job in jobs" :key="job.job_id" :job="job" :show-handle="true" />
            </draggable>
            <jobqueue-entry-sum :jobs="jobs" />
        </div>
        <p v-else class="jq__empty">{{ $t('JobQueue.Empty') }}</p>
    </ss-panel>
</template>

<script lang="ts">
/**
 * The job queue (Mainsail JobqueuePanel), shown as the prototype's "Up next"
 * card on the files page: start or pause the queue, reorder by dragging the
 * handles (server/jobQueue/changePosition), totals and ETA below.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Pause, Play } from 'lucide'
import draggable from 'vuedraggable'
import BaseMixin from '@/components/mixins/base'
import JobqueueEntry from '@/components/panels/Status/JobqueueEntry.vue'
import JobqueueEntrySum from '@/components/panels/Status/JobqueueEntrySum.vue'
import { DraggableEndEvent } from '@/types/vuedraggable'
import { ServerJobQueueStateJob } from '@/store/server/jobQueue/types'
import SsBadge from '@/components/ss/SsBadge.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

@Component({ components: { draggable, JobqueueEntry, JobqueueEntrySum, SsBadge, SsButton, SsPanel } })
export default class JobqueuePanel extends Mixins(BaseMixin) {
    icons = { Pause, Play }

    // vuedraggable only needs a list to report indices; the rows render from `jobs` (as upstream)
    joblist = []

    get jobs(): ServerJobQueueStateJob[] {
        return this.$store.getters['server/jobQueue/getJobs']
    }

    /** Queued prints, counting combined repeats. */
    get jobsCount(): number {
        return this.jobs.reduce((sum, job) => sum + (job.combinedIds?.length ?? 0) + 1, 0)
    }

    get queueState(): string {
        return this.$store.state.server.jobQueue.queue_state ?? ''
    }

    startJobqueue(): void {
        this.$store.dispatch('server/jobQueue/start')
    }

    pauseJobqueue(): void {
        this.$store.dispatch('server/jobQueue/pause')
    }

    updateOrder(event: DraggableEndEvent): void {
        this.$store.dispatch('server/jobQueue/changePosition', {
            newIndex: event.newIndex,
            oldIndex: event.oldIndex,
        })
    }
}
</script>

<style scoped>
.jq {
    display: grid;
    padding: 0 8px 4px;
}
.jobqueue-list {
    display: grid;
    gap: 2px;
}
.jobqueue-list :deep(.ghost) {
    border-radius: var(--ss-r-md);
    background: var(--ss-accent-soft);
    opacity: 0.6;
}
.jq__pause {
    color: var(--ss-warning-text);
}
.jq__pause :deep(.ss-icon) {
    color: var(--ss-warning-text);
}
.jq__empty {
    margin: 0;
    padding: 8px 18px 18px;
    color: var(--ss-text-faint);
    font: 13px var(--ss-font);
}
</style>
