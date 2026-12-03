<template>
    <div class="spa">
        <start-print-dialog-afc-tool v-for="tool in usedTools" :key="tool" :file="file" :tool-index="tool" />
    </div>
</template>

<script lang="ts">
/** AFC in the start print dialog (Mainsail StartPrintDialogAfc): one row per tool the file uses. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { FileStateGcodefile } from '@/store/files/types'
import AfcMixin from '@/components/mixins/afc'
import StartPrintDialogAfcTool from '@/components/dialogs/StartPrintDialogAfcTool.vue'

@Component({ components: { StartPrintDialogAfcTool } })
export default class StartPrintDialogAfc extends Mixins(BaseMixin, AfcMixin) {
    @Prop({ required: true }) declare readonly file: FileStateGcodefile

    get usedTools() {
        const filamentWeights = this.file.filament_weights ?? []

        const usedTools: number[] = []
        filamentWeights.forEach((weight, index) => {
            if (weight > 0) usedTools.push(index)
        })

        return usedTools
    }
}
</script>

<style scoped>
.spa {
    display: grid;
    padding: 4px 0;
}
.spa > * + * {
    border-top: 1px solid var(--ss-line-faint);
}
</style>
