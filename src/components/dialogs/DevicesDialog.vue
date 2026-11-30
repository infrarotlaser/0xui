<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('DevicesDialog.Headline')"
        :width="520"
        persistent
        card-class="devices-dialog">
        <template #header-actions>
            <ss-menu :items="settingsItems" :label="$t('DevicesDialog.Headline')" :width="220">
                <template #activator="{ on, attrs, open }">
                    <ss-button
                        size="sm"
                        variant="ghost"
                        icon-only
                        :icon="icons.Settings"
                        :label="$t('DevicesDialog.HideSystemEntries')"
                        :active="open"
                        v-bind="attrs"
                        v-on="on" />
                </template>
            </ss-menu>
        </template>
        <div class="dd">
            <ss-tabs v-model="tab" :tabs="tabs" :label="$t('DevicesDialog.Headline')" />
            <div class="dd__body">
                <template v-for="canInterface in canInterfaces">
                    <devices-dialog-can
                        v-show="tab === canInterface"
                        :key="canInterface"
                        :hide-system-entries="hideSystemEntries"
                        :name="canInterface" />
                </template>
                <devices-dialog-serial v-show="tab === 'serial'" :hide-system-entries="hideSystemEntries" />
                <devices-dialog-usb v-show="tab === 'usb'" :hide-system-entries="hideSystemEntries" />
                <devices-dialog-video v-show="tab === 'video'" :hide-system-entries="hideSystemEntries" />
            </div>
        </div>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Query devices (Mainsail DevicesDialog): serial, USB, video and one tab per
 * CAN interface, each with its own refresh, and "hide system entries".
 * Tabs and content are matched by key (upstream matched sorted tab titles
 * against unsorted content, so a CAN interface sorting after "USB" showed
 * the wrong list).
 */
import { Component, Mixins, VModel } from 'vue-property-decorator'
import { Settings } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import DevicesDialogCan from '@/components/dialogs/DevicesDialogCan.vue'
import DevicesDialogSerial from '@/components/dialogs/DevicesDialogSerial.vue'
import DevicesDialogUsb from '@/components/dialogs/DevicesDialogUsb.vue'
import DevicesDialogVideo from '@/components/dialogs/DevicesDialogVideo.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsTabs, { SsTab } from '@/components/ss/SsTabs.vue'

@Component({
    components: {
        DevicesDialogCan,
        DevicesDialogSerial,
        DevicesDialogUsb,
        DevicesDialogVideo,
        SsButton,
        SsDialog,
        SsMenu,
        SsTabs,
    },
})
export default class DevicesDialog extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean

    icons = { Settings }

    tab = 'serial'
    hideSystemEntries = true

    get canInterfaces(): string[] {
        return Object.keys(this.$store.state.server.system_info?.canbus ?? {})
    }

    get tabs(): SsTab[] {
        const output = [
            { value: 'serial', label: 'Serial' },
            { value: 'usb', label: 'USB' },
            { value: 'video', label: 'Video' },
            ...this.canInterfaces.map((name) => ({ value: name, label: name.toUpperCase() })),
        ]
        return output.sort((a, b) => a.label.localeCompare(b.label)) as SsTab[]
    }

    get settingsItems(): SsMenuItem[] {
        return [
            {
                label: this.$t('DevicesDialog.HideSystemEntries').toString(),
                selected: this.hideSystemEntries,
                keepOpen: true,
                action: () => (this.hideSystemEntries = !this.hideSystemEntries),
            },
        ]
    }
}
</script>

<style scoped>
.dd {
    display: grid;
    gap: 12px;
}
.dd__body {
    max-height: min(60vh, 440px);
    overflow-y: auto;
}
</style>
