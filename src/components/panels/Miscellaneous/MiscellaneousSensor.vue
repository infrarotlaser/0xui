<template>
    <div class="frow">
        <span class="frow__icon"><ss-icon :icon="unitToSymbol(unit)" :size="16" /></span>
        <span class="frow__name">{{ convertName(name) }}</span>
        <span class="frow__value">{{ output }}</span>
    </div>
</template>

<script lang="ts">
/** A Klipper sensor without its own panel, e.g. a load cell (Mainsail MiscellaneousSensor). */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { convertName, unitToSymbol } from '@/plugins/helpers'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsIcon } })
export default class MiscellaneousSensor extends Mixins(BaseMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string
    @Prop({ type: Number, required: true }) declare readonly value: number
    @Prop({ type: String, required: false }) declare readonly unit: string

    convertName = convertName
    unitToSymbol = unitToSymbol

    /** Upstream returned the raw value (NaN) when there was no unit; "--" either way here. */
    get output(): string {
        const value = this.value === null || isNaN(this.value) ? '--' : String(this.value)
        if (this.unit === null || this.unit === undefined || this.unit === '') return value
        return `${value} ${this.unit}`
    }
}
</script>

<style scoped src="@/components/panels/Miscellaneous/rows.css"></style>
