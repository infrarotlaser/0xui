<style scoped>
.dashboard-rows-container /deep/ .v-list-item-group {
    min-height: 80px;
}
</style>

<template>
    <div class="set-card">
        <div class="set-body">
            <div class="sdt__viewports">
                <ss-segmented
                    v-model="currentViewport"
                    :options="viewportOptions"
                    :label="$t('Settings.DashboardTab.Dashboard')" />
            </div>
            <div class="dashboard-rows-container">
                <component :is="currentTab"></component>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsDashboardTabMobile from '@/components/settings/Dashboard/Mobile.vue'
import SettingsDashboardTabTablet from '@/components/settings/Dashboard/Tablet.vue'
import SettingsDashboardTabDesktop from '@/components/settings/Dashboard/Desktop.vue'
import SettingsDashboardTabWidescreen from '@/components/settings/Dashboard/Widescreen.vue'
import { LayoutDashboard, Monitor, Smartphone, Tablet } from 'lucide'

@Component({
    components: {
        SettingsDashboardTabMobile,
        SettingsDashboardTabTablet,
        SettingsDashboardTabDesktop,
        SettingsDashboardTabWidescreen,
    },
})
export default class SettingsDashboardTab extends Mixins(BaseMixin) {
    icons = { LayoutDashboard, Monitor, Smartphone, Tablet }

    private currentViewport = 'desktop'

    mounted() {
        if (this.isMobile) this.currentViewport = 'mobile'
        else if (this.isTablet) this.currentViewport = 'tablet'
        else if (this.isDesktop) this.currentViewport = 'desktop'
        else if (this.isWidescreen) this.currentViewport = 'widescreen'
        else this.currentViewport = 'desktop'
    }

    get viewportOptions() {
        return [
            { value: 'mobile', label: this.$t('Settings.DashboardTab.Mobile').toString() },
            { value: 'tablet', label: this.$t('Settings.DashboardTab.Tablet').toString() },
            { value: 'desktop', label: this.$t('Settings.DashboardTab.Desktop').toString() },
            { value: 'widescreen', label: this.$t('Settings.DashboardTab.Widescreen').toString() },
        ]
    }

    get currentTab() {
        return 'settings-dashboard-tab-' + this.currentViewport
    }
}
</script>

<style scoped>
.sdt__viewports {
    display: flex;
    justify-content: center;
    margin: 8px 0 14px;
}
/* Phones: the four sizes share the width there is */
@container (max-width: 359px) {
    .sdt__viewports .ss-seg {
        width: 100%;
    }
    .sdt__viewports :deep(.ss-seg__opt) {
        padding: 0 1px;
    }
    .sdt__viewports :deep(.ss-seg__label) {
        display: block;
        overflow: hidden;
        line-height: 1.3;
        text-overflow: ellipsis;
    }
}
</style>
