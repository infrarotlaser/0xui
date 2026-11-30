<template>
    <tr class="hsti">
        <td>
            <span class="hsti__dot" :style="{ background: color }" />
            {{ item.displayName }}
        </td>
        <td class="hsti__value">{{ value }}</td>
    </tr>
</template>

<script lang="ts">
/**
 * One result row of the print status table (Mainsail
 * HistoryAllPrintStatusTableItem). Fixes upstream's filament value, which
 * rounded to whole meters before showing two decimals ("5.00 m").
 */
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { HistoryStatsValueNames, ServerHistoryStateAllPrintStatusEntry } from '@/store/server/history/types'
import { formatPrintTime } from '@/plugins/helpers'
import { readChartTokens, statusColor } from '@/components/panels/History/historyHelpers'

@Component
export default class HistoryAllPrintStatusTableItem extends Mixins(BaseMixin) {
    @Prop({ type: Object }) declare readonly item: ServerHistoryStateAllPrintStatusEntry
    @Prop({ type: String, default: 'amount' }) declare readonly valueName: HistoryStatsValueNames

    get color(): string {
        return statusColor(this.item.name, readChartTokens())
    }

    get value(): string {
        if (this.valueName === 'filament') {
            if (this.item.value > 1000) return (this.item.value / 1000).toFixed(2) + ' m'
            return this.item.value.toFixed(0) + ' mm'
        }
        if (this.valueName === 'time') return formatPrintTime(this.item.value, false)
        return this.item.value.toString()
    }
}
</script>

<style scoped>
.hsti td {
    height: 36px;
    padding: 0 4px;
    border-bottom: 1px solid var(--ss-line-faint);
    color: var(--ss-text);
}
.hsti:last-child td {
    border-bottom: 0;
}
.hsti__dot {
    display: inline-block;
    width: 8px;
    height: 8px;
    margin-right: 8px;
    border-radius: 50%;
    vertical-align: 1px;
}
.hsti__value {
    color: var(--ss-text-strong) !important;
    font-variant-numeric: tabular-nums;
    font-weight: 500;
    text-align: right;
}
</style>
