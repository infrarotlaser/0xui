<template>
    <ss-popover sheet="never" :width="null" prefer-above :label="$t('Ss.Dialogs.About')">
        <template #activator="{ on, attrs, open }">
            <button
                type="button"
                class="about__btn"
                :aria-label="$t('Ss.Dialogs.About')"
                :data-open="open ? '' : null"
                v-bind="attrs"
                v-on="on">
                <ss-icon :icon="icons.CircleHelp" :size="20" />
            </button>
        </template>
        <div class="about">
            <img height="14" src="/img/logo.svg" alt="0xUI" />
            <span>v{{ mainsailVersion }}</span>
            <ss-icon :icon="icons.Moon" :size="13" class="about__moon" />
            <span>{{ moonrakerVersion }}</span>
            <img height="12" src="/img/klipper.svg" class="about__klipper" alt="klipper-logo" />
            <span>{{ klipperVersion }}</span>
            <span class="about__credit">{{ $t('Ss.Dialogs.BasedOnMainsail') }}</span>
        </div>
    </ss-popover>
</template>

<script lang="ts">
/**
 * The versions of 0xUI, Moonraker and Klipper (Mainsail AboutDialog), with the Mainsail credit.
 * A popover that opens on a click, not a tooltip: the phone's More sheet moves focus into
 * itself, and a tooltip opened on focus every time the sheet did.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { CircleHelp, Moon } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsPopover from '@/components/ss/SsPopover.vue'

@Component({ components: { SsIcon, SsPopover } })
export default class AboutDialog extends Mixins(BaseMixin) {
    icons = { CircleHelp, Moon }

    get mainsailVersion(): string {
        return this.$store.state.packageVersion
    }

    get klipperVersion(): string {
        return this.$store.state.printer?.software_version ?? ''
    }

    get moonrakerVersion(): string {
        return this.$store.state.server?.moonraker_version ?? ''
    }
}
</script>

<style scoped>
.about__btn {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: var(--ss-r-md);
    background: none;
    color: var(--ss-icon);
    cursor: pointer;
}
.about__btn:hover,
.about__btn[data-open] {
    background: var(--ss-ink-2);
    color: var(--ss-text-strong);
}
.about__btn:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.about {
    display: grid;
    grid-template-columns: 20px auto;
    gap: 4px 6px;
    align-items: center;
    padding: 10px 12px;
    font: 12px var(--ss-mono);
}
.about__klipper {
    transform: rotate(90deg);
}
.about__moon {
    color: #ebc815;
    transform: rotate(45deg);
}
.about__credit {
    grid-column: 1 / -1;
    margin-top: 2px;
    color: var(--ss-text-faint);
    font: 11px var(--ss-font);
}
</style>
