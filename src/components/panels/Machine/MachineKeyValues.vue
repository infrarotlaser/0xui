<template>
    <dl class="mkv">
        <template v-for="(value, key) in values">
            <dt :key="`k-${key}`">{{ key }}</dt>
            <dd :key="`v-${key}`">{{ value }}</dd>
        </template>
    </dl>
</template>

<script lang="ts">
/**
 * A two-column key/value list (MCU constants and stats, host system info),
 * used in the Machine page's detail dialogs.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'

@Component
export default class MachineKeyValues extends Vue {
    @Prop({ type: Object, default: () => ({}) }) declare readonly values: Record<string, unknown>
}
</script>

<style scoped>
.mkv {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    margin: 0;
    font: 12.5px var(--ss-font);
}
.mkv dt,
.mkv dd {
    margin: 0;
    padding: 7px 0;
    border-bottom: 1px solid var(--ss-line-faint);
}
.mkv dt {
    min-width: 0;
    overflow-wrap: anywhere;
    color: var(--ss-text);
}
.mkv dd {
    padding-left: 16px;
    color: var(--ss-text-strong);
    font-family: var(--ss-mono);
    font-size: 12px;
    text-align: right;
    overflow-wrap: anywhere;
}
</style>
