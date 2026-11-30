<template>
    <div v-if="existGcodesRootDirectory" class="files" :class="{ 'files--queue': showJobQueue }">
        <gcodefiles-panel class="files__main" />
        <jobqueue-panel v-if="showJobQueue" class="files__queue" />
    </div>
    <div v-else class="files__missing" role="alert">
        <ss-icon :icon="icons.Lock" :size="18" />
        <span>{{ $t('Files.GcodesRootDirectoryDoesntExists') }}</span>
    </div>
</template>

<script lang="ts">
/**
 * G-code files page (Mainsail PageFiles): the file browser, and the job
 * queue beside it (above it on narrow screens) while jobs are queued.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Lock } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import GcodefilesPanel from '@/components/panels/GcodefilesPanel.vue'
import JobqueuePanel from '@/components/panels/JobqueuePanel.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { GcodefilesPanel, JobqueuePanel, SsIcon } })
export default class PageFiles extends Mixins(BaseMixin) {
    icons = { Lock }

    get queued_jobs() {
        return this.$store.state.server.jobQueue.queued_jobs ?? []
    }

    get showJobQueue(): boolean {
        return this.moonrakerComponents.includes('job_queue') && this.queued_jobs.length > 0
    }
}
</script>

<style scoped>
.files {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    align-items: start;
}
.files__queue {
    order: -1;
}
.files > :deep(*) {
    margin-bottom: 0 !important;
}
@media (min-width: 960px) {
    .files--queue {
        grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
    }
    .files__queue {
        order: 0;
    }
}
.files__missing {
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: 500px;
    margin: 24px auto 0;
    padding: 12px 16px;
    border-radius: var(--ss-r-card);
    background: var(--ss-warning-soft);
    color: var(--ss-warning-text);
    font: 13px var(--ss-font);
}
</style>
