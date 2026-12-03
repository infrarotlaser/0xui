<template>
    <span class="afc-hub">
        <afc-sensor-dot :state="sensorStatus ? 'on' : 'off'" :label="sensorOutput" />
        <span>{{ $t('Panels.AfcPanel.Hub') }}</span>
    </span>
</template>

<script lang="ts">
/** A unit's hub (Mainsail AfcPanelUnitHub): its load sensor and the name. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import AfcSensorDot from '@/components/panels/Afc/AfcSensorDot.vue'

@Component({ components: { AfcSensorDot } })
export default class AfcPanelUnitHub extends Mixins(BaseMixin, AfcMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string

    get hub() {
        return this.getAfcHubObject(this.name)
    }

    get sensorStatus() {
        return this.hub.state ?? false
    }

    get sensorOutput() {
        const status = this.sensorStatus ? this.$t('Panels.AfcPanel.Detected') : this.$t('Panels.AfcPanel.Empty')

        return `${this.name} ${this.$t('Panels.AfcPanel.HubLoad')} - ${status}`
    }
}
</script>

<style scoped>
.afc-hub {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    color: var(--ss-text);
    font-size: 12.5px;
    font-weight: 500;
}
</style>
