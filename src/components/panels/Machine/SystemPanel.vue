<template>
    <ss-panel
        v-if="showPanel"
        :title="$t('Machine.SystemPanel.SystemLoad')"
        card-class="machine-systemload-panel"
        :collapsible="true"
        :menu-items="menuItems">
        <template #buttons>
            <ss-button size="sm" variant="ghost" :icon="icons.Usb" class="sp__devices" @click="dialogDevices = true">
                {{ $t('Editor.DeviceDialog') }}
            </ss-button>
        </template>
        <div class="sp">
            <system-panel-mcu v-for="mcu of mcus" :key="mcu.name" :mcu="mcu" />
            <system-panel-host v-if="hostStats" />
        </div>
        <devices-dialog v-model="dialogDevices" />
    </ss-panel>
</template>

<script lang="ts">
/**
 * System load (Mainsail SystemPanel): one row per MCU and one for the host,
 * each with its details dialog, and the devices dialog. Upstream hid the
 * devices button below the md breakpoint, so phones could not open it; it is
 * also in the panel menu now.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Usb } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { caseInsensitiveSort } from '@/plugins/helpers'
import SystemPanelHost from '@/components/panels/Machine/SystemPanelHost.vue'
import SystemPanelMcu from '@/components/panels/Machine/SystemPanelMcu.vue'
import DevicesDialog from '@/components/dialogs/DevicesDialog.vue'
import SsButton from '@/components/ss/SsButton.vue'
import { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import { PrinterStateMcu } from '@/store/printer/types'

@Component({ components: { DevicesDialog, SsButton, SsPanel, SystemPanelHost, SystemPanelMcu } })
export default class SystemPanel extends Mixins(BaseMixin) {
    icons = { Usb }

    dialogDevices = false

    get mcus(): PrinterStateMcu[] {
        if (!this.klipperReadyForGui) return []

        const mcus = this.$store.getters['printer/getMcus'] ?? []

        return caseInsensitiveSort(mcus, 'name')
    }

    get hostStats() {
        return this.$store.getters['server/getHostStats'] ?? null
    }

    get showPanel(): boolean {
        return this.mcus.length > 0 || !!this.hostStats
    }

    get menuItems(): SsMenuItem[] {
        return [
            {
                label: this.$t('Editor.DeviceDialog').toString(),
                icon: Usb,
                action: () => (this.dialogDevices = true),
            },
        ]
    }
}
</script>

<style scoped>
.sp {
    display: grid;
    padding: 0 16px 8px;
}
.sp > * + * {
    border-top: 1px solid var(--ss-line-faint);
}
@media (max-width: 599px) {
    .sp__devices {
        display: none;
    }
}
</style>
