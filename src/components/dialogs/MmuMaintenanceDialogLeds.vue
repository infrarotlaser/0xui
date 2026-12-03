<template>
    <section class="msec">
        <h3 class="msec__title">{{ title }}</h3>

        <div class="mrow">
            <div class="mrow__text">
                <span class="mrow__title">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Enable') }}</span>
            </div>
            <div class="mrow__ctl">
                <label class="mswitch">
                    <ss-toggle
                        :value="ledsEnable"
                        :label="$t('Panels.MmuPanel.MmuMaintenanceDialog.Enable')"
                        @input="ledsEnable = $event" />
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Enable') }}
                </label>
                <label class="mswitch mswitch--gap">
                    <ss-toggle
                        :value="ledsAnimation"
                        :label="$t('Panels.MmuPanel.MmuMaintenanceDialog.Animation')"
                        @input="ledsAnimation = $event" />
                    {{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Animation') }}
                </label>
            </div>
        </div>
        <div v-if="existsEntryLed" class="mrow">
            <div class="mrow__text">
                <span class="mrow__title">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.EntryLeds') }}</span>
                <span class="mrow__sub">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.EntryLedsDescription') }}</span>
            </div>
            <div class="mrow__ctl mrow__ctl--wide">
                <ss-select :value="entryEffect" :items="options" @input="entryEffect = $event" />
            </div>
        </div>
        <div v-if="existsExitLed" class="mrow">
            <div class="mrow__text">
                <span class="mrow__title">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.ExitLeds') }}</span>
                <span class="mrow__sub">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.ExitLedsDescription') }}</span>
            </div>
            <div class="mrow__ctl mrow__ctl--wide">
                <ss-select :value="exitEffect" :items="options" @input="exitEffect = $event" />
            </div>
        </div>
        <div v-if="existsStatusLed" class="mrow">
            <div class="mrow__text">
                <span class="mrow__title">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.StatusLeds') }}</span>
                <span class="mrow__sub">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.StatusLedsDescription') }}</span>
            </div>
            <div class="mrow__ctl mrow__ctl--wide">
                <ss-select :value="statusEffect" :items="statusOptions" @input="statusEffect = $event" />
            </div>
        </div>
    </section>
</template>

<script lang="ts">
/**
 * One unit's LEDs (Mainsail MmuMaintenanceDialogLeds): enable, animation and
 * the entry, exit and status effects, each sent as `MMU_LED QUIET=1 <ATTR>=<value>`.
 * Reads exactly where upstream reads (exit and status effects from the config).
 */
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin from '@/components/mixins/mmu'
import { convertName, toBoolean } from '@/plugins/helpers'
import SsSelect from '@/components/ss/SsSelect.vue'
import SsToggle from '@/components/ss/SsToggle.vue'

@Component({ components: { SsSelect, SsToggle } })
export default class MmuMaintenanceStateDialogLeds extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ required: true }) readonly unitName!: string

    get title() {
        return this.$t('Ss.Mmu.LedsTitle', { name: convertName(this.unitName) }).toString()
    }

    get mmuLeds() {
        const key = `mmu_leds ${this.unitName}`

        return this.$store.state.printer[key] ?? {}
    }

    get mmuLedsSettings() {
        const key = `mmu_leds ${this.unitName}`

        return this.$store.state.printer.configfile?.settings?.[key] ?? {}
    }

    get ledsEnable() {
        return toBoolean(this.mmuLeds.enabled ?? 'False')
    }

    set ledsEnable(newVal: boolean) {
        this.updateLedSettings('ENABLE', newVal ? '1' : '0')
    }

    get ledsAnimation(): boolean {
        return toBoolean(this.mmuLeds.animation ?? 'False')
    }

    set ledsAnimation(newVal: boolean) {
        this.updateLedSettings('ANIMATION', newVal ? '1' : '0')
    }

    get existsEntryLed() {
        const pins = this.mmuLedsSettings?.entry_leds ?? ''

        return pins !== ''
    }

    get entryEffect(): string {
        return this.mmuLeds.entry_effect ?? 'off'
    }

    set entryEffect(newVal: string) {
        this.updateLedSettings('ENTRY_EFFECT', newVal)
    }

    get existsExitLed() {
        const pins = this.mmuLedsSettings?.exit_leds ?? ''

        return pins !== ''
    }

    get exitEffect(): string {
        return this.mmuLedsSettings.exit_effect ?? 'off'
    }

    set exitEffect(newVal: string) {
        this.updateLedSettings('EXIT_EFFECT', newVal)
    }

    get existsStatusLed() {
        const pins = this.mmuSettings?.status_leds ?? ''

        return pins !== ''
    }

    get statusEffect(): string {
        return this.mmuLedsSettings.status_effect ?? 'off'
    }

    set statusEffect(newVal: string) {
        this.updateLedSettings('STATUS_EFFECT', newVal)
    }

    get options() {
        return [
            { value: 'off', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.LedOptions.Off') },
            { value: 'gate_status', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.LedOptions.GateStatus') },
            { value: 'filament_color', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.LedOptions.FilamentColor') },
            { value: 'slicer_color', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.LedOptions.SlicerColor') },
        ]
    }

    get statusOptions() {
        const options = [...this.options]
        options.push({ value: 'on', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.LedOptions.On') })

        return options
    }

    updateLedSettings(attribute: string, value: string) {
        this.doSend(`MMU_LED QUIET=1 ${attribute}=${value}`)
    }
}
</script>

<style scoped src="@/components/dialogs/mmuDialog.css"></style>
<style scoped>
.mswitch--gap {
    margin-left: 12px;
}
</style>
