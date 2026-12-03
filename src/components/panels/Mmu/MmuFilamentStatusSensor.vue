<template>
    <g v-if="hasSensor">
        <circle cx="258" :cy="yPosition" r="8" stroke-width="1" :class="circleClass" />
        <text x="278" :y="yPosition + 5" :class="textClass">{{ sensorText }}</text>
        <transition name="fade">
            <text v-if="homedTo" x="219.5" :y="yPosition + 5" font-weight="bold" class="homed">H</text>
        </transition>
    </g>
</template>

<script lang="ts">
/** A sensor on the filament path: green when triggered, dashed when disabled, "H" when homed to it. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, {
    FILAMENT_POS_HOMED_ENTRY,
    FILAMENT_POS_HOMED_GATE,
    FILAMENT_POS_HOMED_TS,
    Mmu,
} from '@/components/mixins/mmu'

@Component
export default class MmuFilamentStatusSensor extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ required: true }) readonly sensorName!: keyof Mmu['sensors']
    @Prop({ required: true }) readonly sensorText!: string
    @Prop({ required: true }) readonly yPosition!: number
    @Prop({ default: false }) readonly outsideZone!: boolean

    get hasSensor() {
        return this.hasMmuSensor(this.sensorName)
    }

    get sensorStatus() {
        return this.getMmuSensor(this.sensorName)
    }

    get circleClass() {
        return {
            'sensor-disabled': this.sensorStatus === null,
            'sensor-triggered': this.sensorStatus === true,
            'sensor-open': this.sensorStatus === false,
            'outside-zone': this.outsideZone,
        }
    }

    get textClass() {
        return {
            'text-disabled': this.sensorStatus === null,
        }
    }

    get homedTo() {
        if (this.sensorName === 'extruder') return this.mmuFilamentPos === FILAMENT_POS_HOMED_ENTRY
        if (this.sensorName === 'toolhead') return this.mmuFilamentPos === FILAMENT_POS_HOMED_TS

        if (!['mmu_gear', 'mmu_gate'].includes(this.sensorName)) return false

        return this.configGateHomingEndstop === this.sensorName && this.mmuFilamentPos === FILAMENT_POS_HOMED_GATE
    }
}
</script>

<style scoped>
text {
    fill: currentColor;
}
.homed {
    fill: var(--ss-accent-text);
}
.text-disabled {
    opacity: 0.5;
}
.sensor-triggered {
    fill: var(--mmu-triggered);
    stroke: var(--mmu-triggered);
}
.sensor-disabled {
    stroke: var(--mmu-disabled-stroke);
    stroke-dasharray: 2, 1;
    fill: var(--mmu-zone);
}
.sensor-open {
    fill: var(--mmu-zone);
}
.sensor-disabled.outside-zone,
.sensor-open.outside-zone {
    fill: var(--mmu-bg);
}
</style>
