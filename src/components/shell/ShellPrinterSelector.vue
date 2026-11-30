<template>
    <ss-menu :items="items" :label="$t('Ss.Shell.SwitchPrinter')" align="start" :width="260">
        <template #activator="{ on, attrs, open }">
            <ss-button
                icon-only
                size="sm"
                variant="ghost"
                :icon="icons.ChevronsUpDown"
                :label="$t('Ss.Shell.SwitchPrinter')"
                :active="open"
                v-bind="attrs"
                v-on="on" />
        </template>
    </ss-menu>
</template>

<script lang="ts">
/** Switches between farm printers, like Mainsail's PrinterSelector: only connected printers can be chosen. */
import { Component, Mixins } from 'vue-property-decorator'
import { ChevronsUpDown } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsButton from '@/components/ss/SsButton.vue'
import { FarmPrinterState } from '@/store/farm/printer/types'

@Component({ components: { SsMenu, SsButton } })
export default class ShellPrinterSelector extends Mixins(BaseMixin) {
    icons = { ChevronsUpDown }

    get printers(): FarmPrinterState[] {
        return this.$store.getters['farm/getPrinters'] ?? []
    }

    get items(): SsMenuItem[] {
        return this.printers.map((printer) => ({
            label: this.$store.getters[`farm/${printer._namespace}/getPrinterName`],
            hint: this.$store.getters[`farm/${printer._namespace}/getStatus`],
            disabled: !printer.socket.isConnected,
            action: () => this.changePrinter(printer),
        }))
    }

    changePrinter(printer: FarmPrinterState): void {
        if (!printer.socket.isConnected) return
        this.$store.dispatch('changePrinter', { printer: printer._namespace })
    }
}
</script>
