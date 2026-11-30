<template>
    <div class="farm">
        <farm-printer-panel v-for="(printer, key) in printers" :key="key" :printer="printer" />
    </div>
</template>

<script lang="ts">
/** All printers (Mainsail PageFarm): one card per farm printer, as many columns as fit. */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import FarmPrinterPanel from '@/components/panels/FarmPrinterPanel.vue'
import { FarmPrinterState } from '@/store/farm/printer/types'

@Component({ components: { FarmPrinterPanel } })
export default class PageFarm extends Mixins(BaseMixin) {
    get printers(): FarmPrinterState[] {
        return this.$store.getters['farm/getPrinters']
    }
}
</script>

<style scoped>
.farm {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
    gap: 12px;
    align-items: start;
}
</style>
