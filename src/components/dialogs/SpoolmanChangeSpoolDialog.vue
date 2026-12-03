<template>
    <ss-dialog
        v-model="showDialog"
        :title="setActiveSpool ? $t('Panels.SpoolmanPanel.ChangeSpool') : $t('Panels.SpoolmanPanel.SelectSpool')"
        :width="800"
        persistent
        flush
        card-class="spoolman-change-spool-dialog">
        <div class="scd">
            <div class="scd__bar">
                <ss-text-field v-model="search" :placeholder="$t('Panels.SpoolmanPanel.Search')" class="scd__search">
                    <template #append>
                        <ss-icon :icon="icons.Search" :size="15" class="scd__search-icon" />
                    </template>
                </ss-text-field>
                <ss-button
                    v-if="afcLane"
                    icon-only
                    :icon="icons.Eject"
                    :label="$t('Panels.SpoolmanPanel.EjectSpool')"
                    :loading="loadings.includes('ejectSpool')"
                    @click="ejectSpool" />
                <ss-button
                    icon-only
                    :icon="icons.RefreshCw"
                    :label="$t('Panels.SpoolmanPanel.Refresh')"
                    :loading="loadings.includes('refreshSpools')"
                    @click="refreshSpools" />
                <ss-button
                    v-if="spoolManagerUrl"
                    icon-only
                    :icon="icons.Database"
                    :label="$t('Panels.SpoolmanPanel.OpenSpoolManager')"
                    @click="openSpoolManager" />
            </div>
            <ss-data-table
                :headers="headers"
                :items="spools"
                item-key="id"
                :search="search"
                sort-by="last_used"
                :sort-desc="true"
                :custom-filter="customFilter"
                :custom-sort="sortSpools">
                <template #no-data>
                    {{ spools.length ? $t('Panels.SpoolmanPanel.NoResults') : $t('Panels.SpoolmanPanel.NoSpools') }}
                </template>
                <template #item="{ item }">
                    <spoolman-change-spool-dialog-row
                        :key="item.id"
                        :spool="item"
                        :max_id_digits="max_spool_id_digits"
                        @set-spool="setSpool" />
                </template>
            </ss-data-table>
        </div>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * The spool list (Mainsail SpoolmanChangeSpoolDialog): search (also a
 * Spoolman QR code), refresh, open Spoolman, and a row per spool sorted by
 * last use. Choosing a spool makes it the active spool; with `afc-lane` it
 * links the spool to the lane (SET_SPOOL_ID, or eject); with `tool` it sets
 * the tool macro's spool_id (and save_variables) and the slicer lane data;
 * with `set-active-spool=false` it only emits `select-spool`.
 */
import { Component, Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { Database, Eject, RefreshCw, Search } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'
import { sortSpools, spoolMatches } from '@/components/panels/Spoolman/spoolmanHelpers'
import SpoolmanChangeSpoolDialogRow from '@/components/dialogs/SpoolmanChangeSpoolDialogRow.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsDataTable, { SsDataTableHeader } from '@/components/ss/SsDataTable.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

@Component({
    components: { SpoolmanChangeSpoolDialogRow, SsButton, SsDataTable, SsDialog, SsIcon, SsTextField },
})
export default class SpoolmanChangeSpoolDialog extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ required: false, default: null }) declare readonly tool?: string
    @Prop({ required: false, default: null }) declare readonly afcLane?: string
    @Prop({ required: false, default: true }) declare readonly setActiveSpool?: boolean

    icons = { Database, Eject, RefreshCw, Search }

    search = ''

    sortSpools = sortSpools

    get spools(): ServerSpoolmanStateSpool[] {
        return this.$store.state.server.spoolman.spools ?? []
    }

    get max_spool_id_digits(): number {
        const max_id = this.spools.reduce((x: number, s: ServerSpoolmanStateSpool) => Math.max(x, s.id), 0)

        return max_id.toString().length
    }

    get headers(): SsDataTableHeader[] {
        return [
            { text: ' ', value: 'spool', align: 'start', sortable: false, width: 56 },
            {
                text: this.$t('Panels.SpoolmanPanel.Filament').toString(),
                align: 'start',
                value: 'filament.name',
                sortable: false,
            },
            {
                text: this.$t('Panels.SpoolmanPanel.Material').toString(),
                align: 'center',
                value: 'filament.material',
                class: 'scd-wide',
            },
            {
                text: this.$t('Panels.SpoolmanPanel.LastUsed').toString(),
                align: 'end',
                value: 'last_used',
                class: 'scd-wide',
            },
            {
                text: this.$t('Panels.SpoolmanPanel.Weight').toString(),
                align: 'end',
                value: 'remaining_weight',
            },
        ]
    }

    get existsSaveVariables() {
        const settings = this.$store.state.printer.configfile?.settings ?? {}

        return 'save_variables' in settings
    }

    openSpoolManager() {
        window.open(this.spoolManagerUrl, '_blank')
    }

    refresh() {
        this.$store.dispatch('server/spoolman/refreshSpools')
    }

    close() {
        this.showDialog = false
    }

    refreshSpools() {
        this.$store.dispatch('server/spoolman/refreshSpools')
    }

    customFilter(_value: unknown, search: string, item: ServerSpoolmanStateSpool): boolean {
        return spoolMatches(search, item)
    }

    setSpool(spool: ServerSpoolmanStateSpool) {
        // If dialog is used for selection only, bypass setting of active spool and propogate event
        if (!this.setActiveSpool) {
            this.$emit('select-spool', spool)
            this.close()
            return
        }

        // if afcLane is set, execute SET_SPOOL_ID and close, because it's not an active printing spool change
        if (this.afcLane) {
            this.sendGcode(`SET_SPOOL_ID LANE=${this.afcLane} SPOOL_ID=${spool.id}`)
            this.close()
            return
        }

        // if tool is set
        // -> execute setMacroVariable
        // -> write to lane database
        // and close, because it's not an active printing spool change
        if (this.tool) {
            // more infos can be found in the orcaslicer repo:
            // https://github.com/OrcaSlicer/OrcaSlicer/blob/e700113b39f39b837175c680929538aa9655a9f9/src/slic3r/Utils/MoonrakerPrinterAgent.cpp#L727
            this.$socket.emit('server.database.post_item', {
                namespace: 'lane_data',
                key: this.tool,
                value: {
                    // must be a string for orcaslicer and this will be the filament slot number
                    lane: this.tool.substring(1),
                    color: spool.filament.color_hex,
                    material: spool.filament.material,
                    bed_temp: spool.filament.settings_bed_temp,
                    nozzle_temp: spool.filament.settings_extruder_temp,
                },
            })

            this.setMacroVariable(spool)
            this.close()
            return
        }

        this.$store.dispatch('server/spoolman/setActiveSpool', spool.id)

        this.close()
    }

    setMacroVariable(spool: ServerSpoolmanStateSpool) {
        // Set spool_id for tool
        this.sendGcode(`SET_GCODE_VARIABLE MACRO=${this.tool} VARIABLE=spool_id VALUE=${spool.id}`)

        // Close dialog if save_variables is not enabled
        if (!this.existsSaveVariables) {
            this.close()
            return
        }

        // Set spool_id to save_variable
        this.sendGcode(`SAVE_VARIABLE VARIABLE=${this.tool?.toLowerCase()}__spool_id VALUE=${spool.id}`)
    }

    sendGcode(gcode: string) {
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }

    ejectSpool() {
        this.sendGcode(`SET_SPOOL_ID LANE=${this.afcLane} SPOOL_ID=`)
        this.close()
    }

    @Watch('showDialog')
    onShowDialogChanged(newVal: boolean) {
        if (!newVal) return

        this.refresh()
        this.search = ''
    }
}
</script>

<style scoped>
.scd {
    container-type: inline-size;
    font-family: var(--ss-font);
}
.scd__bar {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 18px 10px;
}
.scd__search {
    flex: 0 1 300px;
    min-width: 0;
    margin-right: auto;
}
.scd__search-icon {
    margin-right: 8px;
    color: var(--ss-icon);
}
.scd :deep(.ss-dt__table th:first-child),
.scd :deep(.ss-dt__table td:first-child) {
    padding-left: 18px;
}
.scd :deep(.ss-dt__table th:last-child),
.scd :deep(.ss-dt__table td:last-child) {
    padding-right: 18px;
}
@container (max-width: 559px) {
    .scd :deep(.scd-wide) {
        display: none;
    }
    .scd__search {
        flex: 1 1 auto;
    }
}
</style>
