<template>
    <ss-tooltip :text="filament.name">
        <template #activator="{ on, attrs }">
            <span class="gfb" tabindex="0" v-bind="attrs" v-on="on">
                <span class="gfb__chip" :style="{ background: filament.color, color: fontColor }">{{ weight }}</span>
                <span class="gfb__type">{{ filament.type }}</span>
            </span>
        </template>
    </ss-tooltip>
</template>

<script lang="ts">
/** One filament of a file: a chip in its color with the weight, the type below, the name on hover. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { FileStateGcodefileFilament } from '@/store/files/types'
import { filamentTextColor, filamentWeightFormat } from '@/plugins/helpers'
import SsTooltip from '@/components/ss/SsTooltip.vue'

@Component({ components: { SsTooltip } })
export default class GcodefilesPanelTableRowFileMetadataFilamentsBadge extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly filament: FileStateGcodefileFilament

    get weight(): string {
        return filamentWeightFormat(this.filament.weight ?? 0)
    }

    get fontColor(): string {
        return filamentTextColor(this.filament.color)
    }
}
</script>

<style scoped>
.gfb {
    display: inline-grid;
    justify-items: center;
    gap: 3px;
    cursor: default;
}
.gfb__chip {
    padding: 1px 7px;
    border-radius: var(--ss-r-pill);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12);
    font: 600 10.5px/1.5 var(--ss-font);
    font-variant-numeric: tabular-nums;
}
.gfb__type {
    color: var(--ss-text-faint);
    font: 10.5px/1 var(--ss-font);
}
</style>
