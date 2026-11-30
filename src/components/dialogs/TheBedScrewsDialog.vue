<template>
    <ss-dialog
        :value="showDialog"
        :title="$t('BedScrews.Headline').toString()"
        :width="420"
        persistent
        card-class="manual_probe-dialog"
        @input="!$event && sendAbort()">
        <template #icon><ss-icon :icon="icons.Wrench" :size="18" class="bs__icon" /></template>
        <div class="bs">
            <div class="bs__now">
                <span class="bs__label">{{ $t('BedScrews.ScrewName') }}</span>
                <span class="bs__name">{{ currentScrewName }}</span>
            </div>
            <dl class="bs__facts">
                <div>
                    <dt>{{ $t('BedScrews.ScrewIndex') }}</dt>
                    <dd>{{ currentScrewOutput }}</dd>
                </div>
                <div>
                    <dt>{{ $t('BedScrews.ScrewAccepted') }}</dt>
                    <dd>{{ acceptedScrewOutput }}</dd>
                </div>
            </dl>
            <!-- eslint-disable-next-line vue/no-v-html -->
            <p class="bs__desc" v-html="$t('BedScrews.Description')" />
        </div>
        <template #actions>
            <ss-button variant="ghost" :loading="loadingAbort" @click="sendAbort">
                {{ $t('BedScrews.Abort') }}
            </ss-button>
            <ss-button :loading="loadingAdjusted" @click="sendAdjusted">{{ $t('BedScrews.Adjusted') }}</ss-button>
            <ss-button variant="primary" :loading="loadingAccept" @click="sendAccept">
                {{ $t('BedScrews.Accept') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * BED_SCREWS_ADJUST helper (Mainsail TheBedScrewsDialog): shown while
 * bed_screws is active on a homed printer (unless boolBedScrewsDialog is
 * off). The current screw and progress, then ABORT / ADJUSTED / ACCEPT.
 * Fixes: each button shows its own spinner (upstream sent the manual probe
 * loading keys), and screws without a name are counted (and named
 * "screwN", Klipper's own fallback is its coordinates).
 */
import { Component, Mixins } from 'vue-property-decorator'
import { Wrench } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ControlMixin from '@/components/mixins/control'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'

@Component({ components: { SsButton, SsDialog, SsIcon } })
export default class TheBedScrewsDialog extends Mixins(BaseMixin, ControlMixin) {
    icons = { Wrench }

    get showDialog(): boolean {
        if (!this.boolBedScrewsDialog) return false
        const isActive = this.$store.state.printer.bed_screws?.is_active ?? false
        return isActive && this.homedAxes.includes('xyz')
    }

    get boolBedScrewsDialog(): boolean {
        return this.$store.state.gui.uiSettings.boolBedScrewsDialog ?? true
    }

    get config(): Record<string, string> {
        return this.$store.state.printer.configfile?.settings?.bed_screws ?? {}
    }

    get current_screw(): number {
        return this.$store.state.printer.bed_screws?.current_screw ?? 0
    }

    get accepted_screws(): number {
        return this.$store.state.printer.bed_screws?.accepted_screws ?? 0
    }

    get loadingAbort(): boolean {
        return this.loadings.includes('bedScrewsAbort')
    }

    get loadingAccept(): boolean {
        return this.loadings.includes('bedScrewsAccept')
    }

    get loadingAdjusted(): boolean {
        return this.loadings.includes('bedScrewsAdjusted')
    }

    /** Names in screw order; a screw without screwN_name is called "screwN". */
    get screwNames(): string[] {
        const numbers = Object.keys(this.config)
            .map((key) => /^screw(\d+)$/.exec(key)?.[1])
            .filter((n): n is string => n !== undefined)
            .map((n) => parseInt(n, 10))
            .sort((a, b) => a - b)
        return numbers.map((n) => this.config[`screw${n}_name`] ?? `screw${n}`)
    }

    get countScrews(): number {
        return this.screwNames.length
    }

    get currentScrewName(): string {
        return this.screwNames[this.current_screw] ?? 'UNKNOWN'
    }

    get currentScrewOutput(): string {
        return this.$t('BedScrews.ScrewOutput', { current: this.current_screw, max: this.countScrews }).toString()
    }

    get acceptedScrewOutput(): string {
        return this.$t('BedScrews.ScrewOutput', { current: this.accepted_screws, max: this.countScrews }).toString()
    }

    send(gcode: string, loading: string): void {
        this.$store.dispatch('server/addEvent', { message: gcode, type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: gcode }, { loading })
    }

    sendAbort(): void {
        this.send('ABORT', 'bedScrewsAbort')
    }

    sendAccept(): void {
        this.send('ACCEPT', 'bedScrewsAccept')
    }

    sendAdjusted(): void {
        this.send('ADJUSTED', 'bedScrewsAdjusted')
    }
}
</script>

<style scoped>
.bs {
    display: grid;
    gap: 16px;
}
.bs__icon {
    color: var(--ss-icon);
}
.bs__now {
    display: grid;
    gap: 4px;
    padding: 14px 16px;
    border-radius: var(--ss-r-md);
    background: var(--ss-ink-1);
}
.bs__label,
.bs__facts dt {
    color: var(--ss-text-faint);
    font-size: 11.5px;
}
.bs__name {
    color: var(--ss-text-strong);
    font-size: 20px;
    font-weight: 600;
}
.bs__facts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin: 0;
}
.bs__facts dd {
    margin: 2px 0 0;
    color: var(--ss-text-strong);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
}
.bs__desc {
    margin: 0;
    color: var(--ss-text);
    font-size: 12.5px;
    line-height: 1.5;
    text-align: center;
}
</style>
