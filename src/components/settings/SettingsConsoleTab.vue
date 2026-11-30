<style scoped></style>

<template>
    <div>
        <div v-if="!form.bool" class="set-card">
            <div class="set-body">
                <h3 class="set-title">
                    <ss-icon :icon="icons.SquareTerminal" :size="16" />
                    {{ $t('Settings.ConsoleTab.Console') }}
                </h3>
                <settings-row :title="$t('Settings.ConsoleTab.Direction').toString()">
                    <ss-select v-model="consoleDirection" :items="availableDirections" class="set-ctl" />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.ConsoleTab.EntryStyle').toString()">
                    <ss-select v-model="entryStyle" :items="availableEntryStyles" class="set-ctl" />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.ConsoleTab.Height').toString()">
                    <settings-slider
                        :value="consoleHeightTmp"
                        :min="200"
                        :max="900"
                        :step="10"
                        :label="$t('Settings.ConsoleTab.Height')"
                        @change="onConsoleHeight">
                        <template #default="{ value }">{{ value }} px</template>
                    </settings-slider>
                </settings-row>
                <h3 class="set-title">
                    <ss-icon :icon="icons.Funnel" :size="16" />
                    {{ $t('Settings.ConsoleTab.Filters') }}
                </h3>
                <settings-row :title="$t('Settings.ConsoleTab.HideTemperatures').toString()" :dynamic-slot-width="true">
                    <ss-toggle v-model="hideWaitTemperatures" />
                </settings-row>
                <template v-if="moonrakerComponents.includes('timelapse')">
                    <div class="set-sep" />
                    <settings-row
                        :title="$t('Settings.ConsoleTab.HideTimelapse').toString()"
                        :dynamic-slot-width="true">
                        <ss-toggle v-model="hideTimelapse" />
                    </settings-row>
                </template>
                <div class="set-sep" />
                <div v-for="(filter, index) in consoleFilters" :key="index">
                    <div v-if="index" class="set-sep" />
                    <settings-row :title="filter.name">
                        <ss-button
                            size="sm"
                            class="minwidth-0 px-2"
                            :icon="filter.bool ? icons.Funnel : icons.FunnelX"
                            icon-only
                            variant="ghost"
                            :label="$t('Ss.Settings.ToggleFilter')"
                            :active="!!filter.bool"
                            :aria-pressed="String(!!filter.bool)"
                            :class="{ 'set-off': !filter.bool }"
                            @click="toggleFilter(filter)"></ss-button>
                        <ss-button size="sm" class="ml-3" :icon="icons.Pencil" @click="editFilter(filter)">
                            {{ $t('Settings.Edit') }}
                        </ss-button>
                        <ss-button
                            variant="danger"
                            size="sm"
                            class="ml-3 minwidth-0 px-2"
                            :icon="icons.Trash2"
                            icon-only
                            :label="$t('Buttons.Delete')"
                            @click="deleteFilter(filter.id)"></ss-button>
                    </settings-row>
                </div>
            </div>
            <div class="set-actions d-flex justify-end">
                <ss-button variant="primary" @click="createFilter">{{ $t('Settings.ConsoleTab.AddFilter') }}</ss-button>
            </div>
        </div>
        <div v-else class="set-card">
            <v-form v-model="form.valid" @submit.prevent="saveFilter">
                <div class="set-title">
                    {{
                        form.id === null
                            ? $t('Settings.ConsoleTab.CreateHeadline')
                            : $t('Settings.ConsoleTab.EditHeadline')
                    }}
                </div>
                <div class="set-body">
                    <settings-row :title="$t('Settings.ConsoleTab.Name').toString()">
                        <v-text-field
                            v-model="form.name"
                            hide-details="auto"
                            :rules="[rules.required, rules.unique]"
                            dense
                            outlined></v-text-field>
                    </settings-row>
                    <div class="set-sep" />
                    <settings-row :title="$t('Settings.ConsoleTab.Regex').toString()">
                        <v-textarea v-model="form.regex" outlined hide-details="auto"></v-textarea>
                    </settings-row>
                </div>
                <div class="set-actions d-flex justify-end">
                    <ss-button variant="ghost" @click="form.bool = false">{{ $t('Buttons.Cancel') }}</ss-button>
                    <ss-button variant="primary" type="submit">
                        {{
                            form.id === null
                                ? $t('Settings.ConsoleTab.StoreButton')
                                : $t('Settings.ConsoleTab.UpdateButton')
                        }}
                    </ss-button>
                </div>
            </v-form>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import BaseMixin from '../mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SettingsSlider from '@/components/settings/SettingsSlider.vue'
import { Debounce } from 'vue-debounce-decorator'
import { Funnel, FunnelX, Pencil, SquareTerminal, Trash2 } from 'lucide'

import { GuiConsoleStateFilter } from '@/store/gui/console/types'

interface consoleForm {
    bool: boolean
    id: string | null
    valid: boolean
    name: string
    regex: string
}

type ConsoleFilter = Omit<GuiConsoleStateFilter, 'id'> & { id: string }

@Component({
    components: { SettingsRow, SettingsSlider },
})
export default class SettingsConsoleTab extends Mixins(BaseMixin) {
    icons = { Funnel, FunnelX, Pencil, SquareTerminal, Trash2 }

    private form: consoleForm = {
        bool: false,
        valid: false,
        name: '',
        regex: '',
        id: null,
    }

    private rules = {
        required: (value: string) => value !== '' || 'required',
        unique: (value: string) => !this.existsPresetName(value) || 'Name already exists',
    }

    private consoleHeightTmp = 300

    mounted() {
        this.consoleHeightTmp = this.consoleHeight
    }

    get consoleFilters() {
        return (this.$store.getters['gui/console/getConsolefilters'] ?? []) as ConsoleFilter[]
    }

    get availableDirections() {
        return [
            {
                text: this.$t('Settings.ConsoleTab.DirectionTable'),
                value: 'table',
            },
            {
                text: this.$t('Settings.ConsoleTab.DirectionShell'),
                value: 'shell',
            },
        ]
    }

    get consoleDirection() {
        return this.$store.state.gui.console.direction ?? 'table'
    }

    set consoleDirection(newVal) {
        this.$store.dispatch('gui/console/saveSetting', { name: 'direction', value: newVal })
    }

    get availableEntryStyles() {
        return [
            {
                text: this.$t('Settings.ConsoleTab.EntryStyleDefault'),
                value: 'default',
            },
            {
                text: this.$t('Settings.ConsoleTab.EntryStyleCompact'),
                value: 'compact',
            },
        ]
    }

    get entryStyle() {
        return this.$store.state.gui.console.entryStyle ?? 'default'
    }

    set entryStyle(newVal) {
        this.$store.dispatch('gui/console/saveSetting', { name: 'entryStyle', value: newVal })
    }

    get consoleHeight() {
        return this.$store.state.gui.console.height ?? 300
    }

    set consoleHeight(newVal) {
        this.$store.dispatch('gui/console/saveSetting', { name: 'height', value: newVal })
    }

    @Watch('consoleHeight')
    consoleHeightChanged(newVal: number) {
        this.consoleHeightTmp = newVal
    }

    onConsoleHeight(newVal: number): void {
        this.consoleHeightTmp = newVal
        this.updateConsoleHeight(newVal)
    }

    @Debounce(500)
    updateConsoleHeight(newVal: number) {
        this.consoleHeight = newVal
    }

    get hideWaitTemperatures() {
        return this.$store.state.gui.console.hideWaitTemperatures
    }

    set hideWaitTemperatures(newVal) {
        this.$store.dispatch('gui/console/saveSetting', { name: 'hideWaitTemperatures', value: newVal })
    }

    get hideTimelapse() {
        return this.$store.state.gui.console.hideTlCommands
    }

    set hideTimelapse(newVal) {
        this.$store.dispatch('gui/console/saveSetting', { name: 'hideTlCommands', value: newVal })
    }

    existsPresetName(name: string) {
        return this.consoleFilters.some((filter) => filter.name === name && filter.id !== this.form.id)
    }

    clearForm() {
        this.form.bool = false
        this.form.id = null
        this.form.name = ''
        this.form.regex = ''
    }

    toggleFilter(filter: ConsoleFilter) {
        const values = {
            name: filter.name,
            bool: !filter.bool,
            regex: filter.regex,
        }

        this.$store.dispatch('gui/console/filterUpdate', { id: filter.id, values })
    }

    createFilter() {
        this.clearForm()
        this.form.bool = true
    }

    editFilter(filter: ConsoleFilter) {
        this.form.name = filter.name
        this.form.id = filter.id
        this.form.regex = filter.regex

        this.form.bool = true
    }

    saveFilter() {
        if (this.form.valid) {
            const filter = {
                name: this.form.name,
                bool: this.form.bool,
                regex: this.form.regex,
            }

            if (this.form.id) this.$store.dispatch('gui/console/filterUpdate', { id: this.form.id, values: filter })
            else this.$store.dispatch('gui/console/filterStore', { values: filter })

            this.clearForm()
        }
    }

    deleteFilter(id: string) {
        this.$store.dispatch('gui/console/filterDelete', id)
    }
}
</script>
