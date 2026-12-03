<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Panels.MmuPanel.MmuMaintenanceTitle')"
        :width="600"
        persistent
        card-class="mmu-edit-ttg-map-dialog">
        <template #icon><ss-icon :icon="icons.Wrench" :size="18" class="mmu-dlg__icon" /></template>
        <div class="mm">
            <p class="mm__intro">{{ $t('Panels.MmuPanel.MmuMaintenanceDialog.Intro') }}</p>
            <mmu-maintenance-dialog-actions />
            <mmu-maintenance-dialog-unit v-for="i in mmuNumUnits" :key="'unit_' + i" :unit-index="i - 1" />
            <mmu-maintenance-dialog-leds v-for="unit in mmuLedUnits" :key="'mmuLeds_' + unit" :unit-name="unit" />
            <mmu-maintenance-dialog-config />
        </div>
    </ss-dialog>
</template>

<script lang="ts">
/** MMU maintenance (Mainsail MmuMaintenanceDialog): motor sync, extruder-only moves, motors, selector, LEDs, config. */
import Component from 'vue-class-component'
import { Mixins, VModel } from 'vue-property-decorator'
import { Wrench } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MmuMixin from '@/components/mixins/mmu'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import MmuMaintenanceDialogActions from '@/components/dialogs/MmuMaintenanceDialogActions.vue'
import MmuMaintenanceDialogConfig from '@/components/dialogs/MmuMaintenanceDialogConfig.vue'
import MmuMaintenanceDialogLeds from '@/components/dialogs/MmuMaintenanceDialogLeds.vue'
import MmuMaintenanceDialogUnit from '@/components/dialogs/MmuMaintenanceDialogUnit.vue'

@Component({
    components: {
        SsDialog,
        SsIcon,
        MmuMaintenanceDialogActions,
        MmuMaintenanceDialogConfig,
        MmuMaintenanceDialogLeds,
        MmuMaintenanceDialogUnit,
    },
})
export default class MmuMaintenanceStateDialog extends Mixins(BaseMixin, MmuMixin) {
    icons = { Wrench }

    @VModel({ type: Boolean }) showDialog!: boolean

    get mmuLedUnits() {
        return Object.keys(this.$store.state.printer)
            .filter((key) => key.toLowerCase().startsWith('mmu_leds '))
            .map((key) => {
                return key.slice(9)
            })
    }
}
</script>

<style scoped>
.mmu-dlg__icon {
    color: var(--ss-icon);
}
.mm {
    display: grid;
    gap: 14px;
    font-family: var(--ss-font);
}
.mm__intro {
    margin: 0;
    color: var(--ss-text);
    font-size: 12.5px;
    line-height: 1.45;
}
</style>
