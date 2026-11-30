<template>
    <component
        :is="tag"
        :class="classes"
        :type="tag === 'button' ? type : null"
        :disabled="tag === 'button' ? isDisabled : null"
        :aria-disabled="tag !== 'button' && isDisabled ? 'true' : null"
        :aria-busy="loading ? 'true' : null"
        :aria-label="iconOnly ? label : null"
        :title="iconOnly ? label : null"
        :href="resolvedHref"
        :target="target"
        :data-open="active ? '' : null"
        v-on="listeners">
        <ss-spinner v-if="loading" :size="iconSize" />
        <ss-icon v-else-if="icon" :icon="icon" :size="iconSize" />
        <span v-if="!iconOnly && hasLabel" class="ss-btn__label">
            <slot>{{ label }}</slot>
        </span>
        <ss-icon v-if="iconRight && !iconOnly" :icon="iconRight" :size="iconSize" class="ss-btn__trail" />
    </component>
</template>

<script lang="ts">
/**
 * The kit's button. Variants: default (ink fill), primary (accent), danger
 * (soft red), solid-danger (confirming a destructive action), ghost (no fill
 * at rest). Presses scale on a snappy spring; a filled button keeps its own
 * color under the pointer.
 */
import Vue from 'vue'
import { Component, Prop } from 'vue-property-decorator'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsSpinner from '@/components/ss/SsSpinner.vue'

export type SsButtonVariant = 'default' | 'primary' | 'danger' | 'solid-danger' | 'ghost'

@Component({ components: { SsIcon, SsSpinner } })
export default class SsButton extends Vue {
    @Prop({ type: String, default: 'default' }) declare readonly variant: SsButtonVariant
    @Prop({ type: String, default: 'md' }) declare readonly size: 'md' | 'sm'
    @Prop({ type: [Array, String], default: null }) declare readonly icon: SsIconSource | null
    @Prop({ type: [Array, String], default: null }) declare readonly iconRight: SsIconSource | null
    @Prop({ type: Boolean, default: false }) declare readonly iconOnly: boolean
    /** Text for the button; for icon-only buttons it becomes the accessible name and tooltip. */
    @Prop({ type: String, default: '' }) declare readonly label: string
    @Prop({ type: Boolean, default: false }) declare readonly loading: boolean
    @Prop({ type: Boolean, default: false }) declare readonly disabled: boolean
    @Prop({ type: Boolean, default: false }) declare readonly block: boolean
    /** Keeps the pressed look while a popover it opened is showing. */
    @Prop({ type: Boolean, default: false }) declare readonly active: boolean
    @Prop({ type: [String, Object], default: null }) declare readonly to: string | Record<string, unknown> | null
    @Prop({ type: String, default: null }) declare readonly href: string | null
    @Prop({ type: String, default: null }) declare readonly target: string | null
    @Prop({ type: String, default: 'button' }) declare readonly type: 'button' | 'submit'

    get tag(): string {
        return this.to || this.href ? 'a' : 'button'
    }

    get resolvedHref(): string | null {
        if (this.to) return this.$router.resolve(this.to).href
        return this.href
    }

    get isDisabled(): boolean {
        return this.disabled || this.loading
    }

    get iconSize(): number {
        return this.size === 'sm' ? 14 : 16
    }

    get hasLabel(): boolean {
        return !!this.$slots.default || this.label !== ''
    }

    get classes(): Record<string, boolean> {
        return {
            'ss-btn': true,
            [`ss-btn--${this.variant}`]: true,
            'ss-btn--sm': this.size === 'sm',
            'ss-btn--icon': this.iconOnly,
            'ss-btn--block': this.block,
            'ss-btn--disabled': this.isDisabled,
        }
    }

    get listeners(): Record<string, unknown> {
        return {
            ...this.$listeners,
            click: (e: MouseEvent) => {
                if (this.isDisabled) {
                    e.preventDefault()
                    return
                }
                this.$emit('click', e)
                // In-app links navigate with the router unless the user asked for a new tab
                const newTab = e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || this.target === '_blank'
                if (this.to && !newTab && !e.defaultPrevented) {
                    e.preventDefault()
                    this.$router.push(this.to).catch(() => {})
                }
            },
        }
    }
}
</script>

<style scoped>
.ss-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    flex: none;
    height: var(--ss-control);
    padding: 0 13px;
    border: 0;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-2);
    color: var(--ss-text-strong);
    font: 500 13px/1 var(--ss-font);
    white-space: nowrap;
    text-decoration: none;
    cursor: pointer;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
    transition:
        transform var(--ss-d-snappy) var(--ss-e-snappy),
        background-color 0.15s ease,
        color 0.15s ease,
        opacity 0.2s ease;
}
.ss-btn :deep(.ss-icon) {
    color: var(--ss-icon);
}
.ss-btn:active:not(.ss-btn--disabled) {
    transform: scale(0.96);
}
.ss-btn[data-open] {
    background: var(--ss-ink-4);
}
.ss-btn:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
}
@media (hover: hover) {
    .ss-btn:hover:not(.ss-btn--disabled) {
        background: var(--ss-ink-3);
    }
    .ss-btn--primary:hover:not(.ss-btn--disabled) {
        background: var(--ss-accent-hover);
    }
    .ss-btn--danger:hover:not(.ss-btn--disabled) {
        background: rgba(239, 68, 68, 0.24);
    }
    .ss-btn--ghost:hover:not(.ss-btn--disabled) {
        background: var(--ss-ink-2);
        color: var(--ss-text-strong);
    }
}

.ss-btn--primary {
    background: var(--ss-accent);
    color: var(--ss-on-accent);
}
.ss-btn--primary :deep(.ss-icon) {
    color: var(--ss-on-accent);
}
.ss-btn--danger {
    background: var(--ss-danger-soft);
    color: var(--ss-danger-text);
}
.ss-btn--danger :deep(.ss-icon) {
    color: var(--ss-danger-text);
}
.ss-btn--solid-danger {
    background: var(--ss-danger);
    color: #fff;
}
.ss-btn--solid-danger :deep(.ss-icon) {
    color: #fff;
}
.ss-btn--ghost {
    background: transparent;
    color: var(--ss-text);
}

.ss-btn--sm {
    height: 28px;
    padding: 0 10px;
    font-size: 12px;
}
.ss-btn--icon {
    width: var(--ss-control);
    padding: 0;
}
.ss-btn--sm.ss-btn--icon {
    width: 28px;
}
.ss-btn--block {
    display: flex;
    width: 100%;
}
.ss-btn--disabled {
    opacity: 0.4;
    cursor: default;
}
.ss-btn__label {
    overflow: hidden;
    text-overflow: ellipsis;
}
/* Mainsail's locale has lowercase button strings ("print") that Vuetify uppercased */
.ss-btn__label::first-letter {
    text-transform: uppercase;
}
.ss-btn__trail {
    margin-left: auto;
}

@media (pointer: coarse) {
    .ss-btn--sm {
        height: 36px;
    }
    .ss-btn--sm.ss-btn--icon {
        width: 36px;
    }
}
</style>
