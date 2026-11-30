<template>
    <ss-panel
        v-if="klipperReadyForGui"
        :icon="icons.Sparkles"
        :title="$t('Panels.LedEffectsPanel.Headline')"
        collapsible
        card-class="led-effects-panel">
        <template #buttons>
            <ss-tooltip :text="$t('Panels.LedEffectsPanel.StopAll')">
                <template #activator="{ on, attrs }">
                    <ss-button
                        icon-only
                        variant="ghost"
                        :icon="icons.CircleStop"
                        :label="$t('Panels.LedEffectsPanel.StopAll')"
                        :loading="isLoadingAllEffects"
                        :disabled="printerIsPrintingOnly"
                        v-bind="attrs"
                        v-on="on"
                        @click="stopAllEffects" />
                </template>
            </ss-tooltip>
        </template>
        <div class="fx">
            <led-effect-button v-for="name in ledEffects" :key="'led_effect_' + name" :name="name" />
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * klipper-led_effect effects (Mainsail LedEffectsPanel): one toggle button
 * per effect (names starting with _ hidden), and stop all (STOP_LED_EFFECTS)
 * in the header. Disabled while printing, like upstream.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { CircleStop, Sparkles } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import LedEffectButton from '@/components/inputs/LedEffectButton.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'

const STOP_LED_EFFECTS_COMMAND = 'STOP_LED_EFFECTS'

@Component({ components: { LedEffectButton, SsButton, SsPanel, SsTooltip } })
export default class LedEffectsPanel extends Mixins(BaseMixin) {
    icons = { CircleStop, Sparkles }

    get ledEffects(): string[] {
        const prefix = 'led_effect '
        return Object.keys(this.$store.state.printer)
            .filter((prop) => prop.toLowerCase().startsWith(prefix))
            .map((prop) => prop.slice(prefix.length))
            .filter((name) => !name.startsWith('_'))
            .sort((a, b) => a.localeCompare(b))
    }

    get isLoadingAllEffects(): boolean {
        return this.loadings.includes(STOP_LED_EFFECTS_COMMAND)
    }

    stopAllEffects(): void {
        this.$store.dispatch('server/addEvent', { message: STOP_LED_EFFECTS_COMMAND, type: 'command' })
        this.$socket.emit(
            'printer.gcode.script',
            { script: STOP_LED_EFFECTS_COMMAND },
            { loading: STOP_LED_EFFECTS_COMMAND }
        )
    }
}
</script>

<style scoped>
.fx {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 2px 18px 18px;
}
</style>
