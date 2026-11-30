<template>
    <ss-panel :icon="icons.Disc3" :title="title" card-class="spoolman-panel" :collapsible="true">
        <template #buttons>
            <spoolman-tools-dropdown v-if="toolsWithSpoolId.length > 0" :tools="toolsWithSpoolId" />
            <ss-button
                v-else
                icon-only
                variant="ghost"
                :icon="icons.ArrowUpDown"
                :label="changeSpoolTooltip"
                @click="showChangeSpoolDialog = true" />
            <ss-menu :items="menuItems" :label="$t('Panels.SpoolmanPanel.Headline')">
                <template #activator="{ on, attrs, open }">
                    <ss-button
                        icon-only
                        variant="ghost"
                        :icon="icons.Ellipsis"
                        :label="$t('Panels.SpoolmanPanel.Headline')"
                        :active="open"
                        v-bind="attrs"
                        v-on="on" />
                </template>
            </ss-menu>
        </template>
        <div v-if="active_spool === null" class="sp__empty">
            <p>{{ $t('Panels.SpoolmanPanel.NoActiveSpool') }}</p>
            <ss-button variant="primary" size="sm" @click="showChangeSpoolDialog = true">
                {{ $t('Panels.SpoolmanPanel.SelectSpool') }}
            </ss-button>
        </div>
        <spoolman-panel-active-spool v-else @change-spool="showChangeSpoolDialog = true" />
        <spoolman-change-spool-dialog v-model="showChangeSpoolDialog" />
        <ss-confirm-dialog
            v-model="showEjectSpoolDialog"
            :title="$t('Panels.SpoolmanPanel.EjectSpool')"
            :text="$t('Panels.SpoolmanPanel.EjectSpoolQuestion')"
            :action-label="$t('Panels.SpoolmanPanel.EjectSpool')"
            :action-icon="icons.Eject"
            @action="ejectSpool" />
    </ss-panel>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { ArrowUpDown, Disc3, Eject, Ellipsis, ExternalLink } from 'lucide'
import SsButton from '@/components/ss/SsButton.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import { mdiAdjust, mdiDotsVertical, mdiEject, mdiOpenInNew, mdiSwapVertical } from '@mdi/js'
import SpoolmanChangeSpoolDialog from '@/components/dialogs/SpoolmanChangeSpoolDialog.vue'
import { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'
import SpoolmanPanelActiveSpool from '@/components/panels/Spoolman/SpoolmanPanelActiveSpool.vue'

@Component({
    components: { SpoolmanPanelActiveSpool, SpoolmanChangeSpoolDialog, SsButton, SsConfirmDialog, SsMenu, SsPanel },
})
export default class SpoolmanPanel extends Mixins(BaseMixin) {
    icons = { ArrowUpDown, Disc3, Eject, Ellipsis }
    mdiAdjust = mdiAdjust
    mdiDotsVertical = mdiDotsVertical
    mdiEject = mdiEject
    mdiOpenInNew = mdiOpenInNew
    mdiSwapVertical = mdiSwapVertical

    showChangeSpoolDialog = false
    showEjectSpoolDialog = false

    get health() {
        return this.$store.state.server.spoolman.health ?? ''
    }

    get title() {
        const headline = this.$t('Panels.SpoolmanPanel.Headline') as string

        if (this.health === '' || this.health === 'healthy') return headline

        return `${headline} (${this.health})`
    }

    get menuItems(): SsMenuItem[] {
        const items: SsMenuItem[] = [
            {
                label: this.$t('Panels.SpoolmanPanel.EjectSpool').toString(),
                icon: Eject,
                action: () => (this.showEjectSpoolDialog = true),
            },
        ]
        if (this.spoolManagerUrl)
            items.push({
                label: this.$t('Panels.SpoolmanPanel.OpenSpoolManager').toString(),
                icon: ExternalLink,
                action: this.openSpoolManager,
            })
        return items
    }

    get changeSpoolTooltip(): string {
        if (this.active_spool === null) return this.$t('Panels.SpoolmanPanel.SelectSpool') as string

        return this.$t('Panels.SpoolmanPanel.ChangeSpool') as string
    }

    get active_spool(): ServerSpoolmanStateSpool | null {
        return this.$store.state.server.spoolman.active_spool ?? null
    }

    get toolsWithSpoolId() {
        return Object.keys(this.$store.state.printer)
            .filter((key) => /^gcode_macro T\d+$/i.test(key.toLowerCase()))
            .filter((keys) => {
                const object = this.$store.state.printer[keys] ?? {}

                return Object.keys(object).some((key) => key.toLowerCase() === 'spool_id')
            })
    }

    openSpoolManager() {
        window.open(this.spoolManagerUrl, '_blank')
    }

    ejectSpool() {
        this.$store.dispatch('server/spoolman/setActiveSpool', null)
    }
}
</script>

<style scoped>
.sp__empty {
    display: grid;
    justify-items: center;
    gap: 10px;
    padding: 8px 18px 18px;
    font-family: var(--ss-font);
}
.sp__empty p {
    margin: 0;
    color: var(--ss-text-faint);
    font-size: 13px;
}
</style>
