<template>
    <tool-slider
        :label="$t('Panels.ExtruderControlPanel.ExtrusionFactor')"
        :icon="icons.Droplet"
        :target="extrudeFactor"
        :min="1"
        :max="200"
        :multi="100"
        :step="1"
        :has-input-field="true"
        command="M221"
        attribute-name="S" />
</template>

<script lang="ts">
/**
 * Extrusion factor slider (Mainsail ExtrusionFactorSettings): M221 S…, 1-200 %.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Droplet } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ExtruderMixin from '@/components/mixins/extruder'
import ToolSlider from '@/components/inputs/ToolSlider.vue'

@Component({ components: { ToolSlider } })
export default class ExtrusionFactorSettings extends Mixins(BaseMixin, ExtruderMixin) {
    icons = { Droplet }
}
</script>
