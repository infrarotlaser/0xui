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
        <devices-dialog-can-device v-for="device in devices" :key="device.uuid" :device="device" />
        <template v-if="devices.length === 0">
            <p class="dv__hint">
                {{ loaded ? $t('DevicesDialog.NoDeviceFound') : $t('DevicesDialog.ClickRefresh') }}
            </p>
            <div class="dv__info">
                <span>{{ $t('DevicesDialog.CanBusInfo') }}</span>
                <ss-button
                    size="sm"
                    :icon="icons.ExternalLink"
                    href="https://docs.mainsail.xyz/overview/features/query-devices#can-devices"
                    target="_blank">
                    {{ $t('Ss.Machine.OpenGuide') }}
                </ss-button>
            </div>
        </template>
    </div>
</template>

<script lang="ts">
/**
 * CAN devices on one interface (Mainsail DevicesDialogCan), via
 * /machine/peripherals/canbus. A failed request no longer leaves the
 * refresh button spinning.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { ExternalLink, RefreshCw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import DevicesDialogCanDevice from '@/components/dialogs/DevicesDialogCanDevice.vue'
import SsButton from '@/components/ss/SsButton.vue'
import type { RPCResult } from '@/types/moonraker'
import type { CanDevice } from '@/types/moonraker/MachineRPC'

@Component({ components: { DevicesDialogCanDevice, SsButton } })
export default class DevicesDialogCan extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string
    @Prop({ type: Boolean, default: false }) declare readonly hideSystemEntries: boolean

    icons = { ExternalLink, RefreshCw }

    devices: CanDevice[] = []
    loading = false
    loaded = false

    async refresh(): Promise<void> {
        this.loading = true
        try {
            this.devices = await fetch(`${this.apiUrl}/machine/peripherals/canbus?interface=${this.name}`)
                .then((res) => res.json())
                .then((res: { result?: RPCResult<'machine.peripherals.canbus'> }) => res.result?.can_uuids ?? [])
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
