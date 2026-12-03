<template>
    <div class="g-idle">
        <div class="g-idle__clock">
            <span v-if="printerName" class="g-idle__name">{{ printerName }}</span>
            <span class="g-idle__time">{{ clock }}</span>
            <span class="g-idle__date">{{ date }}</span>
        </div>

        <p v-if="klipperMessage" class="g-idle__klipper">{{ klipperMessage }}</p>
        <glance-temps v-else class="g-idle__temps" />

        <div v-if="lastJob" class="g-idle__last" :class="`g-idle__last--${lastTone}`">
            <ss-icon :icon="lastIcon" :size="22" />
            <div class="g-idle__last-body">
                <span class="g-idle__last-title">{{ lastTitle }}</span>
                <span class="g-idle__last-file" :title="lastJob.filename">{{ lastName }}</span>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
/**
 * The calm glance screen while no job is loaded: the printer name, a clock,
 * the temperatures and how the last print ended (history).
 */
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { CircleAlert, CircleCheck, CircleSlash } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import GlanceTemps from '@/components/glance/GlanceTemps.vue'
import { formatRemaining, lastFinishedJob, shortFileName } from '@/components/glance/glance'
import { ServerHistoryStateJob } from '@/store/server/history/types'

type LastTone = 'success' | 'danger' | 'muted'

const DAY_MS = 86_400_000

@Component({ components: { SsIcon, GlanceTemps } })
export default class GlanceIdle extends Mixins(BaseMixin) {
    /** Current time (ms), ticked by the page. */
    @Prop({ type: Number, required: true }) declare readonly now: number
    @Prop({ type: String, default: '' }) declare readonly printerName: string

    get clock(): string {
        return this.formatTime(this.now)
    }

    get date(): string {
        return new Date(this.now).toLocaleDateString(this.browserLocale, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
        })
    }

    get klipperMessage(): string {
        if (this.klipperReadyForGui) return ''
        const message = (this.$store.state.server.klippy_message ?? '').split('\n')[0]
        return message || (this.$t('Ss.Glance.KlipperNotReady') as string)
    }

    get lastJob(): ServerHistoryStateJob | null {
        return lastFinishedJob<ServerHistoryStateJob>(this.$store.state.server.history?.jobs ?? [])
    }

    get lastName(): string {
        return shortFileName(this.lastJob?.filename ?? '')
    }

    get lastTone(): LastTone {
        const status = this.lastJob?.status ?? ''
        if (status === 'completed') return 'success'
        if (['error', 'klippy_shutdown', 'klippy_disconnect', 'server_exit'].includes(status)) return 'danger'
        return 'muted'
    }

    get lastIcon(): SsIconSource {
        const icons: Record<LastTone, SsIconSource> = {
            success: CircleCheck,
            danger: CircleAlert,
            muted: CircleSlash,
        }
        return icons[this.lastTone]
    }

    get lastTitle(): string {
        const job = this.lastJob
        if (!job) return ''
        const key = `Ss.Glance.LastStatus.${job.status}`
        const status = this.$te(key) ? this.$t(key) : this.$t('Ss.Glance.LastStatus.other')
        return this.$t('Ss.Glance.LastPrint', {
            status,
            duration: formatRemaining(job.print_duration),
            when: this.when((job.end_time ?? job.start_time) * 1000),
        }) as string
    }

    when(ms: number): string {
        const today = new Date(this.now)
        today.setHours(0, 0, 0, 0)
        const time = this.formatTime(ms)
        if (ms >= today.getTime()) return this.$t('Ss.Glance.Today', { time }) as string
        if (ms >= today.getTime() - DAY_MS) return this.$t('Ss.Glance.Yesterday', { time }) as string
        return this.formatDate(ms)
    }
}
</script>

<style scoped>
.g-idle {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: clamp(28px, 6vmin, 72px);
    width: 100%;
    max-width: 1100px;
    text-align: center;
}
.g-idle__clock {
    display: grid;
    gap: 6px;
}
.g-idle__name {
    color: var(--ss-text);
    font-size: clamp(18px, 3.4vmin, 34px);
    font-weight: 500;
    letter-spacing: -0.01em;
}
.g-idle__time {
    color: var(--ss-text-strong);
    font-size: clamp(72px, 20vmin, 220px);
    font-weight: 200;
    line-height: 1;
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
}
.g-idle__date {
    color: var(--ss-text);
    font-size: clamp(16px, 2.8vmin, 28px);
}
.g-idle__temps {
    width: 100%;
    text-align: left;
    max-width: 820px;
}
.g-idle__klipper {
    margin: 0;
    color: var(--ss-warning-text);
    font-size: clamp(16px, 2.6vmin, 24px);
}
.g-idle__last {
    display: flex;
    align-items: center;
    gap: 14px;
    max-width: 100%;
    padding: 14px 20px;
    border-radius: var(--ss-r-card);
    background: var(--ss-ink-1);
    text-align: left;
}
.g-idle__last :deep(.ss-icon) {
    color: var(--ss-text-faint);
}
.g-idle__last--success :deep(.ss-icon) {
    color: var(--ss-success-text);
}
.g-idle__last--danger :deep(.ss-icon) {
    color: var(--ss-danger-text);
}
.g-idle__last-body {
    display: grid;
    gap: 2px;
    min-width: 0;
}
.g-idle__last-title {
    color: var(--ss-text);
    font-size: clamp(13px, 2vmin, 18px);
}
.g-idle__last-file {
    overflow: hidden;
    color: var(--ss-text-strong);
    font-size: clamp(15px, 2.4vmin, 22px);
    font-weight: 500;
    white-space: nowrap;
    text-overflow: ellipsis;
}
</style>
