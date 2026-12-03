<template>
    <div class="ttgd">
        <div class="ttgd__info">
            <div v-if="fileNeedsTool" class="ttgd__expects">
                <div class="ttgd__over">{{ $t('Panels.MmuPanel.TtgMapDialog.SlicerExpects') }}</div>
                <div class="ttgd__tool">
                    <span class="ttgd__swatch" :style="{ '--c': fileFilamentColor }" />
                    {{ toolName }}
                </div>
                <div class="ttgd__name">{{ fileFilamentName }}</div>
                <div class="ttgd__sub">{{ fileFilamentDetails }}</div>
                <div v-if="selectedGateWarnings.length > 0" class="ttgd__warn" role="status">
                    <p>{{ $t('Panels.MmuPanel.TtgMapDialog.Mismatch') }}</p>
                    <ul>
                        <li v-for="(warning, index) in selectedGateWarnings" :key="index">{{ warning }}</li>
                    </ul>
                </div>
            </div>
            <p v-else class="ttgd__text">{{ toolRowText }}</p>
        </div>
        <span class="ttgd__arrow" aria-hidden="true" />
        <div ref="scroll" class="ttgd__table">
            <ss-data-table
                :headers="gateTableHeaders"
                :items="gateItems"
                item-key="index"
                :items-per-page="-1"
                hide-default-footer
                :no-data-text="$t('Panels.MmuPanel.TtgMapDialog.NoGateData')">
                <template #item="{ item }">
                    <mmu-edit-ttg-map-dialog-details-row
                        :key="item.index"
                        :ref="`ttg-map-row-${item.index}`"
                        :gate="item.index"
                        :selected-gate="selectedGate"
                        @select-gate="selectGate(item.index)"
                        @select-endless-spool-group="selectEndlessSpoolGroup(item.index)" />
                </template>
            </ss-data-table>
        </div>
    </div>
</template>

<script lang="ts">
/**
 * The selected tool in the TTG dialog (Mainsail MmuEditTtgMapDialogDetails):
 * what the slicer expects for it (and mismatches with its gate), and the gates
 * to map it to: a row sends `MMU_REMAP_TTG`, the ES box toggles the gate in the
 * tool's endless spool group (`MMU_ENDLESS_SPOOL GROUPS=...`).
 */
import Component from 'vue-class-component'
import { Mixins, Prop, Watch } from 'vue-property-decorator'
import Vue from 'vue'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { GATE_UNKNOWN, TOOL_GATE_BYPASS } from '@/components/mixins/mmu'
import { FileStateGcodefile } from '@/store/files/types'
import { colorsMatch, convertStringToArray, getFileFilamentColors } from '@/plugins/helpers'
import SsDataTable, { SsDataTableHeader } from '@/components/ss/SsDataTable.vue'
import MmuEditTtgMapDialogDetailsRow from '@/components/dialogs/MmuEditTtgMapDialogDetailsRow.vue'

@Component({ components: { SsDataTable, MmuEditTtgMapDialogDetailsRow } })
export default class MmuEditTtgMapDialogDetails extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ required: true }) readonly tool!: number
    @Prop({ default: null }) readonly file!: FileStateGcodefile | null

    get toolName() {
        if (this.tool === TOOL_GATE_BYPASS) return this.$t('Panels.MmuPanel.TtgMapDialog.Bypass')

        return `T${this.tool}`
    }

    get toolRowText() {
        if (this.file && this.fileFilamentWeight === 0)
            return this.$t('Panels.MmuPanel.TtgMapDialog.ToolNotUsed', { tool: this.toolName })

        return this.$t('Panels.MmuPanel.TtgMapDialog.NoSlicerInfo', { tool: this.toolName })
    }

    get fileNeedsTool() {
        return this.file && this.fileFilamentWeight > 0
    }

    get fileFilamentColor() {
        if (!this.file) return ''
        const colors = getFileFilamentColors(this.file)

        return this.formColorString(colors[this.tool] ?? '')
    }

    get fileFilamentName() {
        const names = convertStringToArray(this.file?.filament_name ?? '')

        return names[this.tool]?.trim() ?? this.$t('Panels.MmuPanel.Unknown')
    }

    get fileFilamentTemp() {
        const temps = this.file?.filament_temps ?? []

        return temps[this.tool] ?? 0
    }

    get fileFilamentType() {
        const types = convertStringToArray(this.file?.filament_type ?? '')

        return types[this.tool]?.trim() ?? 'Unknown'
    }

    get fileFilamentWeight() {
        const weights = this.file?.filament_weights ?? []

        return weights[this.tool] ?? 0
    }

    get fileFilamentDetails() {
        const details = [this.fileFilamentType]
        if (this.fileFilamentTemp) {
            details.push(this.fileFilamentTemp + '°C')
        }

        return details.join(' | ')
    }

    get gateItems() {
        const gates = []
        for (let i = 0; i < (this.mmu?.num_gates ?? 0); i++) {
            gates.push({ index: i })
        }

        return gates
    }

    get gateTableHeaders(): SsDataTableHeader[] {
        if (this.tool < 0) return []

        return [
            {
                text: this.$t('Panels.MmuPanel.TtgMapDialog.Gate').toString(),
                align: 'center',
                value: 'index',
                sortable: false,
                width: 56,
            },
            { text: '', align: 'center', value: 'spool', sortable: false, width: 44 },
            {
                text: this.$t('Panels.MmuPanel.TtgMapDialog.FilamentInfo').toString(),
                align: 'start',
                value: 'info',
                sortable: false,
            },
            {
                text: this.$t('Panels.MmuPanel.TtgMapDialog.EndlessSpool').toString(),
                align: 'end',
                value: 'es',
                sortable: false,
                width: 64,
            },
        ]
    }

    get selectedGate() {
        return this.ttgMap[this.tool] ?? null
    }

    get selectedGateMaterial() {
        return this.mmu?.gate_material?.[this.selectedGate] ?? null
    }

    get selectedGateTemperature() {
        return this.mmu?.gate_temperature?.[this.selectedGate] ?? null
    }

    get selectedGateColor() {
        return this.mmu?.gate_color?.[this.selectedGate] ?? null
    }

    get selectedGateWarnings() {
        const warnings = []

        if (this.selectedGateMaterial !== this.fileFilamentType) {
            warnings.push(this.$t('Panels.MmuPanel.TtgMapDialog.Material'))
        }

        if (this.selectedGateTemperature !== this.fileFilamentTemp) {
            warnings.push(this.$t('Panels.MmuPanel.TtgMapDialog.Temperature'))
        }

        const selectedGateColorString = this.formColorString(this.selectedGateColor)
        if (this.selectedGateColor === null || !colorsMatch(selectedGateColorString, this.fileFilamentColor, 10)) {
            warnings.push(this.$t('Panels.MmuPanel.TtgMapDialog.Color'))
        }

        return warnings
    }

    selectGate(gate: number) {
        this.doSend(`MMU_REMAP_TTG TOOL=${this.tool} GATE=${gate} QUIET=1`)
    }

    selectEndlessSpoolGroup(gate: number) {
        if (gate === GATE_UNKNOWN) return

        // copy the array to change one value
        const groups = [...this.endlessSpoolGroups]
        // get the current group of the selected gate
        const selectedGroup = groups[this.selectedGate]
        // toggle the group of the clicked gate
        groups[gate] = groups[gate] === selectedGroup ? gate : selectedGroup

        this.doSend(`MMU_ENDLESS_SPOOL GROUPS="${groups.join(',')}" QUIET=1`)
    }

    mounted() {
        this.scrollToSelectedGate()
    }

    @Watch('tool')
    onToolChanged() {
        this.scrollToSelectedGate()
    }

    /** Brings the mapped gate's row into view, inside the list only (the dialog stays put). */
    scrollToSelectedGate() {
        this.$nextTick(() => {
            const row = (this.$refs[`ttg-map-row-${this.selectedGate}`] as Vue)?.$el as HTMLElement | undefined
            const scroll = this.$refs.scroll as HTMLElement | undefined
            if (!row || !scroll) return
            const top = row.offsetTop - scroll.clientHeight / 2 + row.offsetHeight / 2
            scroll.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
        })
    }
}
</script>

<style scoped>
.ttgd {
    display: grid;
    grid-template-columns: minmax(0, 4fr) 24px minmax(0, 7fr);
    gap: 12px;
    align-items: center;
    font-family: var(--ss-font);
}
.ttgd__info {
    min-width: 0;
}
.ttgd__expects {
    display: grid;
    gap: 4px;
}
.ttgd__over {
    padding-bottom: 6px;
    border-bottom: 1px solid var(--ss-line-faint);
    color: var(--ss-text-faint);
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
}
.ttgd__tool {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 6px;
    color: var(--ss-text-strong);
    font-size: 13px;
    font-weight: 600;
}
.ttgd__swatch {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--c);
    box-shadow: inset 0 0 0 1px var(--ss-line);
}
.ttgd__name {
    color: var(--ss-text-strong);
    font-size: 15px;
    font-weight: 600;
    overflow-wrap: anywhere;
}
.ttgd__sub {
    color: var(--ss-text);
    font-size: 12px;
}
.ttgd__warn {
    margin-top: 8px;
    padding: 8px 10px;
    border-radius: var(--ss-r-md);
    background: var(--ss-warning-soft);
    color: var(--ss-warning-text);
    font-size: 12px;
}
.ttgd__warn p {
    margin: 0 0 4px;
    font-weight: 600;
}
.ttgd__warn ul {
    margin: 0;
    padding-left: 18px;
}
.ttgd__text {
    margin: 0;
    color: var(--ss-text);
    font-size: 13px;
    line-height: 1.45;
}
.ttgd__arrow {
    justify-self: center;
    width: 0;
    height: 0;
    border-style: solid;
    border-width: 32px 0 32px 12px;
    border-color: transparent transparent transparent var(--ss-fill);
}
.ttgd__table {
    min-width: 0;
    height: 300px;
    overflow-y: auto;
    border-radius: var(--ss-r-md);
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
}
.ttgd__table :deep(.ss-dt__scroll) {
    overflow: visible;
}
.ttgd__table :deep(table) {
    table-layout: fixed;
}
.ttgd__table :deep(thead th) {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--ss-raised);
}
@media (max-width: 767px) {
    .ttgd {
        grid-template-columns: minmax(0, 1fr);
    }
    .ttgd__arrow {
        transform: rotate(90deg);
    }
}
</style>
