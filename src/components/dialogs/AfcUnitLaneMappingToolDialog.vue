<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Panels.AfcPanel.LaneMapping')"
        :width="400"
        card-class="afc-unit-lane-mapping-tool-dialog">
        <p class="afcd__text">{{ $t('Panels.AfcPanel.LaneMappingToCommand', { name }) }}</p>
        <div class="afcd__choices">
            <ss-button
                v-for="tool in afcMapList"
                :key="tool"
                :variant="mappedTools.includes(tool.toLowerCase()) ? 'primary' : 'default'"
                :disabled="mappedTools.includes(tool.toLowerCase())"
                @click="mapTool(tool)">
                {{ tool.toUpperCase() }}
            </ss-button>
        </div>
    </ss-dialog>
</template>

<script lang="ts">
/** Lane mapping (Mainsail AfcUnitLaneMappingToolDialog): the tool command a lane answers to, sent with SET_MAP. */
import { Component, Mixins, Prop, VModel } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'

@Component({ components: { SsButton, SsDialog } })
export default class AfcUnitLaneMappingToolDialog extends Mixins(BaseMixin, AfcMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: String, required: true }) declare readonly name: string

    get lane() {
        return this.getAfcLaneObject(this.name)
    }

    get mappedTools(): string[] {
        const map = this.lane.map
        if (!map) return []

        return Array.isArray(map) ? map.map((t: string) => t.toLowerCase()) : [map.toLowerCase()]
    }

    mapTool(newTool: string) {
        this.doSend(`SET_MAP LANE=${this.name} MAP=${newTool}`)

        this.closeDialog()
    }

    doSend(gcode: string) {
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }

    closeDialog() {
        this.showDialog = false
    }
}
</script>

<style scoped src="@/components/dialogs/afcChoice.css"></style>
