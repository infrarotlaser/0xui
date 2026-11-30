<template>
    <svg class="ss-spinner" :width="size" :height="size" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity="0.25" stroke-width="2.5" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
    </svg>
</template>

<script lang="ts">
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'

@Component
export default class SsSpinner extends Vue {
    @Prop({ type: Number, default: 16 }) declare readonly size: number
}
</script>

<style scoped>
.ss-spinner {
    display: block;
    flex: none;
    animation: ss-spin 0.8s linear infinite;
}
@keyframes ss-spin {
    to {
        transform: rotate(360deg);
    }
}
</style>
