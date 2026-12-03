<template>
    <div
        class="afc-ex"
        :data-active="hasActiveLane ? '' : null"
        :data-error="hasActiveLane && afcErrorState ? '' : null">
        <span class="afc-ex__name">
            <afc-sensor-dot :state="preSensorState" :label="preSensorOutput" />
            <span class="afc-ex__label">{{ name }}</span>
            <afc-sensor-dot v-if="hasPostSensor" :state="postSensorStatus ? 'on' : 'off'" :label="postSensorOutput" />
        </span>
        <span class="afc-ex__buffer">{{ bufferOutput }}</span>
        <span class="afc-ex__state">
            {{ state }}:
            <strong class="afc-ex__lane">{{ stateLane }}</strong>
        </span>
    </div>
</template>

<script lang="ts">
/**
 * One AFC extruder (Mainsail AfcPanelExtruder): the toolhead sensors around
 * its name (pre-extruder or ramming, post-extruder when configured), the
 * buffer of the lane in use and the state with the loaded lane. The strip
 * takes the accent while one of its lanes is loaded, red on an AFC error.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import AfcSensorDot from '@/components/panels/Afc/AfcSensorDot.vue'

@Component({ components: { AfcSensorDot } })
export default class AfcPanelExtruder extends Mixins(BaseMixin, AfcMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string

    get afcExtruder() {
        return this.getAfcExtruderObject(this.name)
    }

    get settings() {
        return this.getAfcExtruderSettings(this.name)
    }

    get useRamming() {
        const toolStart = this.afcExtruder.tool_start ?? ''

        return toolStart === 'buffer'
    }

    get hasActiveLane() {
        if (this.afcCurrentLane === null) return false

        const lanes = this.afcExtruder.lanes ?? []
        return lanes.includes(this.afcCurrentLane?.name)
    }

    get rammingState() {
        if (!this.useRamming) return false

        const extruder = this.afcCurrentLane?.extruder ?? ''
        const bufferState = (this.afcCurrentBuffer?.state ?? '').toLowerCase()

        return extruder === this.name && bufferState === 'trailing'
    }

    get laneLoaded() {
        return this.afcExtruder.lane_loaded ?? ''
    }

    get preSensorStatus() {
        return this.afcExtruder.tool_start_status ?? false
    }

    /** Ramming: grey while a lane is loaded, else whether the buffer trails; otherwise the tool_start sensor. */
    get preSensorState(): 'on' | 'off' | 'idle' {
        if (this.useRamming) {
            if (this.laneLoaded) return 'idle'
            return this.rammingState ? 'on' : 'off'
        }

        return this.preSensorStatus ? 'on' : 'off'
    }

    get preSensorOutput() {
        if (this.useRamming) {
            if (this.laneLoaded) return `${this.$t('Panels.AfcPanel.RammingSensor')}`

            const status = this.rammingState ? this.$t('Panels.AfcPanel.Detected') : this.$t('Panels.AfcPanel.Empty')
            return `${this.$t('Panels.AfcPanel.RammingSensor')} - ${status}`
        }

        const status = this.preSensorStatus ? this.$t('Panels.AfcPanel.Detected') : this.$t('Panels.AfcPanel.Empty')

        return `${this.$t('Panels.AfcPanel.PreExtruderSensor')} - ${status}`
    }

    get hasPostSensor() {
        return 'pin_tool_end' in this.settings
    }

    get postSensorStatus() {
        return this.afcExtruder.tool_end_status ?? false
    }

    get postSensorOutput() {
        const status = this.postSensorStatus ? this.$t('Panels.AfcPanel.Detected') : this.$t('Panels.AfcPanel.Empty')

        return `${this.$t('Panels.AfcPanel.PostExtruderSensor')} - ${status}`
    }

    get bufferOutput() {
        const extruder = this.afcCurrentLane?.extruder ?? ''
        if (extruder !== this.name) return this.$t('Panels.AfcPanel.BufferDisabled')

        return `${this.afcCurrentLane?.buffer ?? '--'}: ${this.afcCurrentBuffer?.state ?? '--'}`
    }

    get state() {
        const extruder = this.afcCurrentLane?.extruder ?? ''
        if (extruder === this.name) {
            if (this.printerIsPrintingOnly) return this.$t('Panels.AfcPanel.Printing')

            return this.$t(`Panels.AfcPanel.${this.afcCurrentState}`)
        }

        return this.$t('Panels.AfcPanel.Idle')
    }

    get stateLane() {
        if (this.afcExtruder.lane_loaded) return this.afcExtruder.lane_loaded
        if (this.afcCurrentLane) return this.afcCurrentLane.name

        return this.$t('Panels.AfcPanel.LaneLoadedNone')
    }
}
</script>

<style scoped>
.afc-ex {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 14px;
    min-height: 40px;
    padding: 8px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
    color: var(--ss-text);
    font-size: 12.5px;
    transition: box-shadow 0.2s ease;
}
.afc-ex[data-active] {
    box-shadow: inset 0 0 0 1px var(--ss-accent);
}
.afc-ex[data-error] {
    box-shadow: inset 0 0 0 1px var(--ss-danger);
}
.afc-ex__name {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
}
.afc-ex__label {
    color: var(--ss-text-strong);
    font-size: 13px;
    font-weight: 600;
}
.afc-ex__buffer {
    flex: 1;
    min-width: max-content;
    text-align: center;
}
.afc-ex__state {
    margin-left: auto;
    white-space: nowrap;
}
.afc-ex__lane {
    color: var(--ss-text-strong);
    font-weight: 600;
}
.afc-ex[data-active] .afc-ex__lane {
    color: var(--ss-accent-text);
}
.afc-ex[data-error] .afc-ex__lane {
    color: var(--ss-danger-text);
}
</style>
