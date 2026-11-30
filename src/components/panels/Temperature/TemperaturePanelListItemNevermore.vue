<template>
    <div class="trow ti" role="row">
        <button
            type="button"
            class="trow__icon ti__icon"
            :style="{ color: iconColor }"
            :aria-label="$t('Panels.TemperaturePanel.Settings') + ': ' + formatName"
            @click="showEditDialog = true">
            <ss-icon :icon="icons.Fan" :size="18" :class="{ 'icon-rotate': spinning }" />
        </button>
        <span class="ti__name" role="cell">
            <button type="button" class="ti__namebtn" @click="showEditDialog = true">{{ formatName }}</button>
            <small v-if="rpm !== null" class="ti__sub" :data-alert="rpmAlert ? '' : null">{{ rpm }} RPM</small>
        </span>
        <span class="trow__wide tn__values" role="cell">
            <temperature-panel-list-item-nevermore-value
                :printer-object="printerObject"
                :object-name="objectName"
                :small="false"
                key-name="gas" />
            <temperature-panel-list-item-nevermore-value
                v-for="keyName in nevermoreValues"
                :key="keyName"
                :printer-object="printerObject"
                :object-name="objectName"
                :key-name="keyName" />
        </span>
        <temperature-panel-list-item-edit
            v-model="showEditDialog"
            :object-name="objectName"
            :name="name"
            :format-name="formatName"
            additional-sensor-name="nevermore"
            :icon="icons.Fan"
            :color="color" />
    </div>
</template>

<script lang="ts">
/**
 * A Nevermore filter (Mainsail TemperaturePanelListItemNevermore): fan icon
 * spinning while it runs, RPM, and intake > exhaust readings of gas,
 * temperature, pressure and humidity. Click opens its chart settings.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Fan } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { convertName } from '@/plugins/helpers'
import { opacityHeaterActive, opacityHeaterInactive } from '@/store/variables'
import TemperaturePanelListItemEdit from '@/components/panels/Temperature/TemperaturePanelListItemEdit.vue'
import TemperaturePanelListItemNevermoreValue from '@/components/panels/Temperature/TemperaturePanelListItemNevermoreValue.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsIcon, TemperaturePanelListItemEdit, TemperaturePanelListItemNevermoreValue } })
export default class TemperaturePanelListItemNevermore extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly objectName: string

    icons = { Fan }
    showEditDialog = false
    nevermoreValues = ['temperature', 'pressure', 'humidity']

    get printerObject(): Record<string, number> {
        return this.$store.state.printer[this.objectName] ?? {}
    }

    get name(): string {
        const splits = this.objectName.split(' ')
        return splits.length === 1 ? splits[0] : splits[1]
    }

    get formatName(): string {
        return convertName(this.name)
    }

    get color(): string {
        return this.$store.state.gui?.view?.tempchart?.datasetSettings?.[this.objectName]?.color ?? '#ffffff'
    }

    get state(): number | null {
        return this.printerObject.speed ?? null
    }

    get iconColor(): string {
        if (this.state === null || this.state > 0) return `${this.color}${opacityHeaterActive}`
        return `${this.color}${opacityHeaterInactive}`
    }

    get spinning(): boolean {
        const disableFanAnimation = this.$store.state.gui?.uiSettings.disableFanAnimation ?? false
        return !disableFanAnimation && (this.state ?? 0) > 0
    }

    get rpm(): number | null {
        const rpm = this.printerObject.rpm ?? null
        return rpm === null ? null : parseInt(String(rpm))
    }

    get rpmAlert(): boolean {
        return this.rpm === 0 && (this.printerObject.speed ?? 0) > 0
    }
}
</script>

<style scoped src="@/components/panels/Temperature/trow.css"></style>
<style scoped src="@/components/panels/Temperature/titem.css"></style>
<style scoped>
.tn__values {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 2px 12px;
    color: var(--ss-text-strong);
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
}
</style>
