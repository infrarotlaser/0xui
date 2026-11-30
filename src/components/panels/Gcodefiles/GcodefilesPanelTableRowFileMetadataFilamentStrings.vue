<template>
    <td class="gfr__meta">{{ values.join(', ') }}</td>
</template>

<script lang="ts">
/** Filament names or types of a file, from the slicer's ";"-separated list. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { FileStateGcodefile } from '@/store/files/types'

@Component
export default class GcodefilesPanelTableRowFileMetadataFilamentStrings extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly item: FileStateGcodefile
    @Prop({ type: String, required: true }) declare readonly column: string

    get value(): string | null {
        return this.item[this.column] ?? null
    }

    get values(): string[] {
        return (this.value ?? '').replace(/"/g, '').split(';')
    }
}
</script>

<style scoped src="@/components/panels/Gcodefiles/rows.css"></style>
