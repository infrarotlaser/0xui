<template>
    <div class="epa">
        <div v-if="extruders.length > 1" class="epa__select">
            <span class="epa__label">{{ $t('Panels.ExtruderControlPanel.PressureAdvanceSettings.Extruder') }}</span>
            <div class="epa__row">
                <ss-menu
                    :items="extruderItems"
                    align="start"
                    :width="200"
                    :label="$t('Panels.ExtruderControlPanel.PressureAdvanceSettings.Extruder')">
                    <template #activator="{ on, attrs, open }">
                        <ss-button
                            :icon-right="icons.ChevronDown"
                            :active="open"
                            class="epa__picker"
                            v-bind="attrs"
                            v-on="on">
                            {{ selectedExtruder }}
                        </ss-button>
                    </template>
                </ss-menu>
                <ss-button
                    v-if="selectedExtruder !== activeExtruder"
                    variant="ghost"
                    icon-only
                    :icon="icons.RotateCcw"
                    :label="$t('Ss.Extruder.BackToActive')"
                    @click="resetToActiveExtruder" />
            </div>
        </div>
        <pressure-advance-settings :extruder="selectedExtruder" />
    </div>
</template>

<script lang="ts">
/**
 * Pressure advance of the active extruder (Mainsail
 * ExtruderPressureAdvanceSettings). With several extruders a picker selects
 * which one to edit; it follows tool changes and can jump back to the
 * active one.
 */
import { Component, Mixins, Watch } from 'vue-property-decorator'
import { ChevronDown, RotateCcw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import PressureAdvanceSettings from '@/components/panels/Extruder/PressureAdvanceSettings.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'

@Component({ components: { PressureAdvanceSettings, SsButton, SsMenu } })
export default class ExtruderPressureAdvanceSettings extends Mixins(BaseMixin) {
    icons = { ChevronDown, RotateCcw }

    selectedExtruder = ''

    get extruders(): string[] {
        return Object.keys(this.$store.state.printer)
            .filter((e) => e.startsWith('extruder') && !e.startsWith('extruder_stepper'))
            .sort((a, b) => a.localeCompare(b))
    }

    get activeExtruder(): string {
        return this.$store.state.printer.toolhead?.extruder ?? 'extruder'
    }

    get extruderItems(): SsMenuItem[] {
        return this.extruders.map((name) => ({
            label: name,
            selected: name === this.selectedExtruder,
            action: () => (this.selectedExtruder = name),
        }))
    }

    @Watch('activeExtruder', { immediate: true })
    onActiveExtruderChanged(newVal: string): void {
        this.selectedExtruder = newVal
    }

    resetToActiveExtruder(): void {
        this.selectedExtruder = this.activeExtruder
    }
}
</script>

<style scoped>
.epa {
    display: grid;
    gap: 12px;
}
.epa__select {
    display: grid;
    gap: 6px;
}
.epa__label {
    color: var(--ss-text);
    font: 400 12px/1.3 var(--ss-font);
}
.epa__row {
    display: flex;
    align-items: center;
    gap: 6px;
}
.epa__picker {
    min-width: 140px;
    justify-content: space-between;
}
</style>
