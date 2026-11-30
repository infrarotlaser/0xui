<template>
    <ss-panel
        v-if="klipperState === 'ready' && existsPrinterConfig && missingConfigs.length"
        :icon="icons.CircleAlert"
        :title="$t('Panels.MinSettingsPanel.MissingConfiguration')"
        collapsible
        tone="warning"
        card-class="min-settings-panel">
        <div class="min">
            <ul class="min__list">
                <li v-for="module in missingConfigs" :key="module">
                    <code>{{ module }}</code>
                    {{ $t('Panels.MinSettingsPanel.IsNotDefinedInConfig') }}
                </li>
            </ul>
            <p v-if="mainsailCfgExists" class="min__hint">{{ $t('Panels.MinSettingsPanel.IncludeMainsailCfg') }}</p>
            <ss-button :icon="icons.Info" href="https://docs.mainsail.xyz/setup/configuration" target="_blank">
                {{ $t('Panels.MinSettingsPanel.MoreInformation') }}
            </ss-button>
        </div>
    </ss-panel>
</template>

<script lang="ts">
/**
 * Warns about config sections Mainsail needs (Mainsail MinSettingsPanel):
 * the modules from printer/checkNecessaryConfig, the include hint when a
 * mainsail.cfg exists, and a link to the setup docs.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { CircleAlert, Info } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsButton from '@/components/ss/SsButton.vue'
import SsPanel from '@/components/ss/SsPanel.vue'

@Component({ components: { SsButton, SsPanel } })
export default class MinSettingsPanel extends Mixins(BaseMixin) {
    icons = { CircleAlert, Info }

    get existsPrinterConfig(): boolean {
        return this.$store.getters['printer/existPrinterConfig'] ?? false
    }

    get missingConfigs(): string[] {
        return this.$store.getters['printer/checkNecessaryConfig'] ?? []
    }

    get mainsailCfgExists(): boolean {
        return this.$store.getters['files/checkConfigFile']('mainsail.cfg') ?? false
    }
}
</script>

<style scoped>
.min {
    display: grid;
    gap: 12px;
    justify-items: start;
    padding: 4px 18px 18px;
    font-size: 13px;
}
.min__list {
    display: grid;
    gap: 6px;
    margin: 0;
    padding-left: 18px;
    color: var(--ss-warning-text);
}
.min__list code {
    padding: 1px 6px;
    border-radius: 4px;
    background: var(--ss-warning-soft);
    color: var(--ss-warning-text);
    font: 12px var(--ss-mono);
}
.min__hint {
    margin: 0;
    color: var(--ss-warning-text);
    line-height: 1.5;
}
</style>
