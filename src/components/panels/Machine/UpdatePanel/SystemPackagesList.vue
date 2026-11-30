<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Machine.UpdatePanel.UpgradeableSystemPackages')"
        :width="800"
        card-class="machine-update-system-packages-list-dialog">
        <p class="spl__text">{{ $t('Machine.UpdatePanel.ThesePackagesCanBeUpgrade') }}</p>
        <p class="spl__list">{{ packagesList.join(', ') }}</p>
        <template #actions>
            <ss-button variant="primary" @click="showDialog = false">{{ $t('Buttons.Close') }}</ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * The OS packages that can be upgraded (Mainsail SystemPackagesList).
 */
import { Component, Mixins, Prop, VModel } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'

@Component({ components: { SsButton, SsDialog } })
export default class SystemPackagesList extends Mixins(BaseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ required: true }) declare readonly packagesList: string[]
}
</script>

<style scoped>
.spl__text {
    margin: 0 0 10px;
    color: var(--ss-text);
    font: 13px var(--ss-font);
}
.spl__list {
    max-height: 50vh;
    margin: 0;
    padding: 10px 12px;
    overflow-y: auto;
    border-radius: var(--ss-r-md);
    background: var(--ss-well);
    color: var(--ss-text-strong);
    font: 12px/1.6 var(--ss-mono);
    overflow-wrap: anywhere;
}
</style>
