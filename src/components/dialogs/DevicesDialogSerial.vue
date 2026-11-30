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
            <devices-dialog-serial-device
                v-for="device in filteredDevices"
                :key="device.path_by_hardware ?? device.device_path"
                :device="device" />
        </template>
        <p v-else class="dv__hint">
            {{ loaded ? $t('DevicesDialog.NoDeviceFound') : $t('DevicesDialog.ClickRefresh') }}
        </p>
    </div>
</template>

<script lang="ts">
/**
 * Serial devices (Mainsail DevicesDialogSerial), via
 * /machine/peripherals/serial; hardware UARTs count as system entries.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { RefreshCw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import DevicesDialogSerialDevice from '@/components/dialogs/DevicesDialogSerialDevice.vue'
import SsButton from '@/components/ss/SsButton.vue'
import type { RPCResult } from '@/types/moonraker'
import type { SerialDevice } from '@/types/moonraker/MachineRPC'

@Component({ components: { DevicesDialogSerialDevice, SsButton } })
export default class DevicesDialogSerial extends Mixins(BaseMixin) {
    @Prop({ type: Boolean, default: false }) declare readonly hideSystemEntries: boolean

    icons = { RefreshCw }

    devices: SerialDevice[] = []
    loading = false
    loaded = false

    get filteredDevices(): SerialDevice[] {
        if (!this.hideSystemEntries) return this.devices
        return this.devices.filter((device) => device.device_type !== 'hardware_uart')
    }

    async refresh(): Promise<void> {
        this.loading = true
        try {
            this.devices = await fetch(this.apiUrl + '/machine/peripherals/serial')
                .then((res) => res.json())
                .then((res: { result?: RPCResult<'machine.peripherals.serial'> }) => res.result?.serial_devices ?? [])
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
