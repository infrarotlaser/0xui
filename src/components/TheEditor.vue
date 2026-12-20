<template>
    <div>
        <div
            v-if="show"
            ref="layer"
            class="ted"
            role="dialog"
            aria-modal="true"
            :aria-label="title"
            tabindex="-1"
            @keydown.esc="escClose"
            @keydown.ctrl.shift.s.prevent="restartServiceNameExists && save(restartServiceName)"
            @keydown.meta.shift.s.prevent="restartServiceNameExists && save(restartServiceName)"
            @keydown.ctrl.s.exact.prevent="save(null)"
            @keydown.meta.s.exact.prevent="save(null)">
            <header class="ted__bar editor-dialog">
                <ss-icon :icon="editorIcon" :size="18" class="ted__icon" />
                <h2 class="ted__title" :title="title">
                    <span class="ted__path">{{ titlePath }}</span>
                    <span v-if="!isWriteable" class="ted__ro">{{ $t('Editor.FileReadOnly') }}</span>
                    <span v-else-if="changed" class="ted__dirty" :aria-label="$t('Editor.UnsavedChanges')">●</span>
                </h2>
                <span class="ted__spacer" />
                <ss-button
                    v-if="!markdownPreview"
                    variant="ghost"
                    size="sm"
                    :icon="icons.Usb"
                    class="ted__md-up"
                    @click="dialogDevices = true">
                    {{ $t('Editor.DeviceDialog') }}
                </ss-button>
                <ss-button
                    v-if="isMarkdown && isWriteable"
                    variant="ghost"
                    size="sm"
                    :icon="markdownToggleIcon"
                    @click="markdownEditing = !markdownEditing">
                    {{ markdownToggleLabel }}
                </ss-button>
                <ss-button
                    v-if="restartServiceName === 'klipper'"
                    variant="ghost"
                    size="sm"
                    :icon="icons.BookOpen"
                    :href="klipperConfigReference"
                    target="_blank"
                    class="ted__md-up">
                    {{ $t('Editor.ConfigReference') }}
                </ss-button>
                <template v-if="isPrinterCfg">
                    <ss-button
                        variant="ghost"
                        size="sm"
                        :icon="icons.History"
                        class="ted__md-up"
                        @click="dialogHistory = true">
                        {{ $t('Ss.ConfigHistory.Title') }}
                    </ss-button>
                    <ss-button
                        variant="ghost"
                        size="sm"
                        icon-only
                        :icon="icons.History"
                        :label="$t('Ss.ConfigHistory.Title')"
                        class="ted__md-down"
                        @click="dialogHistory = true" />
                </template>
                <ss-button
                    v-if="existsFileStructure"
                    variant="ghost"
                    size="sm"
                    :icon="icons.ListTree"
                    :active="fileStructureSidebar"
                    class="ted__md-up"
                    @click="toggleFileStructure">
                    {{ $t('Editor.FileStructure') }}
                </ss-button>
                <ss-button
                    v-if="restartServiceNameExists"
                    size="sm"
                    :icon="icons.RotateCw"
                    class="ted__sm-up"
                    @click="save(restartServiceName)">
                    {{ $t('Editor.SaveRestart') }}
                </ss-button>
                <ss-button
                    v-if="isWriteable && !markdownPreview"
                    variant="primary"
                    size="sm"
                    :icon="icons.Save"
                    @click="save(null)">
                    {{ $t('Buttons.Save') }}
                </ss-button>
                <ss-button variant="ghost" icon-only :icon="icons.X" :label="$t('Buttons.Close')" @click="close" />
            </header>
            <div class="ted__body">
                <keep-alive>
                    <codemirror-async
                        v-if="!markdownPreview"
                        ref="editor"
                        v-model="sourcecode"
                        :name="filename"
                        :file-extension="fileExtension"
                        class="codemirror ted__code"
                        @ready="restorePosition"
                        @lineChange="lineChanges" />
                    <markdown-preview-async v-else :source="sourcecode" :source-url="sourceUrl" class="ted__md" />
                </keep-alive>
                <nav
                    v-if="existsFileStructure && fileStructureSidebar"
                    class="ted__tree"
                    :aria-label="$t('Editor.FileStructure')">
                    <ul class="ted__sections">
                        <li v-for="section in configFileStructure" :key="section.line">
                            <div class="ted__node" :data-active="structureActive.includes(section.line) ? '' : null">
                                <button
                                    type="button"
                                    class="ted__twisty"
                                    :aria-expanded="String(structureOpen.includes(section.line))"
                                    :aria-label="section.name"
                                    :disabled="!section.children || !section.children.length"
                                    @click="toggleOpen(section.line)">
                                    <ss-icon
                                        v-if="section.children && section.children.length"
                                        :icon="icons.ChevronRight"
                                        :size="13"
                                        :data-open="structureOpen.includes(section.line) ? '' : null" />
                                </button>
                                <button
                                    type="button"
                                    class="ted__label ted__label--section"
                                    @click="goto(section.line)">
                                    <span class="ted__sec-type">{{ section.name.split(' ')[0] }}</span>
                                    <span v-if="section.name.includes(' ')" class="ted__sec-name">
                                        {{ section.name.split(' ').slice(1).join(' ') }}
                                    </span>
                                </button>
                                <span v-if="section.children && section.children.length" class="ted__count">
                                    {{ section.children.length }}
                                </span>
                                <a
                                    v-if="restartServiceName === 'klipper'"
                                    class="ted__doc"
                                    :href="klipperConfigReference + '#' + section.name.split(' ')[0]"
                                    target="_blank"
                                    rel="noopener"
                                    :aria-label="$t('Editor.ConfigReference') + ': ' + section.name">
                                    <ss-icon :icon="icons.CircleHelp" :size="13" />
                                </a>
                            </div>
                            <ul v-if="structureOpen.includes(section.line)" class="ted__items">
                                <li
                                    v-for="item in section.children"
                                    :key="item.line"
                                    class="ted__node ted__node--item"
                                    :data-active="structureActive.includes(item.line) ? '' : null">
                                    <button type="button" class="ted__label ted__label--key" @click="goto(item.line)">
                                        {{ item.name }}
                                    </button>
                                </li>
                            </ul>
                        </li>
                    </ul>
                </nav>
            </div>
        </div>

        <transition name="ted-toast">
            <div v-if="loaderBool" class="ted__toast" role="status" aria-live="polite">
                <div class="ted__toast-head">
                    <span class="ted__toast-title">
                        {{ snackbarHeadline }}
                        <strong>{{ filename }}</strong>
                    </span>
                    <ss-button
                        variant="ghost"
                        size="sm"
                        icon-only
                        :icon="icons.X"
                        :label="$t('Buttons.Cancel')"
                        class="ted__toast-cancel"
                        @click="cancelDownload" />
                </div>
                <template v-if="loaderProgress.total > 0">
                    <ss-meter :value="loaderProgress.loaded / loaderProgress.total" :label="snackbarHeadline" />
                    <span class="ted__toast-meta">
                        ({{ formatFilesize(loaderProgress.loaded) }}/{{ formatFilesize(loaderProgress.total) }})
                        {{ Math.round((100 * loaderProgress.loaded) / loaderProgress.total) }} % @
                        {{ loaderProgress.speed }}/s
                    </span>
                </template>
                <div v-else class="ted__bar-indet" role="progressbar" :aria-label="snackbarHeadline" />
            </div>
        </transition>

        <ss-dialog
            v-model="dialogConfirmChange"
            :title="$t('Editor.UnsavedChanges')"
            :width="560"
            persistent
            card-class="editor-confirm-change-dialog">
            <template #icon><ss-icon :icon="icons.CircleHelp" :size="18" class="ted__icon" /></template>
            <p class="ted__confirm">{{ $t('Editor.UnsavedChangesMessage', { filename: filename }) }}</p>
            <p class="ted__confirm-sub">{{ $t('Editor.UnsavedChangesSubMessage') }}</p>
            <template #actions>
                <ss-button variant="ghost" @click="discardChanges">{{ $t('Editor.DontSave') }}</ss-button>
                <ss-button :variant="restartServiceNameExists ? 'default' : 'primary'" @click="save(null)">
                    {{ $t('Editor.SaveClose') }}
                </ss-button>
                <ss-button v-if="restartServiceNameExists" variant="primary" @click="save(restartServiceName)">
                    {{ $t('Editor.SaveRestart') }}
                </ss-button>
            </template>
        </ss-dialog>
        <devices-dialog v-model="dialogDevices" />
        <config-history-dialog
            v-if="isPrinterCfg"
            v-model="dialogHistory"
            :unsaved-changes="changed"
            @restored="reloadFile" />
    </div>
</template>

<script lang="ts">
/**
 * The file editor (Mainsail TheEditor): full screen over the app, CodeMirror
 * (or the Markdown preview), the config file structure sidebar, devices
 * dialog, config reference, save (Ctrl/⌘+S), save & restart the matching
 * service (Ctrl/⌘+Shift+S), close with the unsaved changes prompt, Escape to
 * close when enabled, download/upload progress with cancel, and the
 * remembered cursor position for config files. For printer.cfg it also
 * opens the config history; a restore from there reloads the file.
 */
import { Component, Mixins, Ref, Watch } from 'vue-property-decorator'
import {
    BookOpen,
    ChevronRight,
    CircleHelp,
    FilePen,
    FileText,
    History,
    ListTree,
    RotateCw,
    Save,
    Usb,
    X,
} from 'lucide'
import type { EditorView } from '@codemirror/view'
import BaseMixin from '@/components/mixins/base'
import { capitalize, escapePath, formatFilesize, windowBeforeUnloadFunction } from '@/plugins/helpers'
import CodemirrorAsync from '@/components/inputs/CodemirrorAsync'
import type Codemirror from '@/components/inputs/Codemirror.vue'
import ConfigHistoryDialog from '@/components/dialogs/ConfigHistoryDialog.vue'
import DevicesDialog from '@/components/dialogs/DevicesDialog.vue'
import { ConfigFileSection } from '@/store/files/types'
import { EditorPositionMemory } from '@/plugins/codemirror/EditorPositionMemory'
import SsButton from '@/components/ss/SsButton.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon, { SsIconSource } from '@/components/ss/SsIcon.vue'
import SsMeter from '@/components/ss/SsMeter.vue'

const editorPositions = new EditorPositionMemory()

@Component({
    components: {
        CodemirrorAsync,
        ConfigHistoryDialog,
        DevicesDialog,
        MarkdownPreviewAsync: () => import('@/components/inputs/MarkdownPreview.vue'),
        SsButton,
        SsDialog,
        SsIcon,
        SsMeter,
    },
})
export default class TheEditor extends Mixins(BaseMixin) {
    @Ref() readonly editor!: typeof Codemirror

    icons = { BookOpen, ChevronRight, CircleHelp, History, ListTree, RotateCw, Save, Usb, X }

    dialogConfirmChange = false
    dialogDevices = false
    dialogHistory = false
    markdownEditing = false
    structureActive: number[] = []
    structureOpen: number[] = []
    formatFilesize = formatFilesize

    get changed(): boolean {
        return this.$store.state.editor.changed ?? false
    }

    get show(): boolean {
        return this.$store.state.editor.bool ?? false
    }

    get filepath(): string {
        return this.$store.state.editor.filepath ?? ''
    }

    get filename(): string {
        return this.$store.state.editor.filename ?? ''
    }

    get filenameWithoutExtension(): string {
        if (this.filename.lastIndexOf('.')) return this.filename.slice(0, this.filename.lastIndexOf('.'))
        return this.filename
    }

    get fileExtension(): string {
        if (this.filename.lastIndexOf('.')) return this.filename.slice(this.filename.lastIndexOf('.') + 1).toLowerCase()
        return ''
    }

    get fileroot(): string {
        return this.$store.state.editor.fileroot ?? 'gcodes'
    }

    /** Klipper's main config, whose SAVE_CONFIG backups the config history shows. */
    get isPrinterCfg(): boolean {
        return this.fileroot === 'config' && this.filepath === '' && this.filename === 'printer.cfg'
    }

    get isMarkdown(): boolean {
        return this.fileExtension === 'md'
    }

    get markdownPreview(): boolean {
        return this.isMarkdown && (!this.markdownEditing || !this.isWriteable)
    }

    get editorIcon(): SsIconSource {
        return this.isWriteable && !this.markdownPreview ? FilePen : FileText
    }

    get markdownToggleIcon(): SsIconSource {
        return this.markdownPreview ? FilePen : FileText
    }

    get markdownToggleLabel(): string {
        return (this.markdownPreview ? this.$t('Editor.Edit') : this.$t('Editor.Preview')).toString()
    }

    get sourceUrl(): string {
        const path = [this.fileroot, this.filepath, this.filename].filter(Boolean).join('/')
        return `${this.$store.getters['socket/getUrl']}/server/files/${escapePath(path)}`
    }

    get permissions(): string {
        return this.$store.state.editor.permissions ?? 'r'
    }

    get isWriteable(): boolean {
        return this.permissions.includes('w')
    }

    get sourcecode(): string {
        return this.$store.state.editor.sourcecode ?? ''
    }

    set sourcecode(newVal: string) {
        this.$store.dispatch('editor/updateSourcecode', newVal)
    }

    get loaderBool(): boolean {
        return this.$store.state.editor.loaderBool ?? false
    }

    get loaderProgress() {
        return this.$store.state.editor.loaderProgress ?? {}
    }

    get snackbarHeadline(): string {
        let directionUppercase = this.$t('Editor.Downloading').toString()
        if (this.loaderProgress.direction) directionUppercase = capitalize(this.loaderProgress.direction)
        return this.$t(`Editor.${directionUppercase}`).toString()
    }

    get availableServices(): string[] {
        return this.$store.state.server.system_info?.available_services ?? []
    }

    get restartAllowedOrPossible(): boolean | null {
        if (!this.isWriteable) return null
        if (['printing', 'paused'].includes(this.printer_state)) return null
        return true
    }

    get restartServiceName(): string | null {
        // generic services <service>.conf (moonraker.conf, crowsnest.conf, sonar.conf)
        if (this.availableServices.includes(this.filenameWithoutExtension) && this.fileExtension === 'conf')
            return this.filenameWithoutExtension
        // old webcam service (deprecated)
        if (this.filename.startsWith('webcam') && ['conf', 'txt'].includes(this.fileExtension)) return 'webcamd'
        // mooncord config files
        if (this.filename.startsWith('mooncord') && this.fileExtension === 'json') return 'mooncord'
        // moonraker with multiple instances
        if (this.filename === 'moonraker.conf') return 'moonraker'
        // every .cfg is a klipper config file
        if (this.fileExtension === 'cfg') return 'klipper'
        return null
    }

    get restartServiceNameExists(): boolean {
        if (!this.restartAllowedOrPossible) return false
        if (this.restartServiceName === null) return false
        // klipper and moonraker use their own API calls instead of a service restart
        if (['klipper', 'moonraker'].includes(this.restartServiceName)) return true
        return this.availableServices.includes(this.restartServiceName)
    }

    get confirmUnsavedChanges(): boolean {
        return this.$store.state.gui.editor.confirmUnsavedChanges ?? false
    }

    get escToClose(): boolean {
        return this.$store.state.gui.editor.escToClose ?? false
    }

    get titlePath(): string {
        return this.filepath ? `${this.filepath}/${this.filename}` : this.filename
    }

    get title(): string {
        if (!this.isWriteable) return `${this.titlePath} (${this.$t('Editor.FileReadOnly')})`
        return `${this.titlePath} ${this.changed ? '*' : ''}`
    }

    get fileStructureSidebar(): boolean {
        return this.$store.state.gui.editor.fileStructureSidebar
    }

    set fileStructureSidebar(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'editor.fileStructureSidebar', value: newVal })
    }

    get configFileStructure(): ConfigFileSection[] {
        if (!['conf', 'cfg'].includes(this.fileExtension)) return []

        const lines = this.sourcecode.split(/\n/gi)
        const regex = /^[^#\S]*?(\[(?<section>.*?)]|(?<name>\w+)\s*?[:=])/gim
        const structure: ConfigFileSection[] = []

        for (let i = 0; i < lines.length; i++) {
            const matches = [...lines[i].matchAll(regex)]
            if (matches.length === 0) continue

            const groups = matches[0].groups ?? {}
            if (groups.section) {
                structure.push({ name: groups.section, type: 'section', line: i + 1, children: [] })
                continue
            }

            if (structure.length && groups.name) {
                structure[structure.length - 1].children?.push({ name: groups.name, type: 'item', line: i + 1 })
            }
        }

        return structure
    }

    get existsFileStructure(): boolean {
        return this.configFileStructure.length > 0
    }

    @Watch('changed')
    changedChanged(newVal: boolean): void {
        if (!this.confirmUnsavedChanges) return
        if (newVal) {
            window.addEventListener('beforeunload', windowBeforeUnloadFunction)
            return
        }
        window.removeEventListener('beforeunload', windowBeforeUnloadFunction)
    }

    @Watch('show')
    showChanged(newVal: boolean): void {
        this.markdownEditing = false
        document.documentElement.classList.toggle('ted-open', newVal)
        if (newVal) this.$nextTick(() => (this.$refs.layer as HTMLElement | undefined)?.focus({ preventScroll: true }))
    }

    beforeDestroy(): void {
        document.documentElement.classList.remove('ted-open')
    }

    toggleFileStructure(): void {
        this.fileStructureSidebar = !this.fileStructureSidebar
    }

    restorePosition(view: EditorView): void {
        if (this.fileroot !== 'config') return
        const key = JSON.stringify([this.$store.getters['socket/getUrl'], this.fileroot, this.filepath, this.filename])
        editorPositions.restore(view, key)
    }

    cancelDownload(): void {
        this.$store.dispatch('editor/cancelLoad')
    }

    escClose(): void {
        // an open dialog above the editor handles Escape itself
        if (this.dialogConfirmChange || this.dialogDevices || this.dialogHistory) return
        if (this.escToClose) this.close()
    }

    close(): void {
        if (this.confirmUnsavedChanges) this.promptUnsavedChanges()
        else this.$store.dispatch('editor/close')
    }

    discardChanges(): void {
        this.dialogConfirmChange = false
        this.$store.dispatch('editor/close')
    }

    promptUnsavedChanges(): void {
        if (!this.changed || !this.isWriteable) this.$store.dispatch('editor/close')
        else this.dialogConfirmChange = true
    }

    save(restartServiceName: string | null = null): void {
        if (!this.isWriteable) return

        this.dialogConfirmChange = false
        this.$store.dispatch('editor/saveFile', {
            content: this.sourcecode,
            restartServiceName: restartServiceName,
        })
    }

    /** printer.cfg was restored from a backup: show what is on disk now, so a save can't undo it. */
    reloadFile(): void {
        this.$store.dispatch('editor/openFile', {
            root: this.fileroot,
            path: this.filepath,
            filename: this.filename,
            size: null,
            permissions: this.permissions,
        })
    }

    toggleOpen(line: number): void {
        const i = this.structureOpen.indexOf(line)
        if (i === -1) this.structureOpen.push(line)
        else this.structureOpen.splice(i, 1)
    }

    goto(line: number): void {
        this.structureActive = [line]
        this.editor?.gotoLine(line)
    }

    /** The cursor moved: highlight its section or key and open its section. */
    lineChanges(line: number): void {
        this.configFileStructure?.forEach((item) => {
            if (item.line == line) {
                this.structureActive = [line]
                return
            }
            item.children?.forEach((child) => {
                if (child.line == line) {
                    this.structureActive = [line]
                    if (!this.structureOpen.includes(item.line)) this.structureOpen.push(item.line)
                }
            })
        })
    }
}
</script>

<style scoped>
.ted {
    position: fixed;
    inset: 0;
    z-index: 199;
    display: grid;
    /* the column stays the screen's width, so long lines scroll instead of widening the header */
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    background: var(--ss-canvas);
    color: var(--ss-text-strong);
    font-family: var(--ss-font);
    outline: none;
}
.ted__bar {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 52px;
    padding: calc(6px + env(safe-area-inset-top, 0px)) max(10px, env(safe-area-inset-right, 0px)) 6px
        max(16px, env(safe-area-inset-left, 0px));
    border-bottom: 1px solid var(--ss-line-faint);
    background: var(--ss-surface);
}
.ted__icon {
    flex: none;
    color: var(--ss-icon);
}
.ted__title {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
    margin: 0 0 0 4px;
    font-size: 13.5px;
    font-weight: 600;
}
.ted__path {
    overflow: hidden;
    font-family: var(--ss-mono);
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.ted__dirty {
    color: var(--ss-warning-text);
    font-size: 10px;
}
.ted__ro {
    padding: 1px 7px;
    border-radius: var(--ss-r-pill);
    background: var(--ss-ink-2);
    color: var(--ss-text);
    font-size: 11px;
    font-weight: 500;
    white-space: nowrap;
}
.ted__spacer {
    flex: 1;
}
.ted__body {
    display: flex;
    min-height: 0;
}
.ted__code,
.ted__md {
    flex: 1;
    min-width: 0;
    overflow: auto;
}
.ted__code :deep(.cm-editor) {
    height: 100%;
}
.ted__tree {
    flex: none;
    width: 290px;
    overflow-y: auto;
    padding: 10px 8px 24px;
    border-left: 1px solid var(--ss-line-faint);
    background: var(--ss-surface);
}
.ted__sections,
.ted__items {
    margin: 0;
    padding: 0;
    list-style: none;
}
.ted__items {
    margin: 2px 0 6px 15px;
    padding-left: 7px;
    border-left: 1px solid var(--ss-line-faint);
}
.ted__node {
    position: relative;
    display: flex;
    align-items: center;
    gap: 2px;
    min-height: 28px;
    padding-right: 4px;
    border-radius: var(--ss-r-sm);
    transition: background-color 0.15s ease;
}
.ted__node:hover {
    background: var(--ss-ink-1);
}
.ted__node[data-active] {
    background: var(--ss-accent-soft);
}
.ted__node[data-active]::before {
    content: '';
    position: absolute;
    left: 0;
    top: 6px;
    bottom: 6px;
    width: 2px;
    border-radius: 1px;
    background: var(--ss-accent);
}
.ted__twisty {
    display: grid;
    flex: none;
    place-items: center;
    width: 20px;
    height: 24px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ss-icon);
    cursor: pointer;
}
.ted__twisty:disabled {
    cursor: default;
}
.ted__twisty :deep(.ss-icon) {
    transition: transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.ted__twisty :deep(.ss-icon[data-open]) {
    transform: rotate(90deg);
}
.ted__label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    padding: 3px 4px;
    border: 0;
    background: none;
    font: 12.5px var(--ss-mono);
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
}
.ted__label--section {
    display: flex;
    gap: 6px;
    align-items: baseline;
}
.ted__sec-type {
    flex: none;
    color: #93b8fb;
    font-weight: 600;
}
.ted__sec-name {
    min-width: 0;
    overflow: hidden;
    color: var(--ss-text-strong);
    font-weight: 600;
    text-overflow: ellipsis;
}
.ted__label--key {
    color: #a3a8b8;
}
.ted__node[data-active] .ted__label--key {
    color: var(--ss-text-strong);
}
.ted__count {
    flex: none;
    min-width: 20px;
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--ss-ink-2);
    color: var(--ss-text-faint);
    font: 500 10.5px/16px var(--ss-font);
    text-align: center;
}
.ted__label:focus-visible,
.ted__twisty:focus-visible,
.ted__doc:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
    border-radius: 4px;
}
.ted__doc {
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    color: var(--ss-icon-faint);
}
.ted__doc:hover {
    color: var(--ss-text-strong);
}
.ted__toast {
    position: fixed;
    right: max(16px, env(safe-area-inset-right, 0px));
    bottom: calc(16px + env(safe-area-inset-bottom, 0px));
    z-index: 290;
    display: grid;
    /* a long file name ellipsizes instead of widening the card */
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
    width: min(360px, calc(100vw - 32px));
    padding: 12px 12px 12px 14px;
    border-radius: var(--ss-r-lg);
    background: var(--ss-raised-2);
    box-shadow: var(--ss-shadow-float);
    font: 13px var(--ss-font);
}
.ted__toast-head {
    display: flex;
    align-items: center;
    gap: 8px;
}
.ted__toast-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.ted__toast-cancel :deep(.ss-icon) {
    color: var(--ss-danger-text);
}
.ted__toast-meta {
    color: var(--ss-text-faint);
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
}
.ted__bar-indet {
    position: relative;
    height: 3px;
    overflow: hidden;
    border-radius: 2px;
    background: var(--ss-ink-2);
}
.ted__bar-indet::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 40%;
    background: var(--ss-accent);
    animation: ted-load 1.2s cubic-bezier(0.45, 0, 0.2, 1) infinite;
}
@keyframes ted-load {
    from {
        transform: translateX(-100%);
    }
    to {
        transform: translateX(250%);
    }
}
.ted-toast-enter-active,
.ted-toast-leave-active {
    transition:
        opacity 0.2s ease,
        transform var(--ss-d-smooth) var(--ss-e-smooth);
}
.ted-toast-enter,
.ted-toast-leave-to {
    opacity: 0;
    transform: translateY(12px);
}
.ted__confirm {
    margin: 0 0 6px;
    color: var(--ss-text-strong);
}
.ted__confirm-sub {
    margin: 0;
    color: var(--ss-text);
    font-size: 12.5px;
}
.ted__md-down {
    display: none !important;
}
@media (max-width: 959px) {
    .ted__md-up,
    .ted__tree {
        display: none !important;
    }
    .ted__md-down {
        display: inline-flex !important;
    }
}
@media (max-width: 599px) {
    .ted__sm-up {
        display: none !important;
    }
}
</style>

<style>
/* No page scrolling behind the editor */
html.ted-open,
html.ted-open body {
    overflow: hidden !important;
}
</style>
