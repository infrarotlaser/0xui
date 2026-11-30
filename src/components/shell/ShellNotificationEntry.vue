<template>
    <article class="shell-note" :data-priority="entry.priority">
        <div class="shell-note__main">
            <div class="shell-note__title">
                <a v-if="'url' in entry" :href="entry.url" target="_blank" rel="noopener">
                    <ss-icon :icon="icons.ExternalLink" :size="13" />
                    {{ entry.title }}
                </a>
                <span v-else>{{ entry.title }}</span>
            </div>
            <p class="shell-note__text" v-html="formatedText" />
            <ss-button
                v-if="entryType === 'maintenance'"
                size="sm"
                class="shell-note__details"
                @click="showMaintenanceDetails = true">
                {{ $t('App.Notifications.ShowDetails') }}
            </ss-button>
        </div>
        <div v-if="entry.priority !== 'critical'" class="shell-note__side">
            <ss-button
                v-if="entryType !== 'maintenance'"
                icon-only
                size="sm"
                variant="ghost"
                :icon="icons.X"
                :label="$t('Buttons.Close')"
                @click="xButtonAction" />
            <ss-button
                icon-only
                size="sm"
                variant="ghost"
                :icon="icons.BellOff"
                :label="$t('App.Notifications.Remind')"
                :active="expand"
                :aria-expanded="String(expand)"
                @click="expand = !expand" />
        </div>
        <div v-if="entry.priority !== 'critical'" class="shell-note__remind" :data-closed="expand ? null : ''">
            <div class="shell-note__remind-inner">
                <span>{{ $t('App.Notifications.Remind') }}</span>
                <ss-button
                    v-for="reminder in reminderTimes"
                    :key="reminder.text"
                    size="sm"
                    @click="reminder.clickFunction">
                    {{ reminder.text }}
                </ss-button>
            </div>
        </div>
        <history-list-panel-detail-maintenance
            v-if="entryType === 'maintenance'"
            v-model="showMaintenanceDetails"
            :item="maintenanceEntry" />
    </article>
</template>

<script lang="ts">
/**
 * One notification, with Mainsail NotificationMenuEntry behaviour: links in
 * the text, close (announcements close, others dismiss until reboot), and
 * remind-later options (next reboot / never, or 1h / 1d / 1w for
 * announcements and maintenance). Critical entries cannot be dismissed.
 */
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import { BellOff, ExternalLink, X } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { GuiNotificationStateEntry } from '@/store/gui/notifications/types'
import { GuiMaintenanceStateEntry } from '@/store/gui/maintenance/types'
import HistoryListPanelDetailMaintenance from '@/components/dialogs/HistoryListPanelDetailMaintenance.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

interface ReminderOption {
    text: string
    clickFunction: () => void
}

const HOUR = 60 * 60

@Component({ components: { HistoryListPanelDetailMaintenance, SsButton, SsIcon } })
export default class ShellNotificationEntry extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) declare readonly entry: GuiNotificationStateEntry
    @Prop({ type: Boolean, default: true }) declare readonly parentState: boolean

    icons = { BellOff, ExternalLink, X }
    expand = false
    showMaintenanceDetails = false

    get formatedText(): string {
        return this.entry.description.replace(
            /(\bhttps?:\/\/[-A-Z0-9+&@#/%?=~_|!:,.;]*[-A-Z0-9+&@#/%=~_|])/gim,
            '<a href="$1" target="_blank" rel="noopener">$1</a>'
        )
    }

    get entryType(): string {
        const slash = this.entry.id.indexOf('/')
        return slash === -1 ? '' : this.entry.id.slice(0, slash)
    }

    get maintenanceEntry(): GuiMaintenanceStateEntry | null {
        if (this.entryType !== 'maintenance') return null
        const id = this.entry.id.replace('maintenance/', '')
        const entries: GuiMaintenanceStateEntry[] = this.$store.getters['gui/maintenance/getEntries']
        return entries.find((e) => e.id === id) ?? null
    }

    get reminderTimes(): ReminderOption[] {
        if (['announcement', 'maintenance'].includes(this.entryType)) {
            return [
                {
                    text: this.$t('App.Notifications.OneHourShort') as string,
                    clickFunction: () => this.dismiss('time', HOUR),
                },
                {
                    text: this.$t('App.Notifications.OneDayShort') as string,
                    clickFunction: () => this.dismiss('time', HOUR * 24),
                },
                {
                    text: this.$t('App.Notifications.OneWeekShort') as string,
                    clickFunction: () => this.dismiss('time', HOUR * 24 * 7),
                },
            ]
        }
        return [
            {
                text: this.$t('App.Notifications.NextReboot') as string,
                clickFunction: () => this.dismiss('reboot', null),
            },
            { text: this.$t('App.Notifications.Never') as string, clickFunction: () => this.close() },
        ]
    }

    @Watch('parentState')
    onParentState(newVal: boolean): void {
        if (!newVal) this.expand = false
    }

    xButtonAction(): void {
        if (this.entryType === 'announcement') return this.close()
        this.dismiss('reboot', null)
    }

    close(): void {
        this.$store.dispatch('gui/notifications/close', { id: this.entry.id })
    }

    dismiss(type: 'time' | 'reboot', time: number | null): void {
        this.$store.dispatch('gui/notifications/dismiss', { id: this.entry.id, type, time })
    }
}
</script>

<style scoped>
.shell-note {
    --tone: var(--ss-accent-text);
    --tone-soft: var(--ss-accent-soft);
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    padding: 12px 8px 12px 14px;
    border-radius: var(--ss-r-lg);
    background: var(--ss-ink-1);
    box-shadow: inset 3px 0 0 var(--tone);
}
.shell-note[data-priority='high'] {
    --tone: var(--ss-warning-text);
}
.shell-note[data-priority='critical'] {
    --tone: var(--ss-danger-text);
}
.shell-note__main {
    display: grid;
    gap: 4px;
    min-width: 0;
}
.shell-note__title {
    color: var(--tone);
    font-size: 13px;
    font-weight: 600;
    line-height: 1.3;
    overflow-wrap: anywhere;
}
.shell-note__title a {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: inherit;
    text-decoration: none;
}
.shell-note__text {
    margin: 0;
    color: var(--ss-text);
    font-size: 12.5px;
    line-height: 1.45;
    overflow-wrap: anywhere;
}
.shell-note__text :deep(a) {
    color: var(--ss-accent-text);
}
.shell-note__details {
    justify-self: start;
    margin-top: 6px;
}
.shell-note__side {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 4px;
}
.shell-note__remind {
    grid-column: 1 / -1;
    display: grid;
    grid-template-rows: 1fr;
    transition:
        grid-template-rows var(--ss-d-smooth) var(--ss-e-smooth),
        opacity 0.2s ease;
}
.shell-note__remind[data-closed] {
    grid-template-rows: 0fr;
    opacity: 0;
}
.shell-note__remind-inner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
    min-height: 0;
    overflow: hidden;
    padding-top: 8px;
    color: var(--ss-text-faint);
    font-size: 12px;
}
.shell-note__remind[data-closed] .shell-note__remind-inner {
    visibility: hidden;
}
</style>
