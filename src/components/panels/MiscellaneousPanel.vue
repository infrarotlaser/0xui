<template>
    <ss-panel
        v-if="showMiscellaneousPanel"
        :icon="icons.Fan"
        :title="$t('Panels.MiscellaneousPanel.Headline')"
        collapsible
        card-class="miscellaneous-panel">
        <div class="misc">
            <miscellaneous-slider
                v-for="object of miscellaneous"
                :key="`misc_${object.type}_${object.name}`"
                :name="object.name"
                :type="object.type"
                :target="object.power"
                :rpm="object.rpm"
                :controllable="object.controllable"
                :pwm="object.pwm"
                :off_below="object.off_below"
                :max="object.max_power"
                :multi="toScale(object.scale)" />
            <miscellaneous-light
                v-for="light of lights"
                :key="'light_' + light.type + '_' + light.name"
                :type="light.type"
                :name="light.name" />
            <filament-sensor
                v-for="(sensor, index) of filamentSensors"
                :key="'sensor_' + index"
                :type="sensor.type"
                :name="sensor.name"
                :enabled="sensor.enabled"
                :filament_detected="sensor.filament_detected"
                :filament_diameter="sensor.filament_diameter" />
            <miscellaneous-sensor
                v-for="(sensor, index) of miscellaneousSensors"
                :key="'miscellaneous_sensor_' + index"
                :name="sensor.name"
                :value="sensor.value"
                :unit="sensor.unit" />
            <moonraker-sensor v-for="sensor of moonrakerSensors" :key="'moonraker_sensor_' + sensor" :name="sensor" />
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * Fans, output pins, lights, filament sensors and other sensors (Mainsail
 * MiscellaneousPanel), one row each, separated by hairlines.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Fan } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MiscellaneousMixin from '@/components/mixins/miscellaneous'
import FilamentSensor from '@/components/inputs/FilamentSensor.vue'
import MiscellaneousSlider from '@/components/inputs/MiscellaneousSlider.vue'
import MiscellaneousLight from '@/components/panels/Miscellaneous/MiscellaneousLight.vue'
import MiscellaneousSensor from '@/components/panels/Miscellaneous/MiscellaneousSensor.vue'
import MoonrakerSensor from '@/components/panels/Miscellaneous/MoonrakerSensor.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

@Component({
    components: {
        FilamentSensor,
        MiscellaneousLight,
        MiscellaneousSensor,
        MiscellaneousSlider,
        MoonrakerSensor,
        SsPanel,
    },
})
export default class MiscellaneousPanel extends Mixins(BaseMixin, MiscellaneousMixin) {
    icons = { Fan }

    get filamentSensors() {
        return this.$store.getters['printer/getFilamentSensors'] ?? []
    }

    get miscellaneous() {
        return this.$store.getters['printer/getMiscellaneous'] ?? []
    }

    get miscellaneousSensors() {
        return this.$store.getters['printer/getMiscellaneousSensors'] ?? []
    }

    get moonrakerSensors(): string[] {
        return this.$store.getters['server/sensor/getSensors'] ?? []
    }

    /** Upstream left out Klipper-only and Moonraker sensors here, so a printer with only those never saw them. */
    get showMiscellaneousPanel(): boolean {
        return (
            this.klipperReadyForGui &&
            (this.miscellaneous.length > 0 ||
                this.filamentSensors.length > 0 ||
                this.lights.length > 0 ||
                this.miscellaneousSensors.length > 0 ||
                this.moonrakerSensors.length > 0)
        )
    }

    /** Upstream used parseInt, which turned a fractional output_pin scale (e.g. 0.5) into 0. */
    toScale(scale: number | string): number {
        const n = Number(scale)
        return Number.isFinite(n) && n > 0 ? n : 1
    }
}
</script>

<style scoped>
.misc {
    display: grid;
    padding: 0 18px 8px;
}
.misc > * + * {
    border-top: 1px solid var(--ss-line-faint);
}
</style>
