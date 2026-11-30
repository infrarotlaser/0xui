<template>
    <div class="filesJobqueue">
        <div v-if="jobs.length" class="st-list">
            <jobqueue-entry
                v-for="(job, index) in jobsTable"
                :key="job.job_id"
                :job="job"
                :show-handle="false"
                :show-print-button="index === 0" />
            <jobqueue-entry-rest v-if="jobsRest.length" :jobs="jobsRest" />
        </div>
        <p v-else class="st-empty">{{ $t('Panels.StatusPanel.EmptyJobqueue') }}</p>
    </div>
</template>

<script lang="ts">
/**
 * The job queue in the status card (Mainsail StatusPanelJobqueue): the first
 * five jobs, or four and a summary row when there are more.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import JobqueueEntry from '@/components/panels/Status/JobqueueEntry.vue'
import JobqueueEntryRest from '@/components/panels/Status/JobqueueEntryRest.vue'
import { ServerJobQueueStateJob } from '@/store/server/jobQueue/types'

@Component({ components: { JobqueueEntry, JobqueueEntryRest } })
export default class StatusPanelJobqueue extends Mixins(BaseMixin) {
    get jobs(): ServerJobQueueStateJob[] {
        return this.$store.getters['server/jobQueue/getJobs'] ?? []
    }

    get maxLength(): number {
        return this.jobs.length > 5 ? 4 : 5
    }

    get jobsTable(): ServerJobQueueStateJob[] {
        return this.jobs.slice(0, this.maxLength)
    }

    get jobsRest(): ServerJobQueueStateJob[] {
        return this.jobs.slice(this.maxLength)
    }
}
</script>

<style scoped src="./list.css"></style>
