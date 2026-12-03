<template>
    <div class="afc-le">
        <p class="afc-le__text">{{ text }}</p>
        <ss-button
            v-if="prep"
            size="sm"
            block
            :icon="icons.Eject"
            :label="$t('Panels.AfcPanel.EjectFilament')"
            icon-only
            class="afc-le__eject"
            @click="ejectLane" />
    </div>
</template>

<script lang="ts">
/** A lane without filament (Mainsail AfcPanelUnitLaneEmpty): "Empty", or filament at the prep sensor that can be ejected. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Eject } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import AfcMixin from '@/components/mixins/afc'
import SsButton from '@/components/ss/SsButton.vue'

@Component({ components: { SsButton } })
export default class AfcPanelUnitLaneEmpty extends Mixins(BaseMixin, AfcMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string

    icons = { Eject }

    get lane() {
        return this.getAfcLaneObject(this.name)
    }

    get prep() {
        return this.lane?.prep ?? false
    }

    get text() {
        if (this.prep) return this.$t('Panels.AfcPanel.PrepDetected')

        return this.$t('Panels.AfcPanel.Empty')
    }

    ejectLane() {
        const gcode = `LANE_UNLOAD LANE=${this.name}`

        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }
}
</script>

<style scoped>
.afc-le {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
}
.afc-le__text {
    display: grid;
    flex: 1;
    place-items: center;
    min-height: 64px;
    margin: 0;
    padding: 0 4px;
    color: var(--ss-text-faint);
    font-size: 12px;
    line-height: 1.4;
    text-align: center;
}
.afc-le .afc-le__eject {
    width: 100%;
}
</style>
