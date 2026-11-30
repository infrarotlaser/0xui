<template>
    <div class="epi">
        <span class="epi__name">
            <span v-if="item.type === 'endstop'" class="epi__kind">{{ $t('Machine.EndstopPanel.Endstop') }}</span>
            <b>{{ name }}</b>
        </span>
        <ss-badge :tone="item.value === 'open' ? 'success' : 'danger'" dot>{{ value }}</ss-badge>
    </div>
</template>

<script lang="ts">
/**
 * One endstop or probe state (Mainsail EndstopPanelItem): open in green,
 * triggered in red.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { convertName } from '@/plugins/helpers'
import type { EndstopItem } from '@/store/printer/types'
import SsBadge from '@/components/ss/SsBadge.vue'

@Component({ components: { SsBadge } })
export default class EndstopPanelItem extends Mixins(BaseMixin) {
    @Prop({ type: Object }) declare readonly item: EndstopItem

    get name(): string {
        if (this.item.type === 'endstop') return this.item.name.toUpperCase()
        return convertName(this.item.name)
    }

    get value(): string {
        return (
            this.item.value === 'open'
                ? this.$t('Machine.EndstopPanel.open')
                : this.$t('Machine.EndstopPanel.TRIGGERED')
        ).toString()
    }
}
</script>

<style scoped>
.epi {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 40px;
    font: 13px var(--ss-font);
}
.epi__name {
    min-width: 0;
    overflow: hidden;
    color: var(--ss-text-strong);
    text-overflow: ellipsis;
    white-space: nowrap;
}
.epi__kind {
    margin-right: 6px;
    color: var(--ss-text-faint);
}
</style>
