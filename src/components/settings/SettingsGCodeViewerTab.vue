<template>
    <div>
        <div class="set-card">
            <div class="set-body">
                <settings-row :title="$t('Settings.GCodeViewerTab.ShowAxes')">
                    <ss-toggle v-model="showAxes" />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.GCodeViewerTab.BackgroundColor')">
                    <settings-color-field
                        :value="backgroundColor"
                        :label="$t('Settings.GCodeViewerTab.BackgroundColor')"
                        @input="updateColorValue('backgroundColor', $event)" />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.GCodeViewerTab.GridColor')">
                    <settings-color-field
                        :value="gridColor"
                        :label="$t('Settings.GCodeViewerTab.GridColor')"
                        @input="updateColorValue('gridColor', $event)" />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.GCodeViewerTab.ProgressColor')">
                    <settings-color-field
                        :value="progressColor"
                        :label="$t('Settings.GCodeViewerTab.ProgressColor')"
                        @input="updateColorValue('progressColor', $event)" />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.GCodeViewerTab.ExtruderColor')">
                    <div class="gcv__ext">
                        <span v-for="(extruderColor, index) in extruderColors" :key="index" class="gcv__extitem">
                            <span class="gcv__idx">{{ index }}</span>
                            <settings-color-field
                                :value="extruderColors[index]"
                                :label="`${$t('Settings.GCodeViewerTab.ExtruderColor')} ${index}`"
                                @input="colorsUpdated($event, index)" />
                        </span>
                    </div>
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.GCodeViewerTab.MinFeed')">
                    <settings-color-field
                        :value="minFeedColor"
                        :label="$t('Settings.GCodeViewerTab.MinFeed')"
                        @input="updateColorValue('minFeedColor', $event)" />
                    <ss-text-field
                        v-model="minFeed"
                        class="set-num"
                        type="number"
                        :min="1"
                        :error="minFeed > 0 ? '' : $t('Ss.Settings.MinFeedError')"
                        @blur="feedBlur">
                        <template #append><span class="set-unit">mm/s</span></template>
                    </ss-text-field>
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.GCodeViewerTab.MaxFeed')">
                    <settings-color-field
                        :value="maxFeedColor"
                        :label="$t('Settings.GCodeViewerTab.MaxFeed')"
                        @input="updateColorValue('maxFeedColor', $event)" />
                    <ss-text-field
                        v-model="maxFeed"
                        class="set-num"
                        type="number"
                        :min="1"
                        :error="maxFeed > 0 ? '' : $t('Ss.Settings.MinFeedError')"
                        @blur="feedBlur">
                        <template #append><span class="set-unit">mm/s</span></template>
                    </ss-text-field>
                </settings-row>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SettingsColorField from '@/components/settings/SettingsColorField.vue'
import { Debounce } from 'vue-debounce-decorator'
import Vue from 'vue'
import { clearColorObject, ColorPickerValue } from '@/plugins/helpers'

@Component({
    components: { SettingsColorField, SettingsRow },
})
export default class SettingsGCodeViewerTab extends Mixins(BaseMixin) {
    get showAxes(): boolean {
        return this.$store.state.gui.gcodeViewer.showAxes
    }

    set showAxes(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.showAxes', value: newVal })
    }

    get extruderColors(): Array<string> {
        return this.$store.state.gui.gcodeViewer.extruderColors
    }

    @Debounce(500)
    colorsUpdated(value: ColorPickerValue, index: number): void {
        const colors = [...this.extruderColors]
        colors[index] = clearColorObject(value)
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.extruderColors', value: colors })
    }

    get backgroundColor(): string {
        return this.$store.state.gui.gcodeViewer.backgroundColor
    }

    set backgroundColor(newVal: string) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.backgroundColor', value: newVal })
    }

    get gridColor(): string {
        return this.$store.state.gui.gcodeViewer.gridColor
    }

    set gridColor(newVal: string) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.gridColor', value: newVal })
    }

    get progressColor(): string {
        return this.$store.state.gui.gcodeViewer.progressColor
    }

    set progressColor(newVal: string) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.progressColor', value: newVal })
    }

    @Debounce(500)
    updateColorValue(colorElement: string, newVal: ColorPickerValue): void {
        Vue.set(this, colorElement, clearColorObject(newVal))
    }

    get minFeed(): number {
        return this.$store.state.gui.gcodeViewer.minFeed
    }

    set minFeed(newVal: number) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.minFeed', value: newVal })
    }

    get maxFeed(): number {
        return this.$store.state.gui.gcodeViewer.maxFeed
    }

    set maxFeed(newVal: number) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.maxFeed', value: newVal })
    }

    get minFeedColor(): string {
        return this.$store.state.gui.gcodeViewer.minFeedColor
    }

    set minFeedColor(newVal: string) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.minFeedColor', value: newVal })
    }

    get maxFeedColor(): string {
        return this.$store.state.gui.gcodeViewer.maxFeedColor
    }

    set maxFeedColor(newVal: string) {
        this.$store.dispatch('gui/saveSetting', { name: 'gcodeViewer.maxFeedColor', value: newVal })
    }

    feedBlur(): void {
        if (this.minFeed < 1) this.minFeed = 1
        if (this.maxFeed < this.minFeed) this.maxFeed = this.minFeed + 1
    }
}
</script>

<style scoped>
.gcv__ext {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px 14px;
}
.gcv__extitem {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}
.gcv__idx {
    color: var(--ss-text-faint);
    font: 12px var(--ss-mono);
}
</style>
