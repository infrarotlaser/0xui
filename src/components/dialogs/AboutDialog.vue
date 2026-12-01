<template>
    <ss-tooltip :max-width="260">
        <template #activator="{ on, attrs }">
            <button type="button" class="about__btn" :aria-label="$t('Ss.Dialogs.About')" v-bind="attrs" v-on="on">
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
    </ss-tooltip>
</template>

<script lang="ts">
/** The versions of 0xUI, Moonraker and Klipper in a tooltip (Mainsail AboutDialog), with the Mainsail credit. */
import { Component, Mixins } from 'vue-property-decorator'
import { CircleHelp, Moon } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'

@Component({ components: { SsIcon, SsTooltip } })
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
.about__btn:hover {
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
