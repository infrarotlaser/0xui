<template>
    <div class="dvc">
        <div class="dvc__over"><span>Libcamera</span></div>
        <h4 class="dvc__title">{{ device.model }}</h4>
        <machine-copy-field :label="$t('DevicesDialog.LibcameraId')" :value="device.libcamera_id" />
        <dl class="dvc__kv">
            <template v-if="identicalResolutions">
                <dt>{{ $t('DevicesDialog.Formats') }}</dt>
                <dd>{{ formats }}</dd>
                <dt>{{ $t('DevicesDialog.Resolutions') }}</dt>
                <dd>{{ resolutions }}</dd>
            </template>
            <template v-else>
                <template v-for="mode in device.modes">
                    <dt :key="`k-${mode.format}`">{{ mode.format }}</dt>
                    <dd :key="`v-${mode.format}`">{{ mode.resolutions.join(', ') }}</dd>
                </template>
            </template>
        </dl>
    </div>
</template>

<script lang="ts">
/**
 * One libcamera device (Mainsail DevicesDialogVideoDeviceLibcamera): model,
 * id, and formats with resolutions (one line when all modes share them).
 * Resolutions are sorted on a copy (upstream sorted the device data in
 * place) and a device without modes no longer throws.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { sortResolutions } from '@/plugins/helpers'
import MachineCopyField from '@/components/panels/Machine/MachineCopyField.vue'
import type { LibcameraDevice } from '@/types/moonraker/MachineRPC'

@Component({ components: { MachineCopyField } })
export default class DevicesDialogVideoDeviceLibcamera extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly device: LibcameraDevice

    get identicalResolutions(): boolean {
        const resolutions = this.device.modes.map((mode) => [...mode.resolutions].sort(sortResolutions).join(','))
        return resolutions.every((resolution) => resolution === resolutions[0])
    }

    get resolutions(): string {
        return this.device.modes[0]?.resolutions?.join(', ') ?? ''
    }

    get formats(): string {
        return this.device.modes.map((mode) => mode.format).join(', ')
    }
}
</script>

<style scoped src="@/components/panels/Machine/devices.css"></style>
