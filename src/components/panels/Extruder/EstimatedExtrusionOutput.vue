<template>
    <p v-if="showEstimatedExtrusion" class="eeo">
        <span>{{ $t('Panels.ExtruderControlPanel.EstimatedExtrusion') }} ~ {{ extrudedLength }} mm</span>
        <span class="eeo__sep">@</span>
        <span>{{ volumetricFlow }} mm³/s</span>
        <span class="eeo__sep">·</span>
        <span class="eeo__nozzle" :title="$t('Ss.Extruder.NozzleDiameter')">
            <ss-icon :icon="icons.Diameter" :size="12" />
            {{ nozzleDiameter }} mm
        </span>
        <ss-tooltip v-if="showTooltip">
            <template #activator="{ on, attrs }">
                <span
                    class="eeo__warn"
                    tabindex="0"
                    :aria-label="$t('Ss.Extruder.FactorsApplied')"
                    v-bind="attrs"
                    v-on="on">
                    <ss-icon :icon="icons.Info" :size="13" />
                </span>
            </template>
            <div v-if="speed_factor !== 1">
                {{ $t('Panels.ToolheadControlPanel.SpeedFactor') }}: {{ speedFactorOutput }} %
            </div>
            <div v-if="extrudeFactor !== 1">
                {{ $t('Panels.ExtruderControlPanel.ExtrusionFactor') }}: {{ extrudeFactorOutput }} %
            </div>
        </ss-tooltip>
    </p>
</template>

<script lang="ts">
/**
 * The estimated extrusion under the extrude buttons (Mainsail
 * EstimatedExtrusionOutput): extruded length at the nozzle, volumetric flow
 * and nozzle diameter; a marker tells when speed or extrusion factor differs
 * from 100 %.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Diameter, Info } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ExtruderMixin from '@/components/mixins/extruder'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'

@Component({ components: { SsIcon, SsTooltip } })
export default class EstimatedExtrusionOutput extends Mixins(BaseMixin, ExtruderMixin) {
    icons = { Diameter, Info }

    get showEstimatedExtrusion(): boolean {
        return this.$store.state.gui.control.extruder.showEstimatedExtrusionInfo ?? true
    }

    get extrudedLength(): number {
        return Math.round(
            this.feedamount *
                this.extrudeFactor *
                (Math.pow(this.filamentDiameter, 2) / Math.pow(this.nozzleDiameter, 2))
        )
    }

    get speed_factor(): number {
        return this.$store.state.printer.gcode_move?.speed_factor ?? 1
    }

    get volumetricFlow(): number {
        return (
            Math.round(Math.pow(this.filamentDiameter / 2, 2) * Math.PI * this.feedrate * this.speed_factor * 10) / 10
        )
    }

    get showTooltip(): boolean {
        return this.speed_factor !== 1 || this.extrudeFactor !== 1
    }

    get speedFactorOutput(): string {
        return (this.speed_factor * 100).toFixed(0)
    }

    get extrudeFactorOutput(): string {
        return (this.extrudeFactor * 100).toFixed(0)
    }
}
</script>

<style scoped>
.eeo {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 2px 6px;
    margin: 0;
    color: var(--ss-text-faint);
    font: 11.5px var(--ss-font);
    font-variant-numeric: tabular-nums;
}
.eeo__sep {
    opacity: 0.6;
}
.eeo__nozzle {
    display: inline-flex;
    align-items: center;
    gap: 3px;
}
.eeo__warn {
    display: inline-grid;
    place-items: center;
    color: var(--ss-warning-text);
    cursor: default;
}
.eeo__warn:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 1px;
    border-radius: 50%;
}
</style>
