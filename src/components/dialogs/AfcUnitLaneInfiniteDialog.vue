<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Panels.AfcPanel.InfiniteSpoolHeadline')"
        :width="400"
        card-class="afc-unit-lane-infinite-spool-dialog">
        <p class="afcd__text">{{ $t('Panels.AfcPanel.InfiniteSpoolDescription', { name }) }}</p>
        <div class="afcd__choices">
            <ss-button
                v-for="lane in laneList"
                :key="lane"
                :variant="runoutLane === lane ? 'primary' : 'default'"
                :disabled="runoutLane === lane"
                :icon="lane === 'NONE' ? icons.Ban : null"
                @click="setRunout(lane)">
                {{ lane }}
            </ss-button>
        </div>
    </ss-dialog>
</template>

<script lang="ts">
/** Infinite spool (Mainsail AfcUnitLaneInfiniteDialog): the lane to continue with when this one runs out, or NONE. */
import { Component, Mixins, Prop, VModel } from 'vue-property-decorator'
import { Ban } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'

@Component({ components: { SsButton, SsDialog } })
export default class AfcUnitLaneInfiniteDialog extends Mixins(BaseMixin, AfcMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean
    @Prop({ type: String, required: true }) declare readonly name: string

    icons = { Ban }

    get lane() {
        return this.getAfcLaneObject(this.name)
    }

    get runoutLane() {
        return this.lane.runout_lane ?? 'NONE'
    }

    get laneList() {
        const allLanes = this.afc.lanes ?? []
        let output = []

        for (const laneName of allLanes) {
            if (laneName === this.name) continue

            const lane = this.getAfcLaneObject(laneName)
            const prep = lane.prep ?? false
            const load = lane.load ?? false

            if (prep && load) output.push(lane.name)
        }

        output = output.sort((a, b) => a.localeCompare(b))
        output.unshift('NONE')

        return output
    }

    setRunout(newLane: string) {
        this.doSend(`SET_RUNOUT LANE=${this.name} RUNOUT=${newLane}`)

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
