<template>
    <tr
        :key="item.id"
        v-longpress:600="showContextMenu"
        class="hj"
        @contextmenu="showContextMenu($event)"
        @click="detailsDialogBool = true">
        <td class="ss-dt__sel hj__sel" @click.stop>
            <ss-checkbox :value="isSelected" :label="item.name" @input="select($event)" />
        </td>
        <td class="hj__thumb">
            <span class="hj__icon hj__icon--maint" :data-done="item.end_time !== null ? '' : null">
                <ss-icon :icon="icon" :size="18" />
            </span>
        </td>
        <td class="hj__name">{{ item.name }}</td>
        <td class="hj__status">
            <ss-tooltip v-if="reminder !== null">
                <template #activator="{ on, attrs }">
                    <span class="hj__state hj__state--maint" tabindex="0" v-bind="attrs" v-on="on">
                        <ss-icon :icon="alarmIcon" :size="15" />
                    </span>
                </template>
                <div class="hj__rem">
                    <div v-if="restTextFilament">
                        <ss-icon :icon="icons.Disc3" :size="13" />
                        {{ restTextFilament }}
                    </div>
                    <div v-if="restTextPrinttime">
                        <ss-icon :icon="icons.Timer" :size="13" />
                        {{ restTextPrinttime }}
                    </div>
                    <div v-if="restTextDays">
                        <ss-icon :icon="icons.Calendar" :size="13" />
                        {{ restTextDays }}
                    </div>
                </div>
            </ss-tooltip>
        </td>
        <td v-for="(col, index) in tableFields" :key="col.value" class="hj__cell">
            <template v-if="index === 0">{{ formatDateTime(item.start_time * 1000, false) }}</template>
        </td>

        <ss-menu v-model="contextMenuBool" :items="menuItems" :position="contextMenuPos" :label="item.name" />
        <history-list-panel-detail-maintenance v-model="detailsDialogBool" :item="item" />
    </tr>
</template>

<script lang="ts">
/**
 * One maintenance row of the history list (Mainsail
 * HistoryListEntryMaintenance): open or performed icon, name, reminder goals
 * in a tooltip, the start date in the first value column (as upstream).
 * Click opens the details; right-click or long-press opens details and
 * delete.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { AlarmClock, BookCheck, Calendar, Disc3, NotebookPen, Repeat, TextSearch, Timer, Trash2 } from 'lucide'
import type { LongpressEvent } from '@/directives/longpress'
import BaseMixin from '@/components/mixins/base'
import { HistoryListPanelCol } from '@/store/server/history/types'
import { GuiMaintenanceStateEntry } from '@/store/gui/maintenance/types'
import { CLOSE_CONTEXT_MENU, EventBus } from '@/plugins/eventBus'
import HistoryListPanelDetailMaintenance from '@/components/dialogs/HistoryListPanelDetailMaintenance.vue'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'
import type { SsContextPoint } from '@/components/ss/SsListRow.vue'
import { reminderProgress, ReminderProgress } from '@/components/panels/History/historyHelpers'

@Component({ components: { HistoryListPanelDetailMaintenance, SsCheckbox, SsIcon, SsMenu, SsTooltip } })
export default class HistoryListEntryMaintenance extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly item: GuiMaintenanceStateEntry
    @Prop({ type: Array, required: true }) declare readonly tableFields: HistoryListPanelCol[]
    @Prop({ type: Boolean, required: true }) declare readonly isSelected: boolean

    icons = { Calendar, Disc3, Timer }

    detailsDialogBool = false
    contextMenuBool = false
    contextMenuPos: SsContextPoint = { x: 0, y: 0 }

    get progress(): Record<string, ReminderProgress> {
        const totals = this.$store.state.server.history.job_totals ?? {}
        const list = reminderProgress(this.item, {
            filament: totals.total_filament_used ?? 0,
            printtime: totals.total_print_time ?? 0,
            now: Date.now() / 1000,
        })
        return Object.fromEntries(list.map((p) => [p.kind, p]))
    }

    get restTextFilament(): string | false {
        if (!this.item.reminder.filament.bool) return false
        return `${this.progress.filament.used.toFixed(0)} / ${this.item.reminder.filament?.value ?? 0} m`
    }

    get restTextPrinttime(): string | false {
        if (!this.item.reminder.printtime.bool) return false
        return `${this.progress.printtime.used.toFixed(1)} / ${this.item.reminder.printtime?.value ?? 0} h`
    }

    get restTextDays(): string | false {
        if (!this.item.reminder.date.bool) return false
        return `${this.progress.date.used.toFixed(0)} / ${this.item.reminder.date?.value ?? 0} ${this.$t('History.Days')}`
    }

    get reminder(): string | null {
        return this.item.reminder?.type ?? null
    }

    get alarmIcon(): SsIconSource {
        return this.reminder === 'repeat' ? Repeat : AlarmClock
    }

    get icon(): SsIconSource {
        return this.item.end_time !== null ? BookCheck : NotebookPen
    }

    get menuItems(): SsMenuItem[] {
        return [
            {
                label: this.$t('History.Details').toString(),
                icon: TextSearch,
                action: () => (this.detailsDialogBool = true),
            },
            { divider: true },
            { label: this.$t('Buttons.Delete').toString(), icon: Trash2, tone: 'danger', action: this.deleteEntry },
        ]
    }

    mounted(): void {
        EventBus.$on(CLOSE_CONTEXT_MENU, this.closeContextMenu)
    }

    beforeDestroy(): void {
        EventBus.$off(CLOSE_CONTEXT_MENU, this.closeContextMenu)
    }

    select(newVal: boolean): void {
        this.$emit('select', newVal)
    }

    showContextMenu(e: MouseEvent | LongpressEvent): void {
        e?.preventDefault()
        EventBus.$emit(CLOSE_CONTEXT_MENU)
        this.contextMenuPos = { x: e?.clientX || e?.pageX || 0, y: e?.clientY || e?.pageY || 0 }
        this.contextMenuBool = true
    }

    closeContextMenu(): void {
        this.contextMenuBool = false
    }

    deleteEntry(): void {
        this.$store.dispatch('gui/maintenance/delete', this.item.id)
    }
}
</script>

<style scoped src="@/components/panels/History/historyRows.css"></style>
