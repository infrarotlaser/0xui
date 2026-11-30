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
        <template v-if="filteredDevices.length">
            <devices-dialog-usb-device v-for="device in filteredDevices" :key="device.usb_location" :device="device" />
        </template>
        <p v-else class="dv__hint">
            {{ loaded ? $t('DevicesDialog.NoDeviceFound') : $t('DevicesDialog.ClickRefresh') }}
        </p>
    </div>
</template>

<script lang="ts">
/**
 * USB devices (Mainsail DevicesDialogUsb), via /machine/peripherals/usb;
 * hubs count as system entries.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { RefreshCw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import DevicesDialogUsbDevice from '@/components/dialogs/DevicesDialogUsbDevice.vue'
import SsButton from '@/components/ss/SsButton.vue'
import type { RPCResult } from '@/types/moonraker'
import type { UsbDevice } from '@/types/moonraker/MachineRPC'

@Component({ components: { DevicesDialogUsbDevice, SsButton } })
export default class DevicesDialogUsb extends Mixins(BaseMixin) {
    @Prop({ type: Boolean, default: false }) declare readonly hideSystemEntries: boolean

    icons = { RefreshCw }

    devices: UsbDevice[] = []
    loading = false
    loaded = false

    get filteredDevices(): UsbDevice[] {
        if (!this.hideSystemEntries) return this.devices
        return this.devices.filter((device) => device.class !== 'Hub')
    }

    async refresh(): Promise<void> {
        this.loading = true
        try {
            this.devices = await fetch(this.apiUrl + '/machine/peripherals/usb')
                .then((res) => res.json())
                .then((res: { result?: RPCResult<'machine.peripherals.usb'> }) => res.result?.usb_devices ?? [])
        } catch {
            this.devices = []
        } finally {
            this.loading = false
            this.loaded = true
        }
    }
}
</script>

<style scoped src="@/components/panels/Machine/devices.css"></style>
