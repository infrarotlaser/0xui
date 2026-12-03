<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Panels.MmuPanel.EditTtgMapTitle')"
        :width="800"
        persistent
        card-class="mmu-edit-ttg-map-dialog">
        <template #icon><ss-icon :icon="icons.Route" :size="18" class="mmu-dlg__icon" /></template>
        <template #header-actions>
            <ss-button variant="ghost" size="sm" @click="showResetDialog = true">
                {{ $t('Panels.MmuPanel.TtgMapDialog.Reset') }}
            </ss-button>
        </template>

        <div class="ttg">
            <div class="ttg__top">
                <div class="ttg__tools-col">
                    <p class="ttg__title">{{ titleHeader }}</p>
                    <div class="ttg__tools">
                        <mmu-edit-ttg-map-dialog-tool
                            v-for="map in filteredTtgMap"
                            :key="map.tool"
                            :gate="map.gate"
                            :tool="map.tool"
                            :is-selected="selectedTool === map.tool"
                            :is-disabled="selectedTool > -1 && selectedTool !== map.tool"
                            @select-tool="selectTool" />
                    </div>
                </div>
                <div class="ttg__map-col">
                    <label class="ttg__switch">
                        <span>{{ $t('Panels.MmuPanel.TtgMapDialog.AllTools') }}</span>
                        <ss-toggle
                            v-model="allTools"
                            :disabled="allToolsDisabled"
                            :label="$t('Panels.MmuPanel.TtgMapDialog.AllTools')" />
                    </label>
                    <label v-if="showSkipAutomap" class="ttg__switch">
                        <span>{{ $t('Panels.MmuPanel.TtgMapDialog.SkipAutomap') }}</span>
                        <ss-toggle
                            :value="skipAutomap"
                            :label="$t('Panels.MmuPanel.TtgMapDialog.SkipAutomap')"
                            @input="skipAutomap = $event" />
                    </label>
                    <mmu-ttg-map class="ttg__map" :selected-tool="selectedTool" :selected-gate="selectedGate" />
                </div>
            </div>

            <div class="ttg__details">
                <transition name="mmu-fade" mode="out-in">
                    <p v-if="selectedTool === -1" key="none" class="ttg__empty">
                        {{ $t('Panels.MmuPanel.TtgMapDialog.SelectTool') }}
                    </p>
                    <mmu-edit-ttg-map-dialog-details v-else key="details" :tool="selectedTool" :file="file" />
                </transition>
            </div>
        </div>

        <ss-confirm-dialog
            v-model="showResetDialog"
            :title="$t('Panels.MmuPanel.Dialog.AreYouSure')"
            :text="$t('Panels.MmuPanel.TtgMapDialog.ResetConfirmation')"
            :action-label="$t('Panels.MmuPanel.TtgMapDialog.Reset')"
            danger
            @action="resetTtgMap" />
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Map tools to gates (Mainsail MmuEditTtgMapDialog): pick a tool card, then a
 * gate (and its endless spool group) in the list below. With a print's file
 * it can show only the slicer's tools and offers Skip Automap. Escape clears
 * the selection; Reset sends `MMU_TTG_MAP RESET=1` and `MMU_ENDLESS_SPOOL RESET=1`.
 */
import Component from 'vue-class-component'
import { Mixins, Prop, VModel, Watch } from 'vue-property-decorator'
import { Route } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { TOOL_GATE_UNKNOWN } from '@/components/mixins/mmu'
import type { FileStateGcodefile } from '@/store/files/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsToggle from '@/components/ss/SsToggle.vue'
import MmuTtgMap from '@/components/panels/Mmu/MmuTtgMap.vue'
import MmuEditTtgMapDialogDetails from '@/components/dialogs/MmuEditTtgMapDialogDetails.vue'
import MmuEditTtgMapDialogTool from '@/components/dialogs/MmuEditTtgMapDialogTool.vue'

@Component({
    components: {
        SsButton,
        SsConfirmDialog,
        SsDialog,
        SsIcon,
        SsToggle,
        MmuTtgMap,
        MmuEditTtgMapDialogDetails,
        MmuEditTtgMapDialogTool,
    },
})
export default class MmuEditTtgMapDialog extends Mixins(BaseMixin, MmuMixin) {
    icons = { Route }

    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ default: null }) readonly file!: FileStateGcodefile | null

    allTools = true
    selectedTool = -1
    showResetDialog = false

    get titleHeader() {
        if (this.allTools) return this.$t('Panels.MmuPanel.TtgMapDialog.MapTools')

        return this.$t('Panels.MmuPanel.TtgMapDialog.MapSlicerTools')
    }

    get allToolsDisabled() {
        return this.file === null
    }

    get skipAutomap() {
        return this.mmu?.slicer_tool_map?.skip_automap ?? false
    }

    set skipAutomap(value: boolean) {
        this.doSend(`MMU_SLICER_TOOL_MAP SKIP_AUTOMAP=${value ? 1 : 0}`)
    }

    get showSkipAutomap() {
        const automapStrategy = this.mmuSoftwareVars?.automap_strategy ?? 'none'

        return this.file !== null && automapStrategy !== 'none'
    }

    get fileTools() {
        const toolsInFile: number[] = []
        this.file?.filament_weights?.forEach((weight, index) => {
            if (weight <= 0) return

            toolsInFile.push(index)
        })

        if (toolsInFile.length === 0) return null

        return toolsInFile
    }

    get filteredTtgMap() {
        const ttgMap: { tool: number; gate: number }[] = []

        this.ttgMap.forEach((gate, tool) => {
            if (!this.allTools && !this.fileTools?.includes(Number(tool))) return

            ttgMap.push({ tool: Number(tool), gate })
        })

        return ttgMap
    }

    get selectedGate() {
        if (this.selectedTool === TOOL_GATE_UNKNOWN) {
            return TOOL_GATE_UNKNOWN
        }

        return this.ttgMap[this.selectedTool]
    }

    selectTool(tool: number) {
        if (this.selectedTool === tool) {
            this.selectedTool = TOOL_GATE_UNKNOWN
            return
        }

        this.selectedTool = tool
    }

    resetTtgMap() {
        this.doSend('MMU_TTG_MAP RESET=1\nMMU_ENDLESS_SPOOL RESET=1')
    }

    /** Escape clears the selected tool; a capture listener, since the dialog keeps Escape to itself. */
    handleEscapePress(event: KeyboardEvent) {
        if (!this.showDialog || this.showResetDialog) return
        if (event.key === 'Escape' || event.code === 'Escape') {
            this.selectedTool = -1
        }
    }

    mounted() {
        document.addEventListener('keydown', this.handleEscapePress, true)
    }

    beforeDestroy() {
        document.removeEventListener('keydown', this.handleEscapePress, true)
    }

    @Watch('showDialog')
    onShowDialogChange(newValue: boolean) {
        if (!newValue) return

        this.allTools = this.file === null
    }
}
</script>

<style scoped>
.mmu-dlg__icon {
    color: var(--ss-icon);
}
.ttg {
    display: grid;
    gap: 14px;
    font-family: var(--ss-font);
}
.ttg__top {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
    gap: 20px;
    align-items: start;
}
.ttg__title {
    margin: 0 0 10px;
    color: var(--ss-text);
    font-size: 12.5px;
}
.ttg__tools {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    gap: 6px;
}
.ttg__map-col {
    display: grid;
    gap: 6px;
    justify-items: end;
}
.ttg__switch {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    color: var(--ss-text-strong);
    font-size: 13px;
    cursor: pointer;
}
.ttg__map {
    width: 100%;
    max-width: 240px;
    margin-top: 6px;
}
.ttg__details {
    position: relative;
    display: grid;
    min-height: 300px;
    padding-top: 12px;
    border-top: 1px solid var(--ss-line-faint);
}
.ttg__empty {
    align-self: center;
    margin: 0;
    color: var(--ss-text-faint);
    font-size: 13px;
    text-align: center;
}
.mmu-fade-enter-active,
.mmu-fade-leave-active {
    transition: opacity 0.18s ease;
}
.mmu-fade-enter,
.mmu-fade-leave-to {
    opacity: 0;
}
@media (max-width: 767px) {
    .ttg__top {
        grid-template-columns: minmax(0, 1fr);
    }
    .ttg__map-col {
        justify-items: center;
    }
}
</style>
