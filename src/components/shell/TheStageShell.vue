<template>
    <div class="shell" :class="`shell--${mode}`" :style="{ '--shell-side': `${dockedWidth}px` }">
        <aside
            v-if="mode !== 'mobile'"
            class="shell__side"
            :class="{ 'shell__side--overlay': overlayOpen }"
            :style="{ width: `${sideWidth}px` }">
            <shell-nav :variant="navVariant" @navigate="onNavigate" />
        </aside>
        <transition name="shell-fade">
            <div v-if="overlayOpen" class="shell__scrim" @click="closeOverlay" />
        </transition>

        <div class="shell__main">
            <shell-top-bar :variant="mode" class="shell__top" @toggle-nav="toggleNav" />
            <slot />
        </div>

        <shell-tab-bar v-if="mode === 'mobile'" />
    </div>
</template>

<script lang="ts">
/**
 * The stageshow app shell, replacing TheSidebar and TheTopbar.
 *
 * - Desktop and widescreen (>= 1264 px): the full sidebar; with the
 *   navigation drawer closed, or the iconsOnly navigation style, the rail.
 * - Tablet (768-1263 px): the rail; opening the drawer shows the full
 *   sidebar over the content, like Mainsail's temporary drawer.
 * - Mobile (< 768 px): a bottom tab bar.
 *
 * The drawer state (store `naviDrawer`) and its initial value follow
 * defaultNavigationStateSetting exactly as TheTopbar did.
 */
import { Component, Mixins, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import ShellNav from '@/components/shell/ShellNav.vue'
import ShellTopBar from '@/components/shell/ShellTopBar.vue'
import ShellTabBar from '@/components/shell/ShellTabBar.vue'

const FULL_WIDTH = 232
const RAIL_WIDTH = 76

@Component({ components: { ShellNav, ShellTopBar, ShellTabBar } })
export default class TheStageShell extends Mixins(BaseMixin) {
    get mode(): 'desktop' | 'tablet' | 'mobile' {
        if (this.viewport === 'mobile') return 'mobile'
        if (this.viewport === 'tablet') return 'tablet'
        return 'desktop'
    }

    get naviDrawer(): boolean {
        return this.$store.state.naviDrawer ?? false
    }

    set naviDrawer(newVal: boolean) {
        this.$store.dispatch('setNaviDrawer', newVal)
    }

    get iconsOnly(): boolean {
        return this.$store.state.gui.uiSettings.navigationStyle === 'iconsOnly'
    }

    get overlayOpen(): boolean {
        return this.mode === 'tablet' && this.naviDrawer
    }

    get navVariant(): 'full' | 'rail' {
        if (this.overlayOpen) return 'full'
        if (this.mode === 'desktop' && this.naviDrawer && !this.iconsOnly) return 'full'
        return 'rail'
    }

    /** Width the content is pushed by. An overlay sidebar does not push. */
    get dockedWidth(): number {
        if (this.mode === 'mobile') return 0
        if (this.mode === 'tablet') return RAIL_WIDTH
        return this.navVariant === 'full' ? FULL_WIDTH : RAIL_WIDTH
    }

    get sideWidth(): number {
        return this.navVariant === 'full' ? FULL_WIDTH : RAIL_WIDTH
    }

    get defaultNavigationStateSetting(): string {
        return this.$store.state.gui?.uiSettings?.defaultNavigationStateSetting ?? 'alwaysOpen'
    }

    @Watch('$route.path')
    onRouteChanged(): void {
        if (this.overlayOpen) this.closeOverlay()
    }

    mounted(): void {
        switch (this.defaultNavigationStateSetting) {
            case 'alwaysClosed':
                this.naviDrawer = false
                break
            case 'lastState':
                this.naviDrawer = (localStorage.getItem('naviDrawer') ?? 'true') === 'true'
                break
            default:
                this.naviDrawer = this.$vuetify.breakpoint.lgAndUp
        }
        window.addEventListener('keydown', this.onKeydown)
    }

    beforeDestroy(): void {
        window.removeEventListener('keydown', this.onKeydown)
    }

    toggleNav(): void {
        this.naviDrawer = !this.naviDrawer
    }

    closeOverlay(): void {
        this.naviDrawer = false
    }

    onNavigate(): void {
        if (this.overlayOpen) this.closeOverlay()
    }

    onKeydown(e: KeyboardEvent): void {
        if (e.key === 'Escape' && this.overlayOpen) this.closeOverlay()
    }
}
</script>

<style scoped>
.shell {
    min-height: var(--app-height, 100vh);
    background: var(--ss-canvas);
}
.shell__side {
    position: fixed;
    top: 0;
    bottom: 0;
    left: env(safe-area-inset-left, 0px);
    z-index: 7;
    background: var(--ss-canvas);
    transition:
        width var(--ss-d-smooth) var(--ss-e-smooth),
        box-shadow 0.25s ease;
}
.shell__side--overlay {
    z-index: 9;
    background: var(--ss-chrome);
    box-shadow: var(--ss-shadow-float);
}
.shell__scrim {
    position: fixed;
    inset: 0;
    z-index: 8;
    background: rgba(0, 0, 0, 0.45);
}
.shell-fade-enter-active,
.shell-fade-leave-active {
    transition: opacity 0.25s ease;
}
.shell-fade-enter,
.shell-fade-leave-to {
    opacity: 0;
}
.shell__main {
    min-width: 0;
    margin-left: calc(var(--shell-side) + env(safe-area-inset-left, 0px));
    transition: margin-left var(--ss-d-smooth) var(--ss-e-smooth);
}
.shell__top {
    padding-left: 24px;
    padding-right: max(24px, env(safe-area-inset-right, 0px));
}
.shell--mobile .shell__main {
    margin-left: 0;
    padding-bottom: calc(68px + env(safe-area-inset-bottom, 0px));
}
.shell--mobile .shell__top {
    padding-left: max(12px, env(safe-area-inset-left, 0px));
    padding-right: max(12px, env(safe-area-inset-right, 0px));
}
</style>
