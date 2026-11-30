<template>
    <ss-panel v-if="showPanel" :icon="mdiMulticast" :title="title" :collapsible="true" card-class="mmu-panel">
        <template #buttons>
            <ss-menu :items="menuItems" :label="$t('Panels.MmuPanel.Headline')">
                <template #activator="{ on, attrs, open }">
                    <ss-button
                        icon-only
                        variant="ghost"
                        :icon="icons.Ellipsis"
                        :label="$t('Panels.MmuPanel.Headline')"
                        :active="open"
                        v-bind="attrs"
                        v-on="on" />
                </template>
            </ss-menu>
            <mmu-panel-settings />
        </template>

        <v-card-text :class="{ 'mmu-disabled': !enabled }">
            <v-row>
                <v-col class="pb-0">
                    <mmu-unit
                        v-for="i in mmuNumUnits"
                        :key="i"
                        :selected-gate="mmuGate"
                        :unit-index="i - 1"
                        :show-details="true"
                        @edit-filament="editFilament"
                        @select-gate="selectGate" />
                    <mmu-unit
                        v-if="showStandaloneBypass"
                        key="bypass"
                        :selected-gate="mmuGate"
                        :unit-index="-1"
                        :show-details="false"
                        :show-footer="false"
                        @select-gate="selectGate" />
                </v-col>
            </v-row>
            <v-row>
                <v-col :cols="col1Size">
                    <div class="text--disabled body-1">{{ toolchangeText }}</div>
                    <mmu-filament-status />
                    <div v-if="showClogDetection" class="text-center">
                        <mmu-clog-meter v-if="hasMmuEncoder" width="40%" />
                        <mmu-flowguard-meter v-if="hasSyncFeedback" width="40%" />
                        <div class="text--disabled body-1">{{ $t('Panels.MmuPanel.ClogTangleDetection') }}</div>
                    </div>
                </v-col>
                <v-col :cols="12 - col1Size">
                    <template v-if="showDetails">
                        <mmu-gate-summary :gate-index="mmuGate" />
                        <v-divider />
                    </template>
                    <mmu-controls />
                    <template v-if="showTtgMap">
                        <v-divider />
                        <div class="d-flex flex-column align-center">
                            <mmu-ttg-map
                                width="75%"
                                :selected-tool="mmuTool"
                                :selected-gate="mmuGate"
                                @click="showEditTtgMapDialog = true" />
                        </div>
                        <div class="text--disabled text-center body-1">{{ $t('Panels.MmuPanel.ToolMapping') }}</div>
                    </template>
                </v-col>
            </v-row>
        </v-card-text>
        <template v-if="reasonForPause">
            <v-divider />
            <v-card-text class="pt-3">
                <v-row>
                    <v-col cols="auto" class="d-flex justify-center pr-0">
                        <v-icon color="error">{{ mdiInformationOutline }}</v-icon>
                    </v-col>
                    <v-col>
                        <div class="text--secondary body-1"><strong>Last Error</strong></div>
                        <div class="text--disabled body-2">{{ reasonForPause }}</div>
                    </v-col>
                </v-row>
            </v-card-text>
        </template>
        <mmu-edit-gate-map-dialog
            v-model="showEditGateMapDialog"
            :initial-gate="initialEditGate"
            @close="initialEditGate = null" />
        <mmu-edit-ttg-map-dialog v-model="showEditTtgMapDialog" :file="fileForTtgMap" />
        <mmu-recover-state-dialog v-model="showRecoverStateDialog" />
        <mmu-maintenance-dialog v-model="showMaintenanceDialog" />
    </ss-panel>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { TOOL_GATE_BYPASS, TOOL_GATE_UNKNOWN } from '@/components/mixins/mmu'
import { mdiMulticast, mdiDotsVertical, mdiCheckAll, mdiNoteText, mdiInformationOutline, mdiRefresh } from '@mdi/js'
import { CheckCheck, Ellipsis, NotebookText, RefreshCw } from 'lucide'
import SsButton from '@/components/ss/SsButton.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import MmuPanelSettings from '@/components/panels/Mmu/MmuPanelSettings.vue'
import MmuFilamentStatus from '@/components/panels/Mmu/MmuFilamentStatus.vue'
import MmuClogMeter from '@/components/panels/Mmu/MmuClogMeter.vue'
import MmuGateSummary from '@/components/panels/Mmu/MmuGateSummary.vue'
import MmuControls from '@/components/panels/Mmu/MmuControls.vue'
import MmuTtgMap from '@/components/panels/Mmu/MmuTtgMap.vue'

@Component({
    components: {
        SsButton,
        SsMenu,
        SsPanel,
        MmuPanelSettings,
        MmuFilamentStatus,
        MmuClogMeter,
        MmuGateSummary,
        MmuControls,
        MmuTtgMap,
    },
})
export default class MmuPanel extends Mixins(BaseMixin, MmuMixin) {
    mdiMulticast = mdiMulticast
    mdiDotsVertical = mdiDotsVertical
    mdiCheckAll = mdiCheckAll
    mdiNoteText = mdiNoteText
    mdiInformationOutline = mdiInformationOutline
    mdiRefresh = mdiRefresh

    showRecoverStateDialog = false
    showEditTtgMapDialog = false
    showEditGateMapDialog = false
    showMaintenanceDialog = false
    initialEditGate: number | null = null
    icons = { Ellipsis }

    /** The header menu (upstream's 3-dot list), same items, same disabled rules. */
    get menuItems(): SsMenuItem[] {
        const off = !this.enabled
        return [
            {
                label: this.$t('Panels.MmuPanel.EditTtgMap').toString(),
                disabled: off,
                action: () => (this.showEditTtgMapDialog = true),
            },
            {
                label: this.$t('Panels.MmuPanel.EditGateMap').toString(),
                disabled: off,
                action: () => (this.showEditGateMapDialog = true),
            },
            {
                label: this.$t('Panels.MmuPanel.RecoverState').toString(),
                disabled: off || !this.canSend,
                action: () => (this.showRecoverStateDialog = true),
            },
            {
                label: this.$t('Panels.MmuPanel.MmuMaintenance').toString(),
                disabled: off || !this.canSend,
                action: () => (this.showMaintenanceDialog = true),
            },
            { divider: true },
            {
                label: this.$t('Panels.MmuPanel.ButtonPrintStats').toString(),
                icon: NotebookText,
                disabled: off,
                action: () => this.doSend('MMU_STATS SHOWCOUNTS=1', 'mmu_stats'),
            },
            {
                label: this.$t('Panels.MmuPanel.ButtonSyncSpoolman').toString(),
                icon: RefreshCw,
                disabled: off || this.mmuSpoolmanSupport === 'off',
                action: () => this.handleSyncSpoolman(),
            },
            {
                label: this.$t('Panels.MmuPanel.ButtonCheckAllGates').toString(),
                icon: CheckCheck,
                disabled: off || !this.canSend,
                action: () => this.doSend('MMU_CHECK_GATES', 'mmu_check_gates'),
            },
        ]
    }

    get showPanel() {
        if (!this.klipperReadyForGui) return false

        return 'mmu' in this.$store.state.printer
    }

    get enabled(): boolean {
        return this.mmu?.enabled ?? false
    }

    get title() {
        let headline = this.$t('Panels.MmuPanel.Headline').toString()
        if (!this.enabled) {
            const disabledText = this.$t('Panels.MmuPanel.Disabled').toString()

            headline += ` (${disabledText})`
        }

        return headline
    }

    get largeFilamentStatus() {
        return this.$store.state.gui.view.mmu?.largeFilamentStatus ?? false
    }

    get col1Size() {
        return this.largeFilamentStatus ? 6 : 5
    }

    editFilament(gateIndex: number) {
        this.initialEditGate = gateIndex
        this.showEditGateMapDialog = true
    }

    selectGate(gateIndex: number) {
        if (gateIndex === TOOL_GATE_BYPASS) {
            this.doSend('MMU_SELECT BYPASS=1', 'mmu_select')
            return
        }

        this.doSend(`MMU_SELECT GATE=${gateIndex}`, 'mmu_select')
    }

    get showStandaloneBypass() {
        for (let i = 0; i < this.mmuNumUnits; i++) {
            if (this.getMmuMachineUnit(i)?.has_bypass) return false
        }
        return true
    }

    get showClogDetection() {
        return (this.hasMmuEncoder || this.hasSyncFeedback) && this.$store.state.gui.view.mmu.showClogDetection
    }

    get showTtgMap() {
        return this.$store.state.gui.view.mmu.showTtgMap ?? true
    }

    get showDetails() {
        return this.$store.state.gui.view.mmu.showDetails ?? true
    }

    get toolchangeText() {
        if (this.nextTool === TOOL_GATE_UNKNOWN) return ''

        const label = (t: number) => (t === TOOL_GATE_BYPASS ? 'Bypass' : `T${t}`)
        const parts: string[] = ['Changing tool']
        if (this.lastTool !== TOOL_GATE_UNKNOWN) {
            parts.push('from', label(this.lastTool))
        }
        parts.push('to', label(this.nextTool))
        return parts.join(' ')
    }

    get lastTool() {
        return this.mmu?.last_tool ?? TOOL_GATE_UNKNOWN
    }

    get nextTool() {
        return this.mmu?.next_tool ?? TOOL_GATE_UNKNOWN
    }

    get reasonForPause() {
        return this.mmu?.reason_for_pause ?? null
    }

    get fileForTtgMap() {
        if (!this.printerIsPrinting) return null

        return this.$store.state.printer.current_file ?? null
    }

    handleSyncSpoolman() {
        this.doSend('MMU_SPOOLMAN REFRESH=1 QUIET=1', 'mmu_spoolman')
    }
}
</script>

<style scoped>
.mmu-disabled {
    pointer-events: none !important;
    opacity: 0.5 !important;
}
</style>
