<template>
    <div class="ssl">
        <ss-slider
            :value="local"
            :min="min"
            :max="max"
            :step="step"
            :label="label"
            class="ssl__track"
            @input="local = $event"
            @change="$emit('change', $event)" />
        <span class="ssl__value">
            <slot :value="local">{{ local }}</slot>
        </span>
    </div>
</template>

<script lang="ts">
/**
 * A settings slider that saves on release (like Vuetify's `v-model.lazy`
 * slider): the label follows while dragging, `change` fires once at the end.
 * The default slot formats the shown value.
 */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'
import SsSlider from '@/components/ss/SsSlider.vue'

@Component({ components: { SsSlider } })
export default class SettingsSlider extends Vue {
    @Prop({ type: Number, required: true }) declare readonly value: number
    @Prop({ type: Number, default: 0 }) declare readonly min: number
    @Prop({ type: Number, default: 100 }) declare readonly max: number
    @Prop({ type: Number, default: 1 }) declare readonly step: number
    @Prop({ type: String, default: null }) declare readonly label: string | null

    local = 0

    @Watch('value', { immediate: true })
    onValue(newVal: number): void {
        this.local = newVal
    }
}
</script>

<style scoped>
.ssl {
    display: flex;
    flex: 1 1 220px;
    align-items: center;
    gap: 12px;
    min-width: 0;
}
.ssl__track {
    flex: 1;
    min-width: 0;
}
.ssl__value {
    flex: none;
    min-width: 7ch;
    color: var(--ss-text-strong);
    font: 600 12.5px var(--ss-font);
    font-variant-numeric: tabular-nums;
    text-align: right;
}
</style>
