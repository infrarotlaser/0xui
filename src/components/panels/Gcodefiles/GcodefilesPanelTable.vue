<template>
    <ss-data-table
        v-model="selectedFiles"
        class="files-table"
        :items="files"
        :headers="tableHeaders"
        :custom-sort="sortFiles"
        :sort-by.sync="sortBy"
        :sort-desc.sync="sortDesc"
        :items-per-page.sync="countPerPage"
        :footer-props="{
            itemsPerPageText: $t('Files.Files'),
            itemsPerPageAllText: $t('Files.AllFiles'),
            itemsPerPageOptions: [10, 25, 50, 100, -1],
        }"
        item-key="filename"
        :search="search"
        :custom-filter="filterItem"
        show-select
        @current-items="refreshMetadata">
        <template #no-data>{{ $t('Files.Empty') }}</template>

        <template v-if="currentPath !== ''" #body.prepend>
            <gcodefiles-panel-table-row-back />
        </template>

        <template #item="{ index, item, isSelected, select }">
            <gcodefiles-panel-table-row-file
                v-if="!item.isDirectory"
                :key="`${index} ${item.filename}`"
                :item="item"
                :is-selected="isSelected"
                :select="select" />
            <gcodefiles-panel-table-row-directory
                v-else
                :key="`${index} ${item.filename}`"
                :item="item"
                :is-selected="isSelected"
                :select="select" />
        </template>
    </ss-data-table>
</template>

<script lang="ts">
/**
 * The file list (Mainsail GcodefilesPanelTable): folders first, then files,
 * sorted by the saved column and direction (view.gcodefiles.sortBy /
 * sortDesc), paged by countPerPage, filtered by every word of the search in
 * any visible column, multi-select; metadata is requested for the rows on
 * screen.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import GcodefilesMixin from '@/components/mixins/gcodefiles'
import { sortFiles } from '@/plugins/helpers'
import { FileStateGcodefile } from '@/store/files/types'
import GcodefilesPanelTableRowBack from '@/components/panels/Gcodefiles/GcodefilesPanelTableRowBack.vue'
import GcodefilesPanelTableRowDirectory from '@/components/panels/Gcodefiles/GcodefilesPanelTableRowDirectory.vue'
import GcodefilesPanelTableRowFile from '@/components/panels/Gcodefiles/GcodefilesPanelTableRowFile.vue'
import SsDataTable, { SsDataTableHeader } from '@/components/ss/SsDataTable.vue'

@Component({
    components: {
        GcodefilesPanelTableRowBack,
        GcodefilesPanelTableRowDirectory,
        GcodefilesPanelTableRowFile,
        SsDataTable,
    },
})
export default class GcodefilesPanelTable extends Mixins(BaseMixin, GcodefilesMixin) {
    sortFiles = sortFiles

    get tableHeaders(): SsDataTableHeader[] {
        return this.filteredHeaders.map((header) => ({
            text: header.text,
            value: header.value,
            sortable: header.sortable,
            class: header.class,
            width: header.value === '' ? 44 : undefined,
            align: header.value === 'status' ? 'end' : 'start',
        }))
    }

    get sortBy(): string {
        return this.$store.state.gui.view.gcodefiles.sortBy ?? 'modified'
    }

    set sortBy(newVal: string) {
        // Unsorting falls back to the default column, like upstream
        this.$store.dispatch('gui/saveSetting', { name: 'view.gcodefiles.sortBy', value: newVal ?? 'modified' })
    }

    get sortDesc(): boolean {
        return this.$store.state.gui.view.gcodefiles.sortDesc ?? true
    }

    set sortDesc(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.gcodefiles.sortDesc', value: newVal ?? false })
    }

    get countPerPage(): number {
        return this.$store.state.gui.view.gcodefiles.countPerPage ?? 10
    }

    set countPerPage(newVal: number) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.gcodefiles.countPerPage', value: newVal })
    }

    advancedSearch(value: unknown, search: string | null): boolean {
        if (search === null) return false
        if (typeof value !== 'string') return false

        const text = value.toLowerCase()
        return search
            .toLowerCase()
            .split(' ')
            .every((word) => text.includes(word))
    }

    /** Vuetify ran the custom filter per visible column; a row matches when any column does. */
    filterItem(_value: unknown, search: string, item: FileStateGcodefile): boolean {
        return this.filteredHeaders.some((header) => this.advancedSearch(item[header.value], search))
    }

    refreshMetadata(data: FileStateGcodefile[]): void {
        const items = data.filter((file) => !file.isDirectory && !file.metadataRequested && !file.metadataPulled)
        if (!items.length) return

        this.$store.dispatch(
            'files/requestMetadata',
            items.map((file) => ({ filename: 'gcodes' + this.currentPath + '/' + file.filename }))
        )
    }
}
</script>

<style scoped>
.files-table :deep(.file-row) {
    cursor: pointer;
    user-select: none;
}
.files-table :deep(.file-row--drop) {
    background: var(--ss-accent-soft) !important;
}
</style>
