<template>
    <div class="ue">
        <div class="ue__main">
            <span class="ue__name">{{ $t('Ss.Firmware.KlipperService') }}</span>
            <span class="ue__version">{{ versionOutput }}</span>
            <span class="fwh__hint">{{ $t('Ss.Firmware.KlipperServiceHint') }}</span>
        </div>
    </div>
</template>

<script lang="ts">
/** The Klipper host the MCU firmware is compared against: its version, or its state while it has none. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { AldisHost } from '@/store/server/firmware/types'

@Component
export default class FirmwarePanelEntryHost extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly host: AldisHost

    get versionOutput(): string {
        if (this.host.software_version) return this.host.software_version

        return this.host.klippy_message
            ? `${this.host.klippy_state}: ${this.host.klippy_message}`
            : this.host.klippy_state
    }
}
</script>

<style scoped src="@/components/panels/Machine/UpdatePanel/update.css"></style>
<style scoped>
.fwh__hint {
    color: var(--ss-text-faint);
    font-size: 12px;
}
</style>
