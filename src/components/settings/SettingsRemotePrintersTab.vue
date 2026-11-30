<template>
    <div>
        <div v-if="!form.bool" class="set-card">
            <div class="set-body">
                <h3 class="set-title">{{ $t('Settings.RemotePrintersTab.RemotePrinters') }}</h3>
                <div v-if="!canAddPrinters" class="set-note" data-tone="warning" role="note">
                    {{ $t('Settings.RemotePrintersTab.UseConfigJson') }}
                </div>
                <div v-for="(printer, index) in printers" :key="printer.id">
                    <div v-if="index" class="set-sep" />
                    <settings-row
                        :title="formatPrinterName(printer)"
                        :loading="printer.socket.isConnecting"
                        :icon="printer.socket.isConnected ? icons.CircleCheck : icons.Ban">
                        <ss-button
                            size="sm"
                            :disabled="!canAddPrinters"
                            :icon="icons.Pencil"
                            @click="editPrinter(printer)">
                            {{ $t('Settings.Edit') }}
                        </ss-button>
                        <ss-button
                            variant="danger"
                            size="sm"
                            class="ml-3 minwidth-0 px-2"
                            :disabled="!canAddPrinters"
                            :icon="icons.Trash2"
                            icon-only
                            :label="$t('Buttons.Delete')"
                            @click="delPrinter(printer.id)"></ss-button>
                    </settings-row>
                </div>
            </div>
            <div class="set-actions d-flex justify-end">
                <ss-button variant="primary" :disabled="!canAddPrinters" @click="createPrinter">
                    {{ $t('Settings.RemotePrintersTab.AddPrinter') }}
                </ss-button>
            </div>
        </div>
        <div v-else class="set-card">
            <div class="set-title">
                {{
                    form.id !== null
                        ? $t('Settings.RemotePrintersTab.EditPrinter')
                        : $t('Settings.RemotePrintersTab.AddPrinter')
                }}
            </div>
            <div class="set-body">
                <settings-row :title="$t('Settings.RemotePrintersTab.Hostname')">
                    <v-text-field
                        v-model="form.hostname"
                        :rules="[
                            (v) => !!v || 'Hostname is required',
                            (v) => !v.startsWith('http:') || 'invalid hostname/IP',
                            (v) => !v.startsWith('https:') || 'invalid hostname/IP',
                        ]"
                        hide-details="auto"
                        required
                        dense
                        outlined />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.RemotePrintersTab.Port')">
                    <v-text-field
                        v-model="form.port"
                        :rules="[(v) => !!v || 'Port is required']"
                        hide-details="auto"
                        required
                        dense
                        outlined />
                </settings-row>
                <div class="set-sep" />
                <settings-row :title="$t('Settings.RemotePrintersTab.Path')">
                    <v-text-field
                        v-model="form.path"
                        :rules="[(v) => !v || v.startsWith('/') || 'Path must start with /']"
                        hide-details="auto"
                        outlined
                        dense />
                </settings-row>
                <template v-if="instancesDB !== 'moonraker'">
                    <div class="set-sep" />
                    <settings-row
                        :title="$t('Settings.RemotePrintersTab.Name')"
                        :sub-title="$t('Settings.RemotePrintersTab.NameDescription')">
                        <v-text-field v-model="form.name" outlined hide-details="auto" dense />
                    </settings-row>
                </template>
            </div>
            <div class="set-actions d-flex justify-end">
                <ss-button variant="ghost" @click="form.bool = false">{{ $t('Buttons.Cancel') }}</ss-button>
                <ss-button v-if="form.id === null" variant="primary" @click="storePrinter">
                    {{ $t('Settings.RemotePrintersTab.AddPrinter') }}
                </ss-button>
                <ss-button v-else variant="primary" @click="updatePrinter">
                    {{ $t('Settings.RemotePrintersTab.UpdatePrinter') }}
                </ss-button>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '../mixins/base'
import SettingsRow from '@/components/settings/SettingsRow.vue'
import { GuiRemoteprintersStatePrinter } from '@/store/gui/remoteprinters/types'
import { Ban, CircleCheck, Pencil, Trash2, TriangleAlert } from 'lucide'

interface printerForm {
    bool: boolean
    hostname: string
    name: string
    port: number
    path: string | null
    id: string | null
    namespace: string | null
}

@Component({
    components: { SettingsRow },
})
export default class SettingsRemotePrintersTab extends Mixins(BaseMixin) {
    icons = { Ban, CircleCheck, Pencil, Trash2, TriangleAlert }

    form: printerForm = {
        bool: false,
        hostname: '',
        port: 7125,
        path: '/',
        name: '',
        id: null,
        namespace: null,
    }

    get printers() {
        return this.$store.getters['gui/remoteprinters/getRemoteprinters'] ?? []
    }

    get canAddPrinters() {
        return this.$store.state.instancesDB !== 'json'
    }

    get protocol() {
        return this.$store.state.socket.protocol ?? 'ws'
    }

    formatPrinterName(printer: GuiRemoteprintersStatePrinter) {
        return printer.hostname + (printer.port !== 80 ? ':' + printer.port : '') + (printer.path ?? '')
    }

    createPrinter() {
        this.form.hostname = ''
        this.form.port = 7125
        this.form.path = '/'
        this.form.name = ''
        this.form.id = null
        this.form.namespace = null
        this.form.bool = true
    }

    storePrinter() {
        const printer = {
            hostname: this.form.hostname,
            port: this.form.port,
            name: this.form.name,
            path: this.form.path,
        }

        this.$store.dispatch('gui/remoteprinters/store', { values: printer })

        this.form.hostname = ''
        this.form.port = 7125
        this.form.name = ''
        this.form.id = null
        this.form.bool = false
    }

    editPrinter(printer: GuiRemoteprintersStatePrinter) {
        this.form.id = printer.id ?? null
        this.form.hostname = printer.hostname
        this.form.port = printer.port
        this.form.path = printer.path ?? '/'
        this.form.name = printer.name ?? ''
        this.form.bool = true
    }

    updatePrinter() {
        const values = {
            hostname: this.form.hostname,
            port: this.form.port,
            name: this.form.name,
            path: this.form.path,
        }

        this.$store.dispatch('gui/remoteprinters/update', { id: this.form.id, values })

        this.form.id = null
        this.form.hostname = ''
        this.form.port = 7125
        this.form.path = '/'
        this.form.name = ''
        this.form.bool = false
    }

    delPrinter(id: string) {
        this.$store.dispatch('gui/remoteprinters/delete', id)
    }
}
</script>
