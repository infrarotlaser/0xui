<template>
    <ss-dialog
        :value="value"
        :title="$t('Ss.ConfigHistory.Title')"
        :width="1120"
        flush
        card-class="config-history-dialog"
        @input="$emit('input', $event)">
        <template #icon><ss-icon :icon="icons.History" :size="18" class="ch__icon" /></template>
        <div class="ch" :data-detail="phoneDetail ? '' : null">
            <nav ref="list" class="ch__list" :aria-label="$t('Ss.ConfigHistory.Versions')">
                <p v-if="!backups.length" class="ch__empty">{{ $t('Ss.ConfigHistory.NoBackups') }}</p>
                <ss-list-row
                    v-for="(entry, index) in entries"
                    :key="entry.filename"
                    clickable
                    class="ch__row"
                    :class="{ 'ch__row--on': isSelected(entry) }"
                    :aria-current="isSelected(entry) ? 'true' : null"
                    @click="choose(entry.filename)">
                    <template #lead>
                        <ss-icon :icon="entry.current ? icons.FileCog : icons.FileClock" :size="18" class="ch__lead" />
                    </template>
                    <span class="ch__line">
                        <span class="ch__when">
                            <template v-if="entry.current">printer.cfg</template>
                            <template v-else>{{ formatDateTime(entry.date.getTime()) }}</template>
                            <span v-if="entry.current" class="ch__badge">{{ $t('Ss.ConfigHistory.Current') }}</span>
                        </span>
                        <span class="ch__ago" :title="formatDateTime(entry.date.getTime())">
                            {{ relativeTime(entry.date) }}
                        </span>
                    </span>
                    <template #sub>
                        <span class="ch__summary" :data-state="summaryState(index)">{{ summaryText(index) }}</span>
                    </template>
                </ss-list-row>
            </nav>

            <div v-if="selected" class="ch__detail">
                <div class="ch__bar">
                    <ss-button
                        variant="ghost"
                        size="sm"
                        :icon="icons.ArrowLeft"
                        class="ch__back"
                        @click="phoneDetail = false">
                        {{ $t('Ss.ConfigHistory.AllVersions') }}
                    </ss-button>
                    <div class="ch__heading">
                        <h3 class="ch__title">
                            <template v-if="selected.current">{{ $t('Ss.ConfigHistory.CurrentFile') }}</template>
                            <template v-else>{{ formatDateTime(selected.date.getTime(), true) }}</template>
                        </h3>
                        <p class="ch__meta">
                            <span class="ch__file">{{ selected.filename }}</span>
                            <span>{{ relativeTime(selected.date) }}</span>
                            <span v-if="selected.size">{{ formatFilesize(selected.size) }}</span>
                        </p>
                    </div>
                    <ss-button
                        v-if="!selected.current"
                        size="sm"
                        :icon="icons.RotateCcw"
                        :disabled="!canRestore"
                        :loading="restoring"
                        class="ch__restore"
                        @click="confirmRestore = true">
                        {{ $t('Ss.ConfigHistory.Restore') }}
                    </ss-button>
                </div>

                <p v-if="!selected.current && printing" class="ch__note">
                    <ss-icon :icon="icons.Lock" :size="14" />
                    {{ $t('Ss.ConfigHistory.RestoreWhilePrinting') }}
                </p>

                <div v-if="restored" class="ch__done" role="status">
                    <ss-icon :icon="icons.CircleCheck" :size="16" class="ch__done-icon" />
                    <div class="ch__done-text">
                        <p>{{ $t('Ss.ConfigHistory.Restored', { file: restored.from, backup: restored.backup }) }}</p>
                        <p class="ch__done-sub">{{ $t('Ss.ConfigHistory.RestoredHint') }}</p>
                    </div>
                    <ss-button size="sm" variant="primary" :icon="icons.RotateCw" @click="restartKlipper">
                        {{ $t('Ss.ConfigHistory.RestartKlipper') }}
                    </ss-button>
                </div>

                <div v-if="!selected.current" class="ch__compare">
                    <ss-segmented
                        v-model="compareWith"
                        :options="compareOptions"
                        :label="$t('Ss.ConfigHistory.CompareWith')" />
                </div>
                <p v-if="comparison" class="ch__caption">
                    {{ $t('Ss.ConfigHistory.ChangesFrom') }}
                    <b>{{ comparison.from }}</b>
                    →
                    <b>{{ comparison.to }}</b>
                </p>

                <div class="ch__changes">
                    <p v-if="!comparison" class="ch__state">{{ $t('Ss.ConfigHistory.OldestHint') }}</p>
                    <p v-else-if="detailError" class="ch__state ch__state--error">
                        {{ $t('Ss.ConfigHistory.ReadFailed') }}
                    </p>
                    <div v-else-if="!detailDiff" class="ch__state">
                        <ss-spinner :size="16" />
                        {{ $t('Ss.ConfigHistory.Loading') }}
                    </div>
                    <p v-else-if="!detailDiff.sections.length" class="ch__state">
                        {{ $t('Ss.ConfigHistory.NoChanges') }}
                    </p>
                    <config-history-diff v-else :diff="detailDiff" />
                </div>
            </div>
        </div>

        <ss-confirm-dialog
            v-model="confirmRestore"
            :title="$t('Ss.ConfigHistory.RestoreTitle')"
            :text="restoreText"
            :action-label="$t('Ss.ConfigHistory.Restore')"
            :action-icon="icons.RotateCcw"
            :width="440"
            @action="restore" />
    </ss-dialog>
</template>

<script lang="ts">
/**
 * Config history: printer.cfg and the printer-YYYYMMDD_HHMMSS.cfg backups
 * Klipper keeps on every SAVE_CONFIG, newest first, each with a short summary
 * of what changed since the version before it. A version shows its changes
 * against the previous one or against the current printer.cfg, and can be
 * restored: the current printer.cfg is first copied to a new backup, then the
 * chosen version is written to printer.cfg. Restarting Klipper is a separate
 * button. Restore is off while a print is running or paused.
 */
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import axios from 'axios'
import { sha256 } from 'js-sha256'
import { ArrowLeft, CircleCheck, FileClock, FileCog, History, Lock, RotateCcw, RotateCw } from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { escapePath, formatFilesize } from '@/plugins/helpers'
import {
    backupName,
    ConfigDiff,
    diffConfigs,
    parseBackupName,
    parseConfig,
    ParsedConfig,
    summarizeDiff,
    SummaryItem,
} from '@/plugins/configHistory'
import { FileStateFile } from '@/store/files/types'
import ConfigHistoryDiff from '@/components/dialogs/ConfigHistoryDiff.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsListRow from '@/components/ss/SsListRow.vue'
import SsSegmented, { SsSegmentedOption } from '@/components/ss/SsSegmented.vue'
import SsSpinner from '@/components/ss/SsSpinner.vue'

const CURRENT = 'printer.cfg'
const PARALLEL = 3

interface HistoryEntry {
    filename: string
    current: boolean
    date: Date
    size: number
    /** Changes when the file does, so a cached copy is only used while it is still the same file. */
    stamp: string
}

interface CachedFile {
    stamp: string
    text: string
    parsed: ParsedConfig
}

// Kept across openings: backups never change, and printer.cfg is read again when its stamp does
const files = new Map<string, CachedFile>()
const diffs = new Map<string, ConfigDiff>()
/** Reads in progress, so overlapping loads don't fetch a file twice. */
const inflight = new Set<string>()

@Component({
    components: {
        ConfigHistoryDiff,
        SsButton,
        SsConfirmDialog,
        SsDialog,
        SsIcon,
        SsListRow,
        SsSegmented,
        SsSpinner,
    },
})
export default class ConfigHistoryDialog extends Mixins(BaseMixin) {
    @Prop({ type: Boolean, default: false }) declare readonly value: boolean
    /** The file to show first (printer.cfg when empty). */
    @Prop({ type: String, default: '' }) declare readonly initialFile: string
    /** The editor has unsaved changes to printer.cfg, which a restore replaces. */
    @Prop({ type: Boolean, default: false }) declare readonly unsavedChanges: boolean

    icons = { ArrowLeft, CircleCheck, FileClock, FileCog, History, Lock, RotateCcw, RotateCw }
    formatFilesize = formatFilesize

    selectedName = CURRENT
    compareWith: 'previous' | 'current' = 'previous'
    phoneDetail = false
    confirmRestore = false
    restoring = false
    restored: { from: string; backup: string } | null = null
    /** Where the current printer.cfg goes before a restore; named when the question opens. */
    safetyBackup = ''
    scrollPending = false
    /** filename -> stamp of the copy in `files`; makes the cache reactive. */
    loaded: Record<string, string> = {}
    failed: string[] = []
    abort: AbortController | null = null
    now = Date.now()

    get configFiles(): FileStateFile[] {
        return this.$store.getters['files/getDirectory']('config')?.childrens ?? []
    }

    get backups(): HistoryEntry[] {
        const out: HistoryEntry[] = []
        for (const file of this.configFiles) {
            if (file.isDirectory) continue
            const date = parseBackupName(file.filename)
            if (date) out.push(this.entryFor(file, date, false))
        }
        return out.sort((a, b) => b.date.getTime() - a.date.getTime())
    }

    get entries(): HistoryEntry[] {
        const current = this.configFiles.find((f) => !f.isDirectory && f.filename === CURRENT)
        if (!current) return this.backups
        return [this.entryFor(current, current.modified, true), ...this.backups]
    }

    get selectedIndex(): number {
        return this.entries.findIndex((e) => e.filename === this.selectedName)
    }

    get selected(): HistoryEntry | null {
        return this.entries[this.selectedIndex] ?? this.entries[0] ?? null
    }

    get compareOptions(): SsSegmentedOption[] {
        return [
            { value: 'previous', label: this.$t('Ss.ConfigHistory.ComparePrevious').toString() },
            { value: 'current', label: this.$t('Ss.ConfigHistory.CompareCurrent').toString() },
        ]
    }

    /** The two versions the detail compares, older first; null for the oldest backup against nothing. */
    get comparisonPair(): [HistoryEntry, HistoryEntry] | null {
        const entry = this.selected
        if (!entry) return null
        if (!entry.current && this.compareWith === 'current') {
            const current = this.entries.find((e) => e.current)
            return current ? [entry, current] : null
        }
        const older = this.entries[this.entries.indexOf(entry) + 1]
        return older ? [older, entry] : null
    }

    get comparison(): { from: string; to: string } | null {
        const pair = this.comparisonPair
        if (!pair) return null
        return { from: pair[0].filename, to: pair[1].filename }
    }

    get detailDiff(): ConfigDiff | null {
        const pair = this.comparisonPair
        return pair ? this.diffOf(pair[0], pair[1]) : null
    }

    get detailError(): boolean {
        const pair = this.comparisonPair
        return !!pair && pair.some((e) => this.failed.includes(e.filename))
    }

    get printing(): boolean {
        return ['printing', 'paused'].includes(this.printer_state)
    }

    get canRestore(): boolean {
        return !!this.selected && !this.selected.current && !this.printing && !this.restoring
    }

    get restoreText(): string {
        const entry = this.selected
        if (!entry) return ''
        const text = this.$t('Ss.ConfigHistory.RestoreText', {
            date: this.formatDateTime(entry.date.getTime()),
            file: entry.filename,
            backup: this.safetyBackup,
        }).toString()
        return this.unsavedChanges ? `${text}\n\n${this.$t('Ss.ConfigHistory.RestoreUnsaved')}` : text
    }

    @Watch('value')
    onValueChanged(open: boolean): void {
        if (open) this.start()
        else this.stop()
    }

    @Watch('entries')
    onEntriesChanged(): void {
        if (this.value) this.load()
    }

    @Watch('confirmRestore')
    onConfirmRestore(open: boolean): void {
        if (!open) return
        // the question names the backup, so the restore writes exactly that one
        const taken = new Set(this.configFiles.map((f) => f.filename))
        let time = Date.now()
        while (taken.has(backupName(new Date(time)))) time += 1000
        this.safetyBackup = backupName(new Date(time))
    }

    isSelected(entry: HistoryEntry): boolean {
        return entry.filename === this.selected?.filename
    }

    mounted(): void {
        if (this.value) this.start()
    }

    beforeDestroy(): void {
        this.stop()
    }

    entryFor(file: FileStateFile, date: Date, current: boolean): HistoryEntry {
        const size = file.size ?? 0
        return { filename: file.filename, current, date, size, stamp: `${file.modified.getTime()}:${size}` }
    }

    start(): void {
        this.selectedName = this.initialFile || CURRENT
        this.restored = null
        this.now = Date.now()
        this.failed = []
        // a phone opens straight on the version it was asked for
        this.phoneDetail = !!this.initialFile
        this.abort = new AbortController()
        // the list may not be there yet when the panel opened this before the config root loaded
        if (!this.configFiles.length)
            this.$socket.emit('server.files.get_directory', { path: 'config' }, { action: 'files/getDirectory' })
        this.scrollPending = !!this.initialFile
        this.load()
        // the oldest backup has nothing before it; for printer.cfg the choice is not shown
        this.compareWith = this.initialFile && !this.hasOlder(this.initialFile) ? 'current' : 'previous'
        // the dialog renders its body a tick after opening
        if (this.initialFile) window.setTimeout(() => this.scrollToSelected(), 60)
    }

    /** Shows the chosen version in the list (again once the summaries have their final height). */
    scrollToSelected(): void {
        const list = this.$refs.list as HTMLElement | undefined
        list?.querySelector('.ch__row--on')?.scrollIntoView({ block: 'center' })
    }

    hasOlder(filename: string): boolean {
        const i = this.entries.findIndex((e) => e.filename === filename)
        return i !== -1 && i < this.entries.length - 1
    }

    stop(): void {
        this.abort?.abort()
        this.abort = null
    }

    choose(filename: string): void {
        this.selectedName = filename
        this.phoneDetail = true
        if (filename === CURRENT) this.compareWith = 'previous'
        // the oldest backup has nothing before it
        else if (!this.hasOlder(filename)) this.compareWith = 'current'
    }

    cacheKey(filename: string): string {
        return `${this.apiUrl}/${filename}`
    }

    parsedOf(entry: HistoryEntry): ParsedConfig | null {
        if (this.loaded[entry.filename] !== entry.stamp) return null
        return files.get(this.cacheKey(entry.filename))?.parsed ?? null
    }

    diffOf(older: HistoryEntry, newer: HistoryEntry): ConfigDiff | null {
        const a = this.parsedOf(older)
        const b = this.parsedOf(newer)
        if (!a || !b) return null
        const key = `${this.cacheKey(older.filename)}@${older.stamp}>${this.cacheKey(newer.filename)}@${newer.stamp}`
        let diff = diffs.get(key)
        if (!diff) {
            diff = Object.freeze(diffConfigs(a, b))
            diffs.set(key, diff)
        }
        return diff
    }

    summaryOf(index: number): SummaryItem[] | null {
        const older = this.entries[index + 1]
        if (!older) return null
        const diff = this.diffOf(older, this.entries[index])
        return diff ? summarizeDiff(diff) : null
    }

    summaryState(index: number): string | null {
        const entry = this.entries[index]
        const older = this.entries[index + 1]
        if (this.failed.includes(entry.filename) || (older && this.failed.includes(older.filename))) return 'error'
        if (!older) return 'oldest'
        return this.summaryOf(index) ? null : 'loading'
    }

    summaryText(index: number): string {
        const state = this.summaryState(index)
        if (state === 'error') return this.$t('Ss.ConfigHistory.ReadFailed').toString()
        if (state === 'oldest') return this.$t('Ss.ConfigHistory.Oldest').toString()
        const items = this.summaryOf(index)
        if (!items) return this.$t('Ss.ConfigHistory.Loading').toString()
        if (!items.length) return this.$t('Ss.ConfigHistory.NoChanges').toString()
        return items.map((item) => this.summaryItemText(item)).join(', ')
    }

    summaryItemText(item: SummaryItem): string {
        const name = item.name
        switch (item.kind) {
            case 'pid':
                return this.$t('Ss.ConfigHistory.Summary.Pid', { name }).toString()
            case 'macro':
                return this.$t('Ss.ConfigHistory.Summary.Macro', { name }).toString()
            case 'mesh':
                if (item.status === 'added') return this.$t('Ss.ConfigHistory.Summary.MeshAdded', { name }).toString()
                if (item.status === 'removed')
                    return this.$t('Ss.ConfigHistory.Summary.MeshRemoved', { name }).toString()
                return this.$t('Ss.ConfigHistory.Summary.Mesh', { name }).toString()
            case 'section':
                if (item.status === 'added') return this.$t('Ss.ConfigHistory.Summary.Added', { name }).toString()
                if (item.status === 'removed') return this.$t('Ss.ConfigHistory.Summary.Removed', { name }).toString()
                return name
            default:
                return name
        }
    }

    relativeTime(date: Date): string {
        const seconds = (date.getTime() - this.now) / 1000
        const units: [Intl.RelativeTimeFormatUnit, number][] = [
            ['year', 31536000],
            ['month', 2592000],
            ['week', 604800],
            ['day', 86400],
            ['hour', 3600],
            ['minute', 60],
        ]
        const rtf = new Intl.RelativeTimeFormat(this.browserLocale, { numeric: 'auto' })
        for (const [unit, size] of units) {
            if (Math.abs(seconds) < size) continue
            // 19 months is "last year", not "2 years ago"; short spans round to the nearest
            const value = ['year', 'month', 'week'].includes(unit)
                ? Math.trunc(seconds / size)
                : Math.round(seconds / size)
            return rtf.format(value, unit)
        }
        return rtf.format(0, 'minute')
    }

    /** Reads the files that are not cached yet, the selected one and the newest first, a few at a time. */
    load(): void {
        const signal = this.abort?.signal
        if (!signal) return
        const wanted = this.entries.filter((entry) => {
            const cached = files.get(this.cacheKey(entry.filename))
            if (cached?.stamp === entry.stamp) {
                if (this.loaded[entry.filename] !== entry.stamp) this.$set(this.loaded, entry.filename, entry.stamp)
                return false
            }
            return !this.failed.includes(entry.filename)
        })
        const first = wanted.find((e) => e.filename === this.selectedName)
        const queue = first ? [first, ...wanted.filter((e) => e !== first)] : wanted

        const next = async (): Promise<void> => {
            while (queue.length && !signal.aborted) {
                const entry = queue.shift() as HistoryEntry
                const id = `${entry.filename}@${entry.stamp}`
                if (inflight.has(id)) continue
                inflight.add(id)
                try {
                    const text = await this.fetchText(entry.filename, signal)
                    const parsed = Object.freeze(parseConfig(text)) as ParsedConfig
                    files.set(this.cacheKey(entry.filename), { stamp: entry.stamp, text, parsed })
                    this.$set(this.loaded, entry.filename, entry.stamp)
                } catch {
                    if (!signal.aborted) this.failed.push(entry.filename)
                } finally {
                    inflight.delete(id)
                }
            }
        }
        Promise.all(Array.from({ length: PARALLEL }, next)).then(() => {
            if (!this.scrollPending || signal.aborted) return
            this.scrollPending = false
            this.$nextTick(() => this.scrollToSelected())
        })
    }

    async fetchFile(filename: string, signal?: AbortSignal): Promise<Blob> {
        const url = `${this.apiUrl}/server/files/${escapePath(`config/${filename}`)}?t=${Date.now()}`
        const res = await axios.get(url, { responseType: 'blob', signal })
        return res.data as Blob
    }

    async fetchText(filename: string, signal?: AbortSignal): Promise<string> {
        return (await this.fetchFile(filename, signal)).text()
    }

    async restore(): Promise<void> {
        const entry = this.selected
        if (!entry || entry.current || this.printing) return
        this.restoring = true
        const backup = this.safetyBackup || backupName(new Date())
        try {
            // the chosen version's bytes as they are on disk, read again in case the cache is stale
            const file = await this.fetchFile(entry.filename)
            const bytes = await file.arrayBuffer()
            await this.$socket.emitAndWait('server.files.copy', {
                source: `config/${CURRENT}`,
                dest: `config/${backup}`,
            })
            const formData = new FormData()
            formData.append('file', new Blob([bytes], { type: 'text/plain' }), CURRENT)
            formData.append('root', 'config')
            formData.append('checksum', sha256(bytes))
            await axios.post(`${this.apiUrl}/server/files/upload`, formData)

            this.restored = { from: entry.filename, backup }
            this.$toast.success(this.$t('Ss.ConfigHistory.RestoredToast', { file: entry.filename }).toString())
            this.$emit('restored')
        } catch {
            this.$toast.error(this.$t('Ss.ConfigHistory.RestoreFailed').toString())
        } finally {
            this.restoring = false
            // the list shows the new backup even where the copy's file notification is missed
            this.$socket.emit('server.files.get_directory', { path: 'config' }, { action: 'files/getDirectory' })
        }
    }

    restartKlipper(): void {
        // a config that broke Klipper leaves it not ready, where only the restart endpoint answers
        if (this.klipperState === 'ready') this.$socket.emit('printer.gcode.script', { script: 'RESTART' })
        else this.$socket.emit('printer.restart', {})
        this.restored = null
    }
}
</script>

<style scoped>
.ch {
    display: grid;
    grid-template-columns: minmax(280px, 360px) minmax(0, 1fr);
    height: min(720px, calc(100vh - 120px));
    border-top: 1px solid var(--ss-line-faint);
}
.ch__icon {
    color: var(--ss-icon);
}
.ch__list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-height: 0;
    overflow-y: auto;
    padding: 8px;
    border-right: 1px solid var(--ss-line-faint);
}
.ch__empty {
    margin: 0;
    padding: 10px;
    color: var(--ss-text-faint);
    font-size: 12.5px;
}
.ch__row {
    position: relative;
    flex: none;
}
.ch__row--on,
.ch__row--on:hover {
    background: var(--ss-accent-soft);
}
.ch__row--on::before {
    content: '';
    position: absolute;
    top: 10px;
    bottom: 10px;
    left: 0;
    width: 2px;
    border-radius: 1px;
    background: var(--ss-accent);
}
.ch__lead {
    color: var(--ss-icon);
}
.ch__row--on .ch__lead {
    color: var(--ss-accent-text);
}
.ch__line {
    display: flex;
    align-items: baseline;
    gap: 8px;
}
.ch__when {
    display: inline-flex;
    flex: 1;
    align-items: center;
    gap: 8px;
    min-width: 0;
    overflow: hidden;
    font-variant-numeric: tabular-nums;
}
/* the summary may take two lines before it is cut */
.ch__row :deep(.ss-row__sub) {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-height: 1.4;
    white-space: normal;
}
.ch__badge {
    padding: 0 7px;
    border-radius: var(--ss-r-pill);
    background: var(--ss-accent-soft);
    color: var(--ss-accent-text);
    font-size: 10.5px;
    font-weight: 500;
    line-height: 18px;
}
.ch__summary[data-state='loading'],
.ch__summary[data-state='oldest'] {
    font-style: italic;
}
.ch__summary[data-state='error'] {
    color: var(--ss-danger-text);
}
.ch__ago {
    flex: none;
    color: var(--ss-text-faint);
    font-size: 11.5px;
    font-weight: 400;
    white-space: nowrap;
}
.ch__detail {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    padding: 14px 18px 18px;
}
.ch__bar {
    display: flex;
    align-items: flex-start;
    gap: 12px;
}
.ch__back {
    display: none !important;
}
.ch__heading {
    flex: 1;
    min-width: 0;
}
.ch__title {
    margin: 0;
    color: var(--ss-text-strong);
    font-size: 15px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
}
.ch__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 12px;
    margin: 2px 0 0;
    color: var(--ss-text-faint);
    font-size: 12px;
}
.ch__file {
    color: var(--ss-text);
    font-family: var(--ss-mono);
}
.ch__note {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 10px 0 0;
    color: var(--ss-warning-text);
    font-size: 12.5px;
}
.ch__done {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 12px;
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-success-soft);
}
.ch__done-icon {
    align-self: flex-start;
    margin-top: 2px;
    color: var(--ss-success-text);
}
.ch__done-text {
    flex: 1 1 240px;
    min-width: 0;
}
.ch__done-text p {
    margin: 0;
    color: var(--ss-text-strong);
    overflow-wrap: anywhere;
}
.ch__done-text .ch__done-sub {
    color: var(--ss-text);
    font-size: 12.5px;
}
.ch__compare {
    margin-top: 14px;
    max-width: 420px;
}
.ch__caption {
    margin: 10px 0 0;
    color: var(--ss-text-faint);
    font-size: 12px;
    overflow-wrap: anywhere;
}
.ch__caption b {
    color: var(--ss-text);
    font-family: var(--ss-mono);
    font-weight: 500;
}
.ch__changes {
    margin-top: 12px;
}
.ch__state {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    padding: 18px 2px;
    color: var(--ss-text-faint);
    font-size: 13px;
}
.ch__state--error {
    color: var(--ss-danger-text);
}

/* Phones: the list, or one version with a way back */
@media (max-width: 767px) {
    .ch {
        grid-template-columns: minmax(0, 1fr);
        height: var(--ss-sheet-body, calc(var(--app-height, 100vh) - 140px));
    }
    .ch__list {
        border-right: 0;
    }
    .ch[data-detail] .ch__list,
    .ch:not([data-detail]) .ch__detail {
        display: none;
    }
    .ch__detail {
        padding: 8px 14px 18px;
    }
    .ch__bar {
        flex-wrap: wrap;
    }
    .ch__back {
        display: inline-flex !important;
        flex: 0 0 100%;
        justify-content: flex-start;
        margin-left: -8px;
    }
    .ch__compare {
        max-width: none;
    }
}
</style>
