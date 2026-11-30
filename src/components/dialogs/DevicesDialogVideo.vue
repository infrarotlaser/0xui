<template>
    <div class="dv">
        <ss-button
            variant="primary"
            size="sm"
            :icon="icons.RefreshCw"
            :loading="loading"
            class="dv__refresh"
            @click="refresh">
            {{ $t('DevicesDialog.Refresh') }}
        </ss-button>
        <template v-if="libcameraDevices.length || filteredV4l2Devices.length">
            <devices-dialog-video-device-libcamera
                v-for="(device, index) in filteredLibcameraDevices"
                :key="`libcamera_${device.libcamera_id}_${index}`"
                :device="device" />
            <devices-dialog-video-device-v4l2
                v-for="(device, index) in filteredV4l2Devices"
                :key="`v4l2_${device.hardware_bus}_${index}`"
                :device="device" />
        </template>
        <p v-else class="dv__hint">
            {{ loaded ? $t('DevicesDialog.NoDeviceFound') : $t('DevicesDialog.ClickRefresh') }}
        </p>
    </div>
</template>

<script lang="ts">
/**
 * Cameras (Mainsail DevicesDialogVideo), via /machine/peripherals/video:
 * libcamera and V4L2 devices, with platform devices hidden as system entries
 * (CSI V4L2 nodes stay when there is no libcamera device).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { RefreshCw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import DevicesDialogVideoDeviceLibcamera from '@/components/dialogs/DevicesDialogVideoDeviceLibcamera.vue'
import DevicesDialogVideoDeviceV4l2 from '@/components/dialogs/DevicesDialogVideoDeviceV4l2.vue'
import SsButton from '@/components/ss/SsButton.vue'
import type { RPCResult } from '@/types/moonraker'
import type { LibcameraDevice, V4l2Device } from '@/types/moonraker/MachineRPC'

@Component({ components: { DevicesDialogVideoDeviceLibcamera, DevicesDialogVideoDeviceV4l2, SsButton } })
export default class DevicesDialogVideo extends Mixins(BaseMixin) {
    @Prop({ type: Boolean, default: false }) declare readonly hideSystemEntries: boolean

    icons = { RefreshCw }

    v4l2Devices: V4l2Device[] = []
    libcameraDevices: LibcameraDevice[] = []
    loading = false
    loaded = false

    get filteredLibcameraDevices(): LibcameraDevice[] {
        if (this.hideSystemEntries) return this.libcameraDevices.filter((d) => !d.libcamera_id.includes('usb@'))
        return this.libcameraDevices
    }

    get filteredV4l2Devices(): V4l2Device[] {
        return this.v4l2Devices.filter((device) => {
            if (!this.hideSystemEntries) return true
            if (this.libcameraDevices.length === 0 && device.hardware_bus.endsWith('csi')) return true
            return !device.hardware_bus.startsWith('platform:')
        })
    }

    async refresh(): Promise<void> {
        this.loading = true
        try {
            const result = await fetch(this.apiUrl + '/machine/peripherals/video')
                .then((res) => res.json())
                .then((res: { result?: RPCResult<'machine.peripherals.video'> }) => res.result)
            this.v4l2Devices = result?.v4l2_devices ?? []
            this.libcameraDevices = result?.libcamera_devices ?? []
        } catch {
            this.v4l2Devices = []
            this.libcameraDevices = []
        } finally {
            this.loading = false
            this.loaded = true
        }
    }
}
</script>

<style scoped src="@/components/panels/Machine/devices.css"></style>
