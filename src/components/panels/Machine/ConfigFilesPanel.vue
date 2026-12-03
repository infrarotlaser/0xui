<template>
    <ss-panel
        :title="$t('Machine.ConfigFilesPanel.ConfigFiles')"
        card-class="machine-configfiles-panel"
        :collapsible="true"
        :menu-items="menuItems">
        <template #buttons>
            <template v-if="selectedFiles.length">
                <ss-button
                    size="sm"
                    variant="ghost"
                    :icon="icons.Download"
                    :loading="loadings.includes('configDownloadZip')"
                    @click="downloadSelectedFiles">
                    {{ $t('Machine.ConfigFilesPanel.Download') }}
                </ss-button>
                <ss-button
                    v-if="writeable"
                    size="sm"
                    variant="danger"
                    :icon="icons.Trash2"
                    @click="deleteSelectedDialog = true">
                    {{ $t('Buttons.Delete') }}
                </ss-button>
            </template>
            <ss-button v-if="writeable" size="sm" variant="primary" :icon="icons.Upload" @click="uploadFileButton">
                {{ $t('Ss.Machine.Upload') }}
            </ss-button>
        </template>

        <input ref="fileUpload" type="file" class="cf__file" multiple @change="uploadFile" />

        <div class="cf">
            <div class="cf__bar">
                <ss-select
                    v-model="root"
                    class="cf__root"
                    :items="registeredDirectoriesSelectItems"
                    :label="$t('Machine.ConfigFilesPanel.Root')"
                    @change="changeRoot" />
                <ss-tooltip v-if="disk_usage !== null && !showMissingConfigRootWarning" :disabled="!disk_usage.total">
                    <template #activator="{ on, attrs }">
                        <span class="cf__disk" tabindex="0" v-bind="attrs" v-on="on">
                            {{ $t('Machine.ConfigFilesPanel.FreeDisk') }}:
                            <b>{{ formatFilesize(disk_usage.free) }}</b>
                        </span>
                    </template>
                    {{ $t('Machine.ConfigFilesPanel.Used') }}: {{ formatFilesize(disk_usage.used) }}
                    <br />
                    {{ $t('Machine.ConfigFilesPanel.Free') }}: {{ formatFilesize(disk_usage.free) }}
                    <br />
                    {{ $t('Machine.ConfigFilesPanel.Total') }}: {{ formatFilesize(disk_usage.total) }}
                </ss-tooltip>
            </div>

            <nav class="cf__path" :aria-label="$t('Machine.ConfigFilesPanel.CurrentPath')">
                <template v-for="(segment, index) in pathSegments">
                    <span v-if="index" :key="`s${index}`" class="cf__sep" aria-hidden="true">/</span>
                    <button
                        :key="`p${index}`"
                        type="button"
                        class="cf__seg"
                        :aria-current="index === pathSegments.length - 1 ? 'location' : null"
                        @click="currentPath = segment.location">
                        {{ segment.name }}
                    </button>
                </template>
            </nav>

            <p v-if="showMissingConfigRootWarning" class="cf__warn">
                <ss-icon :icon="icons.Lock" :size="16" />
                {{ $t('Machine.ConfigFilesPanel.ConfigRootDirectoryDoesntExists') }}
            </p>
            <ss-data-table
                v-else
                :key="absolutePath"
                v-model="selectedFiles"
                :items="files"
                :headers="headers"
                :custom-sort="sortFiles"
                :sort-by.sync="sortBy"
                :sort-desc.sync="sortDesc"
                :items-per-page.sync="countPerPage"
                :footer-props="{
                    itemsPerPageText: $t('Machine.ConfigFilesPanel.Files'),
                    itemsPerPageAllText: $t('Machine.ConfigFilesPanel.AllFiles'),
                    itemsPerPageOptions: [10, 25, 50, 100, -1],
                }"
                item-key="filename"
                show-select
                class="cf__table">
                <template #no-data>{{ $t('Machine.ConfigFilesPanel.Empty') }}</template>
                <template v-if="currentPath !== ''" #body.prepend>
                    <tr
                        class="cf__row"
                        :data-drop="dragOverName === '..' ? '' : null"
                        @click="clickRowGoBack"
                        @dragover="dragOverFilelist($event, { isDirectory: true, filename: '..' })"
                        @dragleave="dragLeaveFilelist"
                        @drop.prevent.stop="dragDropFilelist($event, { isDirectory: true, filename: '..' })">
                        <td />
                        <td class="cf__icon"><ss-icon :icon="icons.FolderUp" :size="18" /></td>
                        <td colspan="3">..</td>
                    </tr>
                </template>
                <template #item="{ index, item, isSelected, select }">
                    <tr
                        :key="`${index} ${item.filename}`"
                        v-longpress:600="{ handler: showContextMenu, args: [item] }"
                        class="cf__row"
                        :data-selected="isSelected ? '' : null"
                        :data-drop="dragOverName === item.filename && item.isDirectory ? '' : null"
                        :data-name="item.filename"
                        draggable="true"
                        @contextmenu="showContextMenu($event, item)"
                        @click="clickRow(item)"
                        @drag="dragFile($event, item)"
                        @dragend="dragendFile($event)"
                        @dragover="dragOverFilelist($event, item)"
                        @dragleave="dragLeaveFilelist"
                        @drop.prevent.stop="dragDropFilelist($event, item)">
                        <td class="cf__sel" @click.stop>
                            <ss-checkbox :value="isSelected" :label="item.filename" @input="select($event)" />
                        </td>
                        <td class="cf__icon">
                            <ss-icon :icon="item.isDirectory ? icons.Folder : icons.File" :size="18" />
                        </td>
                        <td class="cf__name" :title="item.filename">
                            <span class="cf__name-in">
                                <span class="cf__name-text">{{ item.filename }}</span>
                                <button
                                    v-if="item.filename === 'printer.cfg' && hasHistory(item)"
                                    type="button"
                                    class="cf__history"
                                    :aria-label="$t('Ss.ConfigHistory.Title')"
                                    :title="$t('Ss.ConfigHistory.Title')"
                                    @click.stop="openHistory()">
                                    <ss-icon :icon="icons.History" :size="15" />
                                </button>
                            </span>
                        </td>
                        <td class="cf__num">{{ item.isDirectory ? '--' : formatFilesize(item.size) }}</td>
                        <td class="cf__num">{{ formatDateTime(item.modified) }}</td>
                    </tr>
                </template>
            </ss-data-table>
        </div>

        <ss-menu
            v-model="contextMenu.shown"
            :items="contextItems"
            :position="contextMenu"
            :label="contextMenu.item.filename" />

        <ss-dialog
            v-model="dialogImage.show"
            :title="dialogImage.item.name ?? ''"
            :width="1100"
            flush
            card-class="maschine-configfiles-imageviewer-dialog"
            @input="!$event && closeImage()">
            <div class="cf__image">
                <img v-if="dialogImage.item.url" :src="dialogImage.item.url" :alt="dialogImage.item.name || ''" />
            </div>
        </ss-dialog>

        <machine-name-dialog
            v-model="dialogCreateFile.show"
            :title="$t('Machine.ConfigFilesPanel.CreateFile')"
            :action-label="$t('Machine.ConfigFilesPanel.Create')"
            :existing-names="fileNames"
            card-class="maschine-configfiles-create-file-dialog"
            @submit="createFileAction" />
        <machine-name-dialog
            v-model="dialogRenameFile.show"
            :title="$t('Machine.ConfigFilesPanel.RenameFile')"
            :action-label="$t('Machine.ConfigFilesPanel.Rename')"
            :initial-name="dialogRenameFile.item.filename"
            :existing-names="fileNames"
            card-class="maschine-configfiles-rename-file-dialog"
            @submit="renameFileAction" />
        <machine-name-dialog
            v-model="dialogDuplicateFile.show"
            :title="$t('Machine.ConfigFilesPanel.DuplicateFile')"
            :action-label="$t('Machine.ConfigFilesPanel.Duplicate')"
            :initial-name="dialogDuplicateFile.item.filename"
            :existing-names="fileNames"
            card-class="maschine-configfiles-duplicate-file-dialog"
            @submit="duplicateFileAction" />
        <machine-name-dialog
            v-model="dialogCreateDirectory.show"
            :title="$t('Machine.ConfigFilesPanel.CreateDirectory')"
            :action-label="$t('Machine.ConfigFilesPanel.Create')"
            :existing-names="fileNames"
            card-class="maschine-configfiles-create-directory-dialog"
            @submit="createDirectoryAction" />
        <machine-name-dialog
            v-model="dialogRenameDirectory.show"
            :title="$t('Machine.ConfigFilesPanel.RenameDirectory')"
            :action-label="$t('Machine.ConfigFilesPanel.Rename')"
            :initial-name="dialogRenameDirectory.item.filename"
            :existing-names="fileNames"
            card-class="maschine-configfiles-rename-directory-dialog"
            @submit="renameDirectoryAction" />

        <config-history-dialog v-model="dialogHistory.show" :initial-file="dialogHistory.file" />

        <ss-confirm-dialog
            v-model="dialogDeleteDirectory.show"
            :title="$t('Machine.ConfigFilesPanel.DeleteDirectory')"
            :text="
                $t('Machine.ConfigFilesPanel.DeleteDirectoryQuestion', { name: dialogDeleteDirectory.item.filename })
            "
            :action-label="$t('Buttons.Delete')"
            :action-icon="icons.Trash2"
            danger
            @action="deleteDirectoryAction" />
        <ss-confirm-dialog
            v-model="deleteDialog"
            :title="$t('Buttons.Delete')"
            :text="$t('Machine.ConfigFilesPanel.DeleteSingleFileQuestion', { name: contextMenu.item.filename })"
            :action-label="$t('Buttons.Delete')"
            :action-icon="icons.Trash2"
            danger
            @action="removeFile" />
        <ss-confirm-dialog
            v-model="deleteSelectedDialog"
            :title="$t('Buttons.Delete')"
            :text="deleteSelectedDialogText"
            :action-label="$t('Buttons.Delete')"
            :action-icon="icons.Trash2"
            danger
            @action="deleteSelectedFiles" />
    </ss-panel>
</template>

<script lang="ts">
/**
 * Config files (Mainsail ConfigFilesPanel): browse the registered roots
 * (config, logs, docs, …), open files in the editor, view images, create /
 * rename / duplicate / delete files and folders, upload, download single
 * files or a zip of the selection, drag files into folders, and show hidden
 * or hide backup files. Same RPCs, loading keys and view.configfiles
 * settings as upstream. Fixes: uploads go to the selected root (upstream
 * always used config), Enter in the name dialogs checks the name, SVGs are
 * shown as images instead of injected markup. Added: the config history
 * (printer.cfg and its SAVE_CONFIG backups) from the menu, the printer.cfg
 * row and the context menu of printer.cfg and its backups.
 */
import { Component, Mixins, Ref } from 'vue-property-decorator'
import axios from 'axios'
import {
    Copy,
    Download,
    File,
    FilePen,
    FilePlus,
    Folder,
    FolderPlus,
    FolderUp,
    History,
    Lock,
    PenLine,
    RefreshCw,
    Trash2,
    Upload,
} from 'lucide'
import BaseMixin from '@/components/mixins/base'
import { escapePath, formatFilesize, generateTimestamp, sortFiles } from '@/plugins/helpers'
import { FileStateFile, FileStateGcodefile } from '@/store/files/types'
import { hiddenRootDirectories } from '@/store/variables'
import type { LongpressEvent } from '@/directives/longpress'
import { parseBackupName } from '@/plugins/configHistory'
import ConfigHistoryDialog from '@/components/dialogs/ConfigHistoryDialog.vue'
import MachineNameDialog from '@/components/panels/Machine/MachineNameDialog.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsDataTable, { SsDataTableHeader } from '@/components/ss/SsDataTable.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import SsSelect from '@/components/ss/SsSelect.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'

const EMPTY_FILE: FileStateFile = { isDirectory: false, filename: '', permissions: '', modified: new Date() }

interface ContextMenuState {
    shown: boolean
    x: number
    y: number
    item: FileStateFile
}

interface DialogItemState {
    show: boolean
    item: FileStateFile
}

@Component({
    components: {
        ConfigHistoryDialog,
        MachineNameDialog,
        SsButton,
        SsCheckbox,
        SsConfirmDialog,
        SsDataTable,
        SsDialog,
        SsIcon,
        SsMenu,
        SsPanel,
        SsSelect,
        SsTooltip,
    },
})
export default class ConfigFilesPanel extends Mixins(BaseMixin) {
    @Ref() readonly fileUpload!: HTMLInputElement

    icons = { Download, File, Folder, FolderUp, History, Lock, Trash2, Upload }
    sortFiles = sortFiles
    formatFilesize = formatFilesize

    contextMenu: ContextMenuState = { shown: false, x: 0, y: 0, item: { ...EMPTY_FILE } }
    dialogImage = { show: false, item: { name: null as string | null, url: null as string | null, blob: false } }
    dialogCreateFile = { show: false }
    dialogCreateDirectory = { show: false }
    dialogRenameFile: DialogItemState = { show: false, item: { ...EMPTY_FILE } }
    dialogDuplicateFile: DialogItemState = { show: false, item: { ...EMPTY_FILE } }
    dialogRenameDirectory: DialogItemState = { show: false, item: { ...EMPTY_FILE } }
    dialogDeleteDirectory: DialogItemState = { show: false, item: { ...EMPTY_FILE } }
    dialogHistory = { show: false, file: '' }
    draggingFile: { item: FileStateFile } = { item: { ...EMPTY_FILE } }
    dragOverName: string | null = null
    deleteDialog = false
    deleteSelectedDialog = false

    get blockFileUpload(): boolean {
        return this.$store.state.gui.view.blockFileUpload ?? false
    }

    set blockFileUpload(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.blockFileUpload', value: newVal })
    }

    get absolutePath(): string {
        let path = '/' + this.root
        if (this.currentPath) path += this.currentPath
        return path
    }

    get directory() {
        return this.$store.getters['files/getDirectory'](this.absolutePath)
    }

    get disk_usage() {
        return this.directory?.disk_usage ?? { used: 0, free: 0, total: 0 }
    }

    get directoryPermissions(): string {
        return this.directory?.permissions ?? 'r'
    }

    get writeable(): boolean {
        return this.directoryPermissions.includes('w')
    }

    get files(): FileStateFile[] {
        let files: FileStateFile[] = [...(this.directory?.childrens ?? [])]
        if (!this.showHiddenFiles) files = files.filter((file) => file.filename.slice(0, 1) !== '.')

        if (this.hideBackupFiles) {
            const klipperBackupFileMatcher = /^printer-\d{8}_\d{6}\.cfg$/
            const crowsnestBackupFileMatcher = /^crowsnest\.conf\.\d{4}-\d{2}-\d{2}-\d{4}$/
            files = files.filter(
                (file) =>
                    !file.filename.match(klipperBackupFileMatcher) &&
                    !file.filename.match(crowsnestBackupFileMatcher) &&
                    !file.filename.endsWith('.bkp')
            )
        }

        return files
    }

    get fileNames(): string[] {
        return this.files.map((file) => file.filename)
    }

    get headers(): SsDataTableHeader[] {
        return [
            { text: '', value: 'icon', sortable: false, width: 32 },
            { text: this.$t('Machine.ConfigFilesPanel.Name').toString(), value: 'filename' },
            { text: this.$t('Machine.ConfigFilesPanel.Filesize').toString(), value: 'size', align: 'end' },
            { text: this.$t('Machine.ConfigFilesPanel.LastModified').toString(), value: 'modified', align: 'end' },
        ]
    }

    get selectedFiles(): FileStateFile[] {
        return this.$store.state.gui.view.configfiles.selectedFiles ?? []
    }

    set selectedFiles(newVal: FileStateFile[]) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.configfiles.selectedFiles', value: newVal })
    }

    get countPerPage(): number {
        return this.$store.state.gui.view.configfiles.countPerPage
    }

    set countPerPage(newVal: number) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.configfiles.countPerPage', value: newVal })
    }

    get showHiddenFiles(): boolean {
        return this.$store.state.gui.view.configfiles.showHiddenFiles
    }

    set showHiddenFiles(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.configfiles.showHiddenFiles', value: newVal })
    }

    get hideBackupFiles(): boolean {
        return this.$store.state.gui.view.configfiles.hideBackupFiles
    }

    set hideBackupFiles(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.configfiles.hideBackupFiles', value: newVal })
    }

    get sortBy(): string {
        return this.$store.state.gui.view.configfiles.sortBy
    }

    set sortBy(newVal: string) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.configfiles.sortBy', value: newVal ?? 'filename' })
    }

    get sortDesc(): boolean {
        return this.$store.state.gui.view.configfiles.sortDesc
    }

    set sortDesc(newVal: boolean) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.configfiles.sortDesc', value: newVal ?? false })
    }

    get registeredDirectories(): string[] {
        return this.$store.state.server.registered_directories ?? []
    }

    get existConfigRoot(): boolean {
        return this.registeredDirectories.includes('config')
    }

    get showMissingConfigRootWarning(): boolean {
        return (
            this.absolutePath.startsWith('/config') &&
            !this.absolutePath.startsWith('/config_example') &&
            !this.existConfigRoot
        )
    }

    get registeredDirectoriesSelectItems(): string[] {
        const items = this.registeredDirectories.filter((dir) => !hiddenRootDirectories.includes(dir)).sort()
        if (!this.existConfigRoot) items.push('config')
        return items
    }

    get root(): string {
        return this.$store.state.gui.view.configfiles.rootPath
    }

    set root(newVal: string) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.configfiles.rootPath', value: newVal })
    }

    get currentPath(): string {
        return this.$store.state.gui.view.configfiles.currentPath
    }

    set currentPath(newVal: string) {
        this.selectedFiles = []
        this.$store.dispatch('gui/saveSetting', { name: 'view.configfiles.currentPath', value: newVal })
    }

    /** The root, then each folder of the current path (Mainsail's PathNavigation). */
    get pathSegments(): { name: string; location: string }[] {
        const segments = [{ name: `/${this.root}`, location: '' }]
        let location = ''
        this.currentPath
            .split('/')
            .filter((part) => part !== '')
            .forEach((part) => {
                location += '/' + part
                segments.push({ name: part, location })
            })
        return segments
    }

    get deleteSelectedDialogText(): string {
        if (this.selectedFiles.length === 1) {
            return this.$t('Machine.ConfigFilesPanel.DeleteSingleFileQuestion', {
                name: this.selectedFiles[0].filename,
            }).toString()
        }

        return this.$t('Machine.ConfigFilesPanel.DeleteSelectedQuestion', {
            count: this.selectedFiles.length,
        }).toString()
    }

    get menuItems(): SsMenuItem[] {
        const t = (key: string) => this.$t(key).toString()
        const items: SsMenuItem[] = []
        if (this.writeable)
            items.push(
                { label: t('Machine.ConfigFilesPanel.CreateFile'), icon: FilePlus, action: this.createFile },
                { label: t('Machine.ConfigFilesPanel.CreateDirectory'), icon: FolderPlus, action: this.createDirectory }
            )
        if (this.existConfigRoot)
            items.push({ label: t('Ss.ConfigHistory.Title'), icon: History, action: () => this.openHistory() })
        items.push(
            { label: t('Machine.ConfigFilesPanel.RefreshDirectory'), icon: RefreshCw, action: this.refreshFileList },
            { divider: true },
            { header: true, label: t('Machine.ConfigFilesPanel.SetupCurrentList') },
            {
                label: t('Machine.ConfigFilesPanel.HiddenFiles'),
                selected: !!this.showHiddenFiles,
                keepOpen: true,
                action: () => (this.showHiddenFiles = !this.showHiddenFiles),
            },
            {
                label: t('Machine.ConfigFilesPanel.HideBackupFiles'),
                selected: !!this.hideBackupFiles,
                keepOpen: true,
                action: () => (this.hideBackupFiles = !this.hideBackupFiles),
            }
        )
        return items
    }

    get contextItems(): SsMenuItem[] {
        const item = this.contextMenu.item
        const canWrite = item.permissions.includes('w')
        const t = (key: string) => this.$t(key).toString()
        const items: SsMenuItem[] = []

        if (!item.isDirectory) {
            items.push(
                {
                    label: canWrite ? t('Machine.ConfigFilesPanel.EditFile') : t('Machine.ConfigFilesPanel.ShowFile'),
                    icon: FilePen,
                    action: () => this.clickRow(item, true),
                },
                { label: t('Machine.ConfigFilesPanel.Download'), icon: Download, action: this.downloadFile }
            )
            if (canWrite)
                items.push({
                    label: t('Machine.ConfigFilesPanel.Rename'),
                    icon: PenLine,
                    action: () => this.renameFile(item),
                })
            items.push({
                label: t('Machine.ConfigFilesPanel.Duplicate'),
                icon: Copy,
                action: () => this.duplicateFile(item),
            })
            if (this.hasHistory(item))
                items.push({
                    label: t('Ss.ConfigHistory.Title'),
                    icon: History,
                    action: () => this.openHistory(item.filename),
                })
            if (canWrite)
                items.push(
                    { divider: true },
                    {
                        label: t('Buttons.Delete'),
                        icon: Trash2,
                        tone: 'danger',
                        action: () => (this.deleteDialog = true),
                    }
                )
            return items
        }

        if (canWrite)
            items.push(
                {
                    label: t('Machine.ConfigFilesPanel.Rename'),
                    icon: PenLine,
                    action: () => this.renameDirectory(item),
                },
                { divider: true },
                { label: t('Buttons.Delete'), icon: Trash2, tone: 'danger', action: () => this.deleteDirectory(item) }
            )
        return items
    }

    beforeDestroy(): void {
        this.closeImage()
    }

    /** printer.cfg and its SAVE_CONFIG backups, in the top level of the config root. */
    hasHistory(item: FileStateFile): boolean {
        if (item.isDirectory || this.root !== 'config' || this.currentPath !== '') return false
        return item.filename === 'printer.cfg' || parseBackupName(item.filename) !== null
    }

    openHistory(filename = ''): void {
        this.contextMenu.shown = false
        this.dialogHistory = { show: true, file: filename === 'printer.cfg' ? '' : filename }
    }

    refreshFileList(): void {
        this.$socket.emit(
            'server.files.get_directory',
            { path: this.absolutePath.substring(1) },
            { action: 'files/getDirectory' }
        )
    }

    changeRoot(): void {
        this.currentPath = ''
    }

    clickRow(item: FileStateFile, force = false): void {
        if (this.contextMenu.shown && !force) return
        if (force) this.contextMenu.shown = false

        if (item.isDirectory) {
            this.currentPath += '/' + item.filename
            return
        }

        const extension = item.filename.split('.').pop()?.toLowerCase() ?? ''
        const url = `${this.apiUrl}/server/files${this.absolutePath}/${item.filename}?t=${Date.now()}`

        if (extension === 'svg') {
            fetch(url)
                .then((res) => res.blob())
                .then((blob) => {
                    this.closeImage()
                    const svg = new Blob([blob], { type: 'image/svg+xml' })
                    this.dialogImage.item = { name: item.filename, url: URL.createObjectURL(svg), blob: true }
                    this.dialogImage.show = true
                })
            return
        }

        if (['png', 'jpeg', 'jpg', 'gif', 'bmp', 'tif'].includes(extension)) {
            this.closeImage()
            this.dialogImage.item = { name: item.filename, url, blob: false }
            this.dialogImage.show = true
            return
        }

        this.$store.dispatch('editor/openFile', {
            root: this.root,
            path: this.currentPath,
            filename: item.filename,
            size: item.size,
            permissions: item.permissions,
        })
    }

    closeImage(): void {
        if (this.dialogImage.item.blob && this.dialogImage.item.url) URL.revokeObjectURL(this.dialogImage.item.url)
        this.dialogImage.item = { name: null, url: null, blob: false }
    }

    clickRowGoBack(): void {
        this.currentPath = this.currentPath.slice(0, this.currentPath.lastIndexOf('/'))
    }

    showContextMenu(e: MouseEvent | LongpressEvent, item: FileStateFile): void {
        e?.preventDefault()
        this.contextMenu.x = e?.clientX || e?.pageX || window.innerWidth / 2
        this.contextMenu.y = e?.clientY || e?.pageY || window.innerHeight / 2
        this.contextMenu.item = item
        this.contextMenu.shown = true
    }

    startDownloadFile(filename: string): void {
        const href = `${this.apiUrl}/server/files${escapePath(`${this.absolutePath}/${filename}`)}`
        window.open(href)
    }

    downloadFile(): void {
        this.startDownloadFile(this.contextMenu.item.filename)
        this.contextMenu.shown = false
    }

    async downloadSelectedFiles(): Promise<void> {
        if (this.selectedFiles.length === 1) {
            this.startDownloadFile(this.selectedFiles[0].filename)
            this.selectedFiles = []
            return
        }

        const items: string[] = []
        const addElementToItems = async (absolutPath: string, directory: FileStateFile[]) => {
            for (const file of directory) {
                const filePath = `${absolutPath}/${file.filename}`
                if (file.isDirectory && file.childrens) {
                    await addElementToItems(filePath, file.childrens)
                    continue
                }
                items.push(filePath)
            }
        }

        await addElementToItems(this.absolutePath, this.selectedFiles)

        this.$socket.emit(
            'server.files.zip',
            { items, dest: `config/${this.root}-${generateTimestamp()}.zip` },
            { action: 'files/downloadZip', loading: 'configDownloadZip' }
        )
        this.selectedFiles = []
    }

    createDirectory(): void {
        this.dialogCreateDirectory.show = true
    }

    createDirectoryAction(name: string): void {
        this.$socket.emit(
            'server.files.post_directory',
            { path: this.absolutePath.substring(1) + '/' + name },
            { action: 'files/getCreateDir' }
        )
    }

    renameDirectory(item: FileStateFile): void {
        this.dialogRenameDirectory = { show: true, item }
    }

    renameDirectoryAction(newName: string): void {
        this.$socket.emit(
            'server.files.move',
            {
                source: (this.absolutePath + '/' + this.dialogRenameDirectory.item.filename).slice(1),
                dest: (this.absolutePath + '/' + newName).slice(1),
            },
            { action: 'files/getMove' }
        )
    }

    deleteDirectory(item: FileStateFile): void {
        this.dialogDeleteDirectory = { show: true, item }
    }

    deleteDirectoryAction(): void {
        this.$socket.emit(
            'server.files.delete_directory',
            { path: this.absolutePath + '/' + this.dialogDeleteDirectory.item.filename, force: true },
            { action: 'files/getDeleteDir' }
        )
    }

    createFile(): void {
        this.dialogCreateFile.show = true
    }

    createFileAction(name: string): void {
        const formData = new FormData()
        formData.append('file', new window.File([''], name))
        formData.append('root', this.root)
        if (this.currentPath.length) formData.append('path', this.currentPath.slice(1))

        axios
            .post(this.apiUrl + '/server/files/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            })
            .then(() => this.$toast.success(this.$t('Files.SuccessfullyCreated', { filename: name }).toString()))
            .catch(() => window.console.error('Error create file: ' + name))
    }

    renameFile(item: FileStateFile): void {
        this.dialogRenameFile = { show: true, item }
    }

    renameFileAction(newName: string): void {
        this.$socket.emit(
            'server.files.move',
            {
                source: (this.absolutePath + '/' + this.dialogRenameFile.item.filename).slice(1),
                dest: (this.absolutePath + '/' + newName).slice(1),
            },
            { action: 'files/getMove' }
        )
    }

    duplicateFile(item: FileStateFile): void {
        this.dialogDuplicateFile = { show: true, item }
    }

    duplicateFileAction(newName: string): void {
        this.$socket.emit('server.files.copy', {
            source: (this.absolutePath + '/' + this.dialogDuplicateFile.item.filename).slice(1),
            dest: (this.absolutePath + '/' + newName).slice(1),
        })
    }

    removeFile(): void {
        this.$socket.emit(
            'server.files.delete_file',
            { path: this.absolutePath + '/' + this.contextMenu.item.filename },
            { action: 'files/getDeleteFile' }
        )
    }

    deleteSelectedFiles(): void {
        this.selectedFiles.forEach((item: FileStateFile | FileStateGcodefile) => {
            if (item.isDirectory) {
                this.$socket.emit(
                    'server.files.delete_directory',
                    { path: this.absolutePath + '/' + item.filename, force: true },
                    { action: 'files/getDeleteDir' }
                )
                return
            }
            this.$socket.emit(
                'server.files.delete_file',
                { path: this.absolutePath + '/' + item.filename },
                { action: 'files/getDeleteFile' }
            )
        })
        this.selectedFiles = []
    }

    uploadFileButton(): void {
        this.fileUpload.click()
    }

    async uploadFile(): Promise<void> {
        const files = [...(this.fileUpload.files ?? [])]
        if (files.length === 0) return
        this.fileUpload.value = ''

        await this.$store.dispatch('socket/addLoading', { name: 'configFileUpload' })
        await this.$store.dispatch('files/uploadSetCurrentNumber', 0)
        await this.$store.dispatch('files/uploadSetMaxNumber', files.length)

        for (const file of files) {
            await this.$store.dispatch('files/uploadIncrementCurrentNumber')
            const path = this.currentPath.slice(0, 1) === '/' ? this.currentPath.slice(1) : this.currentPath
            const result = await this.$store.dispatch('files/uploadFile', { file, path, root: this.root })

            if (result !== false)
                this.$toast.success(this.$t('Files.SuccessfullyUploaded', { filename: result }).toString())
        }

        await this.$store.dispatch('socket/removeLoading', { name: 'configFileUpload' })
    }

    dragFile(e: Event, item: FileStateFile): void {
        e.preventDefault()
        this.blockFileUpload = true
        this.draggingFile.item = item
    }

    dragendFile(e: Event): void {
        e.preventDefault()
        this.blockFileUpload = false
        this.dragOverName = null
        this.draggingFile.item = { ...EMPTY_FILE }
    }

    dragOverFilelist(e: DragEvent, row: FileStateFile): void {
        if (!this.blockFileUpload) return
        e.preventDefault()
        if (row.isDirectory) this.dragOverName = row.filename
    }

    dragLeaveFilelist(e: DragEvent): void {
        if (!this.blockFileUpload) return
        e.preventDefault()
        e.stopPropagation()
        this.dragOverName = null
    }

    dragDropFilelist(e: DragEvent, row: FileStateFile): void {
        if (!this.blockFileUpload) return
        e.preventDefault()
        this.dragOverName = null

        let dest = this.absolutePath + '/' + row.filename + '/' + this.draggingFile.item.filename
        if (row.filename === '..') {
            dest = this.absolutePath.slice(1, this.absolutePath.lastIndexOf('/') + 1) + this.draggingFile.item.filename
        }

        this.$socket.emit(
            'server.files.move',
            { source: this.absolutePath.slice(1) + '/' + this.draggingFile.item.filename, dest },
            { action: 'files/getMove' }
        )
    }
}
</script>

<style scoped>
.cf {
    display: grid;
    gap: 10px;
    padding: 0 16px 8px;
    font-family: var(--ss-font);
}
.cf__file {
    display: none;
}
.cf__bar {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 12px;
}
.cf__root {
    flex: 1 1 220px;
    max-width: 340px;
}
.cf__disk {
    margin-left: auto;
    padding-bottom: 8px;
    color: var(--ss-text-faint);
    font-size: 12px;
}
.cf__disk b {
    color: var(--ss-text-strong);
    font-weight: 600;
}
.cf__path {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px;
    color: var(--ss-text-faint);
    font: 12.5px var(--ss-mono);
}
.cf__seg {
    padding: 2px 4px;
    border: 0;
    border-radius: 4px;
    background: none;
    color: var(--ss-text);
    font: inherit;
    cursor: pointer;
}
.cf__seg:hover {
    background: var(--ss-ink-2);
    color: var(--ss-text-strong);
}
.cf__seg[aria-current] {
    color: var(--ss-text-strong);
}
.cf__warn {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 8px auto;
    padding: 10px 12px;
    border-radius: var(--ss-r-md);
    background: var(--ss-warning-soft);
    color: var(--ss-warning-text);
    font-size: 13px;
}
.cf__table {
    margin: 0 -10px;
}
.cf__row {
    cursor: pointer;
    user-select: none;
}
.cf__row[data-selected] {
    background: var(--ss-accent-soft);
}
.cf__row[data-drop] {
    background: var(--ss-success-soft);
}
.cf__sel {
    width: 40px;
}
.cf__icon {
    width: 32px;
    color: var(--ss-icon);
    text-align: center;
}
.cf__name {
    min-width: 150px;
    max-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.cf__name-in {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
}
.cf__name-text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
}
.cf__history {
    display: grid;
    flex: none;
    place-items: center;
    width: 26px;
    height: 26px;
    margin: -4px 0;
    padding: 0;
    border: 0;
    border-radius: var(--ss-r-sm);
    background: none;
    color: var(--ss-icon);
    cursor: pointer;
}
@media (hover: hover) {
    .cf__history:hover {
        background: var(--ss-ink-2);
        color: var(--ss-text-strong);
    }
}
.cf__history:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.cf__num {
    color: var(--ss-text);
    text-align: right;
    white-space: nowrap;
}
.cf__image {
    display: grid;
    place-items: center;
    max-height: calc(var(--app-height, 100vh) - 140px);
    overflow: auto;
    background: var(--ss-well);
}
.cf__image img {
    display: block;
    max-width: 100%;
    max-height: calc(var(--app-height, 100vh) - 140px);
    object-fit: contain;
}
</style>
