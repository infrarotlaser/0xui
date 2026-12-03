<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Panels.AfcPanel.AfcSettings')"
        :width="700"
        card-class="afc-settings-dialog">
        <template #header-actions>
            <ss-button
                variant="ghost"
                size="sm"
                :icon="icons.LifeBuoy"
                href="https://www.armoredturtle.xyz/docs/afc-klipper-add-on/toolhead/calculation.html"
                target="_blank">
                {{ $t('Panels.AfcPanel.SettingsDialog.Help') }}
            </ss-button>
        </template>
        <div class="afcs">
            <afc-settings-dialog-hub v-for="hub in afcHubs" :key="hub" :name="hub" />
            <afc-settings-dialog-extruder v-for="extruder in afcExtruders" :key="extruder" :name="extruder" />
            <afc-settings-dialog-lane v-for="lane in afcLanes" :key="lane" :name="lane" />
        </div>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * AFC settings (Mainsail AfcSettingsDialog): the bowden length per hub, the
 * toolhead sensor distances per extruder and the hub distance per lane, each
 * set live and written to the config with its own button; Help opens AFC's
 * calculation guide.
 */
import { Component, Mixins, VModel } from 'vue-property-decorator'
import { LifeBuoy } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import AfcSettingsDialogExtruder from '@/components/dialogs/AfcSettingsDialogExtruder.vue'
import AfcSettingsDialogHub from '@/components/dialogs/AfcSettingsDialogHub.vue'
import AfcSettingsDialogLane from '@/components/dialogs/AfcSettingsDialogLane.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'

@Component({
    components: { AfcSettingsDialogExtruder, AfcSettingsDialogHub, AfcSettingsDialogLane, SsButton, SsDialog },
})
export default class AfcSettingsDialog extends Mixins(BaseMixin, AfcMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean

    icons = { LifeBuoy }

    closeDialog() {
        this.showDialog = false
    }
}
</script>

<style scoped>
.afcs {
    container-type: inline-size;
    display: grid;
    gap: 22px;
    font-family: var(--ss-font);
}
</style>
