<template>
    <div>
        <template v-if="!boolFormEdit">
            <div class="set-body">
                <h3 class="set-title">{{ $t('Settings.MacrosTab.Macrogroups') }}</h3>
                <template v-if="groups.length">
                    <div v-for="(group, index) in groups" :key="index">
                        <div v-if="index" class="set-sep" />
                        <settings-row
                            :title="group.name !== '' ? group.name : '<' + $t('Settings.MacrosTab.UnknownGroup') + '>'"
                            :sub-title="
                                $tc('Settings.MacrosTab.CountMacros', 'macros' in group ? group.macros.length : 0, {
                                    count: 'macros' in group ? group.macros.length : 0,
                                })
                            "
                            :dynamic-slot-width="true">
                            <ss-button size="sm" class="ml-3" :icon="icons.Pencil" @click="editMacrogroup(group)">
                                {{ $t('Settings.Edit') }}
                            </ss-button>
                            <ss-button
                                variant="danger"
                                size="sm"
                                class="ml-3 minwidth-0 px-2"
                                :icon="icons.Trash2"
                                icon-only
                                :label="$t('Buttons.Delete')"
                                @click="deleteMacrogroup(group.id)"></ss-button>
                        </settings-row>
                    </div>
                </template>
                <template v-else>
                    <v-row>
                        <v-col>
                            <p class="mb-0 text-center font-italic">{{ $t('Settings.MacrosTab.NoGroups') }}</p>
                        </v-col>
                    </v-row>
                </template>
            </div>
            <div class="set-actions d-flex justify-end">
                <ss-button variant="primary" @click="addGroup">{{ $t('Settings.MacrosTab.AddGroup') }}</ss-button>
            </div>
        </template>
        <template v-else-if="boolFormEdit">
            <div class="set-body">
                <h3 class="set-title">{{ $t('Settings.MacrosTab.EditGroup') }}</h3>
                <settings-row :title="$t('Settings.MacrosTab.Name')">
                    <v-text-field
                        v-model="editGroup.name"
                        hide-details="auto"
                        :rules="[rules.required, rules.groupUnique]"
                        dense
                        outlined
                        @change="updateGroupOptionName" />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.MacrosTab.Color')">
                    <ss-select
                        v-model="editGroup.color"
                        :items="groupColors"
                        class="set-ctl"
                        @change="updateGroupOptionColor" />
                </settings-row>
                <template v-if="editGroup?.color === 'custom'">
                    <div class="set-sep" />
                    <settings-row :title="$t('Settings.MacrosTab.CustomColor')">
                        <settings-color-field
                            :value="editGroup.colorCustom"
                            :label="$t('Settings.MacrosTab.CustomColor')"
                            @input="updateGroupOptionColorCustom" />
                    </settings-row>
                </template>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.MacrosTab.Status')">
                    <ss-tooltip>
                        <template #activator="{ on, attrs }">
                            <ss-button
                                size="sm"
                                v-bind="attrs"
                                class="ml-3 minwidth-0 px-2"
                                :icon="icons.Moon"
                                icon-only
                                variant="ghost"
                                :label="$t('Settings.MacrosTab.ShowInStateStandby')"
                                :active="!!editGroup?.showInStandby"
                                :aria-pressed="String(!!editGroup?.showInStandby)"
                                :class="{ 'set-off': !editGroup?.showInStandby }"
                                v-on="on"
                                @click="updateGroupOptionShowInStandby(!editGroup?.showInStandby)"></ss-button>
                        </template>
                        <span>{{ $t('Settings.MacrosTab.ShowInStateStandby') }}</span>
                    </ss-tooltip>
                    <ss-tooltip>
                        <template #activator="{ on, attrs }">
                            <ss-button
                                size="sm"
                                v-bind="attrs"
                                class="ml-3 minwidth-0 px-2"
                                :icon="icons.Pause"
                                icon-only
                                variant="ghost"
                                :label="$t('Settings.MacrosTab.ShowInStatePaused')"
                                :active="!!editGroup?.showInPause"
                                :aria-pressed="String(!!editGroup?.showInPause)"
                                :class="{ 'set-off': !editGroup?.showInPause }"
                                v-on="on"
                                @click="updateGroupOptionShowInPause(!editGroup?.showInPause)"></ss-button>
                        </template>
                        <span>{{ $t('Settings.MacrosTab.ShowInStatePaused') }}</span>
                    </ss-tooltip>
                    <ss-tooltip>
                        <template #activator="{ on, attrs }">
                            <ss-button
                                size="sm"
                                v-bind="attrs"
                                class="ml-3 minwidth-0 px-2"
                                :icon="icons.ArrowDownToDot"
                                icon-only
                                variant="ghost"
                                :label="$t('Settings.MacrosTab.ShowInStatePrinting')"
                                :active="!!editGroup?.showInPrinting"
                                :aria-pressed="String(!!editGroup?.showInPrinting)"
                                :class="{ 'set-off': !editGroup?.showInPrinting }"
                                v-on="on"
                                @click="updateGroupOptionShowInPrinting(!editGroup?.showInPrinting)"></ss-button>
                        </template>
                        <span>{{ $t('Settings.MacrosTab.ShowInStatePrinting') }}</span>
                    </ss-tooltip>
                </settings-row>
                <div class="set-sep" />
                <h3 class="set-title mt-6 mb-3">{{ $t('Settings.MacrosTab.GroupMacros') }}</h3>
                <template v-if="editGroup?.macros && editGroup?.macros?.length">
                    <draggable
                        v-model="editGroupMacros"
                        handle=".handle"
                        ghost-class="ghost"
                        group="macros"
                        :force-fallback="true"
                        @change="updateMacroOrder">
                        <v-row
                            v-for="(macro, index) in editGroupMacros"
                            :key="macro.name"
                            class="my-2 mx-0"
                            :style="draggableBgStyle">
                            <v-col class="col-auto pr-0 d-flex py-2">
                                <ss-icon :icon="icons.GripVertical" :size="18" class="handle" />
                            </v-col>
                            <v-col class="py-2">
                                <settings-row
                                    :key="'groupMacro_macro_' + index"
                                    :title="macro.name"
                                    :sub-title="getMacroDescription(macro.name)"
                                    :dynamic-slot-width="true">
                                    <template v-if="existsMacro(macro.name)">
                                        <ss-tooltip>
                                            <template #activator="{ on, attrs }">
                                                <ss-button
                                                    size="sm"
                                                    v-bind="attrs"
                                                    class="ml-3 minwidth-0 px-2"
                                                    :icon="icons.Palette"
                                                    v-on="on"
                                                    @click="changeColorMacroFromGroup(macro)">
                                                    {{ macro.color }}
                                                </ss-button>
                                            </template>
                                            <span>{{ $t('Settings.MacrosTab.ChangeMacroColor') }}</span>
                                        </ss-tooltip>
                                        <ss-tooltip>
                                            <template #activator="{ on, attrs }">
                                                <ss-button
                                                    size="sm"
                                                    v-bind="attrs"
                                                    class="ml-3 minwidth-0 px-2"
                                                    :icon="icons.Moon"
                                                    icon-only
                                                    variant="ghost"
                                                    :label="$t('Settings.MacrosTab.ShowInStateStandby')"
                                                    :active="!!macro.showInStandby"
                                                    :aria-pressed="String(!!macro.showInStandby)"
                                                    :class="{ 'set-off': !macro.showInStandby }"
                                                    v-on="on"
                                                    @click="
                                                        updateMacroFromGroup(
                                                            macro,
                                                            'showInStandby',
                                                            !macro.showInStandby
                                                        )
                                                    "></ss-button>
                                            </template>
                                            <span>{{ $t('Settings.MacrosTab.ShowInStateStandby') }}</span>
                                        </ss-tooltip>
                                        <ss-tooltip>
                                            <template #activator="{ on, attrs }">
                                                <ss-button
                                                    size="sm"
                                                    v-bind="attrs"
                                                    class="ml-3 minwidth-0 px-2"
                                                    :icon="icons.Pause"
                                                    icon-only
                                                    variant="ghost"
                                                    :label="$t('Settings.MacrosTab.ShowInStatePaused')"
                                                    :active="!!macro.showInPause"
                                                    :aria-pressed="String(!!macro.showInPause)"
                                                    :class="{ 'set-off': !macro.showInPause }"
                                                    v-on="on"
                                                    @click="
                                                        updateMacroFromGroup(macro, 'showInPause', !macro.showInPause)
                                                    "></ss-button>
                                            </template>
                                            <span>{{ $t('Settings.MacrosTab.ShowInStatePaused') }}</span>
                                        </ss-tooltip>
                                        <ss-tooltip>
                                            <template #activator="{ on, attrs }">
                                                <ss-button
                                                    size="sm"
                                                    v-bind="attrs"
                                                    class="ml-3 minwidth-0 px-2"
                                                    :icon="icons.ArrowDownToDot"
                                                    icon-only
                                                    variant="ghost"
                                                    :label="$t('Settings.MacrosTab.ShowInStatePrinting')"
                                                    :active="!!macro.showInPrinting"
                                                    :aria-pressed="String(!!macro.showInPrinting)"
                                                    :class="{ 'set-off': !macro.showInPrinting }"
                                                    v-on="on"
                                                    @click="
                                                        updateMacroFromGroup(
                                                            macro,
                                                            'showInPrinting',
                                                            !macro.showInPrinting
                                                        )
                                                    "></ss-button>
                                            </template>
                                            <span>{{ $t('Settings.MacrosTab.ShowInStatePrinting') }}</span>
                                        </ss-tooltip>
                                    </template>
                                    <ss-tooltip>
                                        <template #activator="{ on, attrs }">
                                            <ss-button
                                                variant="danger"
                                                size="sm"
                                                v-bind="attrs"
                                                class="ml-3 minwidth-0 px-2"
                                                :icon="icons.Trash2"
                                                icon-only
                                                :label="$t('Buttons.Delete')"
                                                v-on="on"
                                                @click="removeMacroFromGroup(macro)"></ss-button>
                                        </template>
                                        <span>{{ $t('Settings.MacrosTab.DeleteMacroFromGroup') }}</span>
                                    </ss-tooltip>
                                </settings-row>
                            </v-col>
                        </v-row>
                    </draggable>
                </template>
                <template v-else>
                    <v-row>
                        <v-col>
                            <p class="mb-0 text-center font-italic">{{ $t('Settings.MacrosTab.NoMacrosInGroup') }}</p>
                        </v-col>
                    </v-row>
                </template>
                <settings-search-field
                    v-model="searchMacros"
                    :title="$t('Settings.MacrosTab.AvailableMacros')"
                    :placeholder="$t('Settings.MacrosTab.Search')" />
                <template v-if="availableMacros.length">
                    <template v-for="(macro, index) in availableMacros">
                        <div v-if="index" :key="'availableMacro_deliver_' + index" class="set-sep" />
                        <settings-row
                            :key="'availableMacro_macro_' + index"
                            :title="macro.name"
                            :sub-title="macro.description"
                            :dynamic-slot-width="true">
                            <ss-button size="sm" class="ml-3" :icon="icons.Plus" @click="addMacroToGroup(macro)">
                                {{ $t('Settings.MacrosTab.Add') }}
                            </ss-button>
                        </settings-row>
                    </template>
                </template>
                <template v-else>
                    <v-row>
                        <v-col>
                            <p class="mb-0 text-center font-italic">{{ $t('Settings.MacrosTab.NoAvailableMacros') }}</p>
                        </v-col>
                    </v-row>
                </template>
            </div>
            <div class="set-actions d-flex justify-end">
                <ss-button variant="ghost" @click="cancelEditMacrogroup">{{ $t('Buttons.Close') }}</ss-button>
            </div>
        </template>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import BaseMixin from '../mixins/base'
import ThemeMixin from '@/components/mixins/theme'
import draggable from 'vuedraggable'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import SettingsSearchField from '@/components/settings/SettingsSearchField.vue'
import SettingsColorField from '@/components/settings/SettingsColorField.vue'
import { Debounce } from 'vue-debounce-decorator'
import { PrinterStateMacro } from '@/store/printer/types'
import { GuiMacrosStateMacrogroup, GuiMacrosStateMacrogroupMacro } from '@/store/gui/macros/types'
import { ArrowDownToDot, GripVertical, Moon, Palette, Pause, Pencil, Plus, Search, Trash2 } from 'lucide'

import { clearColorObject, ColorPickerValue } from '@/plugins/helpers'
import { DraggableChangeEvent } from '@/types/vuedraggable'

@Component({
    components: { SettingsSearchField, SettingsColorField, SettingsRow, draggable },
})
export default class SettingsMacrosTabExpert extends Mixins(BaseMixin, ThemeMixin) {
    icons = { ArrowDownToDot, GripVertical, Moon, Palette, Pause, Pencil, Plus, Search, Trash2 }

    /**
     * Icons
     */

    private rules = {
        required: (value: string) => value !== '' || 'required',
        groupUnique: (value: string) => !this.existsGroupName(value) || 'Name already exists',
    }

    private boolFormEdit = false
    private editGroupId: string | null = ''
    private searchMacros: string | null = null

    get groupColors() {
        return [
            {
                text: this.$t('Settings.MacrosTab.Primary'),
                value: 'primary',
            },
            {
                text: this.$t('Settings.MacrosTab.Secondary'),
                value: 'secondary',
            },
            {
                text: this.$t('Settings.MacrosTab.Success'),
                value: 'success',
            },
            {
                text: this.$t('Settings.MacrosTab.Warning'),
                value: 'warning',
            },
            {
                text: this.$t('Settings.MacrosTab.Error'),
                value: 'error',
            },
            {
                text: this.$t('Settings.MacrosTab.Custom'),
                value: 'custom',
            },
        ]
    }

    get macroColors() {
        const colors = [...this.groupColors]
        const indexCustom = colors.findIndex((color) => color.value === 'custom')
        if (indexCustom !== -1) colors.splice(indexCustom, 1)

        colors.push({
            text: this.$t('Settings.MacrosTab.Group'),
            value: 'group',
        })

        return colors
    }

    get allMacros() {
        const search = (this.searchMacros ?? '').toLowerCase()
        const macros = this.$store.getters['printer/getMacros'] ?? []

        return macros.filter((macro: PrinterStateMacro) => {
            return macro.name.toLowerCase().includes(search) || macro.description?.toLowerCase().includes(search)
        })
    }

    get availableMacros() {
        return this.allMacros.filter((m: GuiMacrosStateMacrogroupMacro) => !this.editGroupUsedMacros.includes(m.name))
    }

    get groups() {
        return this.$store.getters['gui/macros/getAllMacrogroups'] ?? []
    }

    get editGroupUsedMacros() {
        return this.editGroup?.macros?.map((m: GuiMacrosStateMacrogroupMacro) => m.name) ?? []
    }

    get editGroup(): GuiMacrosStateMacrogroup | null {
        return this.$store.getters['gui/macros/getMacrogroup'](this.editGroupId)
    }

    get editGroupMacros() {
        const macros = this.editGroup?.macros ?? []
        macros.sort((a: GuiMacrosStateMacrogroupMacro, b: GuiMacrosStateMacrogroupMacro) => a.pos - b.pos)

        return macros
    }

    set editGroupMacros(newVal) {}

    existsGroupName(name: string) {
        return (
            this.groups.findIndex(
                (group: GuiMacrosStateMacrogroup) => group.name === name && group.id != this.editGroupId
            ) >= 0
        )
    }

    updateShowGeneral(newVal: boolean) {
        this.$emit('update:showGeneral', newVal)
    }

    async addGroup() {
        const values = {
            name: '',
            color: 'primary',
            colorCustom: '#fff',
            showInStandby: true,
            showInPause: true,
            showInPrinting: true,
        }
        this.editGroupId = await this.$store.dispatch('gui/macros/groupStore', { values })

        this.boolFormEdit = true
    }

    editMacrogroup(group: GuiMacrosStateMacrogroup) {
        this.boolFormEdit = true
        this.editGroupId = group.id
    }

    deleteMacrogroup(id: string) {
        this.$store.dispatch('gui/macros/groupDelete', id)
    }

    addMacroToGroup(macro: PrinterStateMacro) {
        this.$store.dispatch('gui/macros/addMacroToMacrogroup', {
            id: this.editGroupId,
            macro: macro.name,
        })
    }

    updateMacroFromGroup(
        macro: GuiMacrosStateMacrogroupMacro,
        option: string,
        value: boolean | string | number,
        skipUpload: boolean = false
    ) {
        this.$store.dispatch('gui/macros/updateMacroFromMacrogroup', {
            id: this.editGroupId,
            macro: macro.name,
            option: option,
            value: value,
            skipUpload,
        })
    }

    updateMacroOrder(output: DraggableChangeEvent<GuiMacrosStateMacrogroupMacro>) {
        if (!output.moved) return

        const oldIndex = output.moved.oldIndex
        const newIndex = output.moved.newIndex

        const sortedMacros = [...this.editGroupMacros]
        const positions = sortedMacros.map((macro) => macro.pos)

        const [movedMacro] = sortedMacros.splice(oldIndex, 1)
        sortedMacros.splice(newIndex, 0, movedMacro)

        sortedMacros.forEach((macro, index) => {
            if (macro.pos === positions[index]) return

            this.updateMacroFromGroup(macro, 'pos', positions[index], true)
        })

        this.$store.dispatch('gui/macros/groupUpload', this.editGroupId)
    }

    changeColorMacroFromGroup(macro: GuiMacrosStateMacrogroupMacro) {
        let index = this.macroColors.findIndex((color) => color.value === macro.color) + 1
        const maxIndex = this.macroColors.length - 1

        if (index > maxIndex) index = 0
        const newColor = this.macroColors[index].value

        this.updateMacroFromGroup(macro, 'color', newColor)
    }

    removeMacroFromGroup(macro: GuiMacrosStateMacrogroupMacro) {
        this.$store.dispatch('gui/macros/removeMacroFromMacrogroup', {
            id: this.editGroupId,
            macro: macro.name,
        })
    }

    existsMacro(macroname: string) {
        return (
            this.allMacros.findIndex((m: PrinterStateMacro) => m.name.toLowerCase() === macroname.toLowerCase()) !== -1
        )
    }

    getMacroDescription(macroname: string) {
        const macro = this.allMacros.find((m: PrinterStateMacro) => m.name.toLowerCase() === macroname.toLowerCase())
        if (!macro) return this.$t('Settings.MacrosTab.DeletedMacro')

        return macro?.description ?? null
    }

    updateMacrogroupOption(option: string, newVal: boolean | string) {
        const values: Record<string, boolean | string> = {}
        values[option] = newVal

        this.$store.dispatch('gui/macros/groupUpdate', {
            id: this.editGroupId,
            values,
        })
    }

    @Debounce(250)
    updateGroupOptionName(newVal: string) {
        this.updateMacrogroupOption('name', newVal)
    }

    updateGroupOptionColor(newVal: string) {
        this.updateMacrogroupOption('color', newVal)
    }

    @Debounce(250)
    updateGroupOptionColorCustom(newVal: ColorPickerValue) {
        this.updateMacrogroupOption('colorCustom', clearColorObject(newVal))
    }

    updateGroupOptionShowInStandby(newVal: boolean) {
        this.updateMacrogroupOption('showInStandby', newVal)
    }

    updateGroupOptionShowInPause(newVal: boolean) {
        this.updateMacrogroupOption('showInPause', newVal)
    }

    updateGroupOptionShowInPrinting(newVal: boolean) {
        this.updateMacrogroupOption('showInPrinting', newVal)
    }

    @Watch('boolFormEdit')
    updatedBoolFormEdit(newVal: boolean) {
        this.updateShowGeneral(!newVal)
    }

    cancelEditMacrogroup() {
        this.boolFormEdit = false
        this.$emit('scrollToTop')
    }
}
</script>
