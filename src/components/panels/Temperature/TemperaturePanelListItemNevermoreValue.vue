<template>
    <ss-tooltip v-if="isVisible" :disabled="disableTooltip">
        <template #activator="{ on, attrs }">
            <span class="tnv" :data-small="small ? '' : null" tabindex="0" v-bind="attrs" v-on="on">
                <ss-roll :value="formatValue" />
            </span>
        </template>
        {{ $t('Panels.TemperaturePanel.Max') }}: {{ formatValue_max }}
        <br />
        {{ $t('Panels.TemperaturePanel.Min') }}: {{ formatValue_min }}
    </ss-tooltip>
</template>

<script lang="ts">
/**
 * One Nevermore reading as "intake > exhaust" with min/max in the tooltip
 * (Mainsail TemperaturePanelListItemNevermoreValue).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SsRoll from '@/components/ss/SsRoll.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'

@Component({ components: { SsRoll, SsTooltip } })
export default class TemperaturePanelListItemNevermoreValue extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly printerObject: { [key: string]: number }
    @Prop({ type: String, required: true }) declare readonly objectName: string
    @Prop({ type: String, required: true }) declare readonly keyName: string
    @Prop({ type: Boolean, required: false, default: true }) declare readonly small: boolean

    get intake_value(): number | null {
        return this.printerObject[`intake_${this.keyName}`] ?? null
    }

    get intake_value_min(): number | null {
        return this.printerObject[`intake_${this.keyName}_min`] ?? null
    }

    get intake_value_max(): number | null {
        return this.printerObject[`intake_${this.keyName}_max`] ?? null
    }

    get exhaust_value(): number | null {
        return this.printerObject[`exhaust_${this.keyName}`] ?? null
    }

    get exhaust_value_min(): number | null {
        return this.printerObject[`exhaust_${this.keyName}_min`] ?? null
    }

    get exhaust_value_max(): number | null {
        return this.printerObject[`exhaust_${this.keyName}_max`] ?? null
    }

    get unit(): string | null {
        if (this.keyName === 'temperature') return '°C'
        if (this.keyName === 'pressure') return 'hPa'
        if (this.keyName === 'humidity') return '%'
        return null
    }

    get digits(): number {
        return ['gas', 'pressure'].includes(this.keyName) ? 0 : 1
    }

    get formatValue(): string {
        return this.getFormatedValue(this.intake_value, this.exhaust_value)
    }

    get formatValue_min(): string {
        return this.getFormatedValue(this.intake_value_min, this.exhaust_value_min)
    }

    get formatValue_max(): string {
        return this.getFormatedValue(this.intake_value_max, this.exhaust_value_max)
    }

    get disableTooltip(): boolean {
        return (
            this.intake_value_min === null ||
            this.exhaust_value_min === null ||
            this.intake_value_max === null ||
            this.exhaust_value_max === null
        )
    }

    get guiSetting(): boolean {
        return this.$store.getters['gui/getDatasetAdditionalSensorValue']({
            name: this.objectName,
            sensor: this.keyName,
        })
    }

    get isVisible(): boolean {
        if (this.intake_value === null && this.exhaust_value === null) return false
        return this.guiSetting
    }

    getFormatedValue(intake: number | null, exhaust: number | null): string {
        const intakeText = intake === null ? '--' : intake.toFixed(this.digits)
        const exhaustText = exhaust === null ? '--' : exhaust.toFixed(this.digits)

        if (this.unit === null) return `${intakeText} > ${exhaustText}`
        return `${intakeText} ${this.unit} > ${exhaustText} ${this.unit}`
    }
}
</script>

<style scoped>
.tnv {
    cursor: default;
    font-size: 12.5px;
}
.tnv[data-small] {
    color: var(--ss-text);
    font-size: 11px;
}
</style>
