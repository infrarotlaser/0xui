<template>
    <div class="sds">
        <div v-if="column < 2" class="sds__row sds__row--locked">
            <ss-icon :icon="icons.Info" :size="16" class="sds__lead" />
            <span class="sds__name">{{ $t('Panels.StatusPanel.Headline') }}</span>
            <ss-icon :icon="icons.Lock" :size="14" class="sds__lock" />
        </div>
        <draggable
            v-model="layout"
            handle=".handle"
            class="sds__list"
            ghost-class="ghost"
            :group="groupname"
            :force-fallback="true">
            <transition-group>
                <settings-dashboard-sortable-item
                    v-for="element in layout"
                    :key="`item-${element.name}`"
                    :name="element.name"
                    :visible="element.visible"
                    @change-visible="changeVisible" />
            </transition-group>
        </draggable>
    </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import draggable from 'vuedraggable'
import { Info, Lock } from 'lucide'

import DashboardMixin from '@/components/mixins/dashboard'
import SettingsDashboardSortableItem from '@/components/settings/Dashboard/SortableItem.vue'
import { GuiStateLayoutoption } from '@/store/gui/types'

@Component({
    components: { SettingsDashboardSortableItem, draggable },
})
export default class SettingsDashboardSortable extends Mixins(DashboardMixin) {
    icons = { Info, Lock }

    /**
     * Icons
     */

    @Prop({ type: String, required: true }) declare readonly viewportName: string
    @Prop({ type: Number, required: false, default: 1 }) declare readonly column: number

    get layoutname() {
        if (this.column) return `${this.viewportName}Layout${this.column}`

        return `${this.viewportName}Layout`
    }

    get groupname() {
        return `${this.viewportName}Viewport`
    }

    get layout(): GuiStateLayoutoption[] {
        return this.$store.getters['gui/getPanels'](this.viewportName, this.column) as GuiStateLayoutoption[]
    }

    set layout(newVal: Array<GuiStateLayoutoption | undefined>) {
        const filteredLayout = newVal.filter((element) => element !== undefined)

        this.$store.dispatch('gui/saveSetting', { name: `dashboard.${this.layoutname}`, value: filteredLayout })
    }

    changeVisible(name: string, newVal: boolean) {
        const index = this.layout.findIndex((element) => element.name === name)
        if (index === -1) return

        const newLayout = [...this.layout]
        newLayout[index] = { ...newLayout[index], visible: newVal }
        this.$store.dispatch('gui/saveSetting', {
            name: `dashboard.${this.layoutname}`,
            value: newLayout,
        })
    }
}
</script>

<style scoped>
.sds {
    display: grid;
    align-content: start;
    gap: 2px;
    min-height: 100%;
    padding: 4px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
}
.sds__list,
.sds__list > span {
    display: grid;
    gap: 2px;
    min-height: 40px;
}
.sds__row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 10px;
    color: var(--ss-text);
    font-size: 13px;
}
.sds__row--locked {
    color: var(--ss-text-faint);
}
.sds__lead,
.sds__lock {
    flex: none;
    color: var(--ss-icon-faint);
}
.sds__name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.sds :deep(.ghost) {
    opacity: 0.4;
}
</style>
