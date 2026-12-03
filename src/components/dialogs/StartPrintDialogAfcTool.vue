<template>
    <div class="spat">
        <ss-tooltip v-if="warnings.length" :max-width="300">
            <template #activator="{ on, attrs }">
                <span
                    class="spat__status"
                    data-tone="warning"
                    tabindex="0"
                    role="img"
                    :aria-label="warnings.join(' ')"
                    v-bind="attrs"
                    v-on="on">
                    <ss-icon :icon="icons.TriangleAlert" :size="18" />
                </span>
            </template>
            <span class="spat__warnings">
                <span v-for="warning in warnings" :key="warning">{{ warning }}</span>
            </span>
        </ss-tooltip>
        <span v-else class="spat__status" data-tone="success">
            <ss-icon :icon="icons.CircleCheck" :size="18" />
        </span>
        <span class="spat__slot">
            <span class="spat__name">{{ toolName }}</span>
            <gcodefiles-panel-table-row-file-metadata-filaments-badge :filament="fileFilament" />
        </span>
        <ss-icon :icon="icons.ArrowRight" :size="14" class="spat__arrow" />
        <span class="spat__slot spat__slot--lane">
            <span class="spat__name spat__name--lane">{{ laneName ?? '--' }}</span>
            <gcodefiles-panel-table-row-file-metadata-filaments-badge :filament="laneFilament" />
            <ss-popover :width="220" align="end" :label="$t('Panels.AfcPanel.LaneMapping')">
                <template #activator="{ on, attrs, open }">
                    <ss-button
                        variant="ghost"
                        size="sm"
                        icon-only
                        :icon="icons.ChevronDown"
                        :label="$t('Panels.AfcPanel.LaneMapping')"
                        :active="open"
                        v-bind="attrs"
                        v-on="on" />
                </template>
                <template #default="{ close }">
                    <div class="spat__menu" role="menu">
                        <button
                            v-for="lane in afcLanes"
                            :key="lane"
                            type="button"
                            role="menuitem"
                            class="spat__item"
                            :disabled="lane === laneName"
                            @click="changeToolMapping(lane, close)">
                            <span class="spat__name spat__name--lane">{{ lane }}</span>
                            <gcodefiles-panel-table-row-file-metadata-filaments-badge
                                :filament="getAfcLaneFilament(lane)" />
                        </button>
                    </div>
                </template>
            </ss-popover>
        </span>
    </div>
</template>

<script lang="ts">
/**
 * One tool of the file in the start print dialog (Mainsail
 * StartPrintDialogAfcTool): the file's filament for it, the lane mapped to
 * it with that lane's filament, a warning when material or weight don't
 * match, and a list to map another lane to the tool (SET_MAP).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { ArrowRight, ChevronDown, CircleCheck, TriangleAlert } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { FileStateGcodefile } from '@/store/files/types'
import AfcMixin from '@/components/mixins/afc'
import { convertStringToArray, filamentWeightFormat, getFileFilamentColors } from '@/plugins/helpers'
import { laneForTool } from '@/components/panels/Afc/afcHelpers'
import GcodefilesPanelTableRowFileMetadataFilamentsBadge from '@/components/panels/Gcodefiles/GcodefilesPanelTableRowFileMetadataFilamentsBadge.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsPopover from '@/components/ss/SsPopover.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'

@Component({
    components: { GcodefilesPanelTableRowFileMetadataFilamentsBadge, SsButton, SsIcon, SsPopover, SsTooltip },
})
export default class StartPrintDialogAfcTool extends Mixins(BaseMixin, AfcMixin) {
    @Prop({ required: true }) declare readonly file: FileStateGcodefile
    @Prop({ required: true }) declare readonly toolIndex: number

    icons = { ArrowRight, ChevronDown, CircleCheck, TriangleAlert }

    get toolName() {
        return `T${this.toolIndex}`
    }

    get fileFilament() {
        const fileColors = getFileFilamentColors(this.file)
        const fileNames = convertStringToArray(this.file.filament_name ?? '')
        const fileTypes = convertStringToArray(this.file.filament_type ?? '')
        const fileWeights = this.file.filament_weights ?? []

        return {
            color: fileColors[this.toolIndex] ?? '#000000',
            name: fileNames[this.toolIndex] ?? '--',
            type: fileTypes[this.toolIndex] ?? '--',
            weight: fileWeights[this.toolIndex],
        }
    }

    get laneName() {
        return laneForTool(this.afc?.lanes ?? [], this.toolName, (lane) => this.getAfcLaneObject(lane))
    }

    get laneFilament() {
        return this.getAfcLaneFilament(this.laneName ?? '')
    }

    get isFilamentTypeValid() {
        return this.fileFilament?.type?.toLowerCase() === this.laneFilament?.type?.toLowerCase()
    }

    get isFilamentWeightValid() {
        return this.fileFilament.weight < this.laneFilament.weight
    }

    get warnings() {
        const warnings: string[] = []

        if (!this.isFilamentTypeValid) {
            warnings.push(
                this.$t('Dialogs.StartPrint.Afc.FilamentTypeMismatch', {
                    file: this.fileFilament?.type ?? '--',
                    lane: this.laneFilament?.type ?? '--',
                }) as string
            )
        }

        if (!this.isFilamentWeightValid) {
            warnings.push(
                this.$t('Dialogs.StartPrint.Afc.FilamentWeightNotEnough', {
                    lane: this.laneName ?? '--',
                    required: filamentWeightFormat(this.fileFilament?.weight ?? 0),
                    available: filamentWeightFormat(this.laneFilament?.weight ?? 0),
                }) as string
            )
        }

        return warnings
    }

    changeToolMapping(lane: string, close?: () => void) {
        const gcode = `SET_MAP LANE=${lane} MAP=${this.toolName}`

        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
        close?.()
    }
}
</script>

<style scoped>
.spat {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 56px;
    padding: 8px 14px 8px 20px;
    font-family: var(--ss-font);
}
.spat__status {
    display: grid;
    flex: none;
    place-items: center;
}
.spat__status[data-tone='warning'] {
    color: var(--ss-warning-text);
    cursor: default;
}
.spat__status[data-tone='success'] {
    color: var(--ss-success-text);
}
.spat__status:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
    border-radius: 50%;
}
.spat__warnings {
    display: grid;
    gap: 4px;
}
.spat__slot {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 10px;
    min-width: 0;
}
.spat__slot--lane {
    justify-content: flex-end;
    gap: 8px;
}
.spat__name {
    color: var(--ss-text-strong);
    font-size: 14px;
    font-weight: 600;
}
.spat__name--lane {
    text-transform: uppercase;
}
.spat__arrow {
    flex: none;
    color: var(--ss-icon-faint);
}
.spat__menu {
    display: grid;
    padding: 6px;
}
.spat__item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 44px;
    padding: 4px 10px;
    border: 0;
    border-radius: var(--ss-r-md);
    background: none;
    color: var(--ss-text-strong);
    font: inherit;
    text-align: left;
    cursor: pointer;
}
@media (hover: hover) {
    .spat__item:hover:not(:disabled) {
        background: var(--ss-ink-2);
    }
}
.spat__item:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.spat__item:disabled {
    opacity: 0.4;
    cursor: default;
}
</style>
