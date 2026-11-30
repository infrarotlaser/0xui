<template>
    <ss-dialog
        :value="showDialog"
        :title="$t('ManualProbe.Headline').toString()"
        :width="420"
        persistent
        card-class="manual_probe-dialog"
        @input="!$event && sendAbort()">
        <template #icon><ss-icon :icon="icons.ArrowDownToLine" :size="18" class="mp__icon" /></template>
        <div class="mp">
            <div class="mp__pos" aria-live="polite">
                <span class="mp__bound">{{ z_position_lower }}</span>
                <ss-icon :icon="icons.ChevronsRight" :size="18" class="mp__arrow" />
                <span class="mp__z">{{ z_position }}</span>
                <ss-icon :icon="icons.ChevronsLeft" :size="18" class="mp__arrow" />
                <span class="mp__bound">{{ z_position_upper }}</span>
            </div>
            <div class="mp__steps">
                <ss-button variant="primary" :label="'TESTZ Z=--'" @click="sendTestZ('--')">−−</ss-button>
                <ss-button variant="primary" :label="'TESTZ Z=-'" @click="sendTestZ('-')">−</ss-button>
                <ss-button variant="primary" :label="'TESTZ Z=+'" @click="sendTestZ('+')">+</ss-button>
                <ss-button variant="primary" :label="'TESTZ Z=++'" @click="sendTestZ('++')">++</ss-button>
            </div>
        </div>
        <sub-panel :title="$t('ManualProbe.Advanced')" sub-panel-class="manual-probe-dialog-advanced">
            <div class="mp__adv">
                <div class="mp__group" role="group">
                    <span class="mp__cap" aria-hidden="true"><ss-icon :icon="icons.ArrowUpFromLine" :size="14" /></span>
                    <button
                        v-for="offset in offsetsZ"
                        :key="`up-${offset}`"
                        type="button"
                        class="mp__btn"
                        @click="sendTestZ(offset.toString())">
                        +{{ offset }}
                    </button>
                </div>
                <div class="mp__group" role="group">
                    <span class="mp__cap" aria-hidden="true"><ss-icon :icon="icons.ArrowDownToLine" :size="14" /></span>
                    <button
                        v-for="offset in offsetsZ"
                        :key="`down-${offset}`"
                        type="button"
                        class="mp__btn"
                        @click="sendTestZ((offset * -1).toString())">
                        −{{ offset }}
                    </button>
                </div>
            </div>
        </sub-panel>
        <template #actions>
            <ss-button variant="ghost" :loading="loadingAbort" @click="sendAbort">
                {{ $t('ManualProbe.Abort') }}
            </ss-button>
            <ss-button variant="primary" :loading="loadingAccept" @click="sendAccept">
                {{ $t('ManualProbe.Accept') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Manual probe / Z endstop calibration (Mainsail TheManualProbeDialog): shown
 * while printer.manual_probe is active (unless boolManualProbeDialog is off);
 * TESTZ coarse steps and fixed offsets, ACCEPT and ABORT. Closing aborts.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { ArrowDownToLine, ArrowUpFromLine, ChevronsLeft, ChevronsRight } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SubPanel from '@/components/ui/SubPanel.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsButton, SsDialog, SsIcon, SubPanel } })
export default class TheManualProbeDialog extends Mixins(BaseMixin) {
    icons = { ArrowDownToLine, ArrowUpFromLine, ChevronsLeft, ChevronsRight }

    get showDialog(): boolean {
        if (!this.boolManualProbeDialog) return false
        return this.$store.state.printer.manual_probe?.is_active ?? false
    }

    get boolManualProbeDialog(): boolean {
        return this.$store.state.gui.uiSettings.boolManualProbeDialog ?? true
    }

    get offsetsZ(): number[] {
        return [0.005, 0.01, 0.05, 0.1, 1]
    }

    get z_position(): string {
        return (this.$store.state.printer.manual_probe?.z_position ?? 0).toFixed(3)
    }

    get z_position_lower(): string {
        const value = this.$store.state.printer.manual_probe?.z_position_lower ?? null
        if (value === null) return '??????'
        return value.toFixed(3)
    }

    get z_position_upper(): string {
        const value = this.$store.state.printer.manual_probe?.z_position_upper ?? null
        if (value === null) return '??????'
        return value.toFixed(3)
    }

    get loadingAbort(): boolean {
        return this.loadings.includes('manualProbeAbort')
    }

    get loadingAccept(): boolean {
        return this.loadings.includes('manualProbeAccept')
    }

    sendTestZ(offset: string): void {
        const gcode = `TESTZ Z=${offset}`
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }

    sendAbort(): void {
        const gcode = `ABORT`
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, { loading: 'manualProbeAbort' })
    }

    sendAccept(): void {
        const gcode = `ACCEPT`
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, { loading: 'manualProbeAccept' })
    }
}
</script>

<style scoped src="@/components/dialogs/calibration.css"></style>
<style scoped>
.mp {
    display: grid;
    gap: 18px;
    padding-bottom: 8px;
}
.mp__icon {
    color: var(--ss-icon);
}
.mp__pos {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 10px;
    font-variant-numeric: tabular-nums;
}
.mp__bound {
    color: var(--ss-text);
    font-size: 16px;
    font-weight: 500;
}
.mp__z {
    color: var(--ss-text-strong);
    font-size: 30px;
    font-weight: 650;
    letter-spacing: -0.02em;
}
.mp__arrow {
    align-self: center;
    color: var(--ss-icon-faint);
}
.mp__steps {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
}
.mp__adv {
    display: grid;
    gap: 8px;
    padding: 4px 0 8px;
}
</style>
