<template>
    <nav class="shell-nav" :class="`shell-nav--${variant}`" :aria-label="$t('Ss.Shell.MainNavigation')">
        <div class="shell-nav__brand">
            <router-link to="/" class="shell-nav__logo" :aria-label="printerName">
                <inline-svg v-if="sidebarLogo && isSvgLogo" :src="sidebarLogo" class="shell-nav__logo-img" />
                <img v-else-if="sidebarLogo" :src="sidebarLogo" class="shell-nav__logo-img" alt="" />
                <zerox-logo v-else :color="logoColor" class="shell-nav__logo-img" />
            </router-link>
            <div v-if="variant === 'full'" class="shell-nav__name">
                <span class="shell-nav__printer" :title="printerName">{{ printerName }}</span>
                <span class="shell-nav__app">0xUI</span>
            </div>
            <shell-printer-selector v-if="variant === 'full' && countPrinters" class="shell-nav__switch" />
        </div>

        <div ref="list" class="shell-nav__list" @click="onListClick">
            <span class="shell-nav__ind" :style="indicatorStyle" aria-hidden="true" />
            <template v-for="(point, i) in visibleNaviPoints">
                <component
                    :is="point.type === 'link' ? 'a' : 'router-link'"
                    :key="`${point.type}-${point.to || point.href}-${i}`"
                    ref="item"
                    class="shell-nav__item"
                    :to="point.type === 'link' ? null : point.to"
                    :href="point.type === 'link' ? point.href : null"
                    :target="point.target || null"
                    :rel="point.target === '_blank' ? 'noopener' : null"
                    :aria-current="isActive(point) ? 'page' : null"
                    :data-active="isActive(point) ? '' : null"
                    :title="variant === 'rail' ? point.title : null">
                    <ss-icon :icon="iconFor(point)" :size="variant === 'rail' ? 20 : 18" />
                    <span class="shell-nav__label">{{ point.title }}</span>
                </component>
                <div v-if="point.to === '/allPrinters'" :key="`sep-${i}`" class="shell-nav__sep" role="separator" />
            </template>
        </div>

        <div class="shell-nav__foot">
            <about-dialog />
        </div>
    </nav>
</template>

<script lang="ts">
/**
 * The navigation column: full sidebar (desktop) or icon rail (tablet, the
 * collapsed desktop state, and the iconsOnly navigation style). Items come
 * from NavigationMixin, so route visibility, ordering, custom navi.json
 * links and farm printers match Mainsail. The active item's highlight slides.
 */
import { resolveLogoColor } from '@/components/ui/zeroxLogo'
import { defaultLogoColor } from '@/store/variables'
import type Vue from 'vue'
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import InlineSvg from 'vue-inline-svg'
import BaseMixin from '@/components/mixins/base'
import NavigationMixin, { NaviPoint } from '@/components/mixins/navigation'
import ThemeMixin from '@/components/mixins/theme'
import ZeroxLogo from '@/components/ui/ZeroxLogo.vue'
import AboutDialog from '@/components/dialogs/AboutDialog.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import ShellPrinterSelector from '@/components/shell/ShellPrinterSelector.vue'
import { naviIcon } from '@/components/shell/navIcons'

@Component({ components: { InlineSvg, ZeroxLogo, AboutDialog, SsIcon, ShellPrinterSelector } })
export default class ShellNav extends Mixins(BaseMixin, NavigationMixin, ThemeMixin) {
    @Prop({ type: String, default: 'full' }) declare readonly variant: 'full' | 'rail'

    indicator = { top: 0, left: 0, width: 0, height: 0, ready: false }
    resizeObserver: ResizeObserver | null = null

    get printerName(): string {
        if (this.$store.state.gui.general.printername.length) return this.$store.state.gui.general.printername
        return this.$store.state.printer.hostname ?? ''
    }

    get logoColor(): string {
        return resolveLogoColor(this.$store.state.gui.uiSettings.logo, defaultLogoColor)
    }

    get isSvgLogo(): boolean {
        return this.sidebarLogo.includes('.svg?timestamp=') || this.sidebarLogo.endsWith('.svg')
    }

    get indicatorStyle(): Record<string, string> {
        return {
            transform: `translate(${this.indicator.left}px, ${this.indicator.top}px)`,
            width: `${this.indicator.width}px`,
            height: `${this.indicator.height}px`,
            opacity: this.indicator.height ? '1' : '0',
            transition: this.indicator.ready ? '' : 'none',
        }
    }

    @Watch('$route.path')
    @Watch('visibleNaviPoints')
    @Watch('variant')
    onNavChanged(): void {
        this.$nextTick(this.measure)
    }

    mounted(): void {
        this.measure()
        this.resizeObserver = new ResizeObserver(() => this.measure())
        this.resizeObserver.observe(this.$refs.list as Element)
        requestAnimationFrame(() => (this.indicator.ready = true))
    }

    beforeDestroy(): void {
        this.resizeObserver?.disconnect()
    }

    iconFor(point: NaviPoint): SsIconSource {
        return naviIcon(point)
    }

    /** Tells the shell an item was chosen, so an overlay sidebar can close. */
    onListClick(e: MouseEvent): void {
        if ((e.target as HTMLElement).closest('.shell-nav__item')) this.$emit('navigate')
    }

    isActive(point: NaviPoint): boolean {
        if (point.target === '_blank' || !point.to) return false
        return this.$route.path === point.to
    }

    measure(): void {
        const items = (this.$refs.item as (Vue | HTMLElement)[] | undefined) ?? []
        const i = this.visibleNaviPoints.findIndex((p) => this.isActive(p))
        const ref = items[i]
        const el = (ref && '$el' in ref ? ref.$el : ref) as HTMLElement | undefined
        if (!el) {
            this.indicator.height = 0
            return
        }
        this.indicator.top = el.offsetTop
        this.indicator.left = el.offsetLeft
        this.indicator.width = el.offsetWidth
        this.indicator.height = el.offsetHeight
    }
}
</script>

<style scoped>
.shell-nav {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 16px 10px 12px;
    font-family: var(--ss-font);
}
/* The rail's items are 66 px wide: keep them centered in its 76 px */
.shell-nav--rail {
    padding-right: 5px;
    padding-left: 5px;
}
.shell-nav__brand {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 40px;
    padding: 0 6px 16px;
}
.shell-nav--rail .shell-nav__brand {
    justify-content: center;
    padding: 0 0 16px;
}
.shell-nav__logo {
    display: grid;
    place-items: center;
    flex: none;
    width: 32px;
    height: 32px;
    border-radius: var(--ss-r-md);
}
.shell-nav__logo:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
}
.shell-nav__logo-img {
    width: auto;
    max-width: 32px;
    height: 24px;
}
.shell-nav__name {
    display: grid;
    gap: 1px;
    min-width: 0;
    flex: 1;
}
.shell-nav__printer {
    overflow: hidden;
    color: var(--ss-text-strong);
    font-size: 14px;
    font-weight: 600;
    letter-spacing: -0.01em;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.shell-nav__app {
    color: var(--ss-text-faint);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
}
.shell-nav__switch {
    flex: none;
}

.shell-nav__list {
    position: relative;
    display: grid;
    gap: 2px;
    flex: 1;
    align-content: start;
    min-height: 0;
    overflow-y: auto;
    scrollbar-width: none;
}
.shell-nav__ind {
    position: absolute;
    left: 0;
    top: 0;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-2);
    pointer-events: none;
    transition:
        transform var(--ss-d-snappy) var(--ss-e-snappy),
        width var(--ss-d-snappy) var(--ss-e-snappy),
        height var(--ss-d-snappy) var(--ss-e-snappy);
}
.shell-nav__item {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    height: 36px;
    padding: 0 10px;
    border-radius: var(--ss-r-md);
    color: var(--ss-text);
    font-size: 13px;
    font-weight: 500;
    text-decoration: none;
    transition: color 0.15s ease;
}
.shell-nav__item :deep(.ss-icon) {
    color: var(--ss-icon);
    transition: color 0.15s ease;
}
.shell-nav__item[data-active] {
    color: var(--ss-text-strong);
}
.shell-nav__item[data-active] :deep(.ss-icon) {
    color: var(--ss-accent-text);
}
@media (hover: hover) {
    .shell-nav__item:not([data-active]):hover {
        color: var(--ss-text-strong);
    }
}
.shell-nav__item:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.shell-nav__label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
/* Rail: icon over a small label, like the prototype */
.shell-nav--rail .shell-nav__item {
    flex-direction: column;
    justify-content: center;
    gap: 4px;
    width: 66px;
    height: 58px;
    margin: 0 auto;
    padding: 0 1px;
    font-size: 10px;
    letter-spacing: -0.01em;
    line-height: 1.15;
}
.shell-nav--rail .shell-nav__label {
    display: -webkit-box;
    max-width: 100%;
    overflow: hidden;
    text-align: center;
    white-space: normal;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
}
.shell-nav__sep {
    height: 1px;
    margin: 4px 6px;
    background: var(--ss-line-faint);
}
.shell-nav__foot {
    display: flex;
    align-items: center;
    padding: 12px 10px 0;
    border-top: 1px solid var(--ss-line-faint);
}
.shell-nav--rail .shell-nav__foot {
    justify-content: center;
    padding: 12px 0 0;
}
@media (pointer: coarse) {
    .shell-nav--full .shell-nav__item {
        height: 44px;
    }
}
</style>
