<template>
    <div
        class="set-row"
        :class="{
            'set-row--dense': dense,
            'set-row--auto': dynamicSlotWidth,
            'set-row--stack': mobileSecondRow,
        }">
        <div class="set-row__text">
            <ss-spinner v-if="loading" :size="18" class="set-row__lead" />
            <ss-icon v-else-if="icon" :icon="icon" :size="18" class="set-row__lead" />
            <div class="set-row__copy">
                <span class="set-row__title">{{ title }}</span>
                <span v-if="subTitle" class="set-row__sub">{{ subTitle }}</span>
            </div>
        </div>
        <div class="set-row__control">
            <slot />
        </div>
    </div>
</template>

<script lang="ts">
/**
 * One settings row (Mainsail SettingsRow): title and description on the
 * left, the control on the right. Same props: `dynamic-slot-width` lets the
 * control take its natural width, `mobile-second-row` puts the control under
 * the text on narrow dialogs, `dense` tightens it, `icon` / `loading` lead.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { TranslateResult } from 'vue-i18n'
import BaseMixin from '@/components/mixins/base'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsSpinner from '@/components/ss/SsSpinner.vue'

@Component({ components: { SsIcon, SsSpinner } })
export default class SettingsRow extends Mixins(BaseMixin) {
    @Prop({ required: false, default: false }) declare readonly loading: boolean
    @Prop({ type: [Array, String], required: false, default: '' }) declare readonly icon: SsIconSource
    @Prop({ required: true }) declare readonly title: string | TranslateResult
    @Prop({ required: false }) declare readonly subTitle: string | TranslateResult
    @Prop({ required: false, default: false }) declare readonly dynamicSlotWidth: boolean
    @Prop({ required: false, default: false }) declare readonly mobileSecondRow: boolean
    @Prop({ default: false }) declare readonly dense: boolean
}
</script>

<style scoped>
.set-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 8px 20px;
    align-items: center;
    min-height: 60px;
    padding: 10px 0;
    font-family: var(--ss-font);
}
.set-row--auto {
    grid-template-columns: minmax(0, 1fr) auto;
}
.set-row--dense {
    min-height: 44px;
    padding: 4px 0;
}
.set-row__text {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
}
.set-row__lead {
    flex: none;
    color: var(--ss-icon);
}
.set-row__copy {
    display: grid;
    gap: 3px;
    min-width: 0;
}
.set-row__title {
    color: var(--ss-text-strong);
    font-size: 13.5px;
    font-weight: 500;
    line-height: 1.3;
}
.set-row__sub {
    color: var(--ss-text-faint);
    font-size: 12px;
    line-height: 1.4;
}
.set-row__control {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    min-width: 0;
}
.set-row__control > :deep(.set-ctl),
.set-row__control > :deep(.v-input) {
    flex: 1 1 180px;
    max-width: 100%;
}
/* A short number field with its unit (feed rates, sizes) */
.set-row__control > :deep(.set-num) {
    flex: 0 0 140px;
    width: 140px;
}
.set-row__control :deep(.set-unit) {
    padding-right: 8px;
    color: var(--ss-text-faint);
    font-size: 12px;
    white-space: nowrap;
}
@container (max-width: 560px) {
    .set-row--stack {
        grid-template-columns: minmax(0, 1fr);
    }
    .set-row--stack .set-row__control {
        justify-content: flex-start;
    }
}
</style>
