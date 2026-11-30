<template>
    <div class="dvc">
        <div class="dvc__over"><span>V4L2</span></div>
        <h4 class="dvc__title">{{ device.camera_name }}</h4>
        <p v-if="show_alt_name" class="dvc__sub">{{ device.alt_name }}</p>
        <machine-copy-field :label="$t('DevicesDialog.DevicePath')" :value="device.device_path" />
        <machine-copy-field v-if="device.path_by_id" :label="$t('DevicesDialog.PathById')" :value="device.path_by_id" />
        <machine-copy-field
            v-if="device.path_by_hardware"
            :label="$t('DevicesDialog.PathByHardware')"
            :value="device.path_by_hardware" />
        <dl v-if="device.modes.length" class="dvc__kv">
            <template v-if="identicalResolutions">
                <dt>{{ $t('DevicesDialog.Formats') }}</dt>
                <dd>{{ formats }}</dd>
                <dt>{{ $t('DevicesDialog.Resolutions') }}</dt>
                <dd>{{ resolutions }}</dd>
            </template>
            <template v-else>
                <template v-for="mode in device.modes">
                    <dt :key="`k-${mode.format}`">
                        {{ mode.description }}
                        <small>{{ mode.format }}</small>
                    </dt>
                    <dd :key="`v-${mode.format}`">{{ mode.resolutions.join(', ') }}</dd>
                </template>
            </template>
        </dl>
    </div>
</template>

<script lang="ts">
/**
 * One V4L2 camera (Mainsail DevicesDialogVideoDeviceV4l2): name, paths, and
 * formats with resolutions. Resolutions are sorted on a copy (upstream
 * sorted the device data in place).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { sortResolutions } from '@/plugins/helpers'
import MachineCopyField from '@/components/panels/Machine/MachineCopyField.vue'
import type { V4l2Device } from '@/types/moonraker/MachineRPC'

@Component({ components: { MachineCopyField } })
export default class DevicesDialogVideoDeviceV4l2 extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly device: V4l2Device

    get identicalResolutions(): boolean {
        const resolutions = this.device.modes.map((mode) => [...mode.resolutions].sort(sortResolutions).join(','))
        return resolutions.every((resolution) => resolution === resolutions[0])
    }

    get resolutions(): string {
        return this.device.modes[0]?.resolutions?.join(', ') ?? ''
    }

    get formats(): string {
        return this.device.modes.map((mode) => `${mode.description} (${mode.format})`).join(', ')
    }

    get show_alt_name(): boolean {
        if (this.device.alt_name === null) return false
        return this.device.alt_name !== this.device.camera_name
    }
}
</script>

<style scoped src="@/components/panels/Machine/devices.css"></style>
