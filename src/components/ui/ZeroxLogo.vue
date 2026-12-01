<template>
    <svg
        xmlns="http://www.w3.org/2000/svg"
        :viewBox="viewBox"
        class="zerox-logo"
        :role="title ? 'img' : null"
        :aria-label="title || null"
        :aria-hidden="title ? null : 'true'">
        <path :d="zero" fill="none" :style="{ stroke: zeroColor }" :stroke-width="zeroStroke" stroke-linecap="round" />
        <path :d="x" :fill="xColor" />
    </svg>
</template>

<script lang="ts">
/**
 * The 0xUI mark: the 0 as print layers in the text color, the x in the logo
 * color setting (Settings > UI-Settings > Logo; stageshow blue by default).
 * Replaces MainsailLogo with the same `color` prop.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import { defaultLogoColor } from '@/store/variables'
import { LOGO_VIEWBOX, LOGO_X_PATH, LOGO_ZERO_PATH, LOGO_ZERO_STROKE } from '@/components/ui/zeroxLogo'

@Component
export default class ZeroxLogo extends Vue {
    /** The x's color; empty uses the default logo color. */
    @Prop({ type: String, default: '' }) declare readonly color: string
    /** The 0's color. */
    @Prop({ type: String, default: 'var(--ss-text-strong, #ededef)' }) declare readonly zeroColor: string
    /** Accessible name; without it the mark is decorative. */
    @Prop({ type: String, default: '' }) declare readonly title: string

    viewBox = LOGO_VIEWBOX
    zero = LOGO_ZERO_PATH
    zeroStroke = LOGO_ZERO_STROKE
    x = LOGO_X_PATH

    get xColor(): string {
        return this.color || defaultLogoColor
    }
}
</script>

<style scoped>
.zerox-logo {
    display: block;
}
</style>
