<template>
    <div class="sdi" :data-hidden="visible ? null : ''">
        <span class="handle sdi__handle" :aria-label="$t('Ss.Status.DragToReorder')">
            <ss-icon :icon="icons.GripVertical" :size="16" />
        </span>
        <ss-icon :icon="icon" :size="16" class="sdi__icon" />
        <span class="sdi__name">{{ panelname }}</span>
        <ss-checkbox :value="visible" :label="panelname" @input="$emit('change-visible', name, $event)" />
    </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import draggable from 'vuedraggable'
import { GripVertical } from 'lucide'

import DashboardMixin from '@/components/mixins/dashboard'

@Component({
    components: { draggable },
})
export default class SettingsDashboardSortableItem extends Mixins(DashboardMixin) {
    icons = { GripVertical }

    /**
     * Icons
     */

    @Prop({ type: String, required: true }) declare readonly name: string
    @Prop({ type: Boolean, required: true }) declare readonly visible: boolean

    get panelname() {
        return this.getPanelName(this.name)
    }

    get icon() {
        return this.convertPanelnameToIcon(this.name)
    }
}
</script>

<style scoped>
.sdi {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 8px 0 4px;
    border-radius: var(--ss-r-sm);
    background: var(--ss-surface);
    color: var(--ss-text-strong);
    font-size: 13px;
}
.sdi[data-hidden] .sdi__name,
.sdi[data-hidden] .sdi__icon {
    opacity: 0.45;
}
.sdi__handle {
    display: grid;
    place-items: center;
    width: 22px;
    color: var(--ss-icon-faint);
    cursor: grab;
    touch-action: none;
}
.sdi__icon {
    flex: none;
    color: var(--ss-icon);
}
.sdi__name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
</style>
