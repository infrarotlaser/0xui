<template>
    <div class="espa">
        <h3 class="espa__title">{{ subheadline }}</h3>
        <pressure-advance-settings :extruder="extruderStepper" />
    </div>
</template>

<script lang="ts">
/**
 * Pressure advance of one extruder_stepper (Mainsail
 * ExtruderStepperPressureAdvanceSettings), titled with its name and the
 * extruder its motion queue is synced to.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import PressureAdvanceSettings from '@/components/panels/Extruder/PressureAdvanceSettings.vue'
import { capitalize } from '@/plugins/helpers'

@Component({ components: { PressureAdvanceSettings } })
export default class ExtruderStepperPressureAdvanceSettings extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly extruderStepper: string

    get name(): string {
        return this.extruderStepper.substring('extruder_stepper '.length)
    }

    get motionQueue(): string {
        return this.$store.state.printer?.[this.extruderStepper]?.motion_queue ?? ''
    }

    get subheadline(): string {
        if (this.motionQueue) {
            const synced = this.$t('Panels.ExtruderControlPanel.PressureAdvanceSettings.SyncedWithExtruder', {
                extruder: this.motionQueue,
            })
            return `${capitalize(this.name)} (${synced})`
        }

        return capitalize(this.name)
    }
}
</script>

<style scoped>
.espa {
    display: grid;
    gap: 10px;
}
.espa__title {
    margin: 0;
    color: var(--ss-text-strong);
    font: 600 12.5px var(--ss-font);
}
</style>
