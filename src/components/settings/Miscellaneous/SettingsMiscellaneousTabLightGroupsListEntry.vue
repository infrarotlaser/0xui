<template>
    <settings-row :title="group.name" :sub-title="subTitle" :dynamic-slot-width="true">
        <ss-button size="sm" class="ml-3" :icon="icons.Pencil" @click="editGroup">{{ $t('Settings.Edit') }}</ss-button>
        <ss-button
            variant="danger"
            size="sm"
            class="ml-3 minwidth-0 px-2"
            :icon="icons.Trash2"
            icon-only
            :label="$t('Buttons.Delete')"
            @click="deleteGroup"></ss-button>
    </settings-row>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { Pencil, Trash2 } from 'lucide'

import { GuiMiscellaneousStateEntryLightgroup } from '@/store/gui/miscellaneous/types'

@Component({
    components: { SettingsRow },
})
export default class SettingsMiscellaneousTabLightGroupsListEntry extends Mixins(BaseMixin) {
    icons = { Pencil, Trash2 }

    @Prop({ type: String, required: true }) declare type: string
    @Prop({ type: String, required: true }) declare name: string
    @Prop({ type: Object, required: true }) declare group: GuiMiscellaneousStateEntryLightgroup

    get subTitle() {
        return this.$t('Settings.MiscellaneousTab.GroupSubTitle', {
            start: this.group.start,
            end: this.group.end,
        })
    }

    editGroup() {
        this.$emit('edit-group', this.group.id)
    }

    deleteGroup() {
        this.$store.dispatch('gui/miscellaneous/deleteLightgroup', {
            type: this.type,
            name: this.name,
            lightgroupId: this.group.id,
        })
    }
}
</script>

<style scoped></style>
