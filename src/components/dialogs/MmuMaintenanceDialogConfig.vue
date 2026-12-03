<template>
    <section class="msec">
        <h3 class="msec__title">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Config') }}</h3>
        <div class="mrow">
            <div class="mrow__text">
                <span class="mrow__title">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.TxMacroColor') }}</span>
                <span class="mrow__sub">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.TxMacroColorDescription') }}</span>
            </div>
            <div class="mrow__ctl mrow__ctl--wide">
                <ss-select
                    :value="configTMacroColor"
                    :items="tMacroColorOptions"
                    :menu-width="200"
                    @input="configTMacroColor = $event" />
            </div>
        </div>
    </section>
</template>

<script lang="ts">
/** Maintenance config (Mainsail MmuMaintenanceDialogConfig): the Tx macro color, `MMU_TEST_CONFIG t_macro_color=`. */
import Component from 'vue-class-component'
import { Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin from '@/components/mixins/mmu'
import SsSelect from '@/components/ss/SsSelect.vue'

@Component({ components: { SsSelect } })
export default class MmuMaintenanceStateDialogConfig extends Mixins(BaseMixin, MmuMixin) {
    get configTMacroColor() {
        return this.mmuSettings?.t_macro_color ?? 'slicer'
    }

    set configTMacroColor(newVal: string) {
        this.doSend(`MMU_TEST_CONFIG QUIET=1 t_macro_color=${newVal}`)
    }

    get tMacroColorOptions() {
        return [
            { value: 'slicer', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.TMacroColorOptions.Slicer') },
            { value: 'allgates', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.TMacroColorOptions.AllGates') },
            { value: 'gatemap', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.TMacroColorOptions.GateMap') },
            { value: 'off', text: this.$t('Panels.MmuPanel.MmuMaintenanceDialog.TMacroColorOptions.Off') },
        ]
    }
}
</script>

<style scoped src="@/components/dialogs/mmuDialog.css"></style>
