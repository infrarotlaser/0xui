<template>
    <ss-panel
        :title="$t('History.PrintHistory')"
        card-class="history-list-panel"
        :loading="loadings.includes('historyLoadAll')"
        :menu-items="menuItems"
        :menu-width="280">
        <div class="hl__bar">
            <ss-text-field v-model="search" class="hl__search" :placeholder="$t('History.Search')">
                <template #append>
                    <ss-button
                        v-if="search"
                        variant="ghost"
                        size="sm"
                        icon-only
                        :icon="icons.X"
                        :label="$t('Ss.History.ClearSearch')"
                        @click="search = ''" />
                    <ss-icon v-else :icon="icons.Search" :size="16" class="hl__searchicon" />
                </template>
            </ss-text-field>
            <span class="hl__spacer" />
            <template v-if="selectedJobsTable.length">
                <span class="hl__count">{{ $t('Ss.History.Selected', { count: selectedJobsTable.length }) }}</span>
                <ss-button size="sm" variant="danger" :icon="icons.Trash2" @click="deleteSelectedDialog = true">
                    {{ $t('Buttons.Delete') }}
                </ss-button>
            </template>
        </div>

        <ss-data-table
            v-model="selectedJobsTable"
            class="hl__table"
            :items="entries"
            :headers="tableHeaders"
            :custom-sort="sortFiles"
            :sort-by.sync="sortBy"
            :sort-desc.sync="sortDesc"
            :items-per-page.sync="countPerPage"
            :footer-props="{
                itemsPerPageText: $t('History.Jobs'),
                itemsPerPageAllText: $t('History.AllJobs'),
                itemsPerPageOptions: [10, 25, 50, 100, -1],
            }"
            item-key="select_id"
            :search="search"
            :custom-filter="advancedSearch"
            show-select>
            <template #no-data>{{ $t('History.Empty') }}</template>
            <template #item="{ item, isSelected, select }">
                <history-list-entry-job
                    v-if="item.type === 'job'"
                    :key="item.select_id"
                    :is-selected="isSelected"
                    :item="item"
                    :table-fields="tableFields"
                    @select="select" />
                <history-list-entry-maintenance
                    v-else-if="item.type === 'maintenance'"
                    :key="item.select_id"
                    :is-selected="isSelected"
                    :item="item"
                    :table-fields="tableFields"
                    @select="select" />
            </template>
        </ss-data-table>

        <ss-confirm-dialog
            v-model="deleteSelectedDialog"
            :title="$t('History.Delete')"
            :text="deleteSelectedQuestion"
            :action-label="$t('Buttons.Delete')"
            :action-icon="icons.Trash2"
            danger
            @action="deleteSelectedJobs" />
        <history-list-panel-add-maintenance v-model="addMaintenanceDialog" />
    </ss-panel>
</template>

<script lang="ts">
/**
 * The print history list (Mainsail HistoryListPanel): jobs and maintenance
 * entries in one table with search, selection, sortable and hideable
 * columns, per-status filters, CSV export, loading the complete history,
 * deleting the selection and adding maintenance. Same settings
 * (view.history.*) and RPCs as upstream; the settings and actions live in
 * the panel menu.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { DatabaseZap, Download, NotebookPen, Search, Trash2, X } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import HistoryMixin from '@/components/mixins/history'
import HistoryStatsMixin from '@/components/mixins/historyStats'
import {
    HistoryListPanelCol,
    HistoryListRowJob,
    ServerHistoryStateAllPrintStatusEntry,
} from '@/store/server/history/types'
import { GuiMaintenanceStateEntry, HistoryListRowMaintenance } from '@/store/gui/maintenance/types'
import HistoryListEntryJob from '@/components/panels/History/HistoryListEntryJob.vue'
import HistoryListEntryMaintenance from '@/components/panels/History/HistoryListEntryMaintenance.vue'
import HistoryListPanelAddMaintenance from '@/components/dialogs/HistoryListPanelAddMaintenance.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsDataTable, { SsDataTableHeader } from '@/components/ss/SsDataTable.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import SsTextField from '@/components/ss/SsTextField.vue'
import { buildHistoryCsv, downloadCsv } from '@/components/panels/History/historyCsv'
import { historyHeaders } from '@/components/panels/History/historyColumns'

export type HistoryListPanelRow = HistoryListRowJob | HistoryListRowMaintenance

@Component({
    components: {
        HistoryListEntryJob,
        HistoryListEntryMaintenance,
        HistoryListPanelAddMaintenance,
        SsButton,
        SsConfirmDialog,
        SsDataTable,
        SsIcon,
        SsPanel,
        SsTextField,
    },
})
export default class HistoryListPanel extends Mixins(BaseMixin, HistoryMixin, HistoryStatsMixin) {
    icons = { NotebookPen, Search, Trash2, X }

    search = ''
    sortBy = 'start_time'
    sortDesc = true

    addMaintenanceDialog = false
    deleteSelectedDialog = false

    get allLoaded(): boolean {
        return this.$store.state.server.history.all_loaded ?? false
    }

    get maintenanceEntries(): GuiMaintenanceStateEntry[] {
        return this.$store.getters['gui/maintenance/getEntries'] ?? []
    }

    /** Jobs and (only while sorted by start time, as upstream) maintenance entries. */
    get entries(): HistoryListPanelRow[] {
        let entries: HistoryListPanelRow[] = []

        if (this.showPrintJobs) {
            entries = [...this.jobs].map((job) => ({ ...job, type: 'job', select_id: `job_${job.job_id}` }))
        }

        if (this.sortBy !== 'start_time') return entries

        if (this.showMaintenanceEntries) {
            entries = [
                ...entries,
                ...this.maintenanceEntries.map((entry) => ({
                    ...entry,
                    type: 'maintenance' as const,
                    select_id: `maintenance_${entry.id}`,
                })),
            ]
        }

        return entries
    }

    get headers(): HistoryListPanelCol[] {
        return historyHeaders((key) => this.$t(key).toString(), this.moonrakerHistoryFields, this.hideColums)
    }

    get tableFields(): HistoryListPanelCol[] {
        return this.filteredHeaders.filter((col) => !['filename', 'status'].includes(col.value) && col.value !== '')
    }

    get configHeaders(): HistoryListPanelCol[] {
        return this.headers.filter((header) => header.configable)
    }

    get filteredHeaders(): HistoryListPanelCol[] {
        return this.headers.filter((header) => header.visible)
    }

    get tableHeaders(): SsDataTableHeader[] {
        return this.filteredHeaders.map((h) => ({
            ...h,
            text: h.text,
            value: h.value,
            sortable: h.value !== '' && h.value !== 'status',
            align: h.value === 'status' ? 'end' : 'start',
        }))
    }

    get countPerPage(): number {
        return this.$store.state.gui.view.history.countPerPage ?? 10
    }

    set countPerPage(newVal: number) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.history.countPerPage', value: newVal })
    }

    get hideColums(): string[] {
        return this.$store.state.gui.view.history.hideColums ?? []
    }

    get showMaintenanceEntries(): boolean {
        return this.$store.state.gui.view.history.showMaintenanceEntries
    }

    set showMaintenanceEntries(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.history.showMaintenanceEntries', value: newVal })
    }

    get showPrintJobs(): boolean {
        return this.$store.state.gui.view.history.showPrintJobs
    }

    set showPrintJobs(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.history.showPrintJobs', value: newVal })
    }

    get selectedJobsTable(): HistoryListPanelRow[] {
        return this.$store.state.gui.view.history.selectedJobs ?? []
    }

    set selectedJobsTable(newVal: HistoryListPanelRow[]) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.history.selectedJobs', value: newVal })
    }

    get deleteSelectedQuestion(): string {
        if (this.selectedJobsTable.length === 1) return this.$t('History.DeleteSingleJobQuestion').toString()
        return this.$t('History.DeleteSelectedQuestion', { count: this.selectedJobsTable.length }).toString()
    }

    /** Upstream's cog menu and toolbar actions: load all, export, what shows, statuses, columns. */
    get menuItems(): SsMenuItem[] {
        const t = (key: string) => this.$t(key).toString()
        // The Maintenance card shows Add Maintenance; the list keeps it in its menu
        const items: SsMenuItem[] = [
            {
                label: t('History.AddMaintenance'),
                icon: this.icons.NotebookPen,
                action: () => (this.addMaintenanceDialog = true),
            },
        ]
        if (!this.allLoaded)
            items.push({ label: t('History.LoadCompleteHistory'), icon: DatabaseZap, action: this.refreshHistory })
        items.push(
            { label: t('History.TitleExportHistory'), icon: Download, action: this.exportHistory },
            { divider: true },
            { header: true, label: t('Ss.Show') },
            {
                label: t('History.MaintenanceEntries'),
                selected: !!this.showMaintenanceEntries,
                keepOpen: true,
                action: () => (this.showMaintenanceEntries = !this.showMaintenanceEntries),
            },
            {
                label: t('History.PrintJobs'),
                selected: !!this.showPrintJobs,
                keepOpen: true,
                action: () => (this.showPrintJobs = !this.showPrintJobs),
            }
        )
        if (this.printStatusArray.length) {
            items.push({ divider: true }, { header: true, label: t('History.Status') })
            this.printStatusArray.forEach((status) =>
                items.push({
                    label: `${status.displayName} (${status.value})`,
                    selected: status.showInTable,
                    keepOpen: true,
                    action: () => this.changeStatusVisible(status),
                })
            )
        }
        items.push({ divider: true }, { header: true, label: t('Ss.History.Columns') })
        this.configHeaders.forEach((header) =>
            items.push({
                label: header.text,
                selected: header.visible,
                keepOpen: true,
                action: () => this.changeColumnVisible(header.value, !header.visible),
            })
        )
        return items
    }

    refreshHistory(): void {
        this.$store.dispatch('socket/addLoading', { name: 'historyLoadAll' })
        this.$socket.emit('server.history.list', { start: 0, limit: 50 }, { action: 'server/history/getHistory' })
    }

    sortFiles(items: HistoryListPanelRow[], sortBy: string[], sortDesc: boolean[]): HistoryListPanelRow[] {
        const sortByClean = (sortBy.length ? sortBy[0] : 'filename') as keyof HistoryListPanelRow
        const sortDescClean = sortDesc[0]

        if (items === undefined) return []

        items.sort((a, b) => {
            const valueA = a[sortByClean]
            const valueB = b[sortByClean]

            if (valueA === valueB) return 0
            if (valueA === null || valueA === undefined) return -1
            if (valueB === null || valueB === undefined) return 1

            if (typeof valueA === 'string' && typeof valueB === 'string')
                return valueA.localeCompare(valueB, undefined, { sensitivity: 'base' })

            if (Array.isArray(valueA) && Array.isArray(valueB)) {
                const reducedA = valueA.reduce((sum: number, current: number) => sum + current, 0)
                const reducedB = valueB.reduce((sum: number, current: number) => sum + current, 0)
                return reducedA - reducedB
            }

            if (typeof valueA === 'number' && typeof valueB === 'number') return valueA - valueB

            return 0
        })

        if (sortDescClean) items.reverse()

        return items
    }

    /** Upstream's per-field search; the kit table passes the row, so its fields are checked here. */
    advancedSearch(_value: unknown, search: string, item: HistoryListPanelRow): boolean {
        const s = (search ?? '').toLowerCase()
        if (!s) return true
        // maintenance entries have a name instead of a filename (upstream couldn't find them)
        if (item.type === 'maintenance' && item.name?.toLowerCase().includes(s)) return true
        return this.filteredHeaders
            .filter((h) => h.value !== '' && h.filterable !== false)
            .some((h) => {
                const value = item[h.value as keyof HistoryListPanelRow]
                return value !== null && value !== undefined && value.toString().toLowerCase().indexOf(s) !== -1
            })
    }

    changeColumnVisible(name: string, value: boolean): void {
        this.$store.dispatch('gui/setHistoryColumns', { name, value })
    }

    changeStatusVisible(status: ServerHistoryStateAllPrintStatusEntry): void {
        this.$store.dispatch('gui/toggleStatusInHistoryList', status.name)
    }

    exportHistory(): void {
        const rows = this.selectedJobsTable.length ? [...this.selectedJobsTable] : [...this.entries]
        downloadCsv(
            buildHistoryCsv(rows, this.tableFields, {
                browserLocale: this.browserLocale,
                formatDateTime: (value: number) => this.formatDateTime(value),
            })
        )
    }

    deleteSelectedJobs(): void {
        this.selectedJobsTable.forEach((item) => {
            if (item.type === 'maintenance') {
                this.$store.dispatch('gui/maintenance/delete', item.id)
                return
            }
            if (!('job_id' in item)) return
            this.$socket.emit(
                'server.history.delete_job',
                { uid: item.job_id },
                { action: 'server/history/getDeletedJobs' }
            )
        })

        this.selectedJobsTable = []
    }
}
</script>

<style scoped>
.hl__bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 4px 16px 10px;
}
.hl__search {
    flex: 0 1 320px;
    min-width: 180px;
}
.hl__searchicon {
    margin-right: 6px;
    color: var(--ss-icon);
}
.hl__spacer {
    flex: 1;
}
.hl__count {
    color: var(--ss-text);
    font: 12.5px var(--ss-font);
}
.hl__table {
    padding: 0 6px 6px;
}
</style>
