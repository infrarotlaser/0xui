<template>
    <div class="mmu-ctl">
        <mmu-controls-button
            :disabled="btnPreloadDisabled"
            :icon="icons.ArrowDownToLine"
            :text="$t('Panels.MmuPanel.ButtonPreload')"
            command="MMU_PRELOAD" />
        <mmu-controls-button
            :disabled="btnEjectDisabled"
            :icon="icons.Eject"
            :text="$t('Panels.MmuPanel.ButtonEject')"
            command="MMU_EJECT" />
        <mmu-controls-button
            :disabled="!canSend"
            :icon="icons.Check"
            :text="$t('Panels.MmuPanel.ButtonCheckGate')"
            command="MMU_CHECK_GATE" />
        <mmu-controls-button
            :disabled="!canSend"
            :icon="icons.WandSparkles"
            :text="$t('Panels.MmuPanel.ButtonRecover')"
            command="MMU_RECOVER" />
        <mmu-controls-button
            class="mmu-ctl__unlock"
            :disabled="!canSend || !isMmuPausedAndLocked"
            :icon="icons.ThermometerSun"
            :text="$t('Panels.MmuPanel.ButtonUnlock')"
            command="MMU_UNLOCK" />
        <mmu-controls-button
            class="mmu-ctl__main"
            :disabled="btnUnloadDisabled"
            :icon="icons.Upload"
            :text="btnUnloadText"
            size="large"
            command="MMU_UNLOAD" />
        <mmu-controls-button
            class="mmu-ctl__main"
            :disabled="btnLoadDisabled"
            :icon="icons.Download"
            :text="btnLoadText"
            size="large"
            command="MMU_LOAD" />
    </div>
</template>

<script lang="ts">
/**
 * The MMU controls (Mainsail MmuControls): preload, eject, check gate and
 * recover, unlock, then unload and load (extruder-only on the bypass), with
 * upstream's enabled rules.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, {
    TOOL_GATE_BYPASS,
    GATE_AVAILABLE,
    GATE_AVAILABLE_FROM_BUFFER,
    FILAMENT_POS_UNLOADED,
    GATE_UNKNOWN,
    GATE_EMPTY,
} from '@/components/mixins/mmu'
import { ArrowDownToLine, Check, Download, Eject, ThermometerSun, Upload, WandSparkles } from 'lucide'
import MmuControlsButton from '@/components/panels/Mmu/MmuControlsButton.vue'

@Component({
    components: { MmuControlsButton },
})
export default class MmuControls extends Mixins(BaseMixin, MmuMixin) {
    icons = { ArrowDownToLine, Check, Download, Eject, ThermometerSun, Upload, WandSparkles }

    get isMmuPausedAndLocked() {
        return this.mmuPrintState === 'pause_locked'
    }

    get currentGateStatus(): number {
        const gateStatus = this.$store.state.printer.mmu?.gate_status ?? null

        return gateStatus?.[this.mmuGate] ?? GATE_UNKNOWN
    }

    get btnPreloadDisabled(): boolean {
        return !this.canSend || [GATE_AVAILABLE, GATE_AVAILABLE_FROM_BUFFER].includes(this.currentGateStatus)
    }

    get btnEjectDisabled(): boolean {
        return !this.canSend || this.currentGateStatus === GATE_EMPTY
    }

    get btnUnloadDisabled() {
        return !this.canSend || this.mmuFilamentPos === FILAMENT_POS_UNLOADED
    }

    get btnUnloadText() {
        return this.mmuGate === TOOL_GATE_BYPASS
            ? this.$t('Panels.MmuPanel.ButtonUnloadExt')
            : this.$t('Panels.MmuPanel.ButtonUnload')
    }

    get btnLoadDisabled() {
        return !this.canSend || this.mmuFilamentPos !== FILAMENT_POS_UNLOADED
    }

    get btnLoadText() {
        return this.mmuGate === TOOL_GATE_BYPASS
            ? this.$t('Panels.MmuPanel.ButtonLoadExt')
            : this.$t('Panels.MmuPanel.ButtonLoad')
    }
}
</script>

<style scoped>
.mmu-ctl {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    padding: 12px 0;
}
.mmu-ctl__unlock {
    grid-column: 1 / -1;
    justify-self: center;
    width: 66%;
}
.mmu-ctl__main {
    margin-top: 8px;
}
</style>
