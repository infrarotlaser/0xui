<template>
    <div
        class="tl"
        role="table"
        :aria-label="$t('Panels.TemperaturePanel.Headline')"
        :style="{ '--trow-target': targetWidth }">
        <div class="tl__head trow" role="row">
            <span class="trow__icon" aria-hidden="true" />
            <span role="columnheader">{{ $t('Panels.TemperaturePanel.Name') }}</span>
            <span class="trow__state" role="columnheader">{{ $t('Panels.TemperaturePanel.State') }}</span>
            <span class="trow__num" role="columnheader">{{ $t('Panels.TemperaturePanel.Current') }}</span>
            <span class="trow__num trow__num--pad" role="columnheader">{{ $t('Panels.TemperaturePanel.Target') }}</span>
        </div>
        <temperature-panel-list-item
            v-for="objectName in heaterObjects"
            :key="objectName"
            :object-name="objectName"
            :input-digits="inputFieldDigits" />
        <temperature-panel-list-item-nevermore
            v-for="objectName in nevermoreObjects"
            :key="objectName"
            :object-name="objectName" />
        <temperature-panel-list-item
            v-for="objectName in temperature_sensors"
            :key="objectName"
            :object-name="objectName" />
        <template v-if="!hideMonitors">
            <temperature-panel-list-item v-for="objectName in monitors" :key="objectName" :object-name="objectName" />
        </template>
    </div>
</template>

<script lang="ts">
/**
 * The temperature rows (Mainsail TemperaturePanelList): heaters and
 * temperature fans first, then nevermores, sensors (without MCU/host ones
 * when hidden) and monitors (unless hidden); names starting with "_" are
 * skipped, each group sorted by short name. The state column hides on
 * narrow cards (Mainsail's 395 px "mobile" breakpoint).
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import TemperaturePanelListItem from '@/components/panels/Temperature/TemperaturePanelListItem.vue'
import TemperaturePanelListItemNevermore from '@/components/panels/Temperature/TemperaturePanelListItemNevermore.vue'
import { shortName, sortObjectName } from '@/components/panels/Temperature/temperatureHelpers'

@Component({ components: { TemperaturePanelListItem, TemperaturePanelListItemNevermore } })
export default class TemperaturePanelList extends Mixins(BaseMixin) {
    get available_heaters(): string[] {
        return this.$store.state.printer?.heaters?.available_heaters ?? []
    }

    get filteredHeaters(): string[] {
        return this.filterNamesAndSort(this.available_heaters)
    }

    get available_sensors(): string[] {
        return this.$store.state.printer?.heaters?.available_sensors ?? []
    }

    get available_monitors(): string[] {
        return this.$store.state.printer?.heaters?.available_monitors ?? []
    }

    get available_nevermores(): string[] {
        return Object.keys(this.$store.state.printer).filter((name) => name.startsWith('nevermore'))
    }

    get monitors(): string[] {
        return [...this.available_monitors].sort(sortObjectName)
    }

    get temperature_fans(): string[] {
        return this.available_sensors
            .filter((name) => name.startsWith('temperature_fan') && !name.startsWith('temperature_fan _'))
            .sort(sortObjectName)
    }

    get hideMcuHostSensors(): boolean {
        return this.$store.state.gui.view.tempchart.hideMcuHostSensors ?? false
    }

    get hideMonitors(): boolean {
        return this.$store.state.gui.view.tempchart.hideMonitors ?? false
    }

    get temperature_sensors(): string[] {
        return this.filterNamesAndSort(this.available_sensors).filter((fullName) => {
            if (this.available_heaters.includes(fullName)) return false
            if (this.temperature_fans.includes(fullName)) return false
            return !(this.hideMcuHostSensors && this.checkMcuHostSensor(fullName))
        })
    }

    get heaterObjects(): string[] {
        return [...this.filteredHeaters, ...this.temperature_fans]
    }

    get nevermoreObjects(): string[] {
        return this.filterNamesAndSort(this.available_nevermores)
    }

    get settings(): Record<string, Record<string, unknown>> {
        return this.$store.state.printer?.configfile?.settings ?? {}
    }

    get maxTemperatureSetting(): number {
        return this.heaterObjects.reduce((maxTemp, heaterObject) => {
            const settingObject = this.settings[heaterObject.toLowerCase()] ?? {}
            return Math.max(maxTemp, Number(settingObject.max_temp ?? 0))
        }, 0)
    }

    get inputFieldDigits(): number {
        return Math.max(3, this.maxTemperatureSetting.toString().length)
    }

    /** Target column: digits + unit + preset arrow, the same for every row so the columns line up. */
    get targetWidth(): string {
        return `${this.inputFieldDigits * 9 + 72}px`
    }

    checkMcuHostSensor(fullName: string): boolean {
        const sensorType = (this.settings[fullName.toLowerCase()] ?? {}).sensor_type ?? ''
        return ['temperature_mcu', 'temperature_host'].includes(String(sensorType))
    }

    filterNamesAndSort(fullNames: string[]): string[] {
        // copy before sorting: these arrays come from the store
        return fullNames.filter((fullName) => !shortName(fullName).startsWith('_')).sort(sortObjectName)
    }
}
</script>

<style scoped src="@/components/panels/Temperature/trow.css"></style>
<style scoped>
.tl {
    container-type: inline-size;
    display: grid;
    font-family: var(--ss-font);
}
.tl__head {
    min-height: 26px;
    border-bottom: 0;
    color: var(--ss-text-faint);
    font-size: 11px;
}
</style>
