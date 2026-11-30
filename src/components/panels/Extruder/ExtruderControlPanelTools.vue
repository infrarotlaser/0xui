<template>
    <div class="ext-tools" :aria-label="$t('Panels.ExtruderControlPanel.Tools')" role="group">
        <div v-for="(row, index) in rows" :key="'row_' + index" class="ext-tools__row">
            <extruder-control-panel-tools-item v-for="macro in row" :key="macro" :name="macro" />
        </div>
    </div>
</template>

<script lang="ts">
/**
 * Tool change buttons (Mainsail ExtruderControlPanelTools): the T0..Tn
 * macros in rows of at most six, split evenly.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import ExtruderControlPanelToolsItem from '@/components/panels/Extruder/ExtruderControlPanelToolsItem.vue'

@Component({ components: { ExtruderControlPanelToolsItem } })
export default class ExtruderControlPanelTools extends Mixins(BaseMixin, ControlMixin) {
    get rows(): string[][] {
        const len = this.toolchangeMacros.length
        const cols = Math.ceil(len / Math.ceil(len / 6))
        const rows: string[][] = []
        for (let i = 0; i < len; i += cols) rows.push(this.toolchangeMacros.slice(i, i + cols))
        return rows
    }
}
</script>

<style scoped>
.ext-tools {
    display: grid;
    gap: 6px;
}
.ext-tools__row {
    display: flex;
    overflow: hidden;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
}
</style>
