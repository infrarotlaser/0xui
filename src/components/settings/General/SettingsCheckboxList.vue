<template>
    <div class="scl">
        <template v-if="selectAll">
            <ss-checkbox :value="allSelected" :indeterminate="someSelected" @input="setSelectAll($event)">
                {{ $t('Settings.GeneralTab.Everything') }}
            </ss-checkbox>
            <div class="scl__sep" />
        </template>
        <ss-checkbox
            v-for="option in options"
            :key="option.value"
            :value="selectedCheckboxes.includes(option.value)"
            @input="toggle(option.value, $event)">
            {{ option.label }}
        </ss-checkbox>
    </div>
</template>

<script lang="ts">
/**
 * The database namespace checklist of backup, restore and reset (Mainsail
 * CheckboxList, kit version): optional "Everything" with a mixed state;
 * emits `update:selectedCheckboxes` with the selected values.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { TranslateResult } from 'vue-i18n'
import BaseMixin from '@/components/mixins/base'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'

@Component({ components: { SsCheckbox } })
export default class SettingsCheckboxList extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly options: { label: string | TranslateResult; value: string }[]
    @Prop({ type: Boolean, required: false, default: false }) declare readonly selectAll: boolean

    selectedCheckboxes: string[] = []

    get allSelected(): boolean {
        return this.options.length > 0 && this.selectedCheckboxes.length === this.options.length
    }

    get someSelected(): boolean {
        return this.selectedCheckboxes.length > 0 && this.selectedCheckboxes.length < this.options.length
    }

    setSelectAll(state: boolean): void {
        this.selectedCheckboxes = state ? this.options.map((o) => o.value) : []
        this.$emit('update:selectedCheckboxes', this.selectedCheckboxes)
    }

    toggle(value: string, state: boolean): void {
        const rest = this.selectedCheckboxes.filter((v) => v !== value)
        this.selectedCheckboxes = state ? [...rest, value] : rest
        this.$emit('update:selectedCheckboxes', this.selectedCheckboxes)
    }
}
</script>

<style scoped>
.scl {
    display: grid;
    gap: 10px;
    padding: 4px 0;
}
.scl__sep {
    height: 1px;
    background: var(--ss-line-faint);
}
</style>
