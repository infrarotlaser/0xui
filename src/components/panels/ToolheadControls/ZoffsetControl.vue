<template>
    <div class="zo">
        <div class="zo__head">
            <ss-icon :icon="icons.Layers" :size="16" class="zo__icon" />
            <span class="zo__label">{{ $t('Panels.ZoffsetPanel.Headline') }}</span>
            <span class="zo__value">{{ zOffset }}</span>
            <span class="zo__spacer" />
            <ss-button
                v-if="z_gcode_offset !== 0"
                variant="ghost"
                size="sm"
                :icon="icons.Eraser"
                :loading="loadings.includes('babySteppingClear')"
                @click="clearZOffset">
                {{ $t('Panels.ZoffsetPanel.Clear') }}
            </ss-button>
            <ss-button
                v-if="showSaveButton"
                variant="ghost"
                size="sm"
                :icon="icons.Save"
                class="zo__save"
                @click="saveZOffset">
                {{ $t('Buttons.Save') }}
            </ss-button>
        </div>
        <div class="zo__groups">
            <div class="zo__group" role="group" :aria-label="$t('Ss.Toolhead.ZOffsetDown')">
                <button
                    v-for="offset in offsetsDown"
                    :key="`down-${offset}`"
                    type="button"
                    class="zo__btn"
                    :aria-label="`${$t('Panels.ZoffsetPanel.Headline')} −${offset}`"
                    @click="sendBabyStepDown(offset)">
                    −{{ offset }}
                </button>
                <span class="zo__cap" aria-hidden="true"><ss-icon :icon="icons.ArrowDownToLine" :size="14" /></span>
            </div>
            <div class="zo__group" role="group" :aria-label="$t('Ss.Toolhead.ZOffsetUp')">
                <span class="zo__cap" aria-hidden="true"><ss-icon :icon="icons.ArrowUpFromLine" :size="14" /></span>
                <button
                    v-for="offset in offsetsZ"
                    :key="`up-${offset}`"
                    type="button"
                    class="zo__btn"
                    :aria-label="`${$t('Panels.ZoffsetPanel.Headline')} +${offset}`"
                    @click="sendBabyStepUp(offset)">
                    +{{ offset }}
                </button>
            </div>
        </div>
        <zoffset-save-dialog v-model="saveOffsetDialog" />
    </div>
</template>

<script lang="ts">
/**
 * Z offset baby steps (Mainsail ZoffsetControl): the current offset, clear,
 * save to the probe or endstop when Klipper supports it, and a down and an
 * up group of the configured offsets. Lowering sits left, raising right;
 * on narrow cards they stack. Same commands as upstream, minus its trailing
 * space when the printer isn't homed.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { ArrowDownToLine, ArrowUpFromLine, Eraser, Layers, Save } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ZoffsetMixin from '@/components/mixins/zoffset'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import ZoffsetSaveDialog from '@/components/panels/ToolheadControls/ZoffsetSaveDialog.vue'

@Component({ components: { SsButton, SsIcon, ZoffsetSaveDialog } })
export default class ZoffsetControl extends Mixins(BaseMixin, ZoffsetMixin) {
    icons = { ArrowDownToLine, ArrowUpFromLine, Eraser, Layers, Save }

    saveOffsetDialog = false

    get offsetsZ(): number[] {
        return this.$store.state.gui.control.offsetsZ ?? []
    }

    get offsetsDown(): number[] {
        return this.offsetsZ.slice().reverse()
    }

    get homed_axis(): string {
        return this.$store.state.printer.toolhead?.homed_axes ?? ''
    }

    get offsetZSaveOption(): string | null {
        return this.$store.state.gui.control.offsetZSaveOption ?? null
    }

    get move(): string {
        return this.homed_axis === 'xyz' ? ' MOVE=1' : ''
    }

    send(gcode: string, loading?: string): void {
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, loading ? { loading } : undefined)
    }

    sendBabyStepDown(offset: number): void {
        this.send(`SET_GCODE_OFFSET Z_ADJUST=-${offset}${this.move}`, 'babyStepDown')
    }

    sendBabyStepUp(offset: number): void {
        this.send(`SET_GCODE_OFFSET Z_ADJUST=+${offset}${this.move}`, 'babyStepUp')
    }

    clearZOffset(): void {
        this.send('SET_GCODE_OFFSET Z=0' + this.move, 'babySteppingClear')
    }

    saveZOffset(): void {
        this.send(this.offsetZSaveOption ?? this.autoSaveZOffsetOption)
        this.saveOffsetDialog = true
    }
}
</script>

<style scoped>
.zo {
    display: grid;
    gap: 8px;
    font-family: var(--ss-font);
}
.zo__head {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
}
.zo__icon {
    color: var(--ss-icon);
}
.zo__label {
    color: var(--ss-text);
    font-size: 12.5px;
    font-weight: 500;
}
.zo__value {
    color: var(--ss-text-strong);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
}
.zo__spacer {
    flex: 1;
}
.zo__save {
    color: var(--ss-accent-text);
}
.zo__save :deep(.ss-icon) {
    color: var(--ss-accent-text);
}
.zo__groups {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
}
.zo__group {
    display: flex;
    overflow: hidden;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
}
.zo__cap {
    display: grid;
    flex: none;
    place-items: center;
    width: 26px;
    color: var(--ss-icon-faint);
}
.zo__btn {
    flex: 1 1 0;
    min-width: 0;
    height: var(--ss-control);
    padding: 0 2px;
    border: 0;
    background: none;
    color: var(--ss-text);
    font: 500 12px var(--ss-font);
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    transition: background-color 0.12s ease;
}
.zo__btn + .zo__btn,
.zo__cap + .zo__btn,
.zo__btn + .zo__cap {
    box-shadow: inset 1px 0 0 var(--ss-line-faint);
}
.zo__btn:hover {
    background: var(--ss-ink-2);
    color: var(--ss-text-strong);
}
.zo__btn:active {
    background: var(--ss-ink-3);
}
.zo__btn:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
@container (max-width: 480px) {
    .zo__groups {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
