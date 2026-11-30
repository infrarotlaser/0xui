<template>
    <div class="hist">
        <div class="hist__two">
            <history-statistics-panel />
            <history-maintenance-panel />
        </div>
        <history-list-panel />
    </div>
</template>

<script lang="ts">
/**
 * The History page, laid out like the prototype: statistics and the
 * maintenance card side by side (stacked when narrow), then the job list.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import HistoryListPanel from '@/components/panels/HistoryListPanel.vue'
import HistoryStatisticsPanel from '@/components/panels/HistoryStatisticsPanel.vue'
import HistoryMaintenancePanel from '@/components/panels/History/HistoryMaintenancePanel.vue'

@Component({ components: { HistoryListPanel, HistoryMaintenancePanel, HistoryStatisticsPanel } })
export default class PageHistory extends Mixins(BaseMixin) {}
</script>

<style scoped>
.hist {
    container-type: inline-size;
    display: grid;
    gap: 12px;
}
.hist > :deep(*) {
    margin-bottom: 0 !important;
}
.hist__two {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    align-items: start;
}
.hist__two > :deep(*) {
    margin-bottom: 0 !important;
}
@container (min-width: 880px) {
    .hist__two {
        grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
    }
}
</style>
