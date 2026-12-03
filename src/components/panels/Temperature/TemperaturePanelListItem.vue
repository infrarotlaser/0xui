<template>
    <div v-longpress:600="openContextMenu" class="trow ti" role="row" @contextmenu.prevent="openContextMenu($event)">
        <button
            type="button"
            class="trow__icon ti__icon"
            :aria-label="$t('Panels.TemperaturePanel.Settings') + ': ' + formatName"
            @click="openEditDialog">
            <span class="ti__dot" :style="{ background: color, opacity: iconActive ? 1 : 0.45 }" />
        </button>
        <span class="ti__name" role="cell">
            <span class="ti__line">
                <button type="button" class="ti__namebtn" @click="openEditDialog">{{ formatName }}</button>
                <temperature-panel-heater-health v-if="isHeater" :object-name="objectName" :format-name="formatName" />
            </span>
            <small v-if="rpm !== null" class="ti__sub" :data-alert="rpmAlert ? '' : null">{{ rpm }} RPM</small>
            <temperature-panel-list-item-additional-sensor
                v-if="additionalSensorName"
                :object-name="objectName"
                :additional-object-name="additionalSensorName" />
        </span>
        <span class="trow__num ti__cur" role="cell">
            <ss-tooltip :disabled="measured_min_temp === null && measured_max_temp === null">
                <template #activator="{ on, attrs }">
                    <span class="ti__curval" v-bind="attrs" v-on="on">
                        <ss-roll :value="temperature !== null ? temperature.toFixed(1) : '--'" />
                        <span class="ti__unit">°C</span>
                    </span>
                </template>
                {{ $t('Panels.TemperaturePanel.Max') }}: {{ measured_max_temp }}°C
                <br />
                {{ $t('Panels.TemperaturePanel.Min') }}: {{ measured_min_temp }}°C
            </ss-tooltip>
        </span>
        <span class="ti__target" role="cell">
            <temperature-input
                v-if="command !== null"
                :name="name"
                :target="target"
                :presets="presets"
                :min_temp="min_temp"
                :max_temp="max_temp"
                :command="command"
                :input-digits="inputDigits"
                :attribute-name="commandAttributeName"
                :label="formatName" />
        </span>
        <span class="trow__state ti__state" role="cell">
            <ss-tooltip v-if="state !== null" :text="`${$t('Panels.TemperaturePanel.Avg')}: ${avgState} %`">
                <template #activator="{ on, attrs }">
                    <span tabindex="0" v-bind="attrs" v-on="on"><ss-roll :value="formatState" /></span>
                </template>
            </ss-tooltip>
        </span>

        <temperature-panel-list-item-edit
            v-model="showEditDialog"
            :object-name="objectName"
            :name="name"
            :format-name="formatName"
            :additional-sensor-name="additionalSensorName"
            :icon="icon"
            :color="color" />
        <ss-menu v-model="showContextMenu" :items="menuItems" :position="contextMenuPos" :label="formatName" />
    </div>
</template>

<script lang="ts">
/**
 * One heater, temperature fan, sensor or monitor (Mainsail
 * TemperaturePanelListItem): icon in its chart color (dim while the heater
 * is off, spinning for running fans), name with RPM and additional sensor
 * lines, power/speed with the 1-minute average, current temperature with
 * measured min/max, and the target field. Click the icon or name for the
 * chart settings; right-click or long-press for turn off / PID calibration /
 * settings. Heaters show a health badge when they do not hold their target.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Settings, SlidersHorizontal, Snowflake } from 'lucide'
import type { LongpressEvent } from '@/directives/longpress'
import BaseMixin from '@/components/mixins/base'
import { convertName } from '@/plugins/helpers'
import { additionalSensors, opacityHeaterActive, opacityHeaterInactive } from '@/store/variables'
import { CLOSE_CONTEXT_MENU, EventBus } from '@/plugins/eventBus'
import { GuiPresetsHeaterPreset } from '@/store/gui/presets/types'
import TemperatureInput from '@/components/inputs/TemperatureInput.vue'
import TemperaturePanelListItemAdditionalSensor from '@/components/panels/Temperature/TemperaturePanelListItemAdditionalSensor.vue'
import TemperaturePanelListItemEdit from '@/components/panels/Temperature/TemperaturePanelListItemEdit.vue'
import TemperaturePanelHeaterHealth from '@/components/panels/Temperature/TemperaturePanelHeaterHealth.vue'
import { openPidCalibration } from '@/components/panels/Temperature/pidCalibration'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsRoll from '@/components/ss/SsRoll.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'
import { temperatureIcon } from '@/components/panels/Temperature/temperatureHelpers'

interface HeaterObject {
    temperature?: number | null
    target?: number | null
    power?: number
    speed?: number
    rpm?: number | string | null
    can_extrude?: boolean
    measured_min_temp?: number
    measured_max_temp?: number
}

interface HeaterSettings {
    min_temp?: number | string
    max_temp?: number | string
}

@Component({
    components: {
        SsIcon,
        SsMenu,
        SsRoll,
        SsTooltip,
        TemperatureInput,
        TemperaturePanelHeaterHealth,
        TemperaturePanelListItemAdditionalSensor,
        TemperaturePanelListItemEdit,
    },
})
export default class TemperaturePanelListItem extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly objectName: string
    @Prop({ type: Number, default: 3 }) declare readonly inputDigits: number

    showEditDialog = false
    showContextMenu = false
    contextMenuPos = { x: 0, y: 0 }

    get printerObject(): HeaterObject {
        if (!(this.objectName in this.$store.state.printer)) return {}
        return this.$store.state.printer[this.objectName]
    }

    get printerObjectSettings(): HeaterSettings {
        // Klipper only uses lowercase names in configfile.settings
        return this.$store.state.printer?.configfile?.settings?.[this.objectName.toLowerCase()] ?? {}
    }

    get name(): string {
        const splits = this.objectName.split(' ')
        return splits.length === 1 ? this.objectName : splits[1]
    }

    get formatName(): string {
        return convertName(this.name)
    }

    get icon(): SsIconSource {
        return temperatureIcon(this.objectName, this.printerObject.can_extrude ?? false)
    }

    get color(): string {
        return this.$store.getters['printer/tempHistory/getDatasetColor'](this.objectName) ?? '#FFFFFF'
    }

    /** The bed counts as "on" once it is warm, like upstream's radiator icon. */
    get iconActive(): boolean {
        if (this.objectName === 'heater_bed') {
            const t = this.temperature
            return (t !== null && t > 50) || (!!this.target && !!t && t > this.target - 5) || (this.target ?? 0) > 0
        }
        return this.target === null || this.target > 0
    }

    get iconColor(): string {
        return `${this.color}${this.iconActive ? opacityHeaterActive : opacityHeaterInactive}`
    }

    get isFan(): boolean {
        return this.objectName.startsWith('temperature_fan')
    }

    get spinning(): boolean {
        const disableFanAnimation = this.$store.state.gui?.uiSettings.disableFanAnimation ?? false
        return this.isFan && !disableFanAnimation && (this.state ?? 0) > 0
    }

    get state(): number | null {
        return this.printerObject.power ?? this.printerObject.speed ?? null
    }

    get formatState(): string | null {
        if (this.state === null) return null
        if (this.target === 0 && this.state === 0) return this.$t('Ss.Off').toString()
        return `${Math.round(this.state * 100)} %`
    }

    /** History keys use the full object name; upstream passed the short name (0 % for "heater_generic x"). */
    get avgState(): number | null {
        if ('power' in this.printerObject)
            return Math.round(this.$store.getters['printer/tempHistory/getAvgPower'](this.objectName) ?? 0)
        if ('speed' in this.printerObject)
            return Math.round(this.$store.getters['printer/tempHistory/getAvgSpeed'](this.objectName) ?? 0)
        return null
    }

    get temperature(): number | null {
        return this.printerObject?.temperature ?? null
    }

    get min_temp(): number {
        return parseInt(String(this.printerObjectSettings.min_temp ?? 0))
    }

    get max_temp(): number {
        return parseInt(String(this.printerObjectSettings.max_temp ?? 0))
    }

    get measured_min_temp(): string | null {
        return this.printerObject?.measured_min_temp?.toFixed(1) ?? null
    }

    get measured_max_temp(): string | null {
        return this.printerObject?.measured_max_temp?.toFixed(1) ?? null
    }

    get target(): number | null {
        return this.printerObject?.target ?? null
    }

    get additionalSensorName(): string | null {
        if (this.objectName === 'z_thermal_adjust') return 'z_thermal_adjust'

        const sensorName = additionalSensors.find((sensor) => `${sensor} ${this.name}` in this.$store.state.printer)
        return sensorName ? `${sensorName} ${this.name}` : null
    }

    get rpm(): number | null {
        const rpm = this.printerObject.rpm ?? null
        return rpm === null ? null : parseInt(String(rpm))
    }

    get rpmAlert(): boolean {
        return this.rpm === 0 && (this.printerObject.speed ?? 0) > 0
    }

    get presets(): GuiPresetsHeaterPreset[] {
        return this.$store.getters['gui/presets/getPresetsFromHeater']({ name: this.objectName }) ?? []
    }

    get command(): string | null {
        if (this.objectName.startsWith('temperature_fan')) return 'SET_TEMPERATURE_FAN_TARGET'
        if (this.objectName.startsWith('extruder') || this.objectName.startsWith('heater_'))
            return 'SET_HEATER_TEMPERATURE'
        return null
    }

    get commandAttributeName(): string {
        if (this.command === 'SET_HEATER_TEMPERATURE') return 'HEATER'
        if (this.command === 'SET_TEMPERATURE_FAN_TARGET') return 'TEMPERATURE_FAN'
        return ''
    }

    get isHeater(): boolean {
        return (this.$store.state.printer.heaters?.available_heaters ?? []).includes(this.objectName)
    }

    get menuItems(): SsMenuItem[] {
        const items: SsMenuItem[] = []
        if (this.isHeater)
            items.push({
                label: this.$t('Panels.TemperaturePanel.TurnHeaterOff').toString(),
                icon: Snowflake,
                disabled: !((this.target ?? 0) > 0),
                action: this.turnOffHeater,
            })
        if (this.isHeater)
            items.push({
                label: this.$t('Ss.HeaterHealth.CalibratePid').toString(),
                icon: SlidersHorizontal,
                action: this.openPidCalibration,
            })
        items.push({
            label: this.$t('Panels.TemperaturePanel.Settings').toString(),
            icon: Settings,
            action: this.openEditDialog,
        })
        return items
    }

    mounted(): void {
        EventBus.$on(CLOSE_CONTEXT_MENU, this.closeContextMenu)
    }

    beforeDestroy(): void {
        EventBus.$off(CLOSE_CONTEXT_MENU, this.closeContextMenu)
    }

    openContextMenu(event: MouseEvent | LongpressEvent): void {
        event?.preventDefault?.()
        EventBus.$emit(CLOSE_CONTEXT_MENU)
        let x = event?.clientX || event?.pageX || 0
        let y = event?.clientY || event?.pageY || 0
        if (!x && !y) {
            const r = (this.$el as HTMLElement).getBoundingClientRect()
            x = r.left + 24
            y = r.bottom
        }
        this.contextMenuPos = { x, y }
        this.showContextMenu = true
    }

    closeContextMenu(): void {
        this.showContextMenu = false
    }

    openEditDialog(): void {
        this.closeContextMenu()
        this.showEditDialog = true
    }

    openPidCalibration(): void {
        this.closeContextMenu()
        openPidCalibration(this.objectName)
    }

    turnOffHeater(): void {
        const gcode = `SET_HEATER_TEMPERATURE HEATER=${this.name} TARGET=0`
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode })
    }
}
</script>

<style scoped src="@/components/panels/Temperature/trow.css"></style>
<style scoped src="@/components/panels/Temperature/titem.css"></style>
