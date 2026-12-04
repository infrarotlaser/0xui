<template>
    <div class="ue">
        <div class="ue__row">
            <div class="ue__main">
                <span class="ue__name">{{ mcu.name }}</span>
                <span class="ue__version">{{ versionOutput }}</span>
                <span v-if="transport" class="fwe__transport">{{ transport }}</span>
            </div>
            <div class="ue__actions">
                <ss-button
                    v-if="canUpdate"
                    size="sm"
                    variant="primary"
                    :icon="icons.CircleArrowUp"
                    :disabled="disabled"
                    @click="clickUpdate">
                    {{ $t('Ss.Firmware.Update') }}
                </ss-button>
                <ss-button v-else size="sm" :icon="stateIcon" disabled class="ue__state" :data-tone="stateTone">
                    {{ stateLabel }}
                </ss-button>
            </div>
        </div>
        <p v-if="showMessage" class="ue__note" :data-tone="messageTone">
            <ss-icon :icon="messageTone === 'warning' ? icons.TriangleAlert : icons.Info" :size="14" />
            <span class="fwe__message">{{ mcu.message }}</span>
        </p>
        <firmware-update-hint v-model="boolShowUpdateHint" :mcus="[mcu.name]" @do-update="doUpdate" />
    </div>
</template>

<script lang="ts">
/**
 * One MCU: its name, running version (with the host version when Klipper
 * firmware is behind; other firmware names its image in the message) and
 * connection, and an update button when the agent offers one. Any other state
 * shows its label and the agent's message saying why; states this version
 * doesn't know show as the agent named them, with no action.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { CircleArrowUp, CircleCheck, CircleHelp, CircleMinus, Info, TriangleAlert } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import FirmwareUpdateHint from '@/components/panels/Machine/FirmwarePanel/FirmwareUpdateHint.vue'
import { AldisMcu } from '@/store/server/firmware/types'
import { isKlipperFirmware, stateLabelKey, transportLabel } from '@/store/server/firmware/helpers'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'

@Component({ components: { FirmwareUpdateHint, SsButton, SsIcon } })
export default class FirmwarePanelEntry extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly mcu: AldisMcu
    @Prop({ type: String, default: null }) declare readonly targetVersion: string | null
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean

    icons = { CircleArrowUp, Info, TriangleAlert }

    boolShowUpdateHint = false

    /** Buttons follow the agent's actions, but only for states this version understands. */
    get canUpdate(): boolean {
        return this.mcu.state === 'update_available' && this.mcu.actions.includes('update')
    }

    get stateLabel(): string {
        const key = stateLabelKey(this.mcu.state)

        return key ? this.$t(key).toString() : this.mcu.state.replace(/_/g, ' ')
    }

    get stateTone(): 'success' | 'warning' | '' {
        if (this.mcu.state === 'current') return 'success'
        if (['not_responding', 'update_available'].includes(this.mcu.state)) return 'warning'
        return ''
    }

    get stateIcon(): SsIconSource {
        if (this.mcu.state === 'current') return CircleCheck
        if (this.stateTone === 'warning') return TriangleAlert
        if (this.mcu.state === 'indeterminate') return CircleHelp
        return CircleMinus
    }

    get isKlipper(): boolean {
        return isKlipperFirmware(this.mcu.running_version)
    }

    /**
     * Why there is no update button, or for Beacon, Cartographer and FOCI firmware which image the update
     * flashes; an up-to-date MCU needs no explaining.
     */
    get showMessage(): boolean {
        return (!this.canUpdate || !this.isKlipper) && this.mcu.state !== 'current' && this.mcu.message !== ''
    }

    get messageTone(): 'warning' | 'info' {
        return !this.canUpdate && this.stateTone === 'warning' ? 'warning' : 'info'
    }

    /** The running version, and for Klipper firmware the host version it would get when it is behind. */
    get versionOutput(): string {
        const version = this.mcu.running_version ?? this.$t('Ss.Firmware.UnknownVersion').toString()
        const behind = this.mcu.state === 'update_available' && this.isKlipper && this.targetVersion
        const target = behind ? ` → ${this.targetVersion}` : ''

        return version + target
    }

    /** The serial device, or CAN interface and UUID. */
    get transport(): string | null {
        return transportLabel(this.mcu.transport)
    }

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
        this.$store.dispatch('server/firmware/update', { mcus: [this.mcu.name] })
    }
}
</script>

<style scoped src="@/components/panels/Machine/UpdatePanel/update.css"></style>
<style scoped>
.fwe__transport {
    color: var(--ss-text-faint);
    font: 11px/1.4 var(--ss-mono);
    overflow-wrap: anywhere;
}
/* messages can hold image paths */
.fwe__message {
    min-width: 0;
    overflow-wrap: anywhere;
}
</style>
