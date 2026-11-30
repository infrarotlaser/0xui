<template>
    <ss-dialog
        :value="showDialog"
        :title="$t('Panels.StatusPanel.PauseAtLayer.PauseAtLayer').toString()"
        :width="420"
        persistent
        card-class="pause-at-layer-dialog"
        @input="$emit('update:showDialog', $event)">
        <template #icon><ss-icon :icon="icons.LayersPlus" :size="18" class="pal__icon" /></template>
        <form id="pause-at-layer" class="pal" @submit.prevent="sendCommand">
            <p v-if="type === 'atLayer' && macroSettingsPauseAtLayerEnable" class="pal__note">
                {{
                    $t('Panels.StatusPanel.PauseAtLayer.DescriptionPauseAtLayerActive', {
                        layer: macroSettingsPauseAtLayerLayer,
                        call: macroSettingsPauseAtLayerCall,
                    })
                }}
            </p>
            <p v-if="type === 'nextLayer' && macroSettingsPauseNextLayerEnable" class="pal__note">
                {{
                    $t('Panels.StatusPanel.PauseAtLayer.DescriptionPauseNextLayerActive', {
                        call: macroSettingsPauseNextLayerCall,
                    })
                }}
            </p>

            <div class="pal__field">
                <span class="pal__label">{{ $t('Panels.StatusPanel.PauseAtLayer.Type') }}</span>
                <ss-segmented
                    v-model="type"
                    :options="itemsFiltered"
                    block
                    :label="$t('Panels.StatusPanel.PauseAtLayer.Type')" />
            </div>
            <ss-text-field
                v-if="type === 'atLayer'"
                v-model="layer"
                type="number"
                :min="1"
                :label="$t('Panels.StatusPanel.PauseAtLayer.Layer')"
                :hint="layerHint"
                :error="layerError" />
            <div class="pal__field">
                <span class="pal__label">{{ $t('Panels.StatusPanel.PauseAtLayer.Call') }}</span>
                <ss-segmented
                    v-model="call"
                    :options="itemsCall"
                    block
                    :label="$t('Panels.StatusPanel.PauseAtLayer.Call')" />
            </div>
        </form>
        <template #actions>
            <ss-button variant="ghost" @click="hideDialog">{{ $t('Panels.StatusPanel.PauseAtLayer.Abort') }}</ss-button>
            <ss-button variant="primary" type="submit" form="pause-at-layer" :disabled="!!layerError">
                {{ $t('Panels.StatusPanel.PauseAtLayer.Accept') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Pause at a layer or the next layer through the SET_PAUSE_AT_LAYER /
 * SET_PAUSE_NEXT_LAYER macros, calling PAUSE or M600 (Mainsail
 * StatusPanelPauseAtLayerDialog). Fixes: the macro's configured call is
 * preselected on open, and the layer must be a whole number (see FIXES.md).
 */
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import { LayersPlus } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { PrinterStateMacro } from '@/store/printer/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsSegmented, { SsSegmentedOption } from '@/components/ss/SsSegmented.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

type PauseType = 'nextLayer' | 'atLayer'
type PauseCall = 'PAUSE' | 'M600'

@Component({ components: { SsButton, SsDialog, SsIcon, SsSegmented, SsTextField } })
export default class StatusPanelPauseAtLayerDialog extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly showDialog: boolean

    icons = { LayersPlus }

    type: PauseType = 'atLayer'
    layer = '0'
    call: PauseCall = 'PAUSE'

    get itemsFiltered(): SsSegmentedOption[] {
        return [
            {
                label: this.$t('Panels.StatusPanel.PauseAtLayer.AtLayer').toString(),
                value: 'atLayer',
                status: this.existsSetPauseAtLayer,
            },
            {
                label: this.$t('Panels.StatusPanel.PauseAtLayer.NextLayer').toString(),
                value: 'nextLayer',
                status: this.existsSetPauseNextLayer,
            },
        ]
            .filter((entry) => entry.status)
            .map(({ label, value }) => ({ label, value }))
    }

    get itemsCall(): SsSegmentedOption[] {
        return [
            { label: 'PAUSE', value: 'PAUSE' },
            { label: 'M600', value: 'M600' },
        ]
    }

    get current_layer(): number {
        return this.$store.state.printer.print_stats?.info?.current_layer ?? 0
    }

    get total_layer(): number {
        return this.$store.state.printer.print_stats?.info?.total_layer ?? 0
    }

    get layerError(): string {
        if (this.type !== 'atLayer') return ''
        return /^\d+$/.test(this.layer.trim()) ? '' : this.$t('Ss.Status.InvalidLayer').toString()
    }

    get layerHint(): string {
        if (!this.total_layer) return ''
        return this.$t('Ss.Status.LayerOf', { current: this.current_layer, max: this.total_layer }).toString()
    }

    get macros(): PrinterStateMacro[] {
        return this.$store.getters['printer/getMacros'] ?? []
    }

    get existsSetPauseAtLayer(): boolean {
        return this.macros.some((macro) => macro.name === 'SET_PAUSE_AT_LAYER')
    }

    get existsSetPauseNextLayer(): boolean {
        return this.macros.some((macro) => macro.name === 'SET_PAUSE_NEXT_LAYER')
    }

    get macroSetPrintStatsInfo() {
        return this.$store.state.printer['gcode_macro SET_PRINT_STATS_INFO'] ?? {}
    }

    get macroSettingsPauseAtLayer() {
        return this.macroSetPrintStatsInfo.pause_at_layer ?? {}
    }

    get macroSettingsPauseAtLayerEnable(): boolean {
        return this.macroSettingsPauseAtLayer.enable ?? false
    }

    get macroSettingsPauseAtLayerCall(): PauseCall {
        return this.macroSettingsPauseAtLayer.call ?? 'PAUSE'
    }

    get macroSettingsPauseAtLayerLayer(): number {
        return this.macroSettingsPauseAtLayer.layer ?? 0
    }

    get macroSettingsPauseNextLayer() {
        return this.macroSetPrintStatsInfo.pause_next_layer ?? {}
    }

    get macroSettingsPauseNextLayerEnable(): boolean {
        return this.macroSettingsPauseNextLayer.enable ?? false
    }

    get macroSettingsPauseNextLayerCall(): PauseCall {
        return this.macroSettingsPauseNextLayer.call ?? 'PAUSE'
    }

    @Watch('showDialog')
    showDialogChanged(newVal: boolean): void {
        if (!newVal) return
        this.layer = String(this.current_layer + 1)
        this.type = this.existsSetPauseAtLayer ? 'atLayer' : 'nextLayer'
        this.typeChanged(this.type)
    }

    @Watch('type')
    typeChanged(newVal: PauseType): void {
        this.call = newVal === 'atLayer' ? this.macroSettingsPauseAtLayerCall : this.macroSettingsPauseNextLayerCall
    }

    hideDialog(): void {
        this.$emit('update:showDialog', false)
    }

    sendCommand(): void {
        if (this.layerError) return
        if (this.type === 'atLayer') {
            this.doSend(`SET_PAUSE_AT_LAYER ENABLE=1 LAYER=${parseInt(this.layer, 10)} MACRO=${this.call}`)
        } else {
            this.doSend(`SET_PAUSE_NEXT_LAYER ENABLE=1 MACRO=${this.call}`)
        }
        this.hideDialog()
    }

    doSend(gcode: string): void {
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }
}
</script>

<style scoped>
.pal {
    display: grid;
    gap: 14px;
    font-family: var(--ss-font);
}
.pal__icon {
    color: var(--ss-icon);
}
.pal__note {
    margin: 0;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-warning-soft);
    color: var(--ss-warning-text);
    font-size: 12.5px;
    line-height: 1.5;
}
.pal__field {
    display: grid;
    gap: 6px;
}
.pal__label {
    color: var(--ss-text);
    font-size: 12px;
    font-weight: 500;
}
</style>
