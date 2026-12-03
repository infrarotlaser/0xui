<template>
    <div
        class="afc-lane"
        :data-active="laneActive && !afcErrorState ? '' : null"
        :data-error="laneActive && afcErrorState ? '' : null">
        <afc-panel-unit-lane-header :name="name" />
        <template v-if="laneReady">
            <afc-panel-unit-lane-body :name="name" />
            <afc-panel-unit-lane-actions :name="name" />
        </template>
        <afc-panel-unit-lane-empty v-else :name="name" />
    </div>
</template>

<script lang="ts">
/** One lane (Mainsail AfcPanelUnitLane): a card with the mapping, the spool and its actions; ringed while it is the current lane. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import AfcPanelUnitLaneActions from '@/components/panels/Afc/AfcPanelUnitLaneActions.vue'
import AfcPanelUnitLaneBody from '@/components/panels/Afc/AfcPanelUnitLaneBody.vue'
import AfcPanelUnitLaneEmpty from '@/components/panels/Afc/AfcPanelUnitLaneEmpty.vue'
import AfcPanelUnitLaneHeader from '@/components/panels/Afc/AfcPanelUnitLaneHeader.vue'

@Component({
    components: { AfcPanelUnitLaneActions, AfcPanelUnitLaneBody, AfcPanelUnitLaneEmpty, AfcPanelUnitLaneHeader },
})
export default class AfcPanelUnitLane extends Mixins(BaseMixin, AfcMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string

    get lane() {
        return this.getAfcLaneObject(this.name)
    }

    get laneActive() {
        const activeLaneName = this.afcCurrentLane?.name ?? ''

        return this.name === activeLaneName
    }

    get laneReady() {
        return this.lane.load && this.lane.prep
    }
}
</script>

<style scoped>
.afc-lane {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    padding: 8px;
    border-radius: var(--ss-r-lg);
    background: var(--ss-ink-1);
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
    transition: box-shadow 0.2s ease;
}
.afc-lane[data-active] {
    box-shadow: inset 0 0 0 1.5px var(--ss-accent);
}
.afc-lane[data-error] {
    box-shadow: inset 0 0 0 1.5px var(--ss-danger);
}
</style>
