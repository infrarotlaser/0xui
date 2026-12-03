<template>
    <div class="afc-la">
        <ss-button
            v-if="toolLoaded"
            size="sm"
            icon-only
            :icon="icons.ArrowUpFromLine"
            :label="$t('Panels.AfcPanel.UnloadLane')"
            :disabled="printerIsPrintingOnly"
            @click="unloadLane" />
        <ss-button
            v-else
            size="sm"
            icon-only
            :icon="icons.ArrowDownToLine"
            :label="$t('Panels.AfcPanel.LoadLane')"
            :disabled="printerIsPrintingOnly"
            @click="loadLane" />
        <ss-button
            size="sm"
            icon-only
            :icon="icons.Eject"
            :label="$t('Panels.AfcPanel.EjectFilament')"
            :disabled="toolLoaded"
            @click="ejectLane" />
    </div>
</template>

<script lang="ts">
/**
 * A loaded lane's actions (Mainsail AfcPanelUnitLaneActions): load it into
 * the toolhead (CHANGE_TOOL) or unload it (TOOL_UNLOAD), and eject it from
 * the unit (LANE_UNLOAD) while it isn't in the toolhead.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { ArrowDownToLine, ArrowUpFromLine, Eject } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import SsButton from '@/components/ss/SsButton.vue'

@Component({ components: { SsButton } })
export default class AfcPanelUnitLaneActions extends Mixins(BaseMixin, AfcMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string

    icons = { ArrowDownToLine, ArrowUpFromLine, Eject }

    get lane() {
        return this.getAfcLaneObject(this.name)
    }

    get toolLoaded() {
        return this.lane.tool_loaded ?? false
    }

    loadLane() {
        this.doSend(`CHANGE_TOOL LANE=${this.name}`)
    }

    unloadLane() {
        this.doSend(`TOOL_UNLOAD LANE=${this.name}`)
    }

    ejectLane() {
        this.doSend(`LANE_UNLOAD LANE=${this.name}`)
    }

    doSend(gcode: string) {
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }
}
</script>

<style scoped>
.afc-la {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2px;
    margin-top: auto;
    overflow: hidden;
    border-radius: var(--ss-r-sm);
}
.afc-la :deep(.ss-btn) {
    width: 100%;
    border-radius: 0;
}
</style>
