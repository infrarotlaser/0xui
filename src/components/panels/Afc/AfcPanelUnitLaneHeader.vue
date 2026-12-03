<template>
    <div class="afc-lh">
        <button
            type="button"
            class="afc-lh__btn"
            :title="$t('Panels.AfcPanel.LaneMapping')"
            :aria-label="`${$t('Panels.AfcPanel.LaneMapping')}: ${mappedTool} > ${name}`"
            @click="showDialog = true">
            <span class="afc-lh__tool">{{ mappedTool }}</span>
            <ss-icon :icon="icons.ChevronRight" :size="12" class="afc-lh__sep" />
            <span class="afc-lh__lane">{{ name }}</span>
        </button>
        <afc-unit-lane-mapping-tool-dialog v-model="showDialog" :name="name" />
    </div>
</template>

<script lang="ts">
/** A lane's tool mapping (Mainsail AfcPanelUnitLaneHeader): "T0 > lane1", opens the mapping dialog. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { ChevronRight } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import AfcUnitLaneMappingToolDialog from '@/components/dialogs/AfcUnitLaneMappingToolDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { AfcUnitLaneMappingToolDialog, SsIcon } })
export default class AfcPanelUnitLaneHeader extends Mixins(BaseMixin, AfcMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string

    icons = { ChevronRight }

    showDialog = false

    get lane() {
        return this.getAfcLaneObject(this.name)
    }

    get mappedTool() {
        const map = this.lane.map
        if (!map || map.length === 0) return this.$t('Panels.AfcPanel.LaneLoadedNone')

        return Array.isArray(map) ? map.join(', ') : map
    }
}
</script>

<style scoped>
.afc-lh__btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    width: 100%;
    height: 28px;
    padding: 0 8px;
    border: 0;
    border-radius: var(--ss-r-sm);
    background: var(--ss-ink-2);
    color: var(--ss-text);
    font: 500 12px/1 var(--ss-font);
    cursor: pointer;
    transition: background-color 0.15s ease;
}
@media (hover: hover) {
    .afc-lh__btn:hover {
        background: var(--ss-ink-3);
    }
}
.afc-lh__btn:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 1px;
}
.afc-lh__tool {
    overflow: hidden;
    color: var(--ss-text-strong);
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.afc-lh__sep {
    flex: none;
    color: var(--ss-icon-faint);
}
.afc-lh__lane {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
@media (pointer: coarse) {
    .afc-lh__btn {
        height: 36px;
    }
}
</style>
