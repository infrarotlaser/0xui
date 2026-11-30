<template>
    <div class="dvc">
        <div class="dvc__over">
            <span>{{ device.device_type.toUpperCase().replaceAll('_', ' ') }}</span>
            <span>{{ device.driver_name }}</span>
        </div>
        <h4 class="dvc__title">{{ device.device_name }}</h4>
        <machine-copy-field :label="$t('DevicesDialog.DevicePath')" :value="device.device_path" />
        <machine-copy-field v-if="device.path_by_id" :label="$t('DevicesDialog.PathById')" :value="device.path_by_id" />
        <machine-copy-field
            v-if="device.path_by_hardware"
            :label="$t('DevicesDialog.PathByHardware')"
            :value="device.path_by_hardware" />
    </div>
</template>

<script lang="ts">
/**
 * One serial device (Mainsail DevicesDialogSerialDevice): type, driver, name
 * and its paths to copy into printer.cfg.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MachineCopyField from '@/components/panels/Machine/MachineCopyField.vue'
import type { SerialDevice } from '@/types/moonraker/MachineRPC'

@Component({ components: { MachineCopyField } })
export default class DevicesDialogSerialDevice extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly device: SerialDevice
}
</script>

<style scoped src="@/components/panels/Machine/devices.css"></style>
