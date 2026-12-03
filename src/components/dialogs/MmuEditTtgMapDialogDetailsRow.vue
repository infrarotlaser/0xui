<template>
    <tr
        class="ttgr"
        :class="rowClass"
        tabindex="0"
        :aria-selected="String(gate === selectedGate)"
        @click="selectGate"
        @keydown.enter.self.prevent="selectGate">
        <td class="ttgr__gate">{{ gate }}</td>
        <td class="ttgr__spool">
            <mmu-unit-gate-spool svg-class="ttgr__svg" :gate-index="gate" />
        </td>
        <td class="ttgr__info">
            <mmu-gate-summary :gate-index="gate" :compact="true" />
        </td>
        <td class="ttgr__es" @click.stop>
            <button
                type="button"
                class="ttgr__es-box"
                :class="endlessSpoolClass"
                role="checkbox"
                :aria-checked="String(endlessSpoolGroup === selectedEndlessSpoolGroup)"
                :aria-label="`${$t('Panels.MmuPanel.TtgMapDialog.EndlessSpool')} ${$t('Panels.MmuPanel.Gate')} ${gate}`"
                @click="selectEndlessSpoolGroup">
                <ss-icon v-if="endlessSpoolGroup === selectedEndlessSpoolGroup" :icon="icons.Check" :size="14" />
            </button>
        </td>
    </tr>
</template>

<script lang="ts">
/** A gate row of the TTG dialog (Mainsail MmuEditTtgMapDialogDetailsRow): pick it to map the tool, tick ES to share the endless spool group. */
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import { Check } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { GATE_EMPTY } from '@/components/mixins/mmu'
import SsIcon from '@/components/ss/SsIcon.vue'
import MmuGateSummary from '@/components/panels/Mmu/MmuGateSummary.vue'
import MmuUnitGateSpool from '@/components/panels/Mmu/MmuUnitGateSpool.vue'

@Component({ components: { SsIcon, MmuGateSummary, MmuUnitGateSpool } })
export default class MmuGateDialogRow extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ required: true }) readonly gate!: number
    @Prop({ required: true }) readonly selectedGate!: number

    icons = { Check }

    get rowClass() {
        return {
            'is-empty': this.gateStatus === GATE_EMPTY,
            'is-selected': this.gate === this.selectedGate,
        }
    }

    get gateStatus() {
        const status = this.mmu?.gate_status ?? []

        return status[this.gate] ?? GATE_EMPTY
    }

    get endlessSpoolGroup() {
        return this.endlessSpoolGroups[this.gate] ?? null
    }

    get selectedEndlessSpoolGroup() {
        return this.endlessSpoolGroups[this.selectedGate] ?? null
    }

    get endlessSpoolClass() {
        return {
            'is-own': this.selectedEndlessSpoolGroup === this.gate,
            'is-member': this.endlessSpoolGroup === this.selectedEndlessSpoolGroup,
        }
    }

    selectGate() {
        this.$emit('select-gate')
    }

    selectEndlessSpoolGroup() {
        this.$emit('select-endless-spool-group')
    }
}
</script>

<style scoped>
.ttgr {
    cursor: pointer;
    outline: none;
}
.ttgr:focus-visible {
    box-shadow: inset 0 0 0 2px var(--ss-accent);
}
.ttgr.is-empty {
    opacity: 0.7;
}
.ttgr.is-selected {
    background: var(--ss-accent-soft) !important;
}
.ttgr__gate {
    color: var(--ss-text-strong);
    font-weight: 600;
    text-align: center;
}
.ttgr__spool {
    padding: 6px 0 !important;
}
.ttgr__spool :deep(.ttgr__svg) {
    width: 36px;
}
.ttgr__info {
    overflow: hidden;
}
.ttgr__es {
    text-align: right;
}
.ttgr__es-box {
    display: inline-grid;
    place-items: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 0;
    border-radius: var(--ss-r-sm);
    background: transparent;
    box-shadow: inset 0 0 0 1.5px var(--ss-ink-5);
    color: var(--ss-on-accent);
    vertical-align: middle;
    cursor: context-menu;
    transition:
        background-color 0.15s ease,
        box-shadow 0.15s ease;
}
.ttgr__es-box.is-own {
    cursor: not-allowed;
}
.ttgr__es-box.is-member {
    background: var(--ss-accent);
    box-shadow: none;
}
.ttgr__es-box:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: 2px;
}
</style>
