<template>
    <div class="tpp">
        <ss-menu v-if="presets.length" :items="menuItems" :label="$t('Panels.TemperaturePanel.Presets')">
            <template #activator="{ on, attrs, open }">
                <ss-button
                    size="sm"
                    :icon="icons.Flame"
                    :icon-right="icons.ChevronDown"
                    :active="open"
                    :disabled="['printing', 'paused'].includes(printer_state)"
                    v-bind="attrs"
                    v-on="on">
                    {{ $t('Panels.TemperaturePanel.Presets') }}
                </ss-button>
            </template>
        </ss-menu>
        <ss-button v-else size="sm" variant="ghost" :icon="icons.Snowflake" class="tpp__cool" @click="btnCoolDown">
            {{ $t('Panels.TemperaturePanel.Cooldown') }}
        </ss-button>
        <ss-confirm-dialog
            v-model="showCoolDownDialog"
            :title="$t('CoolDownDialog.CoolDown')"
            :text="$t('CoolDownDialog.AreYouSure')"
            :action-label="$t('Buttons.Yes')"
            :cancel-label="$t('Buttons.No')"
            :action-icon="icons.Snowflake"
            @action="cooldown" />
    </div>
</template>

<script lang="ts">
/**
 * Presets and cooldown (Mainsail TemperaturePanelPresets): with presets a
 * menu (disabled while printing or paused) lists them plus cooldown; without
 * presets a cooldown button. A preset sets each enabled heater or
 * temperature fan, then runs its G-code 100 ms later. Cooldown asks first
 * when confirmOnCoolDown is set.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { ChevronDown, Flame, Snowflake } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { GuiPresetsStatePreset } from '@/store/gui/presets/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'

@Component({ components: { SsButton, SsConfirmDialog, SsMenu } })
export default class TemperaturePanelPresets extends Mixins(BaseMixin) {
    icons = { ChevronDown, Flame, Snowflake }

    showCoolDownDialog = false

    get presets(): GuiPresetsStatePreset[] {
        return this.$store.getters['gui/presets/getPresets'] ?? []
    }

    get cooldownGcode(): string {
        return this.$store.getters['gui/presets/getCooldownGcode']
    }

    get confirmOnCoolDown(): boolean {
        return this.$store.state.gui.uiSettings.confirmOnCoolDown
    }

    get menuItems(): SsMenuItem[] {
        return [
            ...this.presets.map((preset) => ({
                label: preset.name,
                icon: Flame,
                action: () => this.preheat(preset),
            })),
            { divider: true },
            {
                label: this.$t('Panels.TemperaturePanel.Cooldown').toString(),
                icon: Snowflake,
                action: this.btnCoolDown,
            },
        ]
    }

    send(gcode: string): void {
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }

    preheat(preset: GuiPresetsStatePreset): void {
        for (const [name, attributes] of Object.entries(preset.values)) {
            if (!attributes.bool) continue

            const splits = name.split(' ')
            const printerObject = splits[0]
            const printerObjectName = splits[1] ?? splits[0]

            let command = 'SET_HEATER_TEMPERATURE'
            let commandAttribute = 'HEATER'
            if (printerObject === 'temperature_fan') {
                command = 'SET_TEMPERATURE_FAN_TARGET'
                commandAttribute = 'TEMPERATURE_FAN'
            }

            this.send(`${command} ${commandAttribute}=${printerObjectName} TARGET=${attributes.value}`)
        }

        if (preset.gcode !== '') setTimeout(() => this.send(preset.gcode), 100)
    }

    btnCoolDown(): void {
        if (this.confirmOnCoolDown) {
            this.showCoolDownDialog = true
            return
        }
        this.cooldown()
    }

    cooldown(): void {
        this.send(this.cooldownGcode)
    }
}
</script>

<style scoped>
.tpp {
    display: flex;
    align-items: center;
}
.tpp__cool,
.tpp__cool :deep(.ss-icon) {
    color: var(--ss-accent-text);
}
</style>
