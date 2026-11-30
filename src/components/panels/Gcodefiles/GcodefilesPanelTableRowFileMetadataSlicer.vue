<template>
    <td class="gfr__meta">
        {{ item.slicer }}
        <span v-if="item.slicer_version" class="gfr__faint" style="display: block">{{ item.slicer_version }}</span>
    </td>
</template>

<script lang="ts">
/** Slicer and its version. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { FileStateGcodefile } from '@/store/files/types'

@Component
export default class GcodefilesPanelTableRowFileMetadataSlicer extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly item: FileStateGcodefile
}
</script>

<style scoped src="@/components/panels/Gcodefiles/rows.css"></style>
