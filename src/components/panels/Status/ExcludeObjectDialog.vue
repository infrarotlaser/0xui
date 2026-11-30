<template>
    <ss-dialog
        :value="showDialog"
        :title="$t('Panels.StatusPanel.ExcludeObject.ExcludeObject')"
        :width="900"
        persistent
        card-class="exclude-object-dialog"
        @input="$emit('update:showDialog', $event)">
        <template #icon><ss-icon :icon="icons.SquareX" :size="18" class="xod__icon" /></template>
        <div class="xod">
            <status-panel-exclude-object-dialog-map
                :hover-name="hoverName"
                @update:hoverName="hoverName = $event"
                @exclude="$emit('exclude', $event)" />
            <status-panel-exclude-object-dialog-list
                :hover-name="hoverName"
                @update:hoverName="hoverName = $event"
                @exclude="$emit('exclude', $event)" />
        </div>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * The bed map and the object list side by side (stacked on phones), with a
 * shared highlight (Mainsail StatusPanelExcludeObjectDialog). Emits `exclude`
 * with an object name; the parent asks for confirmation.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { SquareX } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import StatusPanelExcludeObjectDialogMap from '@/components/panels/Status/ExcludeObjectDialogMap.vue'
import StatusPanelExcludeObjectDialogList from '@/components/panels/Status/ExcludeObjectDialogList.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({
    components: { SsDialog, SsIcon, StatusPanelExcludeObjectDialogList, StatusPanelExcludeObjectDialogMap },
})
export default class StatusPanelExcludeObjectDialog extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly showDialog: boolean

    icons = { SquareX }

    hoverName = ''
}
</script>

<style scoped>
.xod {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    align-items: start;
}
.xod__icon {
    color: var(--ss-icon);
}
@media (max-width: 599px) {
    .xod {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
