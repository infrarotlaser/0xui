<template>
    <section class="afc-unit">
        <header class="afc-unit__head">
            <ss-icon v-if="modulIcon" :icon="modulIcon" :size="20" class="afc-unit__icon" />
            <h3 class="afc-unit__name">{{ unitNameOutput }}</h3>
            <span class="afc-unit__hubs">
                <afc-panel-unit-hub v-for="hub in hubs" :key="hub" :name="hub" />
            </span>
        </header>
        <div class="afc-unit__lanes" :data-cols="columns.narrow" :data-cols-wide="columns.wide">
            <afc-panel-unit-lane v-for="lane in lanes" :key="lane" :name="lane" />
        </div>
    </section>
</template>

<script lang="ts">
/**
 * One AFC unit (Mainsail AfcPanelUnit): its kind's icon and name, the hubs,
 * then the lanes as cards, two per row in a narrow panel and up to four
 * when there is room (upstream let a lone last lane stretch across).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import { afcIconBoxTurtle, afcIconHtlf, afcIconNightOwl, afcIconQuattroBox } from '@/plugins/afcIcons'
import { convertName } from '@/plugins/helpers'
import { unitObjectKey, unitType } from '@/components/panels/Afc/afcHelpers'
import AfcPanelUnitHub from '@/components/panels/Afc/AfcPanelUnitHub.vue'
import AfcPanelUnitLane from '@/components/panels/Afc/AfcPanelUnitLane.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { AfcPanelUnitHub, AfcPanelUnitLane, SsIcon } })
export default class AfcPanelUnit extends Mixins(BaseMixin, AfcMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string

    get unitName() {
        return this.name.substring(this.name.indexOf(' ') + 1)
    }

    get unitNameOutput() {
        return convertName(this.unitName)
    }

    get unit() {
        const printer = this.$store.state.printer ?? {}
        const objectName = unitObjectKey(this.name, Object.keys(printer))

        return printer[objectName] ?? {}
    }

    get hubs(): string[] {
        return this.unit.hubs ?? []
    }

    get lanes(): string[] {
        return this.unit.lanes ?? []
    }

    get columns(): { narrow: number; wide: number } {
        const count = Math.max(1, this.lanes.length)
        return { narrow: Math.min(count, 2), wide: Math.min(count, 4) }
    }

    get type() {
        return unitType(this.name)
    }

    get modulIcon() {
        if (!this.afcShowUnitIcons) return null

        switch (this.type) {
            case 'boxturtle':
                return afcIconBoxTurtle
            case 'htlf':
                return afcIconHtlf
            case 'nightowl':
                return afcIconNightOwl
            case 'quattrobox':
                return afcIconQuattroBox
            default:
                return null
        }
    }
}
</script>

<style scoped>
.afc-unit {
    container-type: inline-size;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
}
.afc-unit__head {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 28px;
}
.afc-unit__icon {
    color: var(--ss-icon);
}
.afc-unit__name {
    flex: 1;
    min-width: 0;
    margin: 0;
    overflow: hidden;
    color: var(--ss-text-strong);
    font-size: 14px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.afc-unit__hubs {
    display: flex;
    gap: 12px;
}
.afc-unit__lanes {
    display: grid;
    grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr));
    gap: 8px;
}
.afc-unit__lanes[data-cols='1'] {
    --cols: 1;
}
@container (min-width: 400px) {
    .afc-unit__lanes[data-cols-wide='3'] {
        --cols: 3;
    }
    .afc-unit__lanes[data-cols-wide='4'] {
        --cols: 4;
    }
}
</style>
