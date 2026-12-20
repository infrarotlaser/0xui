<template>
    <div v-if="showCoordinates || showPosition" class="mtc">
        <div v-if="showPosition" class="mtc__meta">
            <span class="mtc__item">
                <ss-icon :icon="icons.LocateFixed" :size="14" />
                <span>{{ $t('Panels.ToolheadControlPanel.Position') }}: {{ displayPositionAbsolute }}</span>
            </span>
            <span v-if="currentProfileName" class="mtc__item mtc__item--end" :title="$t('Ss.Toolhead.BedMesh')">
                <ss-icon :icon="icons.Grid3x3" :size="14" />
                <span class="mtc__trunc">{{ currentProfileName }}</span>
            </span>
        </div>
        <div v-if="showCoordinates" class="mtc__fields">
            <move-to-input
                v-model="input.x.pos"
                :label="livePositions.x"
                suffix="X"
                :step="0.01"
                :current-pos="gcodePositions.x"
                :readonly="isPrinting"
                :disabled="!xAxisHomed"
                @submit="sendCmd" />
            <move-to-input
                v-model="input.y.pos"
                :label="livePositions.y"
                suffix="Y"
                :step="0.01"
                :current-pos="gcodePositions.y"
                :readonly="isPrinting"
                :disabled="!yAxisHomed"
                @submit="sendCmd" />
            <move-to-input
                v-model="input.z.pos"
                :label="livePositions.z"
                suffix="Z"
                :step="0.001"
                :current-pos="gcodePositions.z"
                :readonly="isPrinting"
                :disabled="!zAxisHomed"
                @submit="sendCmd" />
        </div>
    </div>
</template>

<script lang="ts">
/**
 * Positioning mode, loaded bed mesh and the X/Y/Z move-to fields (Mainsail
 * MoveToControl). Enter in any field moves the changed axes, Z first, with
 * _CLIENT_LINEAR_MOVE when it exists or G90/G1 inside a saved G-code state.
 * Unlike upstream, an empty or non-numeric field is skipped instead of sent.
 */
import { Component, Mixins, Watch } from 'vue-property-decorator'
import { Grid3x3, LocateFixed } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import MoveToInput from '@/components/inputs/MoveToInput.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

interface MoveToAxisInput {
    pos: string
}

interface MoveToInputs {
    x: MoveToAxisInput
    y: MoveToAxisInput
    z: MoveToAxisInput
}

@Component({ components: { MoveToInput, SsIcon } })
export default class MoveToControl extends Mixins(BaseMixin, ControlMixin) {
    icons = { Grid3x3, LocateFixed }

    input: MoveToInputs = {
        x: { pos: '' },
        y: { pos: '' },
        z: { pos: '' },
    }

    get isPrinting(): boolean {
        return ['printing'].includes(this.printer_state)
    }

    get displayPositionAbsolute(): string {
        return (
            this.positionAbsolute
                ? this.$t('Panels.ToolheadControlPanel.Absolute')
                : this.$t('Panels.ToolheadControlPanel.Relative')
        ).toString()
    }

    get positionAbsolute(): boolean {
        return this.$store.state.printer.gcode_move?.absolute_coordinates ?? true
    }

    get livePositions(): { x: string; y: string; z: string } {
        const pos = this.$store.state.printer.motion_report?.live_position ?? [0, 0, 0]
        return {
            x: pos[0]?.toFixed(2) ?? '--',
            y: pos[1]?.toFixed(2) ?? '--',
            z: pos[2]?.toFixed(3) ?? '--',
        }
    }

    get gcodePositions(): { x: string; y: string; z: string } {
        const pos = this.$store.state.printer.gcode_move?.gcode_position ?? [0, 0, 0]
        return {
            x: pos[0]?.toFixed(2) ?? '--',
            y: pos[1]?.toFixed(2) ?? '--',
            z: pos[2]?.toFixed(3) ?? '--',
        }
    }

    get currentProfileName(): string {
        return this.$store.state.printer.bed_mesh?.profile_name ?? ''
    }

    get showPosition(): boolean {
        return this.$store.state.gui.view.toolhead.showPosition ?? true
    }

    get showCoordinates(): boolean {
        return this.$store.state.gui.view.toolhead.showCoordinates ?? true
    }

    @Watch('gcodePositions.x', { immediate: true })
    updatePositionX(newVal: string): void {
        this.input.x.pos = newVal
    }

    @Watch('gcodePositions.y', { immediate: true })
    updatePositionY(newVal: string): void {
        this.input.y.pos = newVal
    }

    @Watch('gcodePositions.z', { immediate: true })
    updatePositionZ(newVal: string): void {
        this.input.z.pos = newVal
    }

    /** The axis' target when it changed and is a number, else null. */
    target(axis: 'x' | 'y' | 'z'): string | null {
        const pos = String(this.input[axis].pos ?? '').trim()
        if (pos === '' || pos === this.gcodePositions[axis] || !Number.isFinite(Number(pos))) return null
        return pos
    }

    sendCmd(): void {
        const x = this.target('x')
        const y = this.target('y')
        const z = this.target('z')
        if (x === null && y === null && z === null) return

        const gcode: string[] = []
        if (!this.existsClientLinearMoveMacro) {
            gcode.push('SAVE_GCODE_STATE NAME=_ui_movement')
            gcode.push('G90')
        }

        if (z !== null) {
            if (this.existsClientLinearMoveMacro)
                gcode.push(`_CLIENT_LINEAR_MOVE Z=${z} F=${this.feedrateZ * 60} ABSOLUTE=1`)
            else gcode.push(`G1 Z${z} F${this.feedrateZ * 60}`)
        }

        if (x !== null || y !== null) {
            if (this.existsClientLinearMoveMacro) {
                const xPos = x !== null ? ` X=${x}` : ''
                const yPos = y !== null ? ` Y=${y}` : ''
                gcode.push(`_CLIENT_LINEAR_MOVE${xPos}${yPos} F=${this.feedrateXY * 60} ABSOLUTE=1`)
            } else {
                const xPos = x !== null ? ` X${x}` : ''
                const yPos = y !== null ? ` Y${y}` : ''
                gcode.push(`G1${xPos}${yPos} F${this.feedrateXY * 60}`)
            }
        }

        if (!this.existsClientLinearMoveMacro) gcode.push('RESTORE_GCODE_STATE NAME=_ui_movement')

        const gcodeStr = gcode.join('\n')
        this.$store.dispatch('server/addEvent', { message: gcodeStr, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcodeStr })
    }
}
</script>

<style scoped>
.mtc {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    font-family: var(--ss-font);
}
.mtc__meta {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    color: var(--ss-text);
    font-size: 12.5px;
}
.mtc__item {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    white-space: nowrap;
}
.mtc__item :deep(.ss-icon) {
    flex: none;
    color: var(--ss-icon);
}
.mtc__item--end {
    margin-left: auto;
}
.mtc__trunc {
    overflow: hidden;
    text-overflow: ellipsis;
}
.mtc__fields {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
}
@container (max-width: 300px) {
    .mtc__fields {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
