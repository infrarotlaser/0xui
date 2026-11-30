<template>
    <span
        class="mb"
        :class="{
            'mb--params': paramArray.length > 0,
            'mb--tinted': !!tone.css && !tone.custom,
            'mb--solid': tone.custom,
        }"
        :style="toneStyle">
        <ss-tooltip :disabled="!hasDescription" :text="description">
            <template #activator="{ on, attrs }">
                <button
                    type="button"
                    class="mb__main"
                    :disabled="disabled || loading"
                    :aria-busy="loading ? 'true' : null"
                    v-bind="attrs"
                    v-on="on"
                    @click="doSendMacro(macro.name)">
                    <ss-spinner v-if="loading" :size="14" class="mb__icon" />
                    <ss-icon v-else-if="icon" :icon="icon" :size="15" class="mb__icon" />
                    <span class="mb__label">{{ label }}</span>
                </button>
            </template>
        </ss-tooltip>
        <ss-popover v-if="paramArray.length" :width="paramsOverlayWidth" align="end" :label="macro.name">
            <template #activator="{ on, attrs, open }">
                <button
                    type="button"
                    class="mb__more"
                    :data-open="open ? '' : null"
                    :disabled="disabled"
                    :aria-label="$t('Ss.Macros.Parameters', { name: macro.name })"
                    v-bind="attrs"
                    v-on="on">
                    <ss-icon :icon="icons.ChevronDown" :size="14" />
                </button>
            </template>
            <form class="mbp" @submit.prevent="sendWithParams">
                <div class="mbp__head">
                    <span class="mbp__name">{{ macro.name }}</span>
                    <span v-if="hasDescription" class="mbp__desc">{{ description }}</span>
                </div>
                <div class="mbp__fields" :style="{ gridTemplateColumns: `repeat(${paramCols}, minmax(0, 1fr))` }">
                    <ss-text-field
                        v-for="name in paramArray"
                        :key="'param_' + name"
                        v-model="params[name].value"
                        :label="name"
                        :placeholder="params[name].default === null ? '' : String(params[name].default)"
                        mono>
                        <template v-if="params[name].value" #append>
                            <ss-button
                                variant="ghost"
                                size="sm"
                                icon-only
                                :icon="icons.RotateCcw"
                                :label="$t('Ss.Macros.UseDefault', { name })"
                                @click="params[name].value = null" />
                        </template>
                    </ss-text-field>
                </div>
                <ss-button variant="primary" type="submit" block :icon="icons.CornerDownLeft">
                    {{ $t('Panels.MacrosPanel.Send') }}
                </ss-button>
            </form>
        </ss-popover>
    </span>
</template>

<script lang="ts">
/**
 * A macro as a button (Mainsail MacroButton), used by the macros and macro
 * group panels, the extruder and AFC. The name sends the macro as is; the
 * arrow opens its parameters (a popover, a bottom sheet on phones) with the
 * defaults as placeholders. Same props (`macro`, `color`, `alias`,
 * `disabled`, `icon`), same G-code and loading key as upstream.
 */
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import { TranslateResult } from 'vue-i18n'
import { ChevronDown, CornerDownLeft, RotateCcw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { GuiMacrosStateMacrogroupMacro } from '@/store/gui/macros/types'
import { PrinterStateMacro } from '@/store/printer/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsPopover from '@/components/ss/SsPopover.vue'
import SsSpinner from '@/components/ss/SsSpinner.vue'
import SsTextField from '@/components/ss/SsTextField.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'
import { macroColor, MacroColor } from '@/components/inputs/macroColors'

interface param {
    type: 'int' | 'double' | 'string' | null
    default: string | number | null
    value: string | number | null
}

interface params {
    [key: string]: param
}

@Component({ components: { SsButton, SsIcon, SsPopover, SsSpinner, SsTextField, SsTooltip } })
export default class MacroButton extends Mixins(BaseMixin) {
    @Prop({ required: true }) declare readonly macro: GuiMacrosStateMacrogroupMacro | PrinterStateMacro
    @Prop({ default: 'primary' }) declare readonly color: string
    @Prop({ default: null }) declare readonly alias: string | TranslateResult
    @Prop({ default: false }) declare readonly disabled: boolean
    @Prop({ default: null }) declare readonly icon: SsIconSource | null

    DEFAULT_DESC = 'G-Code macro'
    icons = { ChevronDown, CornerDownLeft, RotateCcw }

    paramArray: string[] = []
    params: params = {}

    get klipperMacro(): PrinterStateMacro | undefined {
        return this.$store.getters['printer/getMacro'](this.macro.name)
    }

    get label(): string {
        return this.alias ? this.alias.toString() : this.macro.name.replace(/_/g, ' ')
    }

    get loading(): boolean {
        return this.loadings.includes('macro_' + this.macro.name)
    }

    get tone(): MacroColor {
        return macroColor(this.color)
    }

    get toneStyle(): Record<string, string> | null {
        if (!this.tone.css) return null
        const style: Record<string, string> = { '--mb-c': this.tone.css }
        if (this.tone.onColor) style['--mb-on'] = this.tone.onColor
        return style
    }

    get isGcodeStyle(): RegExpMatchArray | null {
        return this.macro.name.match(/[G|M]\d{1,3}/gm)
    }

    get paramCols(): number {
        if (this.isMobile) return 1
        return Math.min(4, Math.ceil(this.paramArray.length / 5))
    }

    get paramsOverlayWidth(): number {
        return Math.max(260, 200 * this.paramCols)
    }

    get description(): string {
        return this.klipperMacro?.description ?? ''
    }

    get hasDescription(): boolean {
        return !!this.description && this.description !== this.DEFAULT_DESC
    }

    @Watch('klipperMacro')
    klipperMacroChange(): void {
        this.refreshParams()
    }

    mounted(): void {
        this.refreshParams()
    }

    refreshParams(): void {
        this.paramArray.splice(0, this.paramArray.length)
        this.params = {}
        // Upstream read `.params` of an unknown macro and threw; such a button just has no parameters
        const macroParams = this.klipperMacro?.params ?? null
        if (macroParams === null) return

        Object.keys(macroParams).forEach((name: string) => {
            if (name.startsWith('_')) return
            this.paramArray.push(name)
            this.$set(this.params, name, {
                type: macroParams[name].type,
                default: macroParams[name].default,
                value: '',
            })
        })
    }

    /** `loadingName` is the macro, so the spinner also shows when it was sent with parameters. */
    doSendMacro(gcode: string, loadingName = gcode): void {
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, { loading: 'macro_' + loadingName })
    }

    sendWithParams(): void {
        const params: string[] = []
        this.paramArray.forEach((paramname: string) => {
            let value = this.params[paramname].value?.toString().trim()
            if (this.params[paramname].value !== null && value !== '') {
                let tmp: string = paramname
                if (value?.includes(' ')) value = `"${value}"`
                tmp += this.isGcodeStyle ? value : `=${value}`
                params.push(tmp)
            }
        })

        this.doSendMacro(this.macro.name + ' ' + params.join(' '), this.macro.name)
    }
}
</script>

<style scoped>
.mb {
    --mb-bg: var(--ss-raised);
    --mb-fg: var(--ss-text-strong);
    --mb-hover: var(--ss-raised-2);
    --mb-line: rgba(255, 255, 255, 0.06);
    display: inline-flex;
    align-items: stretch;
    min-width: 0;
    max-width: 100%;
    border-radius: var(--ss-r-md);
    vertical-align: middle;
}
.mb--tinted {
    --mb-bg: color-mix(in srgb, var(--mb-c) 16%, var(--ss-raised));
    --mb-fg: color-mix(in srgb, var(--mb-c) 45%, #fff);
    --mb-hover: color-mix(in srgb, var(--mb-c) 26%, var(--ss-raised));
    --mb-line: color-mix(in srgb, var(--mb-c) 30%, transparent);
}
.mb--solid {
    --mb-bg: var(--mb-c);
    --mb-fg: var(--mb-on, #fff);
    --mb-hover: color-mix(in srgb, var(--mb-c) 86%, #fff);
    --mb-line: rgba(0, 0, 0, 0.18);
}
/* SsTooltip wraps the main button in two spans; they must stretch for `class="w-100"` (AFC) */
.mb > :first-child,
.mb :deep(.ss-tip-host) {
    display: flex;
    flex: 1 1 auto;
    min-width: 0;
}
.mb__main,
.mb__more {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: var(--ss-control);
    border: 0;
    background: var(--mb-bg);
    color: var(--mb-fg);
    cursor: pointer;
    transition:
        background-color 0.12s ease,
        transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.mb__main {
    flex: 1 1 auto;
    gap: 7px;
    min-width: 0;
    padding: 0 12px;
    border-radius: var(--ss-r-md);
    font: 500 12px var(--ss-mono);
    letter-spacing: -0.01em;
}
.mb--params .mb__main {
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
}
.mb__more {
    flex: none;
    width: 28px;
    padding: 0;
    border-top-right-radius: var(--ss-r-md);
    border-bottom-right-radius: var(--ss-r-md);
    box-shadow: inset 1px 0 0 var(--mb-line);
}
.mb__more[data-open] {
    background: var(--mb-hover);
}
.mb__main:hover:not(:disabled),
.mb__more:hover:not(:disabled) {
    background: var(--mb-hover);
}
.mb__main:active:not(:disabled) {
    transform: scale(0.97);
}
.mb__main:focus-visible,
.mb__more:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 1px;
}
.mb__main:disabled,
.mb__more:disabled {
    cursor: default;
    opacity: 0.45;
}
.mb__icon {
    flex: none;
    color: inherit;
}
.mb__more :deep(.ss-icon) {
    color: inherit;
    opacity: 0.75;
}
.mb__label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.mbp {
    display: grid;
    gap: 12px;
    padding: 14px;
    font-family: var(--ss-font);
}
.mbp__head {
    display: grid;
    gap: 3px;
}
.mbp__name {
    color: var(--ss-text-strong);
    font: 600 13px var(--ss-mono);
    overflow-wrap: anywhere;
}
.mbp__desc {
    color: var(--ss-text-faint);
    font-size: 12px;
    line-height: 1.45;
}
.mbp__fields {
    display: grid;
    gap: 10px;
}
</style>
