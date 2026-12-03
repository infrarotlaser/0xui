<template>
    <div class="shell-power">
        <ss-popover ref="popover" v-model="open" align="end" :width="300" :label="$t('Ss.Shell.PowerMenu')">
            <template #activator="{ on, attrs }">
                <ss-button
                    icon-only
                    variant="ghost"
                    :icon="icons.Power"
                    :label="$t('Ss.Shell.PowerMenu')"
                    :active="open"
                    v-bind="attrs"
                    v-on="on" />
            </template>
            <div class="shell-power__body">
                <template v-if="glanceEntry">
                    <button type="button" class="shell-power__item" @click="btnOpenGlance">
                        <span>{{ $t('Ss.Glance.Open') }}</span>
                        <ss-icon :icon="icons.Expand" />
                    </button>
                    <div class="shell-power__sep" />
                </template>
                <template v-if="klipperState !== 'disconnected'">
                    <div class="shell-power__head">{{ $t('App.TopCornerMenu.KlipperControl') }}</div>
                    <button
                        type="button"
                        class="shell-power__item"
                        @click="checkDialog(klipperRestart, 'klipper', 'restart')">
                        <span>{{ $t('App.TopCornerMenu.KlipperRestart') }}</span>
                        <ss-icon :icon="icons.RotateCw" />
                    </button>
                    <button
                        type="button"
                        class="shell-power__item"
                        @click="checkDialog(klipperFirmwareRestart, 'klipper', 'firmwareRestart')">
                        <span>{{ $t('App.TopCornerMenu.KlipperFirmwareRestart') }}</span>
                        <ss-icon :icon="icons.RotateCw" />
                    </button>
                </template>

                <template v-if="services.length">
                    <div v-if="klipperState !== 'disconnected'" class="shell-power__sep" />
                    <div class="shell-power__head">{{ $t('App.TopCornerMenu.ServiceControl') }}</div>
                    <div v-for="service in services" :key="service" class="shell-power__service">
                        <span class="shell-power__service-name" :title="serviceState(service)">
                            <i class="shell-power__dot" :data-state="serviceActive(service)" aria-hidden="true" />
                            {{ serviceName(service) }}
                        </span>
                        <ss-button
                            v-if="serviceActive(service) === 'inactive'"
                            icon-only
                            size="sm"
                            variant="ghost"
                            :icon="icons.Play"
                            :label="`${$t('App.TopCornerMenu.Start')} ${serviceName(service)}`"
                            @click="serviceStart(service)" />
                        <ss-button
                            v-else
                            icon-only
                            size="sm"
                            variant="ghost"
                            :icon="icons.RotateCw"
                            :label="`${$t('App.TopCornerMenu.Restart')} ${serviceName(service)}`"
                            @click="clickServiceRestart(service)" />
                        <ss-button
                            icon-only
                            size="sm"
                            variant="ghost"
                            :icon="icons.Square"
                            :label="`${$t('App.TopCornerMenu.Stop')} ${serviceName(service)}`"
                            :disabled="serviceActive(service) === 'inactive' || service === moonrakerInstance"
                            :style="service === moonrakerInstance ? 'visibility: hidden' : ''"
                            @click="clickServiceStop(service)" />
                    </div>
                </template>

                <template v-if="powerDevices.length">
                    <div class="shell-power__sep" />
                    <div class="shell-power__head">{{ $t('App.TopCornerMenu.PowerDevices') }}</div>
                    <div v-for="device in powerDevices" :key="device.device" class="shell-power__device">
                        <span>{{ device.device }}</span>
                        <ss-toggle
                            :value="device.status === 'on'"
                            :disabled="deviceLocked(device)"
                            :label="device.device"
                            @input="changeSwitch(device)" />
                    </div>
                </template>

                <div class="shell-power__sep" />
                <div class="shell-power__head">{{ $t('App.TopCornerMenu.HostControl') }}</div>
                <button type="button" class="shell-power__item" @click="checkDialog(hostReboot, 'host', 'reboot')">
                    <span>{{ $t('App.TopCornerMenu.Reboot') }}</span>
                    <ss-icon :icon="icons.Power" />
                </button>
                <button type="button" class="shell-power__item" @click="checkDialog(hostShutdown, 'host', 'shutdown')">
                    <span>{{ $t('App.TopCornerMenu.Shutdown') }}</span>
                    <ss-icon :icon="icons.Power" />
                </button>
            </div>
        </ss-popover>

        <ss-confirm-dialog
            v-model="confirm.show"
            :title="confirm.title"
            :text="confirm.text"
            :action-label="confirm.actionLabel"
            danger
            @action="confirm.run && confirm.run()" />
        <ss-confirm-dialog
            v-model="powerConfirm.show"
            :title="powerDeviceDialogTitle"
            :text="$t('PowerDeviceChangeDialog.AreYouSure')"
            :action-label="$t('Buttons.Yes')"
            :cancel-label="$t('Buttons.No')"
            @action="powerDeviceToggle" />
    </div>
</template>

<script lang="ts">
/**
 * The power menu (Mainsail's TheTopCornerMenu): restart Klipper or its
 * firmware, start/restart/stop services, switch power devices, reboot or
 * shut down the host; on phones it also opens glance mode. Actions ask first
 * only while printing; power devices ask when confirmOnPowerDeviceChange is
 * set. Same RPCs and G-code as Mainsail.
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { Expand, Play, Power, RotateCw, Square } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import ServiceMixins from '@/components/mixins/services'
import { capitalize } from '@/plugins/helpers'
import { ServerPowerStateDevice } from '@/store/server/power/types'
import SsPopover from '@/components/ss/SsPopover.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsToggle from '@/components/ss/SsToggle.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import { openGlance } from '@/components/glance/glanceEntry'

interface PendingConfirm {
    show: boolean
    title: string
    text: string
    actionLabel: string
    run: (() => void) | null
}

@Component({ components: { SsPopover, SsButton, SsIcon, SsToggle, SsConfirmDialog } })
export default class ShellPowerMenu extends Mixins(BaseMixin, ServiceMixins) {
    /** Lists glance mode first; on phones the top bar has no room for its own button. */
    @Prop({ type: Boolean, default: false }) declare readonly glanceEntry: boolean

    icons = { Expand, Play, Power, RotateCw, Square }
    open = false
    confirm: PendingConfirm = { show: false, title: '', text: '', actionLabel: '', run: null }
    powerConfirm = { show: false, device: '', value: '' }

    get services(): string[] {
        let services: string[] =
            this.$store.state.server.system_info?.available_services?.filter((n: string) => n !== 'klipper_mcu') ?? []

        if (this.hideOtherInstances && this.klipperInstance !== '') {
            services = services.filter(
                (n) =>
                    (!n.toLowerCase().startsWith('klipper-') && n.toLowerCase() !== 'klipper') ||
                    n === this.klipperInstance
            )
        }
        if (this.hideOtherInstances && this.moonrakerInstance !== '') {
            services = services.filter(
                (n) =>
                    (!n.toLowerCase().startsWith('moonraker-') && n.toLowerCase() !== 'moonraker') ||
                    n === this.moonrakerInstance
            )
        }

        return [...services].sort()
    }

    get serviceStates(): Record<string, { active_state: string; sub_state: string }> {
        return this.$store.state.server.system_info?.service_state ?? {}
    }

    get powerDevices(): ServerPowerStateDevice[] {
        const devices: ServerPowerStateDevice[] = this.$store.getters['server/power/getDevices'] ?? []
        return devices.filter((d) => !d.device.startsWith('_'))
    }

    get powerDeviceDialogTitle(): string {
        const key = this.powerConfirm.value === 'off' ? 'TurnDeviceOn' : 'TurnDeviceOff'
        return this.$t(`PowerDeviceChangeDialog.${key}`, { device: this.powerConfirm.device }) as string
    }

    serviceName(service: string): string {
        if (this.hideOtherInstances && service === this.klipperInstance) return 'Klipper'
        if (this.hideOtherInstances && service === this.moonrakerInstance) return 'Moonraker'
        return capitalize(service)
    }

    serviceActive(service: string): string | null {
        return this.serviceStates[service]?.active_state ?? null
    }

    serviceState(service: string): string {
        const s = this.serviceStates[service]
        return s ? `${s.active_state} (${s.sub_state})` : ''
    }

    deviceLocked(device: ServerPowerStateDevice): boolean {
        return (
            device.status === 'error' ||
            (device.locked_while_printing && ['printing', 'paused'].includes(this.printer_state))
        )
    }

    /** Runs the action now, or asks first while printing (TheTopCornerMenu.checkDialog). */
    checkDialog(run: (service: string) => void, service: string, action: string): void {
        if (!this.printerIsPrinting) {
            run(service)
            return
        }

        const actionUppercase = action.trim().charAt(0).toUpperCase() + action.trim().slice(1)
        let titleKey = 'App.TopCornerMenu.ConfirmationDialog.Title.Service' + actionUppercase
        let descriptionKey = 'App.TopCornerMenu.ConfirmationDialog.Description.Service' + actionUppercase
        let buttonKey = 'App.TopCornerMenu.' + actionUppercase

        if (service === 'klipper' && ['stop', 'restart', 'firmwareRestart'].includes(action)) {
            titleKey =
                'App.TopCornerMenu.ConfirmationDialog.Title.' +
                (action !== 'stop' ? 'Klipper' : 'Service') +
                actionUppercase
            descriptionKey = 'App.TopCornerMenu.ConfirmationDialog.Description.Klipper' + actionUppercase
            if (action === 'firmwareRestart') buttonKey = 'App.TopCornerMenu.KlipperFirmwareRestart'
        } else if (service === 'host') {
            titleKey = 'App.TopCornerMenu.ConfirmationDialog.Title.Host' + actionUppercase
            descriptionKey = 'App.TopCornerMenu.ConfirmationDialog.Description.Host' + actionUppercase
        }

        this.ask(titleKey, descriptionKey, buttonKey, () => run(service))
    }

    ask(titleKey: string, textKey: string, buttonKey: string, run: () => void): void {
        this.confirm = {
            show: true,
            title: this.$t(titleKey) as string,
            text: this.$t(textKey) as string,
            actionLabel: this.$t(buttonKey) as string,
            run,
        }
    }

    btnOpenGlance(): void {
        this.open = false
        openGlance(this.$router, this.$route.fullPath)
    }

    klipperRestart(): void {
        this.open = false
        this.$store.dispatch('server/addEvent', { message: 'RESTART', type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: 'RESTART' })
    }

    klipperFirmwareRestart(): void {
        this.open = false
        this.$store.dispatch('server/addEvent', { message: 'FIRMWARE_RESTART', type: 'command' })
        this.$socket.emit('printer.gcode.script', { script: 'FIRMWARE_RESTART' })
    }

    serviceStart(service: string): void {
        this.open = false
        this.$socket.emit('machine.services.start', { service })
    }

    clickServiceRestart(service: string): void {
        const run = () => {
            this.open = false
            this.$socket.emit('machine.services.restart', { service })
        }
        if (!this.printerIsPrinting) return run()
        const klipper = service === this.klipperInstance
        this.ask(
            `App.TopCornerMenu.ConfirmationDialog.Title.${klipper ? 'KlipperRestart' : 'ServiceRestart'}`,
            `App.TopCornerMenu.ConfirmationDialog.Description.${klipper ? 'KlipperRestart' : 'ServiceRestart'}`,
            'App.TopCornerMenu.Restart',
            run
        )
    }

    clickServiceStop(service: string): void {
        const run = () => {
            this.open = false
            this.$socket.emit('machine.services.stop', { service })
        }
        if (!this.printerIsPrinting) return run()
        const klipper = service === this.klipperInstance
        this.ask(
            'App.TopCornerMenu.ConfirmationDialog.Title.ServiceStop',
            `App.TopCornerMenu.ConfirmationDialog.Description.${klipper ? 'KlipperStop' : 'ServiceStop'}`,
            'App.TopCornerMenu.Stop',
            run
        )
    }

    changeSwitch(device: ServerPowerStateDevice): void {
        this.powerConfirm.device = device.device
        this.powerConfirm.value = device.status
        if (this.$store.state.gui.uiSettings.confirmOnPowerDeviceChange) this.powerConfirm.show = true
        else this.powerDeviceToggle()
    }

    powerDeviceToggle(): void {
        const rpc = this.powerConfirm.value === 'off' ? 'machine.device_power.on' : 'machine.device_power.off'
        this.$socket.emit(rpc, { [this.powerConfirm.device]: null }, { action: 'server/power/responseToggle' })
    }

    hostReboot(): void {
        this.open = false
        this.$socket.emit('machine.reboot', {})
    }

    hostShutdown(): void {
        this.open = false
        this.$socket.emit('machine.shutdown', {})
    }
}
</script>

<style scoped>
.shell-power {
    display: contents;
}
.shell-power__body {
    display: grid;
    padding: 6px;
}
.shell-power__head {
    padding: 8px 10px 4px;
    color: var(--ss-text-faint);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
}
.shell-power__item,
.shell-power__service,
.shell-power__device {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 36px;
    padding: 0 6px 0 10px;
    border-radius: var(--ss-r-sm);
    font-size: 13px;
    color: var(--ss-text-strong);
}
.shell-power__item {
    justify-content: space-between;
    border: 0;
    background: none;
    font-family: inherit;
    text-align: left;
    cursor: pointer;
    transition: background-color 0.12s ease;
}
.shell-power__item :deep(.ss-icon) {
    color: var(--ss-icon);
}
@media (hover: hover) {
    .shell-power__item:hover {
        background: var(--ss-ink-2);
    }
}
.shell-power__item:focus-visible {
    outline: none;
    background: var(--ss-ink-3);
}
.shell-power__device {
    justify-content: space-between;
    padding-right: 10px;
}
.shell-power__service-name {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;
    min-width: 0;
}
.shell-power__dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--ss-text-faint);
    flex: none;
}
.shell-power__dot[data-state='active'] {
    background: var(--ss-success);
}
.shell-power__dot[data-state='failed'] {
    background: var(--ss-danger);
}
.shell-power__sep {
    height: 1px;
    margin: 4px 6px;
    background: var(--ss-line);
}
@media (pointer: coarse) {
    .shell-power__item,
    .shell-power__service,
    .shell-power__device {
        min-height: 44px;
    }
}
</style>
