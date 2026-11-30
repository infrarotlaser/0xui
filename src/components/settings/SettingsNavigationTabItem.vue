<template>
    <div class="sni">
        <span class="handle sni__handle" :aria-label="$t('Ss.Status.DragToReorder')">
            <ss-icon :icon="icons.GripVertical" :size="16" />
        </span>
        <settings-row :title="title" :sub-title="subtitle" :dynamic-slot-width="true" dense class="sni__row">
            <ss-checkbox :value="naviPoint.visible" :label="title" @input="changeVisibility" />
        </settings-row>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import NavigationMixin, { NaviPoint } from '@/components/mixins/navigation'
import ThemeMixin from '@/components/mixins/theme'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import draggable from 'vuedraggable'
import { GripVertical } from 'lucide'

@Component({
    components: { SettingsRow, draggable },
})
export default class SettingsNavigationTab extends Mixins(NavigationMixin, BaseMixin, ThemeMixin) {
    icons = { GripVertical }

    @Prop({ type: Object, required: true }) naviPoint!: NaviPoint

    get title() {
        return this.naviPoint.title
    }

    get subtitle() {
        if (this.naviPoint.type === 'link') return `URL: ${this.naviPoint.href ?? 'Unknown'}`

        return undefined
    }

    changeVisibility() {
        this.$store.dispatch('gui/navigation/changeVisibility', this.naviPoint)
    }
}
</script>

<style scoped>
.sni {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 6px 0;
    padding: 0 10px 0 4px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
}
.sni__handle {
    display: grid;
    place-items: center;
    width: 24px;
    color: var(--ss-icon-faint);
    cursor: grab;
    touch-action: none;
}
.sni__row {
    flex: 1;
    min-width: 0;
}
</style>
