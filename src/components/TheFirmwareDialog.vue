<template>
    <the-update-dialog
        :show="show"
        :complete="!busy"
        :messages="responses"
        :title="busy ? $t('Ss.Firmware.Updating').toString() : $t('Ss.Firmware.UpdatingDone').toString()"
        :icon="icons.Cpu"
        card-class="the-firmware-dialog"
        @close="close" />
</template>

<script lang="ts">
/**
 * Firmware update progress: the aldis agent's run log, shown while a run goes
 * and until closed. The lines come from the agent, so they are plain text.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Cpu } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import TheUpdateDialog from '@/components/TheUpdateDialog.vue'
import { FirmwareResponseLine } from '@/store/server/firmware/types'
import { firmwareDialogVisible } from '@/store/server/firmware/helpers'

@Component({ components: { TheUpdateDialog } })
export default class TheFirmwareDialog extends Mixins(BaseMixin) {
    icons = { Cpu }

    get busy(): boolean {
        return this.$store.state.server.firmware?.busy ?? false
    }

    get responses(): FirmwareResponseLine[] {
        return this.$store.getters['server/firmware/getResponses'] ?? []
    }

    get show(): boolean {
        return firmwareDialogVisible(this.busy, this.responses.length)
    }

    close(): void {
        this.$store.commit('server/firmware/clearResponses')
    }
}
</script>
