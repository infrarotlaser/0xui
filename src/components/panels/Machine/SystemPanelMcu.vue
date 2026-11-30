<template>
    <div class="spr">
        <div class="spr__body">
            <button type="button" class="spr__name" @click="mcuDetailsDialog = true">
                {{ mcu.name }}
                <small v-if="mcu.chip">({{ mcu.chip }})</small>
            </button>
            <div class="spr__lines">
                <div>{{ $t('Machine.SystemPanel.Values.Version', { version: mcu.version }) }}</div>
                <div class="spr__inline">
                    <span>{{ $t('Machine.SystemPanel.Values.Load', { load: mcu.load }) }}</span>
                    <span>{{ $t('Machine.SystemPanel.Values.Awake', { awake: mcu.awake }) }}</span>
                    <span v-if="mcu.freq !== null">
                        {{ $t('Machine.SystemPanel.Values.Frequency', { frequency: mcu.freqFormat }) }}
                    </span>
                    <template v-if="mcu.tempSensor">
                        <ss-tooltip
                            v-if="
                                mcu.tempSensor.measured_min_temp !== null && mcu.tempSensor.measured_max_temp !== null
                            ">
                            <template #activator="{ on, attrs }">
                                <span tabindex="0" v-bind="attrs" v-on="on">
                                    {{ $t('Machine.SystemPanel.Values.Temp', { temp: mcu.tempSensor.temperature }) }}
                                </span>
                            </template>
                            {{ $t('Machine.SystemPanel.Values.TempMax', { temp: mcu.tempSensor.measured_max_temp }) }}
                            <br />
                            {{ $t('Machine.SystemPanel.Values.TempMin', { temp: mcu.tempSensor.measured_min_temp }) }}
                        </ss-tooltip>
                        <span v-else>
                            {{ $t('Machine.SystemPanel.Values.Temp', { temp: mcu.tempSensor.temperature }) }}
                        </span>
                    </template>
                </div>
            </div>
        </div>
        <machine-ring :value="mcu.loadPercent" :color="mcu.loadProgressColor" :label="$t('Machine.SystemPanel.Load')" />

        <ss-dialog
            v-model="mcuDetailsDialog"
            :title="mcu.name"
            :width="420"
            card-class="machine-systemload-mcu-details-dialog">
            <div class="spr__details">
                <template v-if="mcu.mcu_constants">
                    <h3 class="spr__h">{{ $t('Machine.SystemPanel.Constants') }}</h3>
                    <machine-key-values :values="mcu.mcu_constants" />
                </template>
                <template v-if="mcu.last_stats">
                    <h3 class="spr__h">{{ $t('Machine.SystemPanel.LastStats') }}</h3>
                    <machine-key-values :values="mcu.last_stats" />
                </template>
            </div>
        </ss-dialog>
    </div>
</template>

<script lang="ts">
/**
 * One MCU row of the system panel (Mainsail SystemPanelMcu): name and chip,
 * version, load, awake time, frequency and temperature, a load ring, and a
 * details dialog with the MCU constants and last stats.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { PrinterStateMcu } from '@/store/printer/types'
import MachineKeyValues from '@/components/panels/Machine/MachineKeyValues.vue'
import MachineRing from '@/components/panels/Machine/MachineRing.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'

@Component({ components: { MachineKeyValues, MachineRing, SsDialog, SsTooltip } })
export default class SystemPanelMcu extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly mcu: PrinterStateMcu

    mcuDetailsDialog = false
}
</script>

<style scoped src="@/components/panels/Machine/systemRow.css"></style>
