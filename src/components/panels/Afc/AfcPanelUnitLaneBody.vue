<template>
    <div class="afc-lb">
        <div class="afc-lb__main">
            <ss-tooltip :max-width="240">
                <template #activator="{ on, attrs }">
                    <button
                        type="button"
                        class="afc-lb__reel"
                        :aria-label="`${spoolFilamentHeadline}, ${spoolFilamentName}`"
                        v-bind="attrs"
                        v-on="on"
                        @click="onFilamentClick">
                        <afc-filament-reel :percent="spoolPercent" :color="spoolColor" />
                    </button>
                </template>
                <span class="afc-lb__tip">
                    <strong>{{ spoolFilamentHeadline }}</strong>
                    <span>{{ spoolFilamentName }}</span>
                    <span v-if="spoolMaterial">{{ spoolMaterialDetails }}</span>
                    <span v-if="spoolWeightsOutput !== undefined">{{ spoolWeightsOutput }}</span>
                </span>
            </ss-tooltip>
            <div class="afc-lb__info">
                <button
                    v-if="afcShowLaneInfinite"
                    type="button"
                    class="afc-lb__runout"
                    :data-none="runoutLane === 'NONE' ? '' : null"
                    :title="$t('Panels.AfcPanel.InfiniteSpoolHeadline')"
                    :aria-label="`${$t('Panels.AfcPanel.InfiniteSpoolHeadline')}: ${runoutLane}`"
                    @click="showInfintiyDialog = true">
                    <ss-icon v-if="runoutLane === 'NONE'" :icon="afcIconInfintiy" :size="14" />
                    <template v-else>{{ runoutLane }}</template>
                </button>
                <span class="afc-lb__material">{{ spoolMaterialOutput }}</span>
                <span class="afc-lb__weight">{{ spoolRemainingWeightOutput }}</span>
                <ss-tooltip v-if="hasTd" :text="`${$t('Panels.AfcPanel.Color')}: #${tdColor}`">
                    <template #activator="{ on, attrs }">
                        <span class="afc-lb__td" tabindex="0" v-bind="attrs" v-on="on">TD: {{ tdValue }}</span>
                    </template>
                </ss-tooltip>
            </div>
        </div>
        <template v-if="afcShowFilamentName">
            <a
                v-if="spoolUrl"
                :href="spoolUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="afc-lb__name afc-lb__name--link">
                {{ spoolFilamentName }}
            </a>
            <span v-else class="afc-lb__name">{{ spoolFilamentName }}</span>
        </template>
        <spoolman-change-spool-dialog v-if="afcExistsSpoolman" v-model="showSpoolmanDialog" :afc-lane="name" />
        <afc-unit-lane-filament-dialog v-model="showFilamentDialog" :name="name" />
        <afc-unit-lane-infinite-dialog v-model="showInfintiyDialog" :name="name" />
    </div>
</template>

<script lang="ts">
/**
 * A loaded lane (Mainsail AfcPanelUnitLaneBody): the reel filled to the
 * remaining filament in the lane's (or the TD-1's) color, with the spool's
 * details on hover; the infinite-spool lane, material, weight and TD value;
 * the filament name, linked to Spoolman when there is a spool. The reel opens
 * the Spoolman spool list, or the filament dialog without Spoolman.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'
import { afcIconInfintiy } from '@/plugins/afcIcons'
import { spoolPercent } from '@/components/panels/Afc/afcHelpers'
import AfcFilamentReel from '@/components/panels/Afc/AfcFilamentReel.vue'
import AfcUnitLaneFilamentDialog from '@/components/dialogs/AfcUnitLaneFilamentDialog.vue'
import AfcUnitLaneInfiniteDialog from '@/components/dialogs/AfcUnitLaneInfiniteDialog.vue'
import SpoolmanChangeSpoolDialog from '@/components/dialogs/SpoolmanChangeSpoolDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'

@Component({
    components: {
        AfcFilamentReel,
        AfcUnitLaneFilamentDialog,
        AfcUnitLaneInfiniteDialog,
        SpoolmanChangeSpoolDialog,
        SsIcon,
        SsTooltip,
    },
})
export default class AfcPanelUnitLaneBody extends Mixins(BaseMixin, AfcMixin) {
    afcIconInfintiy = afcIconInfintiy

    @Prop({ type: String, required: true }) declare readonly name: string

    showInfintiyDialog = false
    showSpoolmanDialog = false
    showFilamentDialog = false

    get lane() {
        return this.getAfcLaneObject(this.name)
    }

    get runoutLane() {
        return this.lane.runout_lane ?? 'NONE'
    }

    get spoolId(): number {
        return Number(this.lane.spool_id || '0')
    }

    get spool(): ServerSpoolmanStateSpool | null {
        if (this.spoolId === 0) return null

        // active_spool is kept live via websocket, unlike the static spools list below
        const activeSpool = this.$store.state.server.spoolman?.active_spool
        if (activeSpool?.id === this.spoolId) return activeSpool

        const spools = this.$store.state.server.spoolman?.spools || []

        return spools.find((spool: ServerSpoolmanStateSpool) => spool.id === this.spoolId) || null
    }

    get spoolFilamentHeadline(): string {
        const array = [`#${this.spoolId}`]
        if (this.spoolFilamentVendor) array.push(this.spoolFilamentVendor)

        return array.join(' | ')
    }

    get spoolColor() {
        if (this.hasTd && this.showTd1Color) return `#${this.tdColor}`

        return this.lane.color || '#000000'
    }

    get spoolRemainingWeight(): number | undefined {
        return this.spool?.remaining_weight ?? this.lane.weight ?? undefined
    }

    get spoolRemainingWeightOutput(): string {
        if (this.spoolRemainingWeight === undefined) return '--'

        return `${Math.round(this.spoolRemainingWeight)}g`
    }

    get spoolFullWeight(): number | undefined {
        return this.spool?.initial_weight ?? this.lane.initial_weight ?? undefined
    }

    get spoolWeightsOutput(): string | undefined {
        if (this.spoolRemainingWeight === undefined) return undefined

        const array = [
            this.$t('Panels.AfcPanel.WeightRemaining', {
                weight: Math.round(this.spoolRemainingWeight ?? 0),
            }).toString(),
        ]

        if (this.spoolUsedWeight !== undefined) {
            array.push(
                this.$t('Panels.AfcPanel.WeightUsed', { weight: Math.round(this.spoolUsedWeight ?? 0) }).toString()
            )
        }

        return array.join(' | ')
    }

    get spoolPercent() {
        return spoolPercent(this.spoolRemainingWeight, this.spoolFullWeight)
    }

    get spoolMaterial(): string {
        return this.spool?.filament?.material ?? this.lane.material ?? ''
    }

    get spoolMaterialOutput(): string {
        return this.spoolMaterial || '--'
    }

    get spoolMaterialDetails(): string {
        const array = [this.spoolMaterialOutput]
        if (this.spoolExtruderTemp !== undefined) array.push(`${this.spoolExtruderTemp}°C`)
        if (this.spoolBedTemp !== undefined) array.push(`${this.spoolBedTemp}°C`)

        return array.join(' | ')
    }

    get spoolFilamentVendor(): string | undefined {
        return this.spool?.filament?.vendor?.name
    }

    get spoolFilamentName(): string {
        return this.spool?.filament?.name || this.lane.filament_name || this.$t('Ss.Afc.Unknown').toString()
    }

    get spoolUrl(): string | undefined {
        if (!this.spoolManagerUrl || !this.spoolId) return undefined

        return `${this.spoolManagerUrl.replace(/\/$/, '')}/spool/show/${this.spoolId}`
    }

    get spoolExtruderTemp(): number | undefined {
        return this.spool?.filament?.settings_extruder_temp
    }

    get spoolBedTemp(): number | undefined {
        return this.spool?.filament?.settings_bed_temp
    }

    get spoolUsedWeight(): number | undefined {
        return this.spool?.used_weight
    }

    get showTd1Color(): boolean {
        return this.$store.state.gui.view.afc?.showTd1Color ?? true
    }

    get hasTd() {
        return (this.lane?.td1_td || null) !== null
    }

    get tdValue() {
        return this.lane?.td1_td || '--'
    }

    get tdColor() {
        return this.lane?.td1_color || '------'
    }

    onFilamentClick() {
        if (this.afcExistsSpoolman) {
            this.showSpoolmanDialog = true
            return
        }

        this.showFilamentDialog = true
    }
}
</script>

<style scoped>
.afc-lb {
    display: grid;
    gap: 6px;
    min-width: 0;
}
.afc-lb__main {
    display: flex;
    align-items: stretch;
    gap: 6px;
    min-width: 0;
}
.afc-lb__reel {
    display: grid;
    flex: none;
    place-items: center;
    width: 40px;
    padding: 4px 0;
    border: 0;
    border-radius: var(--ss-r-sm);
    background: none;
    cursor: pointer;
    transition: background-color 0.15s ease;
}
@media (hover: hover) {
    .afc-lb__reel:hover {
        background: var(--ss-ink-2);
    }
}
.afc-lb__reel:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 1px;
}
.afc-lb__reel :deep(svg) {
    width: 32px;
    height: 64px;
}
.afc-lb__tip {
    display: grid;
    gap: 2px;
}
.afc-lb__info {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: flex-end;
    justify-content: space-between;
    gap: 2px;
    min-width: 0;
    text-align: right;
}
.afc-lb__runout {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 32px;
    height: 20px;
    padding: 0 7px;
    border: 0;
    border-radius: var(--ss-r-pill);
    background: var(--ss-ink-2);
    color: var(--ss-text-strong);
    font: 600 10.5px/1 var(--ss-font);
    cursor: pointer;
    transition: background-color 0.15s ease;
}
.afc-lb__runout[data-none] {
    color: var(--ss-danger-text);
}
@media (hover: hover) {
    .afc-lb__runout:hover {
        background: var(--ss-ink-3);
    }
}
.afc-lb__runout:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 1px;
}
@media (pointer: coarse) {
    .afc-lb__runout {
        height: 28px;
    }
}
.afc-lb__material {
    max-width: 100%;
    overflow: hidden;
    color: var(--ss-text-strong);
    font-size: 13px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.afc-lb__weight,
.afc-lb__td {
    color: var(--ss-text-faint);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}
.afc-lb__td {
    cursor: default;
}
.afc-lb__td:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 1px;
}
.afc-lb__name {
    overflow: hidden;
    color: var(--ss-text);
    font-size: 11.5px;
    text-align: center;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.afc-lb__name--link {
    text-decoration: none;
}
.afc-lb__name--link:hover,
.afc-lb__name--link:focus-visible {
    color: var(--ss-text-strong);
    text-decoration: underline;
}
</style>
