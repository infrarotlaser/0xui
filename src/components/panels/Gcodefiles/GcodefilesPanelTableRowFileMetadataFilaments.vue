<template>
    <td class="gfr__meta">
        <span class="gff">
            <gcodefiles-panel-table-row-file-metadata-filaments-badge
                v-for="(filament, index) in filaments"
                :key="index"
                :filament="filament" />
        </span>
    </td>
</template>
<script lang="ts">
/** The file's filaments as color badges with weight and type (multi-material slicers). */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { FileStateGcodefile, FileStateGcodefileFilament } from '@/store/files/types'
import { convertStringToArray, getFileFilamentColors } from '@/plugins/helpers'
import GcodefilesPanelTableRowFileMetadataFilamentsBadge from '@/components/panels/Gcodefiles/GcodefilesPanelTableRowFileMetadataFilamentsBadge.vue'

@Component({ components: { GcodefilesPanelTableRowFileMetadataFilamentsBadge } })
export default class GcodefilesPanelTableRowFileMetadataFilaments extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly item: FileStateGcodefile

    get filament_colors() {
        return getFileFilamentColors(this.item)
    }

    get filament_types() {
        return convertStringToArray(this.item.filament_type ?? '')
    }

    get filament_weights_exists() {
        return 'filament_weights' in this.item && this.filament_weights.length > 0
    }

    get filament_weights() {
        return this.item.filament_weights ?? []
    }

    get filament_names() {
        return convertStringToArray(this.item.filament_name ?? '')
    }

    get filaments(): FileStateGcodefileFilament[] {
        if (!this.filament_weights_exists && this.filament_names.length === 1 && this.filament_types.length === 1) {
            return [
                {
                    color: '#666',
                    name: this.filament_names[0] ?? '--',
                    type: this.filament_types[0] ?? '--',
                    weight: this.item.filament_weight_total ?? 0,
                },
            ]
        }

        return this.filament_weights
            .map((weight, index) => {
                return {
                    color: this.filament_colors[index] ?? '#000000',
                    name: this.filament_names[index] ?? '--',
                    type: this.filament_types[index] ?? '--',
                    weight: weight,
                }
            })
            .filter((filament) => filament.weight > 0)
    }
}
</script>

<style scoped src="@/components/panels/Gcodefiles/rows.css"></style>
<style scoped>
.gff {
    display: inline-flex;
    align-items: flex-start;
    gap: 6px;
}
</style>
