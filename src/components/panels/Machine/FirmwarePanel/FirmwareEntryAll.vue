<template>
    <div class="fwa">
        <ss-button variant="primary" size="sm" :icon="icons.CircleArrowUp" :disabled="disabled" @click="clickUpdate">
            {{ $t('Ss.Firmware.UpdateAll') }}
        </ss-button>
        <firmware-update-hint v-model="boolShowUpdateHint" :mcus="mcus" @do-update="doUpdate" />
    </div>
</template>

<script lang="ts">
/** Updates every MCU the agent offers an update for, asking first unless hideUpdateWarnings is set. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { CircleArrowUp } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import FirmwareUpdateHint from '@/components/panels/Machine/FirmwarePanel/FirmwareUpdateHint.vue'
import SsButton from '@/components/ss/SsButton.vue'

@Component({ components: { FirmwareUpdateHint, SsButton } })
export default class FirmwarePanelEntryAll extends Mixins(BaseMixin) {
    @Prop({ type: Array, required: true }) declare readonly mcus: string[]
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean

    icons = { CircleArrowUp }

    boolShowUpdateHint = false

    get hideUpdateWarning(): boolean {
        return this.$store.state.gui.uiSettings.hideUpdateWarnings ?? false
    }

    clickUpdate(): void {
        if (this.hideUpdateWarning) {
            this.doUpdate()
            return
        }

        this.boolShowUpdateHint = true
    }

    doUpdate(): void {
        this.$store.dispatch('server/firmware/update', { mcus: [...this.mcus] })
    }
}
</script>

<style scoped>
.fwa {
    display: flex;
    justify-content: center;
    padding: 12px 0 4px;
}
</style>
