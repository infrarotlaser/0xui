<template>
    <div class="history">
        <div v-if="jobsCombined.length" class="st-list">
            <status-panel-history-entry v-for="job in jobsCombined" :key="job.job_id" :job="job" />
        </div>
        <p v-else class="st-empty">{{ $t('Panels.StatusPanel.EmptyHistory') }}</p>
    </div>
</template>

<script lang="ts">
/**
 * Recent print history in the status card (Mainsail StatusPanelHistory):
 * consecutive runs of the same file (same UUID and result) merge into one
 * row with a count, up to dashboardHistoryLimit rows.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import StatusPanelHistoryEntry from '@/components/panels/Status/HistoryEntry.vue'
import { ServerHistoryStateJob, ServerHistoryStateJobWithCount } from '@/store/server/history/types'

@Component({ components: { StatusPanelHistoryEntry } })
export default class StatusPanelHistory extends Mixins(BaseMixin) {
    get jobs(): ServerHistoryStateJob[] {
        return this.$store.state.server.history.jobs ?? []
    }

    get maxLength(): number {
        return this.$store.state.gui.uiSettings.dashboardHistoryLimit ?? 5
    }

    get jobsCombined(): ServerHistoryStateJobWithCount[] {
        const jobs: ServerHistoryStateJobWithCount[] = []

        for (const job of this.jobs) {
            const lastJob = jobs[jobs.length - 1]
            if (
                lastJob &&
                (lastJob.metadata.uuid ?? null) === (job.metadata.uuid ?? null) &&
                lastJob.status === job.status
            ) {
                lastJob.filament_used += job.filament_used
                lastJob.print_duration += job.print_duration
                lastJob.total_duration += job.total_duration
                lastJob.count += 1
                continue
            }

            if (jobs.length >= this.maxLength) break

            jobs.push({ ...job, count: 1 })
        }

        return jobs
    }
}
</script>

<style scoped src="./list.css"></style>
