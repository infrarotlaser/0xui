<template>
    <section v-if="isRotaryOrServoSelector || isLinearSelector" class="msec">
        <h3 class="msec__title">{{ name }}</h3>

        <div class="mrow">
            <div class="mrow__text">
                <span class="mrow__title">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Selector') }}</span>
            </div>
            <div v-if="isRotaryOrServoSelector" class="mrow__ctl">
                <ss-button size="sm" :icon="icons.House" :disabled="!canSend" @click="doSend('MMU_HOME')">
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Home') }}
                </ss-button>
                <ss-button
                    size="sm"
                    :icon="icons.FoldHorizontal"
                    :disabled="!canSend || mmuGrip === 'Gripped'"
                    @click="doSend('MMU_GRIP')">
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Grip') }}
                </ss-button>
                <ss-button
                    size="sm"
                    :icon="icons.UnfoldHorizontal"
                    :disabled="!canSend || mmuGrip === 'Released'"
                    @click="doSend('MMU_RELEASE')">
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Release') }}
                </ss-button>
            </div>
            <div v-else class="mrow__ctl">
                <ss-button size="sm" :icon="icons.House" :disabled="!canSend" @click="doSend('MMU_HOME')">
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Home') }}
                </ss-button>
                <ss-button
                    size="sm"
                    :icon="icons.ArrowUp"
                    :disabled="!canSend || mmuServo === 'Up'"
                    @click="doSend('MMU_SERVO POS=up')">
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Up') }}
                </ss-button>
                <ss-button
                    size="sm"
                    :icon="icons.ArrowDown"
                    :disabled="!canSend || mmuServo === 'Down'"
                    @click="doSend('MMU_SERVO POS=down')">
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Down') }}
                </ss-button>
                <ss-button
                    size="sm"
                    :icon="icons.ArrowLeftRight"
                    :disabled="!canSend || mmuServo === 'Move'"
                    @click="doSend('MMU_SERVO POS=move')">
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Move') }}
                </ss-button>
            </div>
        </div>
    </section>
</template>

<script lang="ts">
/**
 * One unit's selector (Mainsail MmuMaintenanceDialogUnit): home, and grip /
 * release (rotary, servo) or the servo positions (linear). Upstream read the
 * selector type from `mmu.unit` (a number) and never showed this; it reads the
 * unit's `selector_type` from mmu_machine here.
 */
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import { ArrowDown, ArrowLeftRight, ArrowUp, FoldHorizontal, House, UnfoldHorizontal } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MmuMixin from '@/components/mixins/mmu'
import SsButton from '@/components/ss/SsButton.vue'

@Component({ components: { SsButton } })
export default class MmuMaintenanceStateDialogUnit extends Mixins(BaseMixin, MmuMixin) {
    icons = { ArrowDown, ArrowLeftRight, ArrowUp, FoldHorizontal, House, UnfoldHorizontal }

    @Prop({ required: true }) readonly unitIndex!: number

    get unit() {
        return this.getMmuMachineUnit(this.unitIndex)
    }

    get name() {
        const name = this.unit?.name ?? 'Unit'

        return this.$t('Ss.Mmu.UnitTitle', { index: this.unitIndex + 1, name }).toString()
    }

    get selectorType() {
        return this.unit?.selector_type ?? 'VirtualSelector'
    }

    get isRotaryOrServoSelector() {
        return ['RotarySelector', 'ServoSelector'].includes(this.selectorType)
    }

    get isLinearSelector() {
        return this.selectorType === 'LinearSelector'
    }
}
</script>

<style scoped src="@/components/dialogs/mmuDialog.css"></style>
