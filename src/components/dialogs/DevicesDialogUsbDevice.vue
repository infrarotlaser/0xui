<template>
    <div class="dvc">
        <div class="dvc__over">
            <span>{{ device.manufacturer ?? 'Unknown' }}</span>
            <span>{{ device.vendor_id }}:{{ device.product_id }}</span>
        </div>
        <h4 class="dvc__title">{{ device.product ?? 'Unknown' }}</h4>
        <p v-if="device.description" class="dvc__sub">{{ device.description }}</p>
        <dl class="dvc__kv">
            <template v-for="item in details">
                <dt :key="`k-${item.key}`">{{ item.key }}</dt>
                <dd :key="`v-${item.key}`">{{ item.value }}</dd>
            </template>
        </dl>
    </div>
</template>

<script lang="ts">
/**
 * One USB device (Mainsail DevicesDialogUsbDevice): manufacturer, IDs,
 * product, protocol, class, serial and location.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import type { UsbDevice } from '@/types/moonraker/MachineRPC'

@Component
export default class DevicesDialogUsbDevice extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly device: UsbDevice

    get details(): { key: string; value: string }[] {
        const keys = ['protocol', 'class', 'serial', 'usb_location'] as const
        const output: { key: string; value: string }[] = []

        keys.forEach((key) => {
            let value = this.device[key]
            if (value === null) return
            if (key === 'class' && this.device.subclass !== null) value += `, ${this.device.subclass}`
            output.push({ key, value })
        })

        return output
    }
}
</script>

<style scoped src="@/components/panels/Machine/devices.css"></style>
