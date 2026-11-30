<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('History.Maintenance')"
        :width="520"
        persistent
        card-class="history-maintenance-dialog">
        <template #icon><ss-icon :icon="icons.Notebook" :size="18" class="hmd__icon" /></template>
        <template #header-actions>
            <ss-button
                variant="ghost"
                size="sm"
                icon-only
                :icon="icons.Pencil"
                :label="$t('History.EditMaintenance')"
                @click="showEditDialog = true" />
        </template>
        <div class="hmdt">
            <div class="hmdt__date">{{ date }}</div>
            <h3 class="hmdt__name">{{ item.name }}</h3>
            <p v-if="item.note" class="hmdt__note">{{ item.note }}</p>
            <ol class="hmdt__line">
                <li class="hmdt__point">
                    <strong>{{ outputFirstPointOfHistory }}</strong>
                </li>
                <history-list-panel-detail-maintenance-history-entry
                    v-for="entry in history"
                    :key="entry.id"
                    :item="entry"
                    :current="entry.id === item.id"
                    :last="entry.id === history[history.length - 1].id" />
            </ol>
        </div>
        <template #actions>
            <ss-button variant="ghost" @click="closeDialog">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button v-if="showPerformButton" variant="primary" :icon="icons.Check" @click="showPerformDialog = true">
                {{ $t('History.Perform') }}
            </ss-button>
        </template>

        <history-list-panel-perform-maintenance
            v-model="showPerformDialog"
            :item="item"
            @close-details-dialog="closeDialog" />
        <history-list-panel-edit-maintenance v-model="showEditDialog" :item="item" />
    </ss-dialog>
</template>

<script lang="ts">
/**
 * One maintenance entry (Mainsail HistoryListPanelDetailMaintenance): when
 * it was created, its note, and its history (each perform of a repeating
 * entry, newest first) with the goals; edit and perform from here.
 */
import { Component, Mixins, Prop, VModel } from 'vue-property-decorator'
import { Check, Notebook, Pencil } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { GuiMaintenanceStateEntry } from '@/store/gui/maintenance/types'
import HistoryListPanelDetailMaintenanceHistoryEntry from '@/components/dialogs/HistoryListPanelDetailMaintenanceHistoryEntry.vue'
import HistoryListPanelEditMaintenance from '@/components/dialogs/HistoryListPanelEditMaintenance.vue'
import HistoryListPanelPerformMaintenance from '@/components/dialogs/HistoryListPanelPerformMaintenance.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({
    components: {
        HistoryListPanelDetailMaintenanceHistoryEntry,
        HistoryListPanelEditMaintenance,
        HistoryListPanelPerformMaintenance,
        SsButton,
        SsDialog,
        SsIcon,
    },
})
export default class HistoryListPanelDetailMaintenance extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: Object, required: true }) declare readonly item: GuiMaintenanceStateEntry

    icons = { Check, Notebook, Pencil }

    showEditDialog = false
    showPerformDialog = false

    get date(): string {
        return this.formatDateTime(this.item.start_time * 1000, false)
    }

    get showPerformButton(): boolean {
        if (this.item.end_time) return false
        return !!this.item.reminder?.type
    }

    get allEntries(): GuiMaintenanceStateEntry[] {
        return this.$store.getters['gui/maintenance/getEntries'] ?? []
    }

    /** This entry and the ones it was rescheduled from, newest first. */
    get history(): GuiMaintenanceStateEntry[] {
        const array: GuiMaintenanceStateEntry[] = []
        const seen = new Set<string>()
        let latestEntryId: string | null | undefined = this.item.id
        while (latestEntryId && !seen.has(latestEntryId)) {
            seen.add(latestEntryId)
            const entry = this.allEntries.find((e) => e.id === latestEntryId)
            if (!entry) break
            array.push(entry)
            latestEntryId = entry.last_entry
        }
        return array
    }

    get outputFirstPointOfHistory(): string {
        if (!this.item.reminder?.type) return this.$t('History.EntrySince').toString()
        if (this.item.end_time === null) return this.$t('History.EntryNextPerform').toString()
        return this.$t('History.EntryPerformedAt', {
            date: this.formatDateTime(this.item.end_time * 1000),
        }).toString()
    }

    closeDialog(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.hmd__icon {
    color: var(--ss-icon);
}
.hmdt {
    display: grid;
    gap: 6px;
    max-height: min(60vh, 420px);
    overflow-y: auto;
    font-family: var(--ss-font);
}
.hmdt__date {
    color: var(--ss-text-faint);
    font-size: 12px;
}
.hmdt__name {
    margin: 0;
    color: var(--ss-text-strong);
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.01em;
}
.hmdt__note {
    margin: 0;
    color: var(--ss-text);
    font-size: 13px;
    line-height: 1.5;
    white-space: pre-line;
}
.hmdt__line {
    display: grid;
    gap: 0;
    margin: 10px 0 0;
    padding: 12px 0 0 16px;
    border-top: 1px solid var(--ss-line-faint);
    list-style: none;
}
.hmdt__point {
    position: relative;
    padding: 0 0 10px 14px;
    border-left: 1px solid var(--ss-line);
    color: var(--ss-text-strong);
    font-size: 13px;
}
.hmdt__point::before {
    content: '';
    position: absolute;
    top: 4px;
    left: -5px;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--ss-accent);
}
</style>
