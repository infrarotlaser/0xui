<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('History.JobDetails').toString()"
        :width="560"
        card-class="history-detail-dialog">
        <template #icon><ss-icon :icon="icons.FileClock" :size="18" class="hdd__icon" /></template>
        <dl class="hdd">
            <div v-for="(entry, index) in entries" :key="'history_detail_entry_' + index" class="hdd__row">
                <dt>{{ entry.name }}</dt>
                <dd>{{ entry.value }}</dd>
            </div>
        </dl>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Everything Moonraker knows about one print job (Mainsail
 * HistoryListPanelDetailsDialog): file, status, times, filament, first
 * layer, slicer and the history fields of [sensor] sections.
 */
import { Component, Mixins, Prop, VModel } from 'vue-property-decorator'
import { FileClock } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { ServerHistoryStateJob } from '@/store/server/history/types'
import { formatFilesize, formatPrintTime } from '@/plugins/helpers'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsDialog, SsIcon } })
export default class HistoryListPanelDetailsDialog extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: Object, required: true }) declare readonly job: ServerHistoryStateJob

    icons = { FileClock }
    formatFilesize = formatFilesize
    formatPrintTime = formatPrintTime

    get entries() {
        const entries: { name: string; value: string | null; exists: boolean }[] = [
            {
                name: this.$t('History.Filename').toString(),
                value: this.job.filename,
                exists: true,
            },
            {
                name: this.$t('History.Filesize').toString(),
                value: formatFilesize(this.job.metadata?.filesize ?? 0),
                exists: (this.job.metadata?.filesize ?? 0) > 0,
            },
            {
                name: this.$t('History.LastModified').toString(),
                value: this.formatDateTime((this.job.metadata?.modified ?? 0) * 1000),
                exists: (this.job.metadata?.modified ?? 0) > 0,
            },
            {
                name: this.$t('History.Status').toString(),
                value: this.$te(`History.StatusValues.${this.job.status}`, 'en')
                    ? this.$t(`History.StatusValues.${this.job.status}`).toString()
                    : this.job.status,
                exists: true,
            },
            {
                name: this.$t('History.StartTime').toString(),
                value: this.formatDateTime(this.job.start_time * 1000),
                exists: true,
            },
            {
                name: this.$t('History.EndTime').toString(),
                value: this.formatDateTime(this.job.end_time * 1000),
                exists: this.job.end_time > 0,
            },
            {
                name: this.$t('History.EstimatedTime').toString(),
                value: this.formatPrintTime(this.job.metadata?.estimated_time ?? 0),
                exists: this.job.metadata && 'estimated_time' in this.job.metadata,
            },
            {
                name: this.$t('History.PrintDuration').toString(),
                value: this.formatPrintTime(this.job.print_duration ?? 0),
                exists: this.job.print_duration > 0,
            },
            {
                name: this.$t('History.TotalDuration').toString(),
                value: this.formatPrintTime(this.job.total_duration ?? 0),
                exists: this.job.total_duration > 0,
            },
            {
                name: this.$t('History.EstimatedFilamentWeight').toString(),
                value: `${Math.round((this.job.metadata?.filament_weight_total ?? 0) * 100) / 100} g`,
                exists: this.job.metadata && 'filament_weight_total' in this.job.metadata,
            },
            {
                name: this.$t('History.EstimatedFilament').toString(),
                value: `${Math.round(this.job.metadata?.filament_total ?? 0)} mm`,
                exists: this.job.metadata && 'filament_total' in this.job.metadata,
            },
            {
                name: this.$t('History.FilamentUsed').toString(),
                // upstream read metadata.filament_used, which file metadata doesn't have
                value: `${Math.round(this.job.filament_used ?? 0)} mm`,
                exists: (this.job.filament_used ?? 0) > 0,
            },
            {
                name: this.$t('History.FirstLayerExtTemp').toString(),
                value: `${this.job.metadata?.first_layer_extr_temp ?? 0} °C`,
                exists: this.job.metadata && 'first_layer_extr_temp' in this.job.metadata,
            },
            {
                name: this.$t('History.FirstLayerBedTemp').toString(),
                value: `${this.job.metadata?.first_layer_bed_temp ?? 0} °C`,
                exists: this.job.metadata && 'first_layer_bed_temp' in this.job.metadata,
            },
            {
                name: this.$t('History.FirstLayerHeight').toString(),
                value: `${this.job.metadata?.first_layer_height ?? 0} mm`,
                exists: this.job.metadata && 'first_layer_height' in this.job.metadata,
            },
            {
                name: this.$t('History.LayerHeight').toString(),
                value: `${this.job.metadata?.layer_height ?? 0} mm`,
                exists: this.job.metadata && 'layer_height' in this.job.metadata,
            },
            {
                name: this.$t('History.ObjectHeight').toString(),
                value: `${this.job.metadata?.object_height ?? 0} mm`,
                exists: this.job.metadata && 'object_height' in this.job.metadata,
            },
            {
                name: this.$t('History.Slicer').toString(),
                value: this.job.metadata?.slicer ?? '--',
                exists: this.job.metadata && 'slicer' in this.job.metadata,
            },
            {
                name: this.$t('History.SlicerVersion').toString(),
                value: this.job.metadata?.slicer_version ?? '--',
                exists: this.job.metadata && 'slicer_version' in this.job.metadata,
            },
        ]

        if ('auxiliary_data' in this.job) {
            this.job.auxiliary_data?.forEach((data) => {
                let value = data.value?.toString() ?? ''
                if (!Array.isArray(data.value)) {
                    value = `${Math.round(data.value * 1000) / 1000} ${data.units}`
                }
                if (value === '') value = '--'

                entries.push({
                    name: data.description,
                    value,
                    exists: true,
                })
            })
        }

        return entries.filter((entry) => entry.exists)
    }

    closeDialog(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.hdd {
    display: grid;
    max-height: min(60vh, 460px);
    margin: 0;
    overflow-y: auto;
    font-family: var(--ss-font);
}
.hdd__row {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding: 9px 0;
    border-bottom: 1px solid var(--ss-line-faint);
    font-size: 13px;
}
.hdd__row:last-child {
    border-bottom: 0;
}
.hdd__row dt {
    color: var(--ss-text);
}
.hdd__row dd {
    margin: 0;
    color: var(--ss-text-strong);
    font-variant-numeric: tabular-nums;
    text-align: right;
    overflow-wrap: anywhere;
}
.hdd__icon {
    color: var(--ss-icon);
}
</style>
