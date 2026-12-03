<template>
    <ss-popover v-model="open" align="end" :width="300" :label="$t('Ss.Glance.Settings')">
        <template #activator="{ on, attrs }">
            <ss-button
                icon-only
                variant="ghost"
                :icon="icons.Moon"
                :label="$t('Ss.Glance.Settings')"
                :active="open"
                v-bind="attrs"
                v-on="on" />
        </template>
        <div class="g-set">
            <div class="g-set__row">
                <span>{{ $t('Ss.Glance.DimAtNight') }}</span>
                <ss-toggle
                    :value="settings.night"
                    :label="$t('Ss.Glance.DimAtNight')"
                    @input="save('dimNight', $event)" />
            </div>
            <div class="g-set__hours">
                <ss-number-field
                    name="dimFrom"
                    :label="$t('Ss.Glance.DimFrom')"
                    :value="settings.from"
                    :min="0"
                    :max="23"
                    :step="1"
                    :dec="0"
                    unit="h"
                    :disabled="!settings.night"
                    @submit="submit" />
                <ss-number-field
                    name="dimTo"
                    :label="$t('Ss.Glance.DimTo')"
                    :value="settings.to"
                    :min="0"
                    :max="23"
                    :step="1"
                    :dec="0"
                    unit="h"
                    :disabled="!settings.night"
                    @submit="submit" />
            </div>
            <ss-number-field
                name="dimIdleMinutes"
                :label="$t('Ss.Glance.DimIdle')"
                :value="settings.idleMinutes"
                :min="0"
                :max="240"
                :step="1"
                :dec="0"
                unit="min"
                @submit="submit" />
            <p class="g-set__note">{{ $t('Ss.Glance.DimNote') }}</p>
        </div>
    </ss-popover>
</template>

<script lang="ts">
/**
 * Night dimming settings of the glance view, saved in the printer's database
 * (gui `glance.*`) like the other interface settings.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import { Moon } from 'lucide'
import SsButton from '@/components/ss/SsButton.vue'
import SsNumberField from '@/components/ss/SsNumberField.vue'
import SsPopover from '@/components/ss/SsPopover.vue'
import SsToggle from '@/components/ss/SsToggle.vue'
import { GlanceDimSettings } from '@/components/glance/glance'

@Component({ components: { SsButton, SsNumberField, SsPopover, SsToggle } })
export default class GlanceSettings extends Vue {
    @Prop({ type: Object, required: true }) declare readonly settings: GlanceDimSettings

    icons = { Moon }
    open = false

    submit(payload: { name: string; value: number }): void {
        this.save(payload.name, payload.value)
    }

    save(name: string, value: number | boolean): void {
        this.$store.dispatch('gui/saveSetting', { name: `glance.${name}`, value })
    }
}
</script>

<style scoped>
.g-set {
    display: grid;
    gap: 14px;
    padding: 14px;
}
.g-set__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    color: var(--ss-text-strong);
    font-size: 13px;
}
.g-set__hours {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
}
.g-set__note {
    margin: 0;
    color: var(--ss-text);
    font-size: 12px;
    line-height: 1.45;
}
</style>
