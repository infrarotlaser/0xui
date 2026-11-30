<template>
    <div class="kit">
        <ss-panel :icon="icons.Printer" title="Print status (hero)" card-class="kit-hero" hero :margin-bottom="false">
            <template #buttons>
                <ss-button icon-only :icon="icons.Ellipsis" label="More" variant="ghost" />
            </template>
            <div class="kit__body">
                <div class="kit__row">
                    <ss-badge tone="accent" dot pulse>Printing</ss-badge>
                    <ss-badge tone="success" dot>Ready</ss-badge>
                    <ss-badge tone="warning" dot>Paused</ss-badge>
                    <ss-badge tone="danger" dot>Error</ss-badge>
                    <ss-badge>Gantry level</ss-badge>
                </div>
                <div class="kit__big">
                    <ss-roll :value="percent" />
                    <small>%</small>
                </div>
                <ss-meter :value="percent / 100" label="Progress" />
                <div class="kit__row">
                    <span class="kit__stat">
                        Hotend
                        <b>
                            <ss-roll :value="hotend.toFixed(1)" />
                            °
                        </b>
                    </span>
                    <span class="kit__stat">
                        Speed
                        <b><ss-roll :value="`${speed}%`" /></b>
                    </span>
                    <ss-button size="sm" :icon="icons.Minus" @click="speed -= 5">Slower</ss-button>
                    <ss-button size="sm" :icon="icons.Plus" @click="speed += 5">Faster</ss-button>
                    <ss-button size="sm" @click="percent = Math.min(100, percent + 1)">+1%</ss-button>
                </div>
            </div>
        </ss-panel>

        <ss-panel :icon="icons.MousePointerClick" title="Buttons" card-class="kit-buttons" collapsible>
            <div class="kit__body">
                <div class="kit__row">
                    <ss-button>Default</ss-button>
                    <ss-button variant="primary" :icon="icons.Play">Resume</ss-button>
                    <ss-button variant="danger" :icon="icons.X">Cancel</ss-button>
                    <ss-button variant="solid-danger" :icon="icons.OctagonX">Stop now</ss-button>
                    <ss-button variant="ghost">Ghost</ss-button>
                    <ss-button loading>Loading</ss-button>
                    <ss-button disabled>Disabled</ss-button>
                    <ss-button icon-only :icon="icons.House" label="Home all" />
                    <ss-button size="sm" :icon="icons.Flame">Presets</ss-button>
                    <ss-button to="/files" :icon="icons.Folder">Link to Files</ss-button>
                </div>
            </div>
        </ss-panel>

        <ss-panel :icon="icons.SlidersHorizontal" title="Controls" card-class="kit-controls" collapsible>
            <div class="kit__body">
                <div class="kit__row">
                    <ss-toggle v-model="toggle" label="Hide temperatures" />
                    <span>{{ toggle ? 'On' : 'Off' }}</span>
                    <ss-segmented v-model="step" :options="steps" label="Step" />
                </div>
                <ss-segmented v-model="step" :options="steps" block label="Step (block)" />
                <ss-tabs v-model="tab" :tabs="tabs" label="Status tabs" />
                <div class="kit__row kit__row--fill">
                    <ss-slider v-model="fan" :max="100" label="Part fan" :warn="fan > 0 && fan < 10" />
                    <b class="kit__num">{{ fan }}%</b>
                </div>
                <div class="kit__grid">
                    <ss-number-field
                        :value="pa"
                        name="ADVANCE"
                        label="Pressure advance"
                        unit="s"
                        :min="0"
                        :step="0.001"
                        :dec="3"
                        has-spinner
                        :default-value="0.035"
                        @submit="pa = $event.value" />
                    <ss-number-field
                        :value="velocity"
                        name="VELOCITY"
                        label="Velocity"
                        unit="mm/s"
                        :min="1"
                        :max="500"
                        :step="1"
                        :spinner-factor="5"
                        has-spinner
                        :default-value="300"
                        @submit="velocity = $event.value" />
                </div>
            </div>
        </ss-panel>

        <ss-panel :icon="icons.Layers" title="Overlays" card-class="kit-overlays" collapsible>
            <div class="kit__body">
                <div class="kit__row">
                    <ss-popover align="start" :width="300" label="Cancel print">
                        <template #activator="{ on, attrs, open }">
                            <ss-button variant="danger" :icon="icons.X" :active="open" v-bind="attrs" v-on="on">
                                Popover
                            </ss-button>
                        </template>
                        <template #default="{ close }">
                            <div class="kit__pop">
                                <b>Cancel this print?</b>
                                <p>SB_main_body_ASA stops at 42%. Heaters turn off.</p>
                                <div class="kit__row kit__row--end">
                                    <ss-button variant="ghost" @click="close">Keep printing</ss-button>
                                    <ss-button variant="solid-danger" @click="close">Cancel print</ss-button>
                                </div>
                            </div>
                        </template>
                    </ss-popover>
                    <ss-menu :items="menuItems" label="Toolhead actions" @select="lastAction = $event.label">
                        <template #activator="{ on, attrs, open }">
                            <ss-button :icon="icons.Ellipsis" :active="open" v-bind="attrs" v-on="on">Menu</ss-button>
                        </template>
                    </ss-menu>
                    <ss-button :icon="icons.AppWindow" @click="dialog = true">Dialog</ss-button>
                    <ss-tooltip text="Requested: 250 mm/s">
                        <template #activator="{ on, attrs }">
                            <ss-button v-bind="attrs" v-on="on">Hover for tooltip</ss-button>
                        </template>
                    </ss-tooltip>
                    <span class="kit__muted">Last menu action: {{ lastAction || '—' }}</span>
                </div>
            </div>
        </ss-panel>

        <ss-panel :icon="icons.Lightbulb" title="Lights" card-class="kit-lights" collapsible>
            <div class="kit__body">
                <ss-swatches
                    v-model="led"
                    :colors="swatches"
                    :off="ledOff"
                    label="LED strip"
                    @off="ledOff = true"
                    @input="ledOff = false" />
                <span class="kit__muted">{{ ledOff ? 'off' : led }}</span>
            </div>
            <ss-sub-panel title="Sub panel" sub-panel-class="kit-sub">
                <div class="kit__body">Collapsible section inside a panel, persisted per viewport.</div>
            </ss-sub-panel>
        </ss-panel>

        <ss-dialog v-model="dialog" title="Emergency stop?" :width="360">
            Klipper halts every motor and heater at once. You'll need a firmware restart afterwards.
            <template #actions>
                <ss-button variant="ghost" @click="dialog = false">Cancel</ss-button>
                <ss-button variant="solid-danger" :icon="icons.OctagonX" @click="dialog = false">Stop now</ss-button>
            </template>
        </ss-dialog>
    </div>
</template>

<script lang="ts">
/**
 * Development-only preview of the stageshow component kit (route /kit,
 * registered only in dev builds). Labels here are sample content, not UI strings.
 */
import Vue from 'vue'
import { Component } from 'vue-property-decorator'
import {
    AppWindow,
    Ellipsis,
    Flame,
    Folder,
    House,
    Layers,
    Lightbulb,
    Minus,
    MousePointerClick,
    OctagonX,
    Play,
    Plus,
    Printer,
    SlidersHorizontal,
    Target,
    Power,
    X,
    Gauge,
    Files,
    History,
    ListOrdered,
} from 'lucide'
import SsBadge from '@/components/ss/SsBadge.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsMeter from '@/components/ss/SsMeter.vue'
import SsNumberField from '@/components/ss/SsNumberField.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import SsPopover from '@/components/ss/SsPopover.vue'
import SsRoll from '@/components/ss/SsRoll.vue'
import SsSegmented from '@/components/ss/SsSegmented.vue'
import SsSlider from '@/components/ss/SsSlider.vue'
import SsSubPanel from '@/components/ss/SsSubPanel.vue'
import SsSwatches from '@/components/ss/SsSwatches.vue'
import SsTabs, { SsTab } from '@/components/ss/SsTabs.vue'
import SsToggle from '@/components/ss/SsToggle.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'

@Component({
    components: {
        SsBadge,
        SsButton,
        SsDialog,
        SsMenu,
        SsMeter,
        SsNumberField,
        SsPanel,
        SsPopover,
        SsRoll,
        SsSegmented,
        SsSlider,
        SsSubPanel,
        SsSwatches,
        SsTabs,
        SsToggle,
        SsTooltip,
    },
})
export default class KitPreview extends Vue {
    icons = {
        AppWindow,
        Ellipsis,
        Flame,
        Folder,
        House,
        Layers,
        Lightbulb,
        Minus,
        MousePointerClick,
        OctagonX,
        Play,
        Plus,
        Printer,
        SlidersHorizontal,
    }
    percent = 42
    hotend = 259.8
    speed = 100
    toggle = true
    step: number | string | null = 10
    steps = [0.1, 1, 10, 25, 50].map((v) => ({ value: v, label: String(v) }))
    tab = 'status'
    tabs: SsTab[] = [
        { value: 'status', icon: Gauge, title: 'Status' },
        { value: 'files', icon: Files, title: 'Files' },
        { value: 'history', icon: History, title: 'History' },
        { value: 'queue', icon: ListOrdered, title: 'Job queue', badge: 2, badgeActive: true },
    ]
    fan = 60
    pa = 0.035
    velocity = 300
    dialog = false
    lastAction = ''
    led = '#ffd8a8'
    ledOff = false
    swatches = [
        { value: '#ffffff', label: 'White' },
        { value: '#ffd8a8', label: 'Warm white' },
        { value: '#ff4d3d', label: 'Red' },
        { value: '#3b82f6', label: 'Blue' },
        { value: '#22c55e', label: 'Green' },
    ]
    menuItems: SsMenuItem[] = [
        { label: 'Beacon auto calibrate', icon: Target, hint: 'BEACON_AUTO_CALIBRATE' },
        { label: 'Motors off', icon: Power },
        { divider: true },
        { label: 'Disabled item', disabled: true },
        { label: 'Delete', icon: X, tone: 'danger' },
    ]
    timer: number | null = null

    mounted(): void {
        this.timer = window.setInterval(() => {
            this.hotend = 259.8 + (Math.random() - 0.5) * 0.6
        }, 250)
    }

    beforeDestroy(): void {
        if (this.timer) window.clearInterval(this.timer)
    }
}
</script>

<style scoped>
.kit {
    display: grid;
    gap: 12px;
    max-width: 900px;
    margin: 0 auto;
}
.kit__body {
    display: grid;
    gap: 14px;
    padding: 8px 16px 16px;
    font-size: 13px;
}
.kit__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}
.kit__row--fill > :first-child {
    flex: 1;
}
.kit__row--end {
    justify-content: flex-end;
}
.kit__grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 12px;
}
.kit__big {
    display: flex;
    align-items: baseline;
    font-size: 46px;
    font-weight: 600;
    letter-spacing: -0.03em;
    line-height: 1;
}
.kit__big small {
    margin-left: 2px;
    font-size: 22px;
    color: var(--ss-text);
}
.kit__stat {
    display: inline-flex;
    gap: 6px;
    align-items: baseline;
    color: var(--ss-text);
}
.kit__stat b,
.kit__num {
    color: var(--ss-text-strong);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
.kit__muted {
    color: var(--ss-text);
}
.kit__pop {
    display: grid;
    gap: 10px;
    padding: 14px;
    font-size: 13px;
}
.kit__pop p {
    margin: 0;
    color: var(--ss-text);
}
</style>
