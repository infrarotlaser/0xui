<template>
    <button
        type="button"
        class="ext-tool"
        :data-active="active ? '' : null"
        :data-homed="homedAxes.includes('xyz') ? '' : null"
        :aria-pressed="String(active)"
        :disabled="printerIsPrintingOnly"
        @click="changeTool">
        <span v-if="color != null" class="ext-tool__dot" :style="{ backgroundColor: '#' + color }" />
        {{ name.toUpperCase() }}
    </button>
</template>

<script lang="ts">
/**
 * One tool change button (Mainsail ExtruderControlPanelToolsItem): sends the
 * macro's name; the active tool is highlighted (accent when homed, amber
 * otherwise) and the dot shows the spool's or the macro's color.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import { ServerSpoolmanStateSpool } from '@/store/server/spoolman/types'

@Component
export default class ExtruderControlPanelToolsItem extends Mixins(BaseMixin, ControlMixin) {
    @Prop({ type: String, required: true }) declare readonly name: string

    get macro(): Record<string, unknown> | undefined {
        const objectName = Object.keys(this.$store.state.printer).find(
            (key) => key.toLowerCase() === `gcode_macro ${this.name?.toLowerCase()}`
        )
        if (!objectName) return undefined

        return this.$store.state.printer[objectName] ?? {}
    }

    get active(): boolean {
        return (this.macro?.active as boolean | undefined) ?? false
    }

    get spoolId(): number | null {
        return (this.macro?.spool_id as number | undefined) ?? null
    }

    get spool(): ServerSpoolmanStateSpool | null {
        const spools: ServerSpoolmanStateSpool[] = this.$store.state.server.spoolman.spools ?? []
        return spools.find((spool) => spool.id === this.spoolId) ?? null
    }

    get color(): string | null {
        if (this.spool) return this.spool.filament?.color_hex ?? '000000'

        const color = (this.macro?.color ?? this.macro?.colour ?? null) as string | null
        if (color === '' || color === 'undefined') return null

        return color
    }

    changeTool(): void {
        this.doSend(this.name.toUpperCase())
    }
}
</script>

<style scoped>
.ext-tool {
    display: flex;
    flex: 1 1 0;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 0;
    height: var(--ss-control);
    padding: 0 4px;
    border: 0;
    background: none;
    color: var(--ss-text);
    font: 600 12.5px var(--ss-font);
    cursor: pointer;
    transition: background-color 0.12s ease;
}
.ext-tool + .ext-tool {
    box-shadow: inset 1px 0 0 var(--ss-line-faint);
}
.ext-tool:hover:not(:disabled):not([data-active]) {
    background: var(--ss-ink-2);
    color: var(--ss-text-strong);
}
.ext-tool:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.ext-tool:disabled {
    cursor: default;
    opacity: 0.45;
}
.ext-tool[data-active] {
    background: var(--ss-warning);
    color: #1a1a1d;
}
.ext-tool[data-active][data-homed] {
    background: var(--ss-accent);
    color: var(--ss-on-accent);
}
.ext-tool__dot {
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.35);
}
</style>
