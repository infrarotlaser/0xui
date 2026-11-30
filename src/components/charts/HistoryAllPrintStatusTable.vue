<template>
    <table class="hst">
        <tbody>
            <history-all-print-status-table-item
                v-for="status in printStatusArrayChart"
                :key="status.name"
                :item="status"
                :value-name="valueName" />
        </tbody>
    </table>
</template>

<script lang="ts">
/**
 * Print results as a table (Mainsail HistoryAllPrintStatusTable), by job
 * count, filament or time.
 */
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import HistoryStatsMixin from '@/components/mixins/historyStats'
import HistoryAllPrintStatusTableItem from '@/components/charts/HistoryAllPrintStatusTableItem.vue'
import { HistoryStatsValueNames } from '@/store/server/history/types'

@Component({ components: { HistoryAllPrintStatusTableItem } })
export default class HistoryAllPrintStatusTable extends Mixins(BaseMixin, HistoryStatsMixin) {
    @Prop({ type: String, default: 'amount' }) valueName!: HistoryStatsValueNames
}
</script>

<style scoped>
.hst {
    width: 100%;
    border-collapse: collapse;
    font: 13px var(--ss-font);
}
</style>
