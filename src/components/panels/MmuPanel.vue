<template>
    <ss-panel
        v-if="showPanel"
        :icon="icons.Split"
        :title="title"
        :collapsible="true"
        card-class="mmu-panel"
        :menu-items="menuItems">
        <template #buttons>
            <ss-menu :items="settingsItems" :label="$t('Ss.Mmu.DisplaySettings')" :width="248">
                <template #activator="{ on, attrs, open }">
                    <ss-button
                        icon-only
                        variant="ghost"
                        :icon="icons.Settings2"
                        :label="$t('Ss.Mmu.DisplaySettings')"
                        :active="open"
                        v-bind="attrs"
                        v-on="on" />
                </template>
            </ss-menu>
        </template>
        <div class="mmu" :class="{ 'mmu--off': !enabled }">
            <div class="mmu__units">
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
            </div>
            <div class="mmu__grid" :class="{ 'mmu__grid--large': largeFilamentStatus }">
                <div class="mmu__col mmu__col--path" :class="{ 'mmu__col--meters': showClogDetection }">
                    <p class="mmu__toolchange">{{ toolchangeText }}</p>
                    <mmu-filament-status class="mmu__path" />
                    <div v-if="showClogDetection" class="mmu__meters">
                        <div class="mmu__meter-row">
                            <mmu-clog-meter v-if="hasMmuEncoder" class="mmu__meter" />
                            <mmu-flowguard-meter v-if="hasSyncFeedback" class="mmu__meter" />
                        </div>
                        <p class="mmu__caption">{{ $t('Panels.MmuPanel.ClogTangleDetection') }}</p>
                    </div>
                </div>
                <div class="mmu__col mmu__col--side">
                    <mmu-gate-summary v-if="showDetails" class="mmu__section" :gate-index="mmuGate" />
                    <mmu-controls class="mmu__section" />
                    <div v-if="showTtgMap" class="mmu__section mmu__ttg">
                        <mmu-ttg-map
                            class="mmu__ttg-map"
                            :selected-tool="mmuTool"
                            :selected-gate="mmuGate"
                            @click="showEditTtgMapDialog = true" />
                        <p class="mmu__caption">{{ $t('Panels.MmuPanel.ToolMapping') }}</p>
                    </div>
                </div>
            </div>
        </div>
        <div v-if="reasonForPause" class="mmu__error" role="alert">
            <ss-icon :icon="icons.CircleAlert" :size="16" class="mmu__error-icon" />
            <div class="mmu__error-body">
                <strong class="mmu__error-title">{{ $t('Ss.Mmu.LastError') }}</strong>
                <span class="mmu__error-text">{{ reasonForPause }}</span>
            </div>
        </div>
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
/**
 * Happy Hare MMU (Mainsail MmuPanel): the unit drawings with their gates, the
 * filament path, clog/flowguard meters, the selected gate's filament, the
 * controls and the tool-to-gate map. The header keeps upstream's two menus: the
 * cog with the display settings (MmuPanelSettings) and the 3-dot actions.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { CheckCheck, CircleAlert, NotebookText, RefreshCw, Settings2, Split } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { TOOL_GATE_BYPASS, TOOL_GATE_UNKNOWN } from '@/components/mixins/mmu'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import { showPartItems } from '@/components/ss/utils/menuItems'
import MmuFilamentStatus from '@/components/panels/Mmu/MmuFilamentStatus.vue'
import MmuClogMeter from '@/components/panels/Mmu/MmuClogMeter.vue'
import MmuFlowguardMeter from '@/components/panels/Mmu/MmuFlowguardMeter.vue'
import MmuGateSummary from '@/components/panels/Mmu/MmuGateSummary.vue'
import MmuControls from '@/components/panels/Mmu/MmuControls.vue'
import MmuTtgMap from '@/components/panels/Mmu/MmuTtgMap.vue'
import MmuUnit from '@/components/panels/Mmu/MmuUnit.vue'
import MmuEditGateMapDialog from '@/components/dialogs/MmuEditGateMapDialog.vue'
import MmuEditTtgMapDialog from '@/components/dialogs/MmuEditTtgMapDialog.vue'
import MmuRecoverStateDialog from '@/components/dialogs/MmuRecoverStateDialog.vue'
import MmuMaintenanceDialog from '@/components/dialogs/MmuMaintenanceDialog.vue'
import { mmuToolchangeText } from '@/components/panels/Mmu/mmuHelpers'

@Component({
    components: {
        SsButton,
        SsIcon,
        SsMenu,
        SsPanel,
        MmuFilamentStatus,
        MmuClogMeter,
        MmuFlowguardMeter,
        MmuGateSummary,
        MmuControls,
        MmuTtgMap,
        MmuUnit,
        MmuEditGateMapDialog,
        MmuEditTtgMapDialog,
        MmuRecoverStateDialog,
        MmuMaintenanceDialog,
    },
})
export default class MmuPanel extends Mixins(BaseMixin, MmuMixin) {
    icons = { CircleAlert, Settings2, Split }

    showRecoverStateDialog = false
    showEditTtgMapDialog = false
    showEditGateMapDialog = false
    showMaintenanceDialog = false
    initialEditGate: number | null = null

    /** Upstream's 3-dot list: same items, same disabled rules. */
    get menuItems(): SsMenuItem[] {
        const t = (key: string) => this.$t(key).toString()
        const off = !this.enabled
        return [
            {
                label: t('Panels.MmuPanel.EditTtgMap'),
                disabled: off,
                action: () => (this.showEditTtgMapDialog = true),
            },
            {
                label: t('Panels.MmuPanel.EditGateMap'),
                disabled: off,
                action: () => (this.showEditGateMapDialog = true),
            },
            {
                label: t('Panels.MmuPanel.RecoverState'),
                disabled: off || !this.canSend,
                action: () => (this.showRecoverStateDialog = true),
            },
            {
                label: t('Panels.MmuPanel.MmuMaintenance'),
                disabled: off || !this.canSend,
                action: () => (this.showMaintenanceDialog = true),
            },
            { divider: true },
            {
                label: t('Panels.MmuPanel.ButtonPrintStats'),
                icon: NotebookText,
                disabled: off,
                action: () => this.doSend('MMU_STATS SHOWCOUNTS=1', 'mmu_stats'),
            },
            {
                label: t('Panels.MmuPanel.ButtonSyncSpoolman'),
                icon: RefreshCw,
                disabled: off || this.mmuSpoolmanSupport === 'off',
                action: () => this.handleSyncSpoolman(),
            },
            {
                label: t('Panels.MmuPanel.ButtonCheckAllGates'),
                icon: CheckCheck,
                disabled: off || !this.canSend,
                action: () => this.doSend('MMU_CHECK_GATES', 'mmu_check_gates'),
            },
        ]
    }

    /** Upstream's cog menu (MmuPanelSettings): which parts show, as checkable items. */
    get settingsItems(): SsMenuItem[] {
        const t = (key: string) => this.$t(key).toString()
        return [
            { header: true, label: t('Ss.Show') },
            ...showPartItems(this.$store, t, 'view.mmu', this.$store.state.gui.view.mmu ?? {}, [
                {
                    key: 'showClogDetection',
                    label: 'Panels.MmuPanel.ShowClogTangleDetection',
                    show: this.hasMmuEncoder || this.hasSyncFeedback,
                },
                { key: 'showTtgMap', label: 'Panels.MmuPanel.ShowTtgMap' },
                { key: 'showDetails', label: 'Panels.MmuPanel.ShowDetails' },
                { key: 'largeFilamentStatus', label: 'Panels.MmuPanel.LargeFilamentStatus' },
                { key: 'showUnavailableSpoolColor', label: 'Panels.MmuPanel.ShowUnavailableSpoolColor' },
                { key: 'showName', label: 'Panels.MmuPanel.ShowName' },
                { key: 'showLogos', label: 'Panels.MmuPanel.ShowLogos' },
                { key: 'showClimate', label: 'Panels.MmuPanel.ShowClimate' },
            ]),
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
        return mmuToolchangeText(this.lastTool, this.nextTool, (key, values) => this.$t(key, values).toString())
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
.mmu {
    display: grid;
    gap: 14px;
    padding: 4px 16px 16px;
    font-family: var(--ss-font);
    transition: opacity 0.2s ease;
}
.mmu--off {
    pointer-events: none;
    opacity: 0.5;
}
.mmu__units {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    min-width: 0;
}
.mmu__grid {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 16px;
    align-items: start;
}
.mmu__grid--large {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}
.mmu__col {
    display: grid;
    gap: 8px;
    min-width: 0;
}
.mmu__col--side {
    gap: 0;
}
.mmu__section + .mmu__section {
    border-top: 1px solid var(--ss-line-faint);
}
.mmu__toolchange {
    min-height: 16px;
    margin: 0;
    color: var(--ss-accent-text);
    font-size: 12px;
    font-weight: 500;
}
.mmu__meters {
    display: grid;
    gap: 4px;
}
.mmu__meter-row {
    display: flex;
    justify-content: center;
    gap: 6px;
}
.mmu__meter {
    width: 44%;
    max-width: 120px;
}
.mmu__caption {
    margin: 0;
    color: var(--ss-text-faint);
    font-size: 11.5px;
    text-align: center;
}
.mmu__ttg {
    display: grid;
    justify-items: center;
    gap: 4px;
    padding-top: 12px;
}
.mmu__ttg-map {
    width: 78%;
    max-width: 260px;
}
.mmu__error {
    display: flex;
    gap: 10px;
    margin: 0 16px 16px;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-danger-soft);
    font-family: var(--ss-font);
}
.mmu__error-icon {
    margin-top: 1px;
    color: var(--ss-danger-text);
}
.mmu__error-body {
    display: grid;
    gap: 2px;
    min-width: 0;
}
.mmu__error-title {
    color: var(--ss-danger-text);
    font-size: 12.5px;
    font-weight: 600;
}
.mmu__error-text {
    color: var(--ss-text-strong);
    font-size: 12px;
    line-height: 1.45;
}
/* Phones: the side column goes below; the filament path and its meters share a row */
@media (max-width: 480px) {
    .mmu__grid,
    .mmu__grid--large {
        grid-template-columns: minmax(0, 1fr);
    }
    .mmu__col--path {
        grid-template-columns: minmax(0, 1fr);
        justify-items: center;
    }
    .mmu__col--path .mmu__path {
        max-width: 210px;
    }
    .mmu__col--meters {
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
        align-items: center;
        column-gap: 12px;
    }
    .mmu__col--meters .mmu__path {
        max-width: none;
    }
    .mmu__toolchange {
        grid-column: 1 / -1;
        justify-self: stretch;
    }
    .mmu__col--path .mmu__meter-row {
        flex-direction: column;
        align-items: center;
        gap: 10px;
    }
    .mmu__col--path .mmu__meter {
        width: 100%;
        max-width: 116px;
    }
}
</style>
