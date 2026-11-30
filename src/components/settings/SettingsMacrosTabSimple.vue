<template>
    <div class="set-body">
        <settings-search-field
            v-model="searchMacros"
            :title="$t('Settings.MacrosTab.Macros')"
            :placeholder="$t('Settings.MacrosTab.Search')" />
        <template v-if="macros.length">
            <template v-for="(macro, index) in macros">
                <div v-if="index" :key="index + '_divider'" class="set-sep" />
                <settings-row
                    :key="index"
                    :title="macro.name"
                    :sub-title="macro.description"
                    :dynamic-slot-width="true">
                    <ss-toggle :value="getMacroStatus(macro.name)" @change="changeMacroStatus(macro.name)" />
                </settings-row>
            </template>
        </template>
        <p v-else class="set-empty">{{ $t('Settings.MacrosTab.NOMacros') }}</p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '../mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SettingsSearchField from '@/components/settings/SettingsSearchField.vue'
import { Search, X } from 'lucide'

import { PrinterStateMacro } from '@/store/printer/types'

@Component({
    components: { SettingsSearchField, SettingsRow },
})
export default class SettingsMacrosTabSimple extends Mixins(BaseMixin) {
    icons = { Search, X }

    private searchMacros: string | null = null

    get macros() {
        const search = (this.searchMacros ?? '').toLowerCase()
        const macros = this.$store.getters['printer/getMacros'] ?? []

        return macros.filter((macro: PrinterStateMacro) => {
            return macro.name.toLowerCase().includes(search) || macro.description?.toLowerCase().includes(search)
        })
    }

    get hiddenMacros() {
        return this.$store.state.gui.macros.hiddenMacros ?? []
    }

    getMacroStatus(name: string) {
        return !this.hiddenMacros.includes(name.toUpperCase())
    }

    changeMacroStatus(name: string) {
        const hiddenMacros = [...this.hiddenMacros]

        if (this.hiddenMacros.includes(name.toUpperCase()))
            hiddenMacros.splice(hiddenMacros.indexOf(name.toUpperCase()), 1)
        else hiddenMacros.push(name.toUpperCase())

        this.$store.dispatch('gui/macros/saveSetting', { name: 'hiddenMacros', value: hiddenMacros })
    }
}
</script>
