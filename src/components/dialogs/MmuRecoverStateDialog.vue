<template>
    <ss-dialog
        v-model="showDialog"
        :title="$t('Panels.MmuPanel.RecoverState')"
        :width="600"
        persistent
        card-class="mmu-recover-state-dialog">
        <template #icon><ss-icon :icon="icons.LifeBuoy" :size="18" class="mmu-dlg__icon" /></template>
        <div class="mr">
            <p class="mr__intro">{{ $t('Panels.MmuPanel.MmuRecoverDialog.Intro') }}</p>
            <div class="mrow">
                <div class="mrow__text">
                    <span class="mrow__title">{{ $t('Panels.MmuPanel.MmuRecoverDialog.Tool') }}</span>
                    <span class="mrow__sub">{{ $t('Panels.MmuPanel.MmuRecoverDialog.ToolDescription') }}</span>
                </div>
                <div class="mrow__ctl mrow__ctl--wide">
                    <ss-select v-model="localTool" :items="toolsList" :menu-width="200" />
                </div>
                <ul v-if="toolErrorMessage.length" class="mr__msgs">
                    <li v-for="msg in toolErrorMessage" :key="msg" :class="messageClass(msg)">{{ msg }}</li>
                </ul>
            </div>
            <div class="mrow">
                <div class="mrow__text">
                    <span class="mrow__title">{{ $t('Panels.MmuPanel.MmuRecoverDialog.Gate') }}</span>
                    <span class="mrow__sub">{{ $t('Panels.MmuPanel.MmuRecoverDialog.GateDescription') }}</span>
                </div>
                <div class="mrow__ctl mrow__ctl--wide">
                    <ss-select v-model="localGate" :items="gatesList" :menu-width="200" />
                </div>
                <ul v-if="gateErrorMessage.length" class="mr__msgs">
                    <li v-for="msg in gateErrorMessage" :key="msg" :class="messageClass(msg)">{{ msg }}</li>
                </ul>
            </div>
            <div class="mrow">
                <div class="mrow__text">
                    <span class="mrow__title">{{ $t('Panels.MmuPanel.MmuRecoverDialog.FilamentPosition') }}</span>
                    <span class="mrow__sub">
                        {{ $t('Panels.MmuPanel.MmuRecoverDialog.FilamentPositionDescription') }}
                    </span>
                </div>
                <div class="mrow__ctl mrow__ctl--wide">
                    <ss-select v-model="localFilamentPos" :items="posList" :menu-width="200" />
                </div>
                <ul v-if="posErrorMessage" class="mr__msgs">
                    <li :class="messageClass(posErrorMessage)">{{ posErrorMessage }}</li>
                </ul>
            </div>
        </div>
        <template #actions>
            <ss-button variant="ghost" @click="close">{{ $t('Buttons.Cancel') }}</ss-button>
            <ss-button variant="primary" :disabled="okDisabled" @click="commit">
                {{ $t('Panels.MmuPanel.Ok') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Low-level recovery (Mainsail MmuRecoverStateDialog): set tool, gate and
 * filament position by hand and send `MMU_RECOVER TOOL= GATE= [LOADED=]`.
 * Errors block Ok; "Warning:" messages only warn.
 */
import Component from 'vue-class-component'
import { Mixins, VModel, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, {
    FILAMENT_POS_LOADED,
    FILAMENT_POS_UNKNOWN,
    FILAMENT_POS_UNLOADED,
    GATE_UNKNOWN,
    TOOL_GATE_BYPASS,
    TOOL_GATE_UNKNOWN,
} from '@/components/mixins/mmu'
import { LifeBuoy } from 'lucide'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsSelect from '@/components/ss/SsSelect.vue'

@Component({ components: { SsButton, SsDialog, SsIcon, SsSelect } })
export default class MmuRecoverStateDialog extends Mixins(BaseMixin, MmuMixin) {
    icons = { LifeBuoy }

    @VModel({ type: Boolean }) showDialog!: boolean

    localGate = GATE_UNKNOWN
    localTool = TOOL_GATE_UNKNOWN
    localFilamentPos = FILAMENT_POS_UNKNOWN

    get toolsList() {
        const tools = []

        for (let i = 0; i < this.mmuNumGates; i++) {
            tools.push({ text: `T${i}`, value: i })
        }

        if (this.mmuHasBypass) {
            tools.push({ text: this.$t('Panels.MmuPanel.Bypass').toString(), value: TOOL_GATE_BYPASS })
        }

        return tools
    }

    get toolErrorMessage() {
        const messages = []

        if (this.localTool === TOOL_GATE_UNKNOWN) {
            messages.push(this.$t('Panels.MmuPanel.MmuRecoverDialog.NoTool').toString())
        }

        if (this.localGate === TOOL_GATE_BYPASS && this.localTool !== TOOL_GATE_BYPASS) {
            messages.push(this.$t('Panels.MmuPanel.MmuRecoverDialog.GateBypass').toString())
        }

        return messages
    }

    get gatesList() {
        const list = []

        for (let gate = 0; gate < this.mmuNumGates; gate++) {
            list.push({ text: this.gateIndexText(gate), value: gate })
        }

        if (this.mmuHasBypass) {
            list.push({ text: this.$t('Panels.MmuPanel.Bypass'), value: TOOL_GATE_BYPASS })
        }

        return list
    }

    get gateErrorMessage() {
        const messages = []

        if (this.localGate === TOOL_GATE_UNKNOWN) {
            messages.push(this.$t('Panels.MmuPanel.MmuRecoverDialog.NoGate').toString())
        }

        if (this.localTool === TOOL_GATE_BYPASS && this.localGate !== TOOL_GATE_BYPASS) {
            messages.push(this.$t('Panels.MmuPanel.MmuRecoverDialog.ToolBypass').toString())
        }

        if (this.localGate >= 0 && this.ttgMap[this.localGate] !== this.localTool) {
            const msg = this.$t('Panels.MmuPanel.MmuRecoverDialog.Remap', { tool: `T${this.localTool}` }).toString()
            messages.push(`${this.$t('Panels.MmuPanel.MmuRecoverDialog.WarningPrefix').toString()} ${msg}`)
        }

        return messages
    }

    get posList() {
        return [
            { text: this.$t('Panels.MmuPanel.MmuRecoverDialog.Unknown').toString(), value: FILAMENT_POS_UNKNOWN },
            { text: this.$t('Panels.MmuPanel.MmuRecoverDialog.Unloaded').toString(), value: FILAMENT_POS_UNLOADED },
            { text: this.$t('Panels.MmuPanel.MmuRecoverDialog.Loaded').toString(), value: FILAMENT_POS_LOADED },
        ]
    }

    get posErrorMessage(): string {
        if (this.localFilamentPos === FILAMENT_POS_UNKNOWN) {
            return `${this.$t('Panels.MmuPanel.MmuRecoverDialog.WarningPrefix').toString()} ${this.$t('Panels.MmuPanel.MmuRecoverDialog.NoPosition').toString()}`
        }
        return ''
    }

    get okDisabled() {
        const warningPrefix = this.$t('Panels.MmuPanel.MmuRecoverDialog.WarningPrefix').toString()
        const messages = [...this.toolErrorMessage, ...this.gateErrorMessage, ...this.posErrorMessage]

        return messages.filter((msg) => !msg.startsWith(warningPrefix)).length > 0
    }

    get numUnits(): number {
        return this.$store.state.printer?.mmu_machine?.num_units ?? 1
    }

    gateIndexText(gateIndex: number) {
        if (this.mmuNumUnits <= 1) return `${gateIndex}`

        for (let i = 0; i < this.mmuNumUnits; i++) {
            const unit = this.getMmuMachineUnit(i)
            if (!unit) continue

            if (i > 0 && gateIndex >= unit.first_gate && gateIndex < unit.first_gate + unit.num_gates) {
                return this.$t('Ss.Mmu.GateOfUnit', { gate: gateIndex, unit: i + 1 }).toString()
            }
        }

        return `${gateIndex}`
    }

    messageClass(msg: string) {
        const warningPrefix = this.$t('Panels.MmuPanel.MmuRecoverDialog.WarningPrefix').toString()

        return msg.startsWith(warningPrefix) ? 'mr__msg--warn' : 'mr__msg--error'
    }

    close() {
        this.showDialog = false
    }

    commit() {
        const cmdParts = ['MMU_RECOVER']

        cmdParts.push(`TOOL=${this.localTool}`)
        cmdParts.push(`GATE=${this.localGate}`)

        if ([FILAMENT_POS_UNLOADED, FILAMENT_POS_LOADED].includes(this.localFilamentPos)) {
            cmdParts.push(`LOADED=${this.localFilamentPos === FILAMENT_POS_LOADED ? 1 : 0}`)
        }

        this.doSend(cmdParts.join(' '))
        this.close()
    }

    @Watch('showDialog', { immediate: true })
    onShowDialogChanged(newValue: boolean): void {
        if (!newValue) return

        this.localGate = this.mmuGate
        this.localTool = this.mmuTool
        this.localFilamentPos = this.mmuFilamentPos

        if (![FILAMENT_POS_UNLOADED, FILAMENT_POS_LOADED].includes(this.localFilamentPos)) {
            this.localFilamentPos = FILAMENT_POS_UNKNOWN
        }
    }
}
</script>

<style scoped src="@/components/dialogs/mmuDialog.css"></style>
<style scoped>
.mmu-dlg__icon {
    color: var(--ss-icon);
}
.mr {
    display: grid;
    font-family: var(--ss-font);
}
.mr__intro {
    margin: 0 0 4px;
    color: var(--ss-text);
    font-size: 12.5px;
    line-height: 1.45;
}
.mr__msgs {
    grid-column: 1 / -1;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 12px;
}
.mr__msg--error {
    color: var(--ss-danger-text);
}
.mr__msg--warn {
    color: var(--ss-warning-text);
}
</style>
