<template>
    <div>
        <div class="set-card">
            <div class="set-body">
                <div class="d-flex align-center">
                    <ss-icon :icon="icons.Grid3x3" :size="18" style="opacity: 0.7" />
                    <div class="set-title mx-n2">
                        {{ $t('Settings.HeightmapTab.Heightmap') }}
                    </div>
                    <div class="set-sep" />
                </div>
                <settings-row
                    :title="$t('Settings.HeightmapTab.DefaultOrientation')"
                    :sub-title="$t('Settings.HeightmapTab.DefaultOrientationDescription')">
                    <ss-select v-model="defaultOrientation" :items="availableOrientations" class="set-ctl" />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.HeightmapTab.ColorSchemes')">
                    <ss-select v-model="colorScheme" :items="availableColorSchemes" class="set-ctl" />
                </settings-row>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import Panel from '@/components/ui/Panel.vue'
import { Grid3x3 } from 'lucide'

@Component({
    components: {
        Panel,
        SettingsRow,
    },
})
export default class SettingsHeightmapTab extends Mixins(BaseMixin) {
    icons = { Grid3x3 }

    get availableOrientations() {
        return [
            {
                text: this.$t('Settings.HeightmapTab.Orientations.RightFront'),
                value: 'rightFront',
            },
            {
                text: this.$t('Settings.HeightmapTab.Orientations.LeftFront'),
                value: 'leftFront',
            },
            {
                text: this.$t('Settings.HeightmapTab.Orientations.Front'),
                value: 'front',
            },
            {
                text: this.$t('Settings.HeightmapTab.Orientations.Top'),
                value: 'top',
            },
        ]
    }

    get defaultOrientation() {
        return this.$store.state.gui.heightmap.defaultOrientation
    }

    set defaultOrientation(newVal) {
        this.$store.dispatch('gui/heightmap/saveSetting', { name: 'defaultOrientation', value: newVal })
    }

    get availableColorSchemes() {
        return [
            {
                text:
                    this.$t('Settings.HeightmapTab.Schemes.Portland') +
                    ' ' +
                    this.$t('Settings.HeightmapTab.IsDefault'),
                value: 'portland',
            },
            {
                text: this.$t('Settings.HeightmapTab.Schemes.Spring'),
                value: 'spring',
            },
            {
                text: this.$t('Settings.HeightmapTab.Schemes.Hot'),
                value: 'hot',
            },
            {
                text: this.$t('Settings.HeightmapTab.Schemes.Hsv'),
                value: 'hsv',
            },
            {
                text: this.$t('Settings.HeightmapTab.Schemes.GrayScale'),
                value: 'grayScale',
            },
        ]
    }

    get colorScheme() {
        return this.$store.state.gui.heightmap.activecolorscheme
    }

    set colorScheme(newVal) {
        this.$store.dispatch('gui/heightmap/saveSetting', { name: 'activecolorscheme', value: newVal })
    }

    @Watch('colorScheme')
    colorSchemeChanged(newVal: number) {
        this.colorScheme = newVal
    }
}
</script>
