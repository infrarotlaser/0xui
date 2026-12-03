<template>
    <div class="sas" :class="{ 'sas--small': small }">
        <button type="button" class="sas__spool" :aria-label="changeLabel" :title="changeLabel" @click="clickSpool">
            <spool-icon
                :color="color"
                :multi-color-hexes="multi_color_hexes"
                :multi-color-direction="multi_color_direction" />
        </button>
        <div class="sas__body">
            <span class="sas__over">#{{ id }} · {{ vendor }}</span>
            <button type="button" class="sas__name" @click="clickSpool">{{ name }}</button>
            <span class="sas__sub">{{ subtitle }}</span>
            <ss-meter v-if="remainingShare !== null" :value="remainingShare" :label="weightOutput" class="sas__meter" />
        </div>
    </div>
</template>

<script lang="ts">
/**
 * The active spool (Mainsail SpoolmanPanelActiveSpool): its color, id and
 * vendor, the filament name, material, remaining weight and length, and a
 * bar of what is left. The spool and the name ask to change it
 * (`change-spool`). `small` for the start print dialog.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'
import { activeWeightText } from '@/components/panels/Spoolman/spoolmanHelpers'
import SpoolIcon from '@/components/ui/SpoolIcon.vue'
import SsMeter from '@/components/ss/SsMeter.vue'

@Component({ components: { SpoolIcon, SsMeter } })
export default class SpoolmanPanelActiveSpool extends Mixins(BaseMixin) {
    @Prop({ required: false, default: false }) declare readonly small: boolean

    get active_spool(): ServerSpoolmanStateSpool | null {
        return this.$store.state.server.spoolman.active_spool ?? null
    }

    get changeLabel(): string {
        return this.$t('Panels.SpoolmanPanel.ChangeSpool').toString()
    }

    get color() {
        const color = this.active_spool?.filament.color_hex ?? null
        if (color === null) return '#000'

        return `#${color}`
    }

    get multi_color_hexes() {
        return this.active_spool?.filament?.multi_color_hexes
    }

    get multi_color_direction() {
        return this.active_spool?.filament?.multi_color_direction
    }

    get id() {
        return this.active_spool?.id ?? 'XX'
    }

    get vendor() {
        return this.active_spool?.filament?.vendor?.name ?? this.$t('Ss.Spoolman.Unknown')
    }

    get name() {
        return this.active_spool?.filament.name ?? this.$t('Ss.Spoolman.Unknown')
    }

    get materialOutput() {
        const material = this.active_spool?.filament.material ?? null
        if (material === null) return null

        return material
    }

    get weightOutput() {
        return activeWeightText(this.active_spool?.remaining_weight ?? null, this.active_spool?.filament.weight ?? null)
    }

    get remainingShare(): number | null {
        const remaining = this.active_spool?.remaining_weight ?? null
        const total = this.active_spool?.filament.weight ?? null
        if (remaining === null || !total) return null

        return Math.max(0, Math.min(1, remaining / total))
    }

    get lengthOutput() {
        let remaining = this.active_spool?.remaining_length ?? null

        if (remaining === null) return null
        remaining = Math.round(remaining / 1000)

        return `${remaining}m`
    }

    get subtitle() {
        return [this.materialOutput, this.weightOutput, this.lengthOutput].filter((v) => v !== null).join(' · ')
    }

    clickSpool() {
        this.$emit('change-spool')
    }
}
</script>

<style scoped>
.sas {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 4px 18px 18px;
    font-family: var(--ss-font);
}
.sas--small {
    gap: 12px;
    padding: 12px 20px;
}
.sas__spool {
    display: grid;
    flex: none;
    place-items: center;
    width: 64px;
    height: 64px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    cursor: pointer;
    transition: transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.sas__spool:active {
    transform: scale(0.95);
}
.sas__spool:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
}
.sas__spool :deep(svg) {
    width: 100%;
    height: 100%;
}
.sas--small .sas__spool {
    width: 48px;
    height: 48px;
}
.sas__body {
    display: grid;
    flex: 1;
    gap: 3px;
    min-width: 0;
}
.sas__over {
    overflow: hidden;
    color: var(--ss-text-faint);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
}
.sas__name {
    justify-self: start;
    max-width: 100%;
    margin: 0;
    padding: 0;
    overflow: hidden;
    border: 0;
    background: none;
    color: var(--ss-text-strong);
    font: 600 17px/1.3 var(--ss-font);
    letter-spacing: -0.01em;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
}
.sas--small .sas__name {
    font-size: 15px;
}
.sas__name:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
    border-radius: 4px;
}
.sas__sub {
    color: var(--ss-text);
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
}
.sas__meter {
    margin-top: 5px;
}
</style>
