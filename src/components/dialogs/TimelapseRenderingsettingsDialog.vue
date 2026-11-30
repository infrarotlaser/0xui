<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Timelapse.RenderSettings')"
        :width="640"
        card-class="timelapse-rendersettings-dialog-panel">
        <div class="trs">
            <div class="trs__col">
                <ss-select v-model="variable_fps" :label="$t('Timelapse.Type')" :items="framerateTypeOptions" />
            </div>
            <div class="trs__col">
                <template v-if="variable_fps">
                    <ss-text-field
                        :value="variable_fps_min"
                        type="number"
                        :label="$t('Timelapse.MinFramerate')"
                        @input="variable_fps_min = toNumber($event)" />
                    <ss-text-field
                        :value="variable_fps_max"
                        type="number"
                        :label="$t('Timelapse.MaxFramerate')"
                        @input="variable_fps_max = toNumber($event)" />
                    <ss-text-field
                        :value="targetlength"
                        type="number"
                        :label="$t('Timelapse.Targetlength')"
                        @input="targetlength = toNumber($event)" />
                </template>
                <ss-text-field
                    v-else
                    :value="output_framerate"
                    type="number"
                    :label="$t('Timelapse.Framerate')"
                    @input="output_framerate = toNumber($event)" />
                <ss-text-field
                    :value="duplicatelastframe"
                    type="number"
                    :label="$t('Timelapse.DuplicateLastframe')"
                    @input="duplicatelastframe = toNumber($event)" />
            </div>
            <div class="trs__col">
                <div v-if="variable_fps" class="trs__stat">
                    <span class="trs__label">{{ $t('Timelapse.TargetFps') }}</span>
                    <span class="trs__value">{{ variableTargetFps }}</span>
                </div>
                <div class="trs__stat">
                    <span class="trs__label">{{ $t('Timelapse.EstimatedLength') }}</span>
                    <span class="trs__value">{{ estimatedVideoLength }}</span>
                </div>
            </div>
        </div>
        <template #actions>
            <ss-button variant="ghost" @click="close">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" :icon="icons.Clapperboard" @click="startRender">
                {{ $t('Timelapse.StartRender') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Timelapse render settings (Mainsail TimelapseRenderingsettingsDialog):
 * fixed or variable framerate, min/max fps and target length, duplicate last
 * frame, the target fps and estimated length, then machine.timelapse.render.
 * Each field saves through server/timelapse/saveSetting like upstream; unlike
 * upstream (which saved the raw text) values are saved as numbers.
 */
import { Component, Mixins, VModel } from 'vue-property-decorator'
import { Clapperboard } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import TimelapseMixin from '@/components/mixins/timelapse'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsSelect from '@/components/ss/SsSelect.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

@Component({ components: { SsButton, SsDialog, SsSelect, SsTextField } })
export default class TimelapseRenderingsettingsDialog extends Mixins(BaseMixin, TimelapseMixin) {
    @VModel({ type: Boolean }) showDialog!: boolean

    icons = { Clapperboard }

    get framerateTypeOptions(): { value: boolean; text: string }[] {
        return [
            { value: false, text: this.$t('Timelapse.Fixed').toString() },
            { value: true, text: this.$t('Timelapse.Variable').toString() },
        ]
    }

    toNumber(value: string): number {
        const n = Number(value)
        return Number.isFinite(n) ? n : 0
    }

    startRender(): void {
        this.$socket.emit('machine.timelapse.render', {})
        this.close()
    }

    close(): void {
        this.showDialog = false
    }
}
</script>

<style scoped>
.trs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
    align-items: start;
}
.trs__col {
    display: grid;
    gap: 12px;
    min-width: 0;
}
.trs__stat {
    display: grid;
    gap: 4px;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
    font-family: var(--ss-font);
}
.trs__label {
    color: var(--ss-text-faint);
    font-size: 11.5px;
}
.trs__value {
    color: var(--ss-text-strong);
    font-size: 15px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
@media (max-width: 599px) {
    .trs {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
