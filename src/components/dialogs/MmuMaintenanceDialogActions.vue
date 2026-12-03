<template>
    <div>
        <div class="mrow">
            <div class="mrow__text">
                <span class="mrow__title">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.MotorSync') }}</span>
            </div>
            <div class="mrow__ctl mrow__ctl--wide">
                <ss-button
                    size="sm"
                    :icon="icons.Link"
                    :disabled="!canSend || mmuSyncDrive"
                    @click="doSend('MMU_SYNC_GEAR_MOTOR SYNC=1')">
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Sync') }}
                </ss-button>
                <ss-button
                    size="sm"
                    :icon="icons.Unlink"
                    :disabled="!canSend || !mmuSyncDrive"
                    @click="doSend('MMU_SYNC_GEAR_MOTOR SYNC=0')">
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Unsync') }}
                </ss-button>
            </div>
        </div>
        <div class="mrow">
            <div class="mrow__text">
                <span class="mrow__title">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.ExtruderOnly') }}</span>
            </div>
            <div class="mrow__ctl mrow__ctl--wide">
                <ss-button
                    size="sm"
                    :icon="icons.ArrowDownToLine"
                    :disabled="!canSend"
                    @click="doSend('MMU_LOAD EXTRUDER_ONLY=1')">
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Load') }}
                </ss-button>
                <ss-button
                    size="sm"
                    :icon="icons.ArrowUpFromLine"
                    :disabled="!canSend"
                    @click="doSend('MMU_UNLOAD EXTRUDER_ONLY=1')">
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Unload') }}
                </ss-button>
            </div>
        </div>
        <div class="mrow">
            <div class="mrow__text">
                <span class="mrow__title">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.MmuMotors') }}</span>
            </div>
            <div class="mrow__ctl mrow__ctl--wide">
                <ss-button size="sm" :icon="icons.Power" :disabled="!canSend" @click="doSend('MMU_MOTORS_ON')">
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.On') }}
                </ss-button>
                <ss-button size="sm" :icon="icons.PowerOff" :disabled="!canSend" @click="doSend('MMU_MOTORS_OFF')">
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Off') }}
                </ss-button>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
/** Maintenance actions (Mainsail MmuMaintenanceDialogActions): gear sync, extruder-only load/unload, motors on/off. */
import Component from 'vue-class-component'
import { Mixins } from 'vue-property-decorator'
import { ArrowDownToLine, ArrowUpFromLine, Link, Power, PowerOff, Unlink } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MmuMixin from '@/components/mixins/mmu'
import SsButton from '@/components/ss/SsButton.vue'

@Component({ components: { SsButton } })
export default class MmuMaintenanceStateDialogActions extends Mixins(BaseMixin, MmuMixin) {
    icons = { ArrowDownToLine, ArrowUpFromLine, Link, Power, PowerOff, Unlink }
}
</script>

<style scoped src="@/components/dialogs/mmuDialog.css"></style>
