<template>
    <ss-panel :title="$t('Ss.Firmware.Title')" card-class="machine-firmware-setup-panel" :collapsible="true">
        <template #buttons>
            <ss-button size="sm" variant="ghost" :icon="icons.EyeOff" @click="hide">
                {{ $t('Ss.Firmware.Setup.Hide') }}
            </ss-button>
        </template>
        <div class="fws">
            <p class="fws__intro">{{ $t('Ss.Firmware.Setup.Intro') }}</p>
            <ol class="fws__steps">
                <li>
                    <span class="fws__num">1</span>
                    <span>{{ $t('Ss.Firmware.Setup.StepSsh', { host }) }}</span>
                </li>
                <li>
                    <span class="fws__num">2</span>
                    <div class="fws__step">
                        <span>{{ $t('Ss.Firmware.Setup.StepRun') }}</span>
                        <machine-copy-field :label="$t('Ss.Firmware.Setup.Command')" :value="command" />
                    </div>
                </li>
                <li>
                    <span class="fws__num">3</span>
                    <span>{{ $t('Ss.Firmware.Setup.StepDone') }}</span>
                </li>
            </ol>
            <p class="fws__note">
                <ss-icon :icon="icons.Info" :size="14" />
                <span>{{ $t('Ss.Firmware.Setup.Requirements') }}</span>
            </p>
            <div class="fws__actions">
                <ss-button
                    size="sm"
                    :icon="icons.ExternalLink"
                    href="https://github.com/mjonuschat/aldis#readme"
                    target="_blank">
                    {{ $t('Ss.Firmware.Setup.About') }}
                </ss-button>
            </div>
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * Firmware updates need the aldis agent on the printer. While Moonraker can talk
 * to agents but aldis isn't installed, this shows how to install it: the one
 * command to run over SSH (a web page can't run it, and it asks for the sudo
 * password), what happens then, and what the boards need. Hide keeps it away
 * (Settings > Interface brings it back); once aldis is there the firmware panel
 * takes its place.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { ExternalLink, EyeOff, Info } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MachineCopyField from '@/components/panels/Machine/MachineCopyField.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import { ALDIS_INSTALL_COMMAND } from '@/store/server/firmware/helpers'

@Component({ components: { MachineCopyField, SsButton, SsIcon, SsPanel } })
export default class FirmwareSetup extends Mixins(BaseMixin) {
    icons = { ExternalLink, EyeOff, Info }

    command = ALDIS_INSTALL_COMMAND

    get host(): string {
        return this.$store.state.socket.hostname || window.location.hostname
    }

    hide(): void {
        this.$store.dispatch('gui/saveSetting', { name: 'uiSettings.hideFirmwareSetup', value: true })
    }
}
</script>

<style scoped>
.fws {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    padding: 0 16px 14px;
    color: var(--ss-text);
    font: 13px/1.5 var(--ss-font);
}
.fws__intro {
    margin: 0;
}
.fws__steps {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
}
.fws__steps li {
    display: grid;
    grid-template-columns: 22px minmax(0, 1fr);
    gap: 10px;
    align-items: start;
}
.fws__num {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--ss-ink-2);
    color: var(--ss-text-strong);
    font-size: 12px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
.fws__step {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    min-width: 0;
}
.fws__steps li > span:last-child {
    padding-top: 1px;
}
.fws__note {
    display: flex;
    gap: 8px;
    margin: 0;
    padding: 8px 10px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
    font-size: 12px;
}
.fws__note :deep(.ss-icon) {
    flex: none;
    margin-top: 2px;
    color: var(--ss-icon);
}
/* the whole command, so it can be read before it runs */
.fws__step :deep(.mcf__value) {
    padding: 8px 0;
    line-height: 1.5;
    white-space: normal;
    overflow-wrap: anywhere;
}
.fws__actions {
    display: flex;
}
</style>
