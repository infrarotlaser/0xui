<template>
    <div class="filesGcodeCard">
        <div v-if="gcodeFiles.length" class="st-list">
            <status-panel-gcodefiles-entry v-for="item in gcodeFiles" :key="item.filename" :item="item" />
        </div>
        <p v-else class="st-empty">{{ $t('Panels.StatusPanel.EmptyGcodes') }}</p>
    </div>
</template>

<script lang="ts">
/**
 * Recent G-code files in the status card (Mainsail StatusPanelGcodefiles):
 * newest modified first, limited by dashboardFilesLimit and filtered by
 * dashboardFilesFilter; requests metadata for files that have none yet.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { FileStateGcodefile } from '@/store/files/types'
import StatusPanelGcodefilesEntry from '@/components/panels/Status/GcodefilesEntry.vue'

@Component({ components: { StatusPanelGcodefilesEntry } })
export default class StatusPanelGcodefiles extends Mixins(BaseMixin) {
    get filesLimit(): number {
        return this.$store.state.gui.uiSettings.dashboardFilesLimit ?? 5
    }

    get filesFilter(): string[] {
        return this.$store.state.gui.uiSettings.dashboardFilesFilter ?? []
    }

    get gcodeFiles(): FileStateGcodefile[] {
        let gcodes: FileStateGcodefile[] = this.$store.getters['files/getAllGcodes'] ?? []

        if (this.filesFilter.length > 0 && this.filesFilter.length < 3) {
            gcodes = gcodes.filter((file) => {
                if (this.filesFilter.includes('new') && file.last_status === null) return true
                if (this.filesFilter.includes('completed') && file.last_status === 'completed') return true
                return (
                    this.filesFilter.includes('failed') && file.last_status !== null && file.last_status !== 'completed'
                )
            })
        }

        gcodes = [...gcodes].sort((a, b) => b.modified.getTime() - a.modified.getTime()).slice(0, this.filesLimit)

        const requestItems = gcodes.filter((file) => !file.metadataRequested && !file.metadataPulled)
        this.$store.dispatch(
            'files/requestMetadata',
            requestItems.map((file) => ({ filename: 'gcodes/' + file.filename }))
        )

        return gcodes
    }
}
</script>

<style scoped src="./list.css"></style>
