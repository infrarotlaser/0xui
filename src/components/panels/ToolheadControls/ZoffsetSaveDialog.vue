<template>
    <ss-dialog
        :value="value"
        :title="$t('Panels.ZoffsetPanel.SaveInfoHeadline')"
        :width="320"
        card-class="zoffset-saveinfo-dialog"
        @input="$emit('input', $event)">
        {{
            printerIsPrinting
                ? $t('Panels.ZoffsetPanel.SaveInfoDescriptionPrint')
                : $t('Panels.ZoffsetPanel.SaveInfoDescription')
        }}
        <template #actions>
            <ss-button v-if="printerIsPrinting" variant="primary" @click="$emit('input', false)">
                {{ $t('Panels.ZoffsetPanel.Ok') }}
            </ss-button>
            <template v-else>
                <ss-button variant="ghost" @click="$emit('input', false)">
                    {{ $t('Panels.ZoffsetPanel.Later') }}
                </ss-button>
                <ss-button variant="primary" :loading="loadings.includes('topbarSaveConfig')" @click="saveConfig">
                    {{ $t('Panels.ZoffsetPanel.SaveConfig') }}
                </ss-button>
            </template>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Shown after the Z offset was applied to the probe or endstop (Mainsail's
 * zoffset-saveinfo-dialog): while printing just an OK, otherwise SAVE_CONFIG
 * now or later. Shared by the toolhead panel and the print card's tune row.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'

@Component({ components: { SsButton, SsDialog } })
export default class ZoffsetSaveDialog extends Mixins(BaseMixin) {
    @Prop({ type: Boolean, default: false }) declare readonly value: boolean

    saveConfig(): void {
        const gcode = 'SAVE_CONFIG'
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, { loading: 'topbarSaveConfig' })
        this.$emit('input', false)
    }
}
</script>
