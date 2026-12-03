<template>
    <div class="mmu-sum" :class="{ 'mmu-sum--compact': compact, 'mmu-sum--off': !gateStatus }">
        <div class="mmu-sum__over">{{ title }}</div>
        <div class="mmu-sum__name">{{ name }}</div>
        <div class="mmu-sum__sub">{{ subtitle }}</div>
        <div class="mmu-sum__extra">{{ extra }}</div>
    </div>
</template>

<script lang="ts">
/** A gate's filament (Mainsail MmuGateSummary): vendor, name, material and temperature, speed, spool. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { TOOL_GATE_BYPASS } from '@/components/mixins/mmu'
import { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'
import { mmuWeightText } from '@/components/panels/Mmu/mmuHelpers'

@Component({})
export default class MmuGateSummary extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ required: true }) readonly gateIndex!: number
    @Prop({ default: false }) readonly compact!: boolean

    get gateStatus() {
        const status = this.mmu?.gate_status ?? []

        return status[this.gateIndex] ?? 0
    }

    get title() {
        const output = []

        if (!this.compact && this.gateIndex === TOOL_GATE_BYPASS) output.push(this.$t('Panels.MmuPanel.Bypass'))
        else if (!this.compact) output.push(`@${this.gateIndex}`)

        if (this.vendorText) output.push(this.vendorText)

        return output.join(' | ')
    }

    get name() {
        const names = this.mmu?.gate_filament_name ?? []

        return names[this.gateIndex] || this.$t('Panels.MmuPanel.Unknown')
    }

    get subtitle() {
        const output = [this.gateMaterial]
        if (this.gateTemperature > 0) output.push(`${this.gateTemperature}°C`)
        if (this.gateSpeedOverride !== 100)
            output.push(this.$t('Ss.Mmu.Speed', { speed: this.gateSpeedOverride.toFixed(0) }).toString())

        return output.join(' | ')
    }

    get extra() {
        if (!this.spoolmanSpool) return this.$t('Ss.Mmu.NoSpoolId').toString()

        const output = [this.$t('Ss.Mmu.SpoolIdValue', { id: this.gateSpoolId }).toString()]
        if (this.weightText) output.push(this.weightText)
        if (this.lengthText) output.push(this.lengthText)

        return output.join(' | ')
    }

    get gateMaterial() {
        const materials = this.mmu?.gate_material ?? []

        return materials[this.gateIndex] || this.$t('Panels.MmuPanel.Unknown')
    }

    get gateTemperature() {
        const temperatures = this.mmu?.gate_temperature ?? []

        return temperatures[this.gateIndex] || -1
    }

    get gateSpeedOverride() {
        const speedOverrides = this.mmu?.gate_speed_override ?? []

        return speedOverrides[this.gateIndex] || 100
    }

    get gateSpoolId() {
        const spoolIds = this.mmu?.gate_spool_id ?? []

        return spoolIds[this.gateIndex] || -1
    }

    // Only available with Spoolman...

    get spoolmanSpool() {
        const spools = this.$store.state.server.spoolman.spools ?? []

        return spools.find((s: ServerSpoolmanStateSpool) => s.id === this.gateSpoolId) ?? null
    }

    get vendorText() {
        return this.spoolmanSpool?.filament?.vendor?.name ?? this.$t('Panels.MmuPanel.Unknown')
    }

    get weightText() {
        const remaining = this.spoolmanSpool?.remaining_weight ?? null
        const total = this.spoolmanSpool?.initial_weight ?? this.spoolmanSpool?.filament?.weight ?? null

        return mmuWeightText(remaining, total)
    }

    get lengthText() {
        const remaining = this.spoolmanSpool?.remaining_length ?? null
        if (remaining === null) return null

        return `${Math.round(remaining / 1000)}m`
    }
}
</script>

<style scoped>
.mmu-sum {
    display: grid;
    gap: 2px;
    min-width: 0;
    padding: 4px 0 12px;
    font-family: var(--ss-font);
    transition: opacity 0.2s ease;
}
.mmu-sum--off {
    opacity: 0.5;
}
.mmu-sum--compact {
    padding: 4px 0;
}
.mmu-sum__over {
    margin-bottom: 4px;
    overflow: hidden;
    color: var(--ss-text-faint);
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
}
.mmu-sum--compact .mmu-sum__over {
    margin-bottom: 1px;
    font-size: 9.5px;
}
.mmu-sum__name {
    overflow: hidden;
    color: var(--ss-text-strong);
    font-size: 16px;
    font-weight: 600;
    letter-spacing: -0.01em;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.mmu-sum--compact .mmu-sum__name {
    font-size: 13px;
}
.mmu-sum__sub,
.mmu-sum__extra {
    overflow: hidden;
    color: var(--ss-text);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.mmu-sum__extra {
    color: var(--ss-text-faint);
    font-size: 11px;
}
.mmu-sum--compact .mmu-sum__sub {
    font-size: 11px;
}
</style>
