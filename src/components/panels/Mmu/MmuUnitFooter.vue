<template>
    <div class="mmu-foot" :class="{ 'mmu-foot--empty': !showFooter }">
        <ss-icon
            v-if="showFooter && showLogos"
            :icon="logo"
            :size="logoHeight"
            class="mmu-foot__logo"
            :class="logoClasses" />
        <div v-if="showFooter" class="mmu-foot__text">
            <div v-if="showName" class="mmu-foot__name">{{ unitDisplayName }}</div>
            <mmu-unit-footer-climate v-if="showDetails && showClimate" :mmu-machine-unit="mmuMachineUnit" />
        </div>
    </div>
</template>

<script lang="ts">
/** The foot of a unit housing (Mainsail MmuUnitFooter): vendor logo, "#1 name" and the climate line. */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { MmuMachineUnit } from '@/components/mixins/mmu'
import SsIcon from '@/components/ss/SsIcon.vue'
import MmuUnitFooterClimate from '@/components/panels/Mmu/MmuUnitFooterClimate.vue'
import {
    mmuIcon3MS,
    mmuIconAngryBeaver,
    mmuIconBoxTurtle,
    mmuIconEmu,
    mmuIconErcf,
    mmuIconHappyHare,
    mmuIconKms,
    mmuIconMmx,
    mmuIconNightOwl,
    mmuIconQuattroBox,
    mmuIconTradrack,
    mmuIconVvd,
    mmuThemeIcons,
} from '@/plugins/mmuIcons'

const squareLogoVendors = ['3MS', 'AngryBeaver', 'EMU', 'ERCF', 'KMS']

@Component({ components: { SsIcon, MmuUnitFooterClimate } })
export default class MmuUnitFooter extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ required: true }) readonly unitIndex!: number
    @Prop({ required: true }) readonly mmuMachineUnit!: MmuMachineUnit
    @Prop({ default: true }) readonly showDetails!: boolean
    @Prop({ default: true }) readonly showFooter!: boolean

    get unitDisplayName(): string {
        const name = this.mmuMachineUnit?.name

        return `#${this.unitIndex + 1} ${name}`
    }

    get showLogos(): boolean {
        return this.$store.state.gui.view.mmu.showLogos ?? true
    }

    get showName(): boolean {
        return this.$store.state.gui.view.mmu.showName ?? true
    }

    get showClimate(): boolean {
        return this.$store.state.gui.view.mmu.showClimate ?? true
    }

    get mmuVendor() {
        return this.mmuMachineUnit?.vendor ?? 'Unknown'
    }

    get logoHeight() {
        if (squareLogoVendors.includes(this.mmuVendor)) return this.spoolWidth - 16

        return this.spoolWidth - 8
    }

    get logoClasses() {
        if (squareLogoVendors.includes(this.mmuVendor)) return ['mmu-foot__logo--square']

        return []
    }

    /** 0xUI is dark only, so a vendor's dark variant wins. */
    get logo() {
        const baseIcon = this.getBaseIcon(this.mmuVendor)

        return mmuThemeIcons[this.mmuVendor]?.dark ?? baseIcon
    }

    private getBaseIcon(vendor: string) {
        switch (vendor) {
            case '3MS':
                return mmuIcon3MS

            case 'AngryBeaver':
                return mmuIconAngryBeaver

            case 'BoxTurtle':
                return mmuIconBoxTurtle

            case 'EMU':
                return mmuIconEmu

            case 'ERCF':
                return mmuIconErcf

            case 'KMS':
                return mmuIconKms

            case 'MMX':
                return mmuIconMmx

            case 'NightOwl':
                return mmuIconNightOwl

            case 'QuattroBox':
                return mmuIconQuattroBox

            case 'Tradrack':
                return mmuIconTradrack

            case 'VVD':
                return mmuIconVvd

            default:
                return mmuIconHappyHare
        }
    }
}
</script>

<style scoped>
.mmu-foot {
    position: relative;
    z-index: 4;
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 8px;
    padding: 2px 4px 8px;
    font-family: var(--ss-font);
}
.mmu-foot--empty {
    padding: 0;
}
.mmu-foot__logo {
    color: var(--ss-text);
    opacity: 0.75;
}
.mmu-foot__logo--square {
    margin: 4px 0;
}
.mmu-foot__text {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
    font-size: 12px;
}
.mmu-foot__name {
    overflow: hidden;
    color: var(--ss-text-strong);
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
}
</style>
