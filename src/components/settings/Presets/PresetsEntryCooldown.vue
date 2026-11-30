<template>
    <settings-row :title="$t('Settings.PresetsTab.Cooldown')">
        <ss-button size="sm" class="ml-3" :icon="icons.Pencil" @click="editCooldown">
            {{ $t('Settings.Edit') }}
        </ss-button>
    </settings-row>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { Pencil } from 'lucide'

@Component({
    components: { SettingsRow },
})
export default class PresetsEntryCooldown extends Mixins(BaseMixin) {
    icons = { Pencil }

    editCooldown() {
        this.$emit('edit')
    }
}
</script>
