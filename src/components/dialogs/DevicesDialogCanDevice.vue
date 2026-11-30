<template>
    <div class="dvc">
        <div class="dvc__over">
            <span>{{ device.application }}</span>
        </div>
        <machine-copy-field label="UUID" :value="device.uuid" />
    </div>
</template>

<script lang="ts">
/**
 * One CAN device (Mainsail DevicesDialogCanDevice): application and UUID.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MachineCopyField from '@/components/panels/Machine/MachineCopyField.vue'
import type { CanDevice } from '@/types/moonraker/MachineRPC'

@Component({ components: { MachineCopyField } })
export default class DevicesDialogCanDevice extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly device: CanDevice
}
</script>

<style scoped src="@/components/panels/Machine/devices.css"></style>
