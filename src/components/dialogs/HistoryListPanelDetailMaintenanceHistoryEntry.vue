<template>
    <li class="hme">
        <div class="hme__body">
            <div class="hme__vals">
                <span v-if="restFilamentText" class="hme__val" :data-over="filamentOver ? '' : null">
                    <ss-icon :icon="icons.Disc3" :size="13" />
                    {{ restFilamentText }}
                </span>
                <span v-if="restPrinttimeText" class="hme__val" :data-over="printtimeOver ? '' : null">
                    <ss-icon :icon="icons.Timer" :size="13" />
                    {{ restPrinttimeText }}
                </span>
                <span v-if="restDaysText" class="hme__val" :data-over="daysOver ? '' : null">
                    <ss-icon :icon="icons.Calendar" :size="13" />
                    {{ restDaysText }}
                </span>
            </div>
            <p v-if="item.perform_note" class="hme__note">{{ item.perform_note }}</p>
        </div>
        <div class="hme__point" :data-last="last ? '' : null">
            <strong>{{ dateText }}</strong>
        </div>
    </li>
</template>

<script lang="ts">
/**
 * One step of a maintenance entry's history (Mainsail
 * HistoryListPanelDetailMaintenanceHistoryEntry): what was used since it
 * started (against the goals while it is the open entry, over-goal values
 * highlighted), the perform note, and when it was created or performed.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Calendar, Disc3, Timer } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { GuiMaintenanceStateEntry } from '@/store/gui/maintenance/types'
import SsIcon from '@/components/ss/SsIcon.vue'
import { reminderProgress, ReminderProgress } from '@/components/panels/History/historyHelpers'

@Component({ components: { SsIcon } })
export default class HistoryListPanelDetailMaintenanceHistoryEntry extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly item: GuiMaintenanceStateEntry
    @Prop({ type: Boolean, default: false }) declare readonly current: boolean
    @Prop({ type: Boolean, default: false }) declare readonly last: boolean

    icons = { Calendar, Disc3, Timer }

    get progress(): Record<string, ReminderProgress> {
        const totals = this.$store.state.server.history.job_totals ?? {}
        const list = reminderProgress(this.item, {
            filament: totals.total_filament_used ?? 0,
            printtime: totals.total_print_time ?? 0,
            now: Date.now() / 1000,
        })
        return Object.fromEntries(list.map((p) => [p.kind, p]))
    }

    get date(): string {
        return this.formatDateTime(this.item.start_time * 1000, false)
    }

    get dateText(): string {
        if (this.last) return this.$t('History.EntryCreatedAt', { date: this.date }).toString()
        return this.$t('History.EntryPerformedAt', { date: this.date }).toString()
    }

    /** Goals only show for the open entry that has a reminder. */
    get showGoals(): boolean {
        if (!this.item.reminder?.type) return false
        return this.current && this.item.end_time === null
    }

    text(kind: 'filament' | 'printtime' | 'date', digits: number, unit: string): string | false {
        const p = this.progress[kind]
        if (!this.showGoals) return `${p.used.toFixed(digits)} ${unit}`
        if (!this.item.reminder[kind].bool) return false
        return `${p.used.toFixed(digits)} / ${this.item.reminder[kind].value ?? 0} ${unit}`
    }

    over(kind: 'filament' | 'printtime' | 'date'): boolean {
        if (!this.showGoals || !this.item.reminder[kind].bool) return false
        return this.progress[kind].used > (this.item.reminder[kind].value ?? 0)
    }

    get restFilamentText(): string | false {
        return this.text('filament', 0, 'm')
    }

    get restPrinttimeText(): string | false {
        return this.text('printtime', 1, 'h')
    }

    get restDaysText(): string | false {
        return this.text('date', 0, this.$t('History.Days').toString())
    }

    get filamentOver(): boolean {
        return this.over('filament')
    }

    get printtimeOver(): boolean {
        return this.over('printtime')
    }

    get daysOver(): boolean {
        return this.over('date')
    }
}
</script>

<style scoped>
.hme {
    display: grid;
    font-family: var(--ss-font);
}
.hme__body {
    display: grid;
    gap: 6px;
    padding: 2px 0 12px 14px;
    border-left: 1px solid var(--ss-line);
}
.hme__vals {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    color: var(--ss-text);
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
}
.hme__val {
    display: inline-flex;
    align-items: center;
    gap: 4px;
}
.hme__val :deep(.ss-icon) {
    color: var(--ss-icon);
}
.hme__val[data-over] {
    color: var(--ss-danger-text);
    font-weight: 600;
}
.hme__val[data-over] :deep(.ss-icon) {
    color: var(--ss-danger-text);
}
.hme__note {
    margin: 0;
    color: var(--ss-text);
    font-size: 12.5px;
    line-height: 1.5;
    white-space: pre-line;
}
.hme__point {
    position: relative;
    padding: 0 0 12px 14px;
    border-left: 1px solid var(--ss-line);
    color: var(--ss-text-strong);
    font-size: 13px;
}
.hme__point[data-last] {
    padding-bottom: 4px;
    border-left-color: transparent;
}
.hme__point::before {
    content: '';
    position: absolute;
    top: 4px;
    left: -5px;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--ss-icon-faint);
}
</style>
