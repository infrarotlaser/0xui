<template>
    <ss-dialog v-model="open" :width="520" :title="$t('Ss.Welcome.Title')" class="welcome">
        <div class="wl">
            <div class="wl__hero">
                <zerox-logo class="wl__logo" :title="$t('Ss.Welcome.Title')" />
                <p class="wl__lead">{{ $t('Ss.Welcome.Lead') }}</p>
            </div>

            <ul class="wl__list">
                <li v-for="item in highlights" :key="item.key" class="wl__item">
                    <span class="wl__icon"><ss-icon :icon="item.icon" :size="18" /></span>
                    <span class="wl__text">
                        <strong>{{ $t(`Ss.Welcome.${item.key}Title`) }}</strong>
                        <span>{{ $t(`Ss.Welcome.${item.key}Text`) }}</span>
                    </span>
                </li>
            </ul>

            <div class="wl__back">
                <ss-icon :icon="icons.Undo2" :size="15" />
                <span>
                    {{ $t('Ss.Welcome.Back') }}
                    <a :href="switchBackUrl" target="_blank" rel="noopener">{{ $t('Ss.Welcome.BackLink') }}</a>
                </span>
            </div>
        </div>

        <template #actions>
            <ss-button variant="primary" @click="dismiss">{{ $t('Ss.Welcome.Start') }}</ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Shown once per printer after switching from Mainsail: what came along, what is new, and how
 * to switch back. Dismissing it saves general.welcomeSeen to the printer's database, so other
 * devices skip it too.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { CalendarClock, Flame, History, MonitorSmartphone, Undo2 } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import ZeroxLogo from '@/components/ui/ZeroxLogo.vue'

/** Bump to show the dialog again after a release with news worth a second look. */
export const WELCOME_VERSION = '1'

@Component({ components: { SsButton, SsDialog, SsIcon, ZeroxLogo } })
export default class TheWelcomeDialog extends Mixins(BaseMixin) {
    icons = { Undo2 }
    dismissed = false
    switchBackUrl = 'https://github.com/infrarotlaser/0xui#install'

    highlights = [
        { key: 'PrintStart', icon: CalendarClock },
        { key: 'HeaterHealth', icon: Flame },
        { key: 'ConfigHistory', icon: History },
        { key: 'Glance', icon: MonitorSmartphone },
    ]

    get seen(): string | null {
        return this.$store.state.gui.general.welcomeSeen ?? null
    }

    /** Not over glance mode: a tablet showing only that may have nobody there to dismiss it. */
    get open(): boolean {
        return !this.dismissed && this.seen !== WELCOME_VERSION && this.$route.name !== 'glance'
    }

    set open(value: boolean) {
        if (!value) this.dismiss()
    }

    dismiss(): void {
        this.dismissed = true
        this.$store.dispatch('gui/saveSetting', { name: 'general.welcomeSeen', value: WELCOME_VERSION })
    }
}
</script>

<style scoped>
.wl {
    display: grid;
    gap: 18px;
}
.wl__hero {
    display: grid;
    justify-items: center;
    gap: 12px;
    padding-top: 4px;
    text-align: center;
}
.wl__logo {
    width: 64px;
    height: 64px;
}
.wl__lead {
    max-width: 42ch;
    margin: 0;
    color: var(--ss-text);
    font-size: 14px;
    line-height: 1.55;
}
.wl__list {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
}
.wl__item {
    display: flex;
    gap: 12px;
    align-items: flex-start;
}
.wl__icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: var(--ss-r-md);
    background: var(--ss-accent-soft);
    color: var(--ss-accent-text);
}
.wl__text {
    display: grid;
    gap: 2px;
    color: var(--ss-text);
    font-size: 13px;
    line-height: 1.45;
}
.wl__text strong {
    color: var(--ss-text-strong);
    font-size: 14px;
    font-weight: 600;
}
.wl__back {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
    color: var(--ss-text);
    font-size: 12.5px;
    line-height: 1.5;
}
.wl__back :deep(.ss-icon) {
    flex: none;
    margin-top: 2px;
    color: var(--ss-icon);
}
.wl__back a {
    color: var(--ss-accent-text);
}
</style>
