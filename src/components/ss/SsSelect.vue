<template>
    <div class="ss-sel" :class="{ 'ss-sel--disabled': disabled }">
        <span v-if="label" :id="labelId" class="ss-sel__label">{{ label }}</span>
        <ss-menu :items="menuItems" :label="label || null" :width="menuWidth" align="start">
            <template #activator="{ on, attrs, open }">
                <button
                    type="button"
                    class="ss-sel__btn"
                    :class="{ 'ss-sel__btn--open': open }"
                    :disabled="disabled"
                    :aria-labelledby="label ? labelId : null"
                    v-bind="attrs"
                    v-on="on">
                    <span class="ss-sel__value" :class="{ 'ss-sel__value--empty': !selectedText }">
                        {{ selectedText || placeholder }}
                    </span>
                    <ss-icon :icon="icons.ChevronDown" :size="16" class="ss-sel__chev" />
                </button>
            </template>
        </ss-menu>
        <span v-if="hint" class="ss-sel__hint">{{ hint }}</span>
    </div>
</template>

<script lang="ts">
/**
 * A labeled dropdown (replaces v-select): items as strings or
 * `{ text, value, disabled }` (also `item-text` / `item-value` keys).
 * `multiple` keeps the menu open and toggles values in an array.
 * v-model: `value` / `input`, plus `change`.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import { ChevronDown } from 'lucide'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Option = string | number | Record<string, any>

let uid = 0

@Component({ components: { SsIcon, SsMenu } })
export default class SsSelect extends Vue {
    @Prop({ default: null }) declare readonly value: unknown
    @Prop({ type: Array, default: () => [] }) declare readonly items: Option[]
    @Prop({ type: String, default: 'text' }) declare readonly itemText: string
    @Prop({ type: String, default: 'value' }) declare readonly itemValue: string
    @Prop({ type: String, default: '' }) declare readonly label: string
    @Prop({ type: String, default: '' }) declare readonly placeholder: string
    @Prop({ type: String, default: '' }) declare readonly hint: string
    @Prop({ type: Boolean, default: false }) declare readonly multiple: boolean
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean
    @Prop({ type: Number, default: 240 }) declare readonly menuWidth: number

    icons = { ChevronDown }
    labelId = `ss-sel-${++uid}`

    textOf(option: Option): string {
        if (typeof option === 'object' && option !== null)
            return String(option[this.itemText] ?? option[this.itemValue])
        return String(option)
    }

    valueOf(option: Option): unknown {
        if (typeof option === 'object' && option !== null)
            return this.itemValue in option ? option[this.itemValue] : option[this.itemText]
        return option
    }

    isSelected(option: Option): boolean {
        const v = this.valueOf(option)
        if (this.multiple) return Array.isArray(this.value) && this.value.includes(v)
        return this.value === v
    }

    get selectedText(): string {
        return this.items
            .filter((o) => this.isSelected(o))
            .map((o) => this.textOf(o))
            .join(', ')
    }

    get menuItems(): SsMenuItem[] {
        return this.items.map((option) => ({
            label: this.textOf(option),
            selected: this.isSelected(option),
            disabled: typeof option === 'object' && option !== null ? !!option.disabled : false,
            keepOpen: this.multiple,
            action: () => this.choose(option),
        }))
    }

    choose(option: Option): void {
        const v = this.valueOf(option)
        let next: unknown = v
        if (this.multiple) {
            const current = Array.isArray(this.value) ? this.value : []
            next = current.includes(v) ? current.filter((x) => x !== v) : [...current, v]
        }
        this.$emit('input', next)
        this.$emit('change', next)
    }
}
</script>

<style scoped>
.ss-sel {
    display: grid;
    /* the column follows the room it has, so a long value ellipsizes instead of pushing out */
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
    min-width: 0;
    font-family: var(--ss-font);
}
.ss-sel--disabled {
    opacity: 0.5;
}
.ss-sel__label {
    color: var(--ss-text);
    font-size: 12px;
    font-weight: 500;
}
.ss-sel__btn {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: var(--ss-control);
    padding: 0 10px 0 12px;
    border: 0;
    border-radius: var(--ss-r-md);
    background: var(--ss-well);
    box-shadow: inset 0 0 0 1px var(--ss-line);
    color: var(--ss-text-strong);
    font: 13.5px var(--ss-font);
    text-align: left;
    cursor: pointer;
}
.ss-sel__btn:disabled {
    cursor: default;
}
.ss-sel__btn--open,
.ss-sel__btn:focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 1.5px var(--ss-accent);
}
.ss-sel__value {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.ss-sel__value--empty {
    color: var(--ss-text-faint);
}
.ss-sel__chev {
    flex: none;
    color: var(--ss-icon);
    transition: transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.ss-sel__btn--open .ss-sel__chev {
    transform: rotate(180deg);
}
.ss-sel__hint {
    color: var(--ss-text-faint);
    font-size: 11.5px;
}
</style>
