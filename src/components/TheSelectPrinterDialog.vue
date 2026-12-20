<template>
    <ss-dialog
        :value="showDialog"
        :title="panelTitle"
        :width="440"
        persistent
        hide-close
        centered
        card-class="select-printer-dialog">
        <template #icon><ss-icon :icon="icons.Printer" :size="18" class="spd2__icon" /></template>
        <template #header-actions>
            <template v-if="!isConnecting && !connectingFailed">
                <ss-button
                    v-if="dialogEditPrinter.bool || dialogAddPrinter.bool"
                    variant="ghost"
                    icon-only
                    :icon="icons.X"
                    :label="$t('Buttons.Close')"
                    @click="closeForm" />
                <ss-button
                    v-else-if="printers.length > 0"
                    variant="ghost"
                    icon-only
                    :icon="icons.RefreshCw"
                    :label="$t('Ss.Dialogs.CheckPrinters')"
                    @click="checkPrinters" />
            </template>
        </template>

        <!-- connecting / initializing -->
        <div
            v-if="isConnecting || (isConnected && !guiIsReady)"
            class="spd2__bar"
            role="progressbar"
            :aria-label="panelTitle" />

        <!-- connection failed -->
        <div v-else-if="connectingFailed" class="spd2__stack">
            <p class="spd2__text">
                {{
                    $t('SelectPrinterDialog.CannotConnectTo', {
                        host: parseInt(port) !== 80 ? hostname + ':' + port : hostname,
                    })
                }}
            </p>
        </div>

        <!-- add / edit form -->
        <form
            v-else-if="dialogAddPrinter.bool || dialogEditPrinter.bool"
            id="select-printer-form"
            class="spd2__form"
            @submit.prevent="dialogAddPrinter.bool ? addPrinter() : updatePrinter()">
            <div class="spd2__row">
                <ss-text-field
                    v-model="form.hostname"
                    :label="$t('SelectPrinterDialog.HostnameIp')"
                    :error="touched.hostname ? hostnameError : ''"
                    class="spd2__host"
                    @blur="touched.hostname = true" />
                <ss-text-field
                    v-model="form.port"
                    inputmode="numeric"
                    :label="$t('SelectPrinterDialog.Port')"
                    :error="portError"
                    class="spd2__port" />
            </div>
            <div v-if="showOptionalSettings" class="spd2__row spd2__row--even">
                <ss-text-field v-model="form.path" :label="$t('SelectPrinterDialog.Path')" :error="pathError" />
                <ss-text-field v-model="form.name" :label="$t('SelectPrinterDialog.Name')" />
            </div>
        </form>

        <!-- printer list -->
        <div v-else class="spd2__stack">
            <ul v-if="printers.length" class="spd2__list">
                <li v-for="(printer, index) in printers" :key="index">
                    <ss-list-row clickable @click="connect(printer)">
                        <template #lead>
                            <ss-spinner v-if="printer.socket.isConnecting" :size="18" />
                            <ss-icon
                                v-else
                                :icon="printer.socket.isConnected ? icons.CircleCheck : icons.CircleX"
                                :size="18"
                                :class="printer.socket.isConnected ? 'spd2__ok' : 'spd2__bad'" />
                        </template>
                        {{ getPrinterName(printer.id) }}
                        <template v-if="canAddPrinters" #trail>
                            <ss-button
                                variant="ghost"
                                size="sm"
                                icon-only
                                :icon="icons.Pencil"
                                :label="$t('SelectPrinterDialog.EditPrinter')"
                                @click.stop.prevent="editPrinter(printer)" />
                        </template>
                    </ss-list-row>
                </li>
            </ul>
            <template v-if="instancesDB === 'browser'">
                <div v-if="showCorsInfo" class="spd2__info">
                    <p v-if="printers.length === 0">{{ $t('SelectPrinterDialog.Hello') }}</p>
                    <p>{{ $t('SelectPrinterDialog.RememberToAdd', { cors: currentUrl }) }}</p>
                    <p>
                        {{ $t('SelectPrinterDialog.YouCanFindMore') }}
                        <a href="https://docs.mainsail.xyz/remotemode" target="_blank" rel="noopener">
                            https://docs.mainsail.xyz/remotemode
                        </a>
                    </p>
                </div>
            </template>
            <p v-else-if="instancesDB === 'json' && printers.length === 0" class="spd2__text">
                {{ $t('SelectPrinterDialog.AddPrintersToJson') }}
            </p>
        </div>

        <template v-if="showActions" #actions>
            <template v-if="connectingFailed">
                <ss-button variant="ghost" @click="switchToChangePrinter">
                    {{ $t('SelectPrinterDialog.ChangePrinter') }}
                </ss-button>
                <ss-button variant="primary" :icon="icons.RotateCw" @click="reconnect">
                    {{ $t('SelectPrinterDialog.TryAgain') }}
                </ss-button>
            </template>
            <template v-else-if="dialogAddPrinter.bool || dialogEditPrinter.bool">
                <ss-button
                    v-if="dialogEditPrinter.bool"
                    variant="danger"
                    icon-only
                    :icon="icons.Trash2"
                    :label="$t('Buttons.Delete')"
                    @click="delPrinter" />
                <ss-button
                    variant="ghost"
                    :icon="icons.Settings2"
                    :active="showOptionalSettings"
                    @click="showOptionalSettings = !showOptionalSettings">
                    {{ $t('Ss.Dialogs.MoreOptions') }}
                </ss-button>
                <span class="spd2__spacer" />
                <ss-button variant="primary" type="submit" form="select-printer-form" :disabled="!formValid">
                    {{
                        dialogAddPrinter.bool
                            ? $t('SelectPrinterDialog.AddPrinter')
                            : $t('SelectPrinterDialog.UpdatePrinter')
                    }}
                </ss-button>
            </template>
            <ss-button
                v-else-if="instancesDB === 'browser'"
                variant="primary"
                :icon="icons.Plus"
                @click="createPrinter">
                {{ $t('SelectPrinterDialog.AddPrinter') }}
            </ss-button>
        </template>
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Remote printer selection (Mainsail TheSelectPrinterDialog), shown when the
 * instances DB is the browser or a JSON file: the saved printers with their
 * connection state (click to connect, pencil to edit), add / edit / delete
 * with hostname, port, path and name, the CORS hint, the ?printer=name auto
 * connect, and the connecting / failed states. Fixes: the CORS hint shows
 * whenever a saved printer is not connected (upstream's check never
 * returned true once a printer existed), and the path rule is translated.
 */
import { Component, Mixins } from 'vue-property-decorator'
import { CircleCheck, CircleX, Pencil, Plus, Printer, RefreshCw, RotateCw, Settings2, Trash2, X } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { FarmPrinterState } from '@/store/farm/printer/types'
import { GuiRemoteprintersStatePrinter } from '@/store/gui/remoteprinters/types'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsListRow from '@/components/ss/SsListRow.vue'
import SsSpinner from '@/components/ss/SsSpinner.vue'
import SsTextField from '@/components/ss/SsTextField.vue'

interface PrinterForm {
    bool: boolean
    id?: string
    hostname: string
    port: number | string
    path: string
    name: string
}

@Component({ components: { SsButton, SsDialog, SsIcon, SsListRow, SsSpinner, SsTextField } })
export default class TheSelectPrinterDialog extends Mixins(BaseMixin) {
    icons = {
        CircleCheck,
        CircleX,
        Pencil,
        Plus,
        Printer,
        RefreshCw,
        RotateCw,
        Settings2,
        Trash2,
        X,
    }

    dialogAddPrinter: PrinterForm = { bool: false, hostname: '', port: 7125, path: '/', name: '' }
    dialogEditPrinter: PrinterForm = { bool: false, id: '', hostname: '', port: 0, path: '/', name: '' }
    showOptionalSettings = false
    touched = { hostname: false }

    get printers(): GuiRemoteprintersStatePrinter[] {
        return this.$store.getters['gui/remoteprinters/getRemoteprinters'] ?? []
    }

    get canAddPrinters(): boolean {
        return this.instancesDB !== 'json'
    }

    get protocol(): string {
        return this.$store.state.socket.protocol
    }

    get defaultMoonrakerPort(): number {
        return this.protocol === 'wss' ? 7130 : 7125
    }

    get hostname(): string {
        return this.$store.state.socket.hostname
    }

    get port(): string {
        return this.$store.state.socket.port
    }

    get path(): string {
        return this.$store.state.socket.path
    }

    get formatHostname(): string {
        return this.hostname + (this.port !== '' ? ':' + this.port : '') + (this.path !== '' ? this.path : '')
    }

    get isConnected(): boolean {
        return this.$store.state.socket.isConnected
    }

    get isConnecting(): boolean {
        return this.$store.state.socket.isConnecting
    }

    get connectingFailed(): boolean {
        return this.$store.state.socket.connectingFailed
    }

    get showDialog(): boolean {
        return !this.isConnected || (this.isConnected && !this.guiIsReady)
    }

    get showActions(): boolean {
        if (this.isConnecting || (this.isConnected && !this.guiIsReady)) return false
        if (this.connectingFailed || this.dialogAddPrinter.bool || this.dialogEditPrinter.bool) return true
        return this.instancesDB === 'browser'
    }

    get currentUrl(): string {
        let output = document.location.protocol + '//' + window.location.hostname
        if (parseInt(window.location.port) !== 80 && window.location.port !== '') output += ':' + window.location.port
        return output
    }

    /** No printers yet, or any saved printer is not connected. */
    get showCorsInfo(): boolean {
        if (!this.printers.length) return true
        return this.printers.some((printer) => printer && !printer.socket?.isConnected)
    }

    get panelTitle(): string {
        if (this.dialogAddPrinter.bool) return this.$t('SelectPrinterDialog.AddPrinter').toString()
        if (this.dialogEditPrinter.bool) return this.$t('SelectPrinterDialog.EditPrinter').toString()
        if (this.isConnecting)
            return this.$t('SelectPrinterDialog.Connecting', { host: this.formatHostname }).toString()
        if (this.isConnected && !this.guiIsReady) return this.$t('ConnectionDialog.Initializing').toString()
        if (this.connectingFailed)
            return this.$t('SelectPrinterDialog.ConnectionFailed', { host: this.formatHostname }).toString()
        return this.$t('SelectPrinterDialog.SelectPrinter').toString()
    }

    /** The form being edited (add or edit). */
    get form(): PrinterForm {
        return this.dialogAddPrinter.bool ? this.dialogAddPrinter : this.dialogEditPrinter
    }

    get hostnameError(): string {
        const v = String(this.form.hostname ?? '')
        if (!v) return this.$t('SelectPrinterDialog.HostnameRequired').toString()
        if (v.startsWith('http:') || v.startsWith('https:'))
            return this.$t('SelectPrinterDialog.HostnameInvalid').toString()
        return ''
    }

    get portError(): string {
        return String(this.form.port ?? '') ? '' : this.$t('SelectPrinterDialog.PortRequired').toString()
    }

    get pathError(): string {
        const v = String(this.form.path ?? '')
        return !v || v.startsWith('/') ? '' : this.$t('Ss.Dialogs.PathMustStartWithSlash').toString()
    }

    get formValid(): boolean {
        return !this.hostnameError && !this.portError && !this.pathError
    }

    mounted(): void {
        this.$store.dispatch('gui/remoteprinters/initFromLocalstorage').then(() => {
            if (!('printer' in this.$route.query)) return

            const name = this.$route.query.printer.toString().toLowerCase()
            const matching = this.printers.filter((printer) => printer.name?.toLowerCase() === name)
            if (matching.length == 0) {
                window.console.error(`No printer with given name '${name}' found. Showing selection dialog instead.`)
                return
            }
            if (matching.length > 1) {
                window.console.error(`Multiple printers with name '${name}' found. Showing selection dialog instead.`)
                return
            }

            this.connect(matching[0] as unknown as FarmPrinterState)
        })
    }

    getPrinterName(namespace: string): string {
        return this.$store.getters['farm/getPrinterName'](namespace)
    }

    closeForm(): void {
        this.dialogAddPrinter.bool = false
        this.dialogEditPrinter.bool = false
    }

    createPrinter(): void {
        this.dialogAddPrinter.hostname = ''
        this.dialogAddPrinter.port = this.defaultMoonrakerPort
        this.touched.hostname = false
        this.dialogAddPrinter.bool = true
    }

    addPrinter(): void {
        if (!this.formValid) return
        const values = {
            hostname: this.dialogAddPrinter.hostname,
            port: this.dialogAddPrinter.port,
            path: this.dialogAddPrinter.path,
            name: this.dialogAddPrinter.name,
        }
        this.$store.dispatch('gui/remoteprinters/store', { values })

        this.dialogAddPrinter.hostname = ''
        this.dialogAddPrinter.bool = false
        this.dialogAddPrinter.path = '/'
        this.dialogAddPrinter.name = ''
    }

    editPrinter(printer: GuiRemoteprintersStatePrinter): void {
        this.dialogEditPrinter.hostname = printer.hostname
        this.dialogEditPrinter.port = printer.port
        this.dialogEditPrinter.id = printer.id ?? ''
        this.dialogEditPrinter.path = printer.path ?? '/'
        this.dialogEditPrinter.name = printer.name ?? ''
        this.touched.hostname = true
        this.dialogEditPrinter.bool = true
        this.showOptionalSettings = printer.name ? printer.name.length > 0 : false
    }

    updatePrinter(): void {
        if (!this.formValid) return
        const values = {
            hostname: this.dialogEditPrinter.hostname,
            port: this.dialogEditPrinter.port,
            path: this.dialogEditPrinter.path,
            id: this.dialogEditPrinter.id,
            name: this.dialogEditPrinter.name,
        }
        this.$store.dispatch('gui/remoteprinters/update', { id: this.dialogEditPrinter.id, values })
        this.dialogEditPrinter.bool = false
    }

    delPrinter(): void {
        this.$store.dispatch('gui/remoteprinters/delete', this.dialogEditPrinter.id)
        this.dialogEditPrinter.bool = false
    }

    connect(printer: FarmPrinterState): void {
        this.$store.dispatch('socket/setData', {
            hostname: printer.socket.hostname,
            port: printer.socket.port,
            path: printer.socket.path,
        })

        const normPath = printer.socket.path.replaceAll(/(^\/*)|(\/*$)/g, '')
        const url =
            this.protocol +
            '://' +
            printer.socket.hostname +
            ':' +
            printer.socket.port +
            (normPath.length > 0 ? `/${normPath}` : '') +
            '/websocket'
        this.$socket.setUrl(url)
        this.$socket.reconnect()
    }

    reconnect(): void {
        this.$socket.reconnect()
    }

    switchToChangePrinter(): void {
        this.$socket.close()
        this.$store.dispatch('socket/setData', { connectingFailed: false })
    }

    checkPrinters(): void {
        this.printers.forEach((printer) => {
            if (printer && !printer.socket?.isConnected && !printer.socket?.isConnecting) {
                this.$store.dispatch('farm/' + printer.id + '/connect')
            }
        })
    }
}
</script>

<style scoped>
.spd2__icon {
    color: var(--ss-icon);
}
.spd2__stack {
    display: grid;
    gap: 12px;
}
.spd2__text {
    margin: 0;
    color: var(--ss-text-strong);
    text-align: center;
}
.spd2__form {
    display: grid;
    gap: 12px;
}
.spd2__row {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
    gap: 10px;
}
.spd2__row--even {
    grid-template-columns: repeat(2, minmax(0, 1fr));
}
.spd2__list {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
}
.spd2__list :deep(.ss-row) {
    background: var(--ss-ink-1);
}
.spd2__ok {
    color: var(--ss-success-text);
}
.spd2__bad {
    color: var(--ss-danger-text);
}
.spd2__info {
    display: grid;
    gap: 8px;
    color: var(--ss-text);
    font-size: 12.5px;
    line-height: 1.5;
    text-align: center;
}
.spd2__info p {
    margin: 0;
}
.spd2__info a {
    color: var(--ss-accent-text);
    overflow-wrap: anywhere;
}
.spd2__spacer {
    flex: 1;
}
.spd2__bar {
    position: relative;
    height: 3px;
    margin: 6px 0;
    overflow: hidden;
    border-radius: 2px;
    background: var(--ss-ink-2);
}
.spd2__bar::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 40%;
    border-radius: 2px;
    background: var(--ss-accent);
    animation: spd2-load 1.2s cubic-bezier(0.45, 0, 0.2, 1) infinite;
}
@keyframes spd2-load {
    from {
        transform: translateX(-100%);
    }
    to {
        transform: translateX(250%);
    }
}
@media (max-width: 420px) {
    .spd2__row {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
