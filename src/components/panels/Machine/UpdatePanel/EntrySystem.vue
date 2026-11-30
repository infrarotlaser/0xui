<template>
    <div class="ue">
        <div class="ue__row">
            <div class="ue__main">
                <span class="ue__name">{{ $t('Machine.UpdatePanel.System') }}</span>
                <span class="ue__version">
                    <button v-if="package_count" type="button" class="ue__link" @click="boolShowPackageList = true">
                        <ss-icon :icon="icons.Package" :size="14" />
                        {{ $t('Machine.UpdatePanel.CountPackagesCanBeUpgraded', { count: package_count }) }}
                    </button>
                    <template v-else>{{ $t('Machine.UpdatePanel.OSPackages') }}</template>
                </span>
            </div>
            <div class="ue__actions">
                <ss-button
                    size="sm"
                    :variant="package_count ? 'primary' : 'default'"
                    :icon="package_count ? icons.CircleArrowUp : icons.CircleCheck"
                    :disabled="btnDisabled"
                    class="ue__state"
                    :data-tone="package_count ? 'primary' : 'success'"
                    @click="doUpdate">
                    {{ package_count ? $t('Machine.UpdatePanel.Upgrade') : $t('Machine.UpdatePanel.UpToDate') }}
                </ss-button>
            </div>
        </div>
        <system-packages-list v-model="boolShowPackageList" :packages-list="package_list" />
    </div>
</template>

<script lang="ts">
/**
 * OS packages in the update manager (Mainsail UpdatePanelEntrySystem): how
 * many can be upgraded (opens the list) and machine.update.system.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { CircleArrowUp, CircleCheck, Package } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SystemPackagesList from '@/components/panels/Machine/UpdatePanel/SystemPackagesList.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsButton, SsIcon, SystemPackagesList } })
export default class UpdatePanelEntrySystem extends Mixins(BaseMixin) {
    icons = { CircleArrowUp, CircleCheck, Package }

    boolShowPackageList = false

    get package_count(): number {
        return this.$store.state.server.updateManager?.system?.package_count ?? 0
    }

    get package_list(): string[] {
        return this.$store.state.server.updateManager?.system?.package_list ?? []
    }

    get btnDisabled(): boolean {
        if (['printing', 'paused'].includes(this.printer_state)) return true
        return this.package_count === 0
    }

    doUpdate(): void {
        this.$socket.emit('machine.update.system', {})
    }
}
</script>

<style scoped src="@/components/panels/Machine/UpdatePanel/update.css"></style>
