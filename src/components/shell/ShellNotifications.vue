<template>
    <ss-popover v-model="open" align="end" :width="380" :label="$t('App.Notifications.Notifications')">
        <template #activator="{ on, attrs }">
            <span class="shell-bell">
                <ss-button
                    icon-only
                    variant="ghost"
                    :icon="icons.Bell"
                    :label="bellLabel"
                    :active="open"
                    v-bind="attrs"
                    v-on="on" />
                <span v-if="notifications.length" class="shell-bell__badge" :data-tone="badgeTone" aria-hidden="true">
                    {{ notifications.length <= 9 ? notifications.length : '9+' }}
                </span>
            </span>
        </template>
        <div class="shell-notes">
            <div class="shell-notes__head">
                <span>{{ $t('App.Notifications.Notifications') }}</span>
                <ss-button
                    v-if="notifications.length > 1"
                    size="sm"
                    variant="ghost"
                    :icon="icons.CheckCheck"
                    @click="dismissAll">
                    {{ $t('App.Notifications.DismissAll') }}
                </ss-button>
            </div>
            <div v-if="notifications.length" class="shell-notes__list">
                <shell-notification-entry
                    v-for="entry in notifications"
                    :key="entry.id"
                    :entry="entry"
                    :parent-state="open" />
            </div>
            <div v-else class="shell-notes__empty">{{ $t('App.Notifications.NoNotification') }}</div>
        </div>
    </ss-popover>
</template>

<script lang="ts">
/**
 * The notification menu (Mainsail TheNotificationMenu): a bell with a count
 * badge colored by the highest priority, the entries, and "Dismiss all".
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Bell, CheckCheck } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { GuiNotificationStateEntry } from '@/store/gui/notifications/types'
import SsPopover from '@/components/ss/SsPopover.vue'
import SsButton from '@/components/ss/SsButton.vue'
import ShellNotificationEntry from '@/components/shell/ShellNotificationEntry.vue'

@Component({ components: { SsPopover, SsButton, ShellNotificationEntry } })
export default class ShellNotifications extends Mixins(BaseMixin) {
    icons = { Bell, CheckCheck }
    open = false

    get notifications(): GuiNotificationStateEntry[] {
        return this.$store.getters['gui/notifications/getNotifications'] ?? []
    }

    get badgeTone(): 'danger' | 'warning' | 'accent' {
        if (this.notifications.some((e) => e.priority === 'critical')) return 'danger'
        if (this.notifications.some((e) => e.priority === 'high')) return 'warning'
        return 'accent'
    }

    get bellLabel(): string {
        const title = this.$t('App.Notifications.Notifications') as string
        return this.notifications.length ? `${title} (${this.notifications.length})` : title
    }

    dismissAll(): void {
        this.notifications.forEach(async (entry) => {
            if (entry.id.startsWith('announcement'))
                await this.$store.dispatch('gui/notifications/close', { id: entry.id })
            await this.$store.dispatch('gui/notifications/dismiss', { id: entry.id, type: 'reboot', time: null })
        })
    }
}
</script>

<style scoped>
.shell-bell {
    position: relative;
    display: inline-flex;
}
.shell-bell__badge {
    position: absolute;
    top: 3px;
    right: 3px;
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    border-radius: var(--ss-r-pill);
    background: var(--ss-accent);
    color: var(--ss-on-accent);
    font: 700 10px/16px var(--ss-font);
    text-align: center;
    pointer-events: none;
    box-shadow: 0 0 0 2px var(--ss-canvas);
}
.shell-bell__badge[data-tone='warning'] {
    background: var(--ss-warning);
    color: #1a1a1d;
}
.shell-bell__badge[data-tone='danger'] {
    background: var(--ss-danger);
    color: #fff;
}
.shell-notes {
    display: grid;
}
.shell-notes__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 44px;
    padding: 6px 8px 0 16px;
    font-size: 14px;
    font-weight: 600;
}
.shell-notes__list {
    display: grid;
    gap: 8px;
    max-height: min(500px, 70vh);
    overflow: auto;
    padding: 8px 12px 12px;
}
.shell-notes__empty {
    padding: 20px 16px 24px;
    color: var(--ss-text);
    font-size: 13px;
    text-align: center;
}
</style>
