<template>
    <div v-if="hostStats" class="spr">
        <div class="spr__body">
            <ss-tooltip :disabled="!hostStats.cpuName" :text="cpuDesc">
                <template #activator="{ on, attrs }">
                    <button type="button" class="spr__name" v-bind="attrs" @click="hostDetailsDialog = true" v-on="on">
                        Host
                        <small v-if="hostStats.cpuName">({{ cpuName }})</small>
                    </button>
                </template>
            </ss-tooltip>
            <div class="spr__lines">
                <div v-if="hostStats.version">
                    {{ $t('Machine.SystemPanel.Values.Version', { version: hostStats.version }) }}
                </div>
                <div v-if="hostStats.os">{{ $t('Machine.SystemPanel.Values.Os', { os: hostStats.os }) }}</div>
                <div v-if="releaseName">
                    {{
                        $t('Machine.SystemPanel.Values.Distro', {
                            name: releaseName,
                            version_id: hostStats.release_info.version_id,
                        })
                    }}
                    <template v-if="hostStats.release_info.codename">({{ hostStats.release_info.codename }})</template>
                </div>
                <div class="spr__inline">
                    <span>{{ $t('Machine.SystemPanel.Values.Load', { load: hostStats.load }) }}</span>
                    <span v-if="hostStats.memoryFormat">
                        {{ $t('Machine.SystemPanel.Values.Memory', { memory: hostStats.memoryFormat }) }}
                    </span>
                    <template v-if="hostStats.tempSensor">
                        <ss-tooltip
                            v-if="
                                hostStats.tempSensor.measured_min_temp !== null &&
                                hostStats.tempSensor.measured_max_temp !== null
                            ">
                            <template #activator="{ on, attrs }">
                                <span tabindex="0" v-bind="attrs" v-on="on">
                                    {{
                                        $t('Machine.SystemPanel.Values.Temp', {
                                            temp: hostStats.tempSensor.temperature,
                                        })
                                    }}
                                </span>
                            </template>
                            {{
                                $t('Machine.SystemPanel.Values.TempMax', {
                                    temp: hostStats.tempSensor.measured_max_temp,
                                })
                            }}
                            <br />
                            {{
                                $t('Machine.SystemPanel.Values.TempMin', {
                                    temp: hostStats.tempSensor.measured_min_temp,
                                })
                            }}
                        </ss-tooltip>
                        <span v-else>
                            {{ $t('Machine.SystemPanel.Values.Temp', { temp: hostStats.tempSensor.temperature }) }}
                        </span>
                    </template>
                </div>
                <template v-if="networkInterfaces">
                    <div
                        v-for="(interfaceStats, interfaceName) in networkInterfaces"
                        :key="interfaceName"
                        class="spr__inline">
                        <span class="spr__if">
                            {{ interfaceName }}
                            <template v-if="'details' in interfaceStats">
                                {{ getIpAddress(interfaceStats.details.ip_addresses) }}
                            </template>
                        </span>
                        <span>
                            {{
                                $t('Machine.SystemPanel.Values.Bandwidth', {
                                    bandwidth: formatFilesize(interfaceStats.bandwidth),
                                })
                            }}
                        </span>
                        <span>
                            {{
                                $t('Machine.SystemPanel.Values.Received', {
                                    received: formatFilesize(interfaceStats.rx_bytes),
                                })
                            }}
                        </span>
                        <span>
                            {{
                                $t('Machine.SystemPanel.Values.Transmitted', {
                                    transmitted: formatFilesize(interfaceStats.tx_bytes),
                                })
                            }}
                        </span>
                    </div>
                </template>
            </div>
        </div>
        <div class="spr__rings">
            <machine-ring
                v-if="cpuUsage !== null"
                :value="cpuUsage"
                :color="cpuUsageColor"
                :label="$t('Machine.SystemPanel.Cpu')" />
            <machine-ring
                v-else
                :value="hostStats.loadPercent"
                :color="hostStats.loadProgressColor"
                :label="$t('Machine.SystemPanel.Load')" />
            <machine-ring
                v-if="hostStats.memUsage !== null"
                :value="hostStats.memUsage"
                :color="hostStats.memUsageColor"
                :label="$t('Machine.SystemPanel.Memory')" />
        </div>

        <ss-dialog
            v-model="hostDetailsDialog"
            :title="$t('Machine.SystemPanel.HostDetails')"
            :width="600"
            card-class="machine-systemload-host-details-dialog">
            <div class="spr__details">
                <template v-if="Object.keys(systemInfo).length">
                    <template v-for="(infoGroup, key) of systemInfo">
                        <template v-if="key !== 'available_services'">
                            <h3 :key="`h-${key}`" class="spr__h">{{ key }}</h3>
                            <machine-key-values :key="`v-${key}`" :values="infoGroup" />
                        </template>
                    </template>
                </template>
                <p v-else class="spr__empty">{{ $t('Machine.SystemPanel.NoMoreInfos') }}</p>
            </div>
        </ss-dialog>
    </div>
</template>

<script lang="ts">
/**
 * The host row of the system panel (Mainsail SystemPanelHost): CPU, version,
 * OS, distribution, load, memory, temperature, network interfaces, the CPU
 * (or load) and memory rings, and the system info dialog.
 */
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { formatFilesize } from '@/plugins/helpers'
import MachineKeyValues from '@/components/panels/Machine/MachineKeyValues.vue'
import MachineRing from '@/components/panels/Machine/MachineRing.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'

@Component({ components: { MachineKeyValues, MachineRing, SsDialog, SsTooltip } })
export default class SystemPanelHost extends Mixins(BaseMixin) {
    formatFilesize = formatFilesize

    hostDetailsDialog = false

    get hostStats() {
        return this.$store.getters['server/getHostStats'] ?? null
    }

    get systemInfo() {
        return this.$store.state.server?.system_info ?? {}
    }

    get releaseName(): string | null {
        const name = this.hostStats.release_info?.name ?? ''

        if (name.startsWith('#')) return this.hostStats.release_info?.id ?? null
        if (name.startsWith('0.')) return null

        return name
    }

    get cpuUsage(): number | null {
        return this.$store.getters['server/getCpuUsage'] ?? null
    }

    get cpuUsageColor(): string {
        if ((this.cpuUsage ?? 0) > 95) return 'error'
        if ((this.cpuUsage ?? 0) > 80) return 'warning'
        return 'primary'
    }

    get networkInterfaces() {
        return this.$store.getters['server/getNetworkInterfaces'] ?? null
    }

    get cpuDesc(): string {
        return this.hostStats.cpuDesc ?? ''
    }

    get cpuName(): string {
        let output = this.hostStats.cpuName
        if (this.hostStats.bits) output += `, ${this.hostStats.bits}`
        return output
    }

    getIpAddress(ip_addresses: { family: string; address: string }[]): string | null {
        const ipv4 = ip_addresses.find((address) => address.family === 'ipv4')
        if (ipv4) return ` (${ipv4.address})`

        const ipv6 = ip_addresses.find((address) => address.family === 'ipv6')
        if (ipv6) return ` (${ipv6.address})`

        return null
    }
}
</script>

<style scoped src="@/components/panels/Machine/systemRow.css"></style>
<style scoped>
.spr__if {
    color: var(--ss-text-strong);
}
</style>
