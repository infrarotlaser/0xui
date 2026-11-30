<template>
    <ss-panel :title="$t('History.Maintenance')" collapsible card-class="history-maintenance-panel">
        <template #buttons>
            <ss-button size="sm" variant="ghost" :icon="icons.NotebookPen" @click="addDialog = true">
                {{ $t('History.AddMaintenance') }}
            </ss-button>
        </template>

        <div class="hm">
            <p v-if="!rows.length" class="hm__empty">{{ $t('Ss.History.NoOpenMaintenance') }}</p>
            <div v-for="row in rows" :key="row.entry.id" class="hm__row">
                <div class="hm__head">
                    <button type="button" class="hm__name" @click="openDetails(row.entry)">{{ row.entry.name }}</button>
                    <small class="hm__due" :data-tone="row.tone || null">{{ row.dueText }}</small>
                    <ss-button
                        v-if="row.entry.reminder && row.entry.reminder.type"
                        size="sm"
                        :icon="icons.Check"
                        @click="openPerform(row.entry)">
                        {{ $t('Ss.History.Done') }}
                    </ss-button>
                </div>
                <ss-meter v-if="row.ratio !== null" :value="row.ratio" :tone="row.tone" :label="row.entry.name" />
            </div>
        </div>

        <history-list-panel-add-maintenance v-model="addDialog" />
        <history-list-panel-detail-maintenance v-if="selected" v-model="detailDialog" :item="selected" />
        <history-list-panel-perform-maintenance
            v-if="selected"
            v-model="performDialog"
            :item="selected"
            @close-details-dialog="performDialog = false" />
    </ss-panel>
</template>

<script lang="ts">
/**
 * The prototype's Maintenance card: every open maintenance entry with how
 * close its nearest reminder is (meter, "due in" / overdue), Done to
 * perform it (with Mainsail's note dialog), the name opens the details.
 * Entries without a reminder show since when they are open. Same store
 * actions as the history list (gui/maintenance/*).
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Check, NotebookPen } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { GuiMaintenanceStateEntry } from '@/store/gui/maintenance/types'
import HistoryListPanelAddMaintenance from '@/components/dialogs/HistoryListPanelAddMaintenance.vue'
import HistoryListPanelDetailMaintenance from '@/components/dialogs/HistoryListPanelDetailMaintenance.vue'
import HistoryListPanelPerformMaintenance from '@/components/dialogs/HistoryListPanelPerformMaintenance.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsMeter from '@/components/ss/SsMeter.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import { MaintenanceTotals, maintenanceTone, nearestReminder } from '@/components/panels/History/historyHelpers'

interface MaintenanceRow {
    entry: GuiMaintenanceStateEntry
    ratio: number | null
    tone: '' | 'warning' | 'danger'
    dueText: string
}

@Component({
    components: {
        HistoryListPanelAddMaintenance,
        HistoryListPanelDetailMaintenance,
        HistoryListPanelPerformMaintenance,
        SsButton,
        SsMeter,
        SsPanel,
    },
})
export default class HistoryMaintenancePanel extends Mixins(BaseMixin) {
    icons = { Check, NotebookPen }

    addDialog = false
    detailDialog = false
    performDialog = false
    selected: GuiMaintenanceStateEntry | null = null
    now = Date.now() / 1000
    timer: ReturnType<typeof setInterval> | null = null

    get entries(): GuiMaintenanceStateEntry[] {
        return this.$store.getters['gui/maintenance/getEntries'] ?? []
    }

    get totals(): MaintenanceTotals {
        const totals = this.$store.state.server.history.job_totals ?? {}
        return {
            filament: totals.total_filament_used ?? 0,
            printtime: totals.total_print_time ?? 0,
            now: this.now,
        }
    }

    /** Open entries, the ones closest to due first. */
    get rows(): MaintenanceRow[] {
        return this.entries
            .filter((entry) => entry.end_time === null)
            .map((entry) => this.row(entry))
            .sort((a, b) => (b.ratio ?? -1) - (a.ratio ?? -1))
    }

    mounted(): void {
        // Date based reminders move on their own; refresh once a minute
        this.timer = setInterval(() => (this.now = Date.now() / 1000), 60 * 1000)
    }

    beforeDestroy(): void {
        if (this.timer) clearInterval(this.timer)
    }

    row(entry: GuiMaintenanceStateEntry): MaintenanceRow {
        const nearest = entry.reminder?.type ? nearestReminder(entry, this.totals) : null
        if (!nearest || nearest.goal === null) {
            return {
                entry,
                ratio: null,
                tone: '',
                dueText: this.$t('Ss.History.OpenSince', {
                    date: this.formatDate(entry.start_time * 1000),
                }).toString(),
            }
        }

        const left = nearest.goal - nearest.used
        const tone = maintenanceTone(nearest.ratio)
        if (left <= 0) return { entry, ratio: nearest.ratio, tone, dueText: this.$t('Ss.History.Overdue').toString() }

        const keys = {
            filament: 'Ss.History.DueInFilament',
            printtime: 'Ss.History.DueInHours',
            date: 'Ss.History.DueInDays',
        }
        const value = nearest.kind === 'printtime' ? Math.ceil(left * 10) / 10 : Math.ceil(left)
        return { entry, ratio: nearest.ratio, tone, dueText: this.$t(keys[nearest.kind], { n: value }).toString() }
    }

    openDetails(entry: GuiMaintenanceStateEntry): void {
        this.selected = entry
        this.$nextTick(() => (this.detailDialog = true))
    }

    openPerform(entry: GuiMaintenanceStateEntry): void {
        this.selected = entry
        this.$nextTick(() => (this.performDialog = true))
    }
}
</script>

<style scoped>
.hm {
    display: grid;
    padding: 0 16px 10px;
    font-family: var(--ss-font);
}
.hm__empty {
    margin: 0;
    padding: 16px 0 10px;
    color: var(--ss-text-faint);
    font-size: 13px;
}
.hm__row {
    display: grid;
    gap: 7px;
    padding: 10px 0;
    border-bottom: 1px solid var(--ss-line-faint);
}
.hm__row:last-child {
    border-bottom: 0;
}
.hm__head {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
}
.hm__name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ss-text-strong);
    font: 500 13px var(--ss-font);
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
}
.hm__name:hover {
    color: var(--ss-accent-text);
}
.hm__name:focus-visible {
    border-radius: 3px;
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
}
.hm__due {
    flex: none;
    color: var(--ss-text);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
}
.hm__due[data-tone='warning'] {
    color: var(--ss-warning-text);
}
.hm__due[data-tone='danger'] {
    color: var(--ss-danger-text);
    font-weight: 600;
}
</style>
