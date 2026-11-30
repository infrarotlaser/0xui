<template>
    <div ref="dash" class="dash" :class="`dash--${layout}`">
        <div v-for="(column, index) in columns" :key="`${layout}-${index}`" class="dash__col">
            <status-panel v-if="index === 0" />
            <template v-for="component in column">
                <component
                    :is="extractPanelName(component.name)"
                    :key="`dashboard-${layout}-${index}-${component.name}`"
                    :panel-id="extractPanelId(component.name)" />
            </template>
        </div>
    </div>
</template>

<script lang="ts">
/**
 * The dashboard: Mainsail's per-viewport layouts (mobile 1 column, tablet
 * 6/6, desktop 5/7, widescreen 3/5/4) with the stored panel order,
 * visibility and macro groups from gui/getPanels. The status panel always
 * leads the first column. Like the prototype, a tablet dashboard narrower
 * than 880 px is one wide column, in the stored mobile (one-column) order.
 */
import Component from 'vue-class-component'
import { Mixins } from 'vue-property-decorator'
import AfcPanel from '@/components/panels/AfcPanel.vue'
import ExtruderControlPanel from '@/components/panels/ExtruderControlPanel.vue'
import DashboardMixin from '@/components/mixins/dashboard'
import LedEffectsPanel from '@/components/panels/LedEffectsPanel.vue'
import MachineSettingsPanel from '@/components/panels/MachineSettingsPanel.vue'
import MacrogroupPanel from '@/components/panels/MacrogroupPanel.vue'
import MacrosPanel from '@/components/panels/MacrosPanel.vue'
import MiniconsolePanel from '@/components/panels/MiniconsolePanel.vue'
import MiscellaneousPanel from '@/components/panels/MiscellaneousPanel.vue'
import SpoolmanPanel from '@/components/panels/SpoolmanPanel.vue'
import MmuPanel from '@/components/panels/MmuPanel.vue'
import StatusPanel from '@/components/panels/StatusPanel.vue'
import ToolheadControlPanel from '@/components/panels/ToolheadControlPanel.vue'
import TemperaturePanel from '@/components/panels/TemperaturePanel.vue'
import WebcamPanel from '@/components/panels/WebcamPanel.vue'

type LayoutEntry = { name: string; visible: boolean }

const COLUMNS: Record<string, number> = { mobile: 1, tablet: 2, desktop: 2, widescreen: 3 }
const TWO_COLUMN_MIN = 880

@Component({
    components: {
        AfcPanel,
        ExtruderControlPanel,
        LedEffectsPanel,
        MachineSettingsPanel,
        MacrogroupPanel,
        MacrosPanel,
        MiniconsolePanel,
        MiscellaneousPanel,
        SpoolmanPanel,
        MmuPanel,
        StatusPanel,
        ToolheadControlPanel,
        TemperaturePanel,
        WebcamPanel,
    },
})
export default class PageDashboard extends Mixins(DashboardMixin) {
    width = 0
    resizeObserver: ResizeObserver | null = null

    /** The layout in use: the viewport's, except a narrow tablet dashboard uses the mobile one. */
    get layout(): string {
        if (this.viewport === 'tablet' && this.width > 0 && this.width < TWO_COLUMN_MIN) return 'mobile'
        return this.viewport
    }

    /** One list of panels per column; mobile uses column 0, the others 1..n, as in Mainsail. */
    get columns(): LayoutEntry[][] {
        const count = COLUMNS[this.layout] ?? 1
        if (count === 1) return [this.$store.getters['gui/getPanels']('mobile', 0, true)]
        return Array.from({ length: count }, (_, i) => this.$store.getters['gui/getPanels'](this.layout, i + 1, true))
    }

    mounted(): void {
        const el = this.$refs.dash as HTMLElement
        this.width = el.clientWidth
        this.resizeObserver = new ResizeObserver(() => (this.width = el.clientWidth))
        this.resizeObserver.observe(el)
    }

    beforeDestroy(): void {
        this.resizeObserver?.disconnect()
    }

    extractPanelName(name: string): string {
        return name.split('_')[0] + '-panel'
    }

    extractPanelId(name: string): string | null {
        return name.split('_')[1] ?? null
    }
}
</script>

<style scoped>
.dash {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    align-items: start;
}
.dash--tablet {
    grid-template-columns: repeat(2, minmax(0, 1fr));
}
.dash--desktop {
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
}
.dash--widescreen {
    grid-template-columns: minmax(0, 3fr) minmax(0, 5fr) minmax(0, 4fr);
}
.dash__col {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
}
/* Panels space themselves inside the column gap, old (Vuetify) and new alike */
.dash__col > :deep(*),
.dash__col :deep(.v-card.panel) {
    margin-bottom: 0 !important;
}
.dash__col > :deep(.status-wrap) {
    display: flex;
    flex-direction: column;
    gap: 12px;
}
.dash__col > :deep(.status-wrap > *) {
    margin-bottom: 0 !important;
}
</style>
