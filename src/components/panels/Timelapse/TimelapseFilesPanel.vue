<template>
    <div>
        <ss-panel :title="$t('Timelapse.TimelapseFiles')" card-class="timelapse-files-panel" :margin-bottom="false">
            <div class="tlf">
                <div class="tlf__bar">
                    <div class="tlf__search">
                        <ss-text-field v-model="search" :placeholder="$t('Timelapse.Search').toString()">
                            <template #append>
                                <ss-button
                                    v-if="search"
                                    variant="ghost"
                                    size="sm"
                                    icon-only
                                    :icon="icons.X"
                                    :label="$t('Ss.Timelapse.ClearSearch')"
                                    @click="search = ''" />
                                <ss-icon v-else :icon="icons.Search" :size="16" class="tlf__searchicon" />
                            </template>
                        </ss-text-field>
                    </div>
                    <span class="tlf__spacer" />
                    <ss-button
                        v-if="selectedFiles.length"
                        icon-only
                        :icon="icons.Download"
                        :label="$t('Timelapse.Download')"
                        :loading="loadings.includes('timelapseDownloadZip')"
                        @click="downloadSelectedFiles" />
                    <ss-button
                        v-if="selectedFiles.length"
                        variant="danger"
                        icon-only
                        :icon="icons.Trash2"
                        :label="$t('Buttons.Delete')"
                        @click="deleteSelectedDialog = true" />
                    <ss-button
                        v-if="directoryPermissions.includes('w')"
                        icon-only
                        :icon="icons.FolderPlus"
                        :label="$t('Timelapse.CreateNewDirectory')"
                        @click="createDirectory" />
                    <ss-button
                        icon-only
                        :icon="icons.RefreshCw"
                        :label="$t('Timelapse.RefreshCurrentDirectory')"
                        @click="refreshFileList" />
                </div>
                <div class="tlf__path">
                    <span class="tlf__pathlabel">{{ $t('Timelapse.CurrentPath') }}:</span>
                    <path-navigation
                        :path="currentPathForNavigation"
                        :base-directory-label="`/${rootDirectory}`"
                        :on-segment-click="clickPathNavGoToDirectory" />
                    <span class="tlf__spacer" />
                    <ss-tooltip v-if="disk_usage !== null">
                        <template #activator="{ on, attrs }">
                            <span class="tlf__disk" tabindex="0" v-bind="attrs" v-on="on">
                                {{ $t('Timelapse.FreeDisk') }}: {{ formatFilesize(disk_usage.free) }}
                            </span>
                        </template>
                        {{ $t('Timelapse.Used') }}: {{ formatFilesize(disk_usage.used) }}
                        <br />
                        {{ $t('Timelapse.Free') }}: {{ formatFilesize(disk_usage.free) }}
                        <br />
                        {{ $t('Timelapse.Total') }}: {{ formatFilesize(disk_usage.total) }}
                    </ss-tooltip>
                </div>
            </div>
            <ss-data-table
                v-model="selectedFiles"
                class="tlf__table"
                :items="displayFiles"
                :headers="headers"
                :custom-sort="sortFiles"
                :sort-by.sync="sortBy"
                :sort-desc.sync="sortDesc"
                :items-per-page.sync="countPerPage"
                :footer-props="{
                    itemsPerPageText: $t('Timelapse.Files'),
                    itemsPerPageAllText: $t('Timelapse.AllFiles'),
                    itemsPerPageOptions: [10, 25, 50, 100, -1],
                }"
                item-key="filename"
                :search="search"
                :custom-filter="advancedSearch"
                show-select>
                <template #no-data>{{ $t('Timelapse.Empty') }}</template>

                <template v-if="currentPath !== rootDirectory" #body.prepend>
                    <tr class="tlf__row" tabindex="0" @click="clickRowGoBack" @keydown.enter="clickRowGoBack">
                        <td />
                        <td class="tlf__icon"><ss-icon :icon="icons.FolderUp" :size="18" /></td>
                        <td :colspan="headers.length - 1">..</td>
                    </tr>
                </template>

                <template #item="{ index, item, isSelected, select }">
                    <tr
                        :key="`${index} ${item.filename}`"
                        v-longpress:600="{ handler: showContextMenu, args: [item] }"
                        class="tlf__row"
                        :data-selected="isSelected ? '' : null"
                        tabindex="0"
                        @contextmenu="showContextMenu($event, item)"
                        @click="clickRow(item)"
                        @keydown.enter.self="clickRow(item)">
                        <td class="tlf__sel" @click.stop>
                            <ss-checkbox :value="isSelected" :label="item.filename" @input="select($event)" />
                        </td>
                        <td class="tlf__icon">
                            <ss-icon v-if="item.isDirectory" :icon="icons.Folder" :size="18" />
                            <ss-icon v-else-if="item.filename.endsWith('zip')" :icon="icons.FileArchive" :size="18" />
                            <ss-file-thumb
                                v-else-if="getThumbnail(item)"
                                :small="getThumbnail(item)"
                                :big="getThumbnail(item)"
                                :alt="item.filename"
                                :icon="icons.FileVideo" />
                            <ss-icon v-else :icon="icons.FileVideo" :size="18" />
                        </td>
                        <td class="tlf__name">{{ item.filename }}</td>
                        <td class="tlf__num">{{ item.isDirectory ? '--' : formatFilesize(item.size) }}</td>
                        <td class="tlf__num">{{ formatDateTime(item.modified) }}</td>
                    </tr>
                </template>
            </ss-data-table>
        </ss-panel>

        <ss-menu
            v-model="contextMenu.shown"
            :items="contextMenuItems"
            :position="{ x: contextMenu.x, y: contextMenu.y }"
            :label="contextMenu.item.filename" />

        <ss-dialog
            v-model="dialogRenameFile.show"
            :title="$t('Timelapse.RenameFile')"
            :width="400"
            card-class="gcode-files-rename-file-dialog">
            <form id="tlf-rename-file" @submit.prevent="renameFileAction">
                <ss-text-field
                    ref="inputFieldRenameFile"
                    v-model="dialogRenameFile.newName"
                    :label="$t('Timelapse.Name')"
                    :error="renameFileError" />
            </form>
            <template #actions>
                <ss-button variant="ghost" @click="dialogRenameFile.show = false">{{ $t('Buttons.Cancel') }}</ss-button>
                <ss-button variant="primary" type="submit" form="tlf-rename-file" :disabled="!!renameFileError">
                    {{ $t('Timelapse.Rename') }}
                </ss-button>
            </template>
        </ss-dialog>

        <ss-dialog
            v-model="dialogCreateDirectory.show"
            :title="$t('Timelapse.NewDirectory')"
            :width="400"
            card-class="gcode-files-new-directory-dialog">
            <form id="tlf-create-dir" @submit.prevent="createDirectoryAction">
                <ss-text-field
                    ref="inputFieldCreateDirectory"
                    v-model="dialogCreateDirectory.name"
                    :label="$t('Timelapse.Name')"
                    :error="createDirectoryError" />
            </form>
            <template #actions>
                <ss-button variant="ghost" @click="dialogCreateDirectory.show = false">
                    {{ $t('Buttons.Cancel') }}
                </ss-button>
                <ss-button variant="primary" type="submit" form="tlf-create-dir" :disabled="!!createDirectoryError">
                    {{ $t('Timelapse.Create') }}
                </ss-button>
            </template>
        </ss-dialog>

        <ss-dialog
            v-model="dialogRenameDirectory.show"
            :title="$t('Timelapse.RenameDirectory')"
            :width="400"
            card-class="gcode-files-rename-directory-dialog">
            <form id="tlf-rename-dir" @submit.prevent="renameDirectoryAction">
                <ss-text-field
                    ref="inputFieldRenameDirectory"
                    v-model="dialogRenameDirectory.newName"
                    :label="$t('Timelapse.Name')"
                    :error="renameDirectoryError" />
            </form>
            <template #actions>
                <ss-button variant="ghost" @click="dialogRenameDirectory.show = false">
                    {{ $t('Buttons.Cancel') }}
                </ss-button>
                <ss-button variant="primary" type="submit" form="tlf-rename-dir" :disabled="!!renameDirectoryError">
                    {{ $t('Timelapse.Rename') }}
                </ss-button>
            </template>
        </ss-dialog>

        <ss-confirm-dialog
            v-model="dialogDeleteDirectory.show"
            :title="$t('Timelapse.DeleteDirectory')"
            :text="$t('Timelapse.DeleteDirectoryQuestion', { name: dialogDeleteDirectory.item.filename })"
            :action-label="$t('Buttons.Delete')"
            :action-icon="icons.Trash2"
            danger
            @action="deleteDirectoryAction" />

        <ss-dialog
            v-model="boolVideoDialog"
            :title="$t('Timelapse.Video')"
            :width="720"
            flush
            card-class="timelapse-video-dialog">
            <video v-if="boolVideoDialog" :src="videoUrl" controls class="tlf__video">
                <a :href="videoUrl">{{ $t('Timelapse.Download') }}</a>
            </video>
            <template #actions>
                <ss-button :icon="icons.Download" :href="videoUrl" target="_blank">
                    {{ $t('Timelapse.Download') }}
                </ss-button>
            </template>
        </ss-dialog>

        <ss-confirm-dialog
            v-model="deleteDialog"
            :title="$t('Timelapse.Delete')"
            :text="$t('Timelapse.DeleteSingleFileQuestion', { name: contextMenu.item.filename })"
            :action-label="$t('Buttons.Delete')"
            :action-icon="icons.Trash2"
            danger
            @action="removeFile" />

        <ss-confirm-dialog
            v-model="deleteSelectedDialog"
            :title="$t('Timelapse.Delete')"
            :text="deleteSelectedDialogText"
            :action-label="$t('Buttons.Delete')"
            :action-icon="icons.Trash2"
            danger
            @action="deleteSelectedFiles" />
    </div>
</template>

<script lang="ts">
/**
 * Timelapse files (Mainsail TimelapseFilesPanel): browse the timelapse root,
 * play an mp4 (its .jpg is the thumbnail), download, rename and delete files
 * (mp4 and its jpg together), create, rename and delete folders, zip and
 * download a selection. Same RPCs and settings as upstream; fixes listed in
 * FIXES.md (sort settings, zip name, rename duplicate check).
 */
import { Component, Mixins, Ref, Watch } from 'vue-property-decorator'
import {
    Download,
    FileArchive,
    FileVideo,
    Folder,
    FolderPlus,
    FolderUp,
    PenLine,
    RefreshCw,
    Search,
    Trash2,
    X,
} from 'lucide'
import type { LongpressEvent } from '@/directives/longpress'
import BaseMixin from '@/components/mixins/base'
import { escapePath, formatFilesize, sortFiles } from '@/plugins/helpers'
import { FileStateFile, FileStateGcodefile } from '@/store/files/types'
import PathNavigation from '@/components/ui/PathNavigation.vue'
import SsButton from '@/components/ss/SsButton.vue'
import SsCheckbox from '@/components/ss/SsCheckbox.vue'
import SsConfirmDialog from '@/components/ss/SsConfirmDialog.vue'
import SsDataTable, { SsDataTableHeader } from '@/components/ss/SsDataTable.vue'
import SsDialog from '@/components/ss/SsDialog.vue'
import SsFileThumb from '@/components/ss/SsFileThumb.vue'
import SsIcon from '@/components/ss/SsIcon.vue'
import SsMenu, { SsMenuItem } from '@/components/ss/SsMenu.vue'
import SsPanel from '@/components/ss/SsPanel.vue'
import SsTextField from '@/components/ss/SsTextField.vue'
import SsTooltip from '@/components/ss/SsTooltip.vue'
import { zipTimestamp } from '@/components/panels/Timelapse/timelapseHelpers'

interface DialogRenameObject {
    show: boolean
    newName: string
    item: FileStateFile
}

const emptyItem = (): FileStateFile => ({
    isDirectory: false,
    filename: '',
    permissions: '',
    modified: new Date(),
})

@Component({
    components: {
        PathNavigation,
        SsButton,
        SsCheckbox,
        SsConfirmDialog,
        SsDataTable,
        SsDialog,
        SsFileThumb,
        SsIcon,
        SsMenu,
        SsPanel,
        SsTextField,
        SsTooltip,
    },
})
export default class TimelapseFilesPanel extends Mixins(BaseMixin) {
    @Ref() readonly inputFieldRenameFile!: SsTextField | undefined
    @Ref() readonly inputFieldCreateDirectory!: SsTextField | undefined
    @Ref() readonly inputFieldRenameDirectory!: SsTextField | undefined

    formatFilesize = formatFilesize
    sortFiles = sortFiles

    icons = { Download, FileArchive, FileVideo, Folder, FolderPlus, FolderUp, RefreshCw, Search, Trash2, X }

    search = ''
    boolVideoDialog = false
    videoDialogFilename = ''

    dialogCreateDirectory = { show: false, name: '' }

    contextMenu = { shown: false, x: 0, y: 0, item: emptyItem() }

    dialogRenameFile: DialogRenameObject = { show: false, newName: '', item: emptyItem() }
    dialogRenameDirectory: DialogRenameObject = { show: false, newName: '', item: emptyItem() }
    dialogDeleteDirectory: DialogRenameObject = { show: false, newName: '', item: emptyItem() }

    deleteDialog = false
    deleteSelectedDialog = false

    rootDirectory = 'timelapse'

    get headers(): SsDataTableHeader[] {
        return [
            { text: '', value: '', sortable: false, width: 44 },
            { text: this.$t('Timelapse.Name').toString(), value: 'filename' },
            { text: this.$t('Timelapse.Filesize').toString(), value: 'size', align: 'end' },
            { text: this.$t('Timelapse.LastModified').toString(), value: 'modified', align: 'end' },
        ]
    }

    get directory() {
        return this.$store.getters['files/getDirectory'](this.currentPath)
    }

    get disk_usage() {
        return this.directory?.disk_usage ?? { used: 0, free: 0, total: 0 }
    }

    get directoryPermissions(): string {
        return this.directory?.permissions ?? 'r'
    }

    get files(): FileStateFile[] {
        return [...(this.directory?.childrens ?? [])]
    }

    /** Upstream read view.gcodefiles.sortBy here but saved view.timelapse.sortBy, so the sort never stuck. */
    get sortBy(): string {
        return this.$store.state.gui.view.timelapse?.sortBy ?? 'modified'
    }

    set sortBy(newVal: string) {
        if (newVal === undefined || newVal === null) newVal = 'modified'
        this.$store.dispatch('gui/saveSetting', { name: 'view.timelapse.sortBy', value: newVal })
    }

    get sortDesc(): boolean {
        return this.$store.state.gui.view.timelapse?.sortDesc ?? true
    }

    set sortDesc(newVal: boolean) {
        if (newVal === undefined) newVal = false
        this.$store.dispatch('gui/saveSetting', { name: 'view.timelapse.sortDesc', value: newVal })
    }

    get countPerPage(): number {
        return this.$store.state.gui.view.timelapse?.countPerPage ?? 10
    }

    set countPerPage(newVal: number) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.timelapse.countPerPage', value: newVal })
    }

    get displayFiles(): FileStateFile[] {
        return this.files.filter((file) => {
            if (file.isDirectory) return true
            return file.filename.endsWith('mp4') || file.filename.endsWith('zip')
        })
    }

    get currentPath(): string {
        return this.$store.state.gui.view.timelapse.currentPath
    }

    set currentPath(newVal: string) {
        this.selectedFiles = []
        this.$store.dispatch('gui/saveSetting', { name: 'view.timelapse.currentPath', value: newVal })
    }

    get currentPathForNavigation(): string {
        if (this.currentPath === this.rootDirectory) return ''
        return this.currentPath.substring(this.rootDirectory.length)
    }

    get selectedFiles(): FileStateFile[] {
        return this.$store.state.gui.view.timelapse.selectedFiles ?? []
    }

    set selectedFiles(newVal: FileStateFile[]) {
        this.$store.dispatch('gui/saveSetting', { name: 'view.timelapse.selectedFiles', value: newVal })
    }

    get deleteSelectedDialogText(): string {
        if (this.selectedFiles.length === 1)
            return this.$t('Timelapse.DeleteSingleFileQuestion', { name: this.selectedFiles[0].filename }).toString()

        return this.$t('Timelapse.DeleteSelectedQuestion', { count: this.selectedFiles.length }).toString()
    }

    get videoUrl(): string {
        return this.apiUrl + '/server/files/' + this.videoDialogFilename
    }

    get contextMenuItems(): SsMenuItem[] {
        const item = this.contextMenu.item
        const writable = (item.permissions ?? '').includes('w')
        const items: SsMenuItem[] = []
        if (!item.isDirectory)
            items.push({
                label: this.$t('Timelapse.Download').toString(),
                icon: Download,
                action: () => this.downloadFile(item.filename),
            })
        if (writable)
            items.push({
                label: this.$t('Timelapse.Rename').toString(),
                icon: PenLine,
                action: () => (item.isDirectory ? this.renameDirectory(item) : this.renameFile(item)),
            })
        if (writable) {
            if (items.length) items.push({ divider: true })
            items.push({
                label: this.$t('Buttons.Delete').toString(),
                icon: Trash2,
                tone: 'danger',
                action: () => (item.isDirectory ? this.deleteDirectory(item) : (this.deleteDialog = true)),
            })
        }
        return items
    }

    get renameFileError(): string {
        const name = this.dialogRenameFile.newName
        if (!name) return this.$t('Files.InvalidNameEmpty').toString()
        // Upstream compared the name without its extension, so it never found a duplicate
        const extension = this.dialogRenameFile.item.filename.split('.').pop()
        if (
            `${name}.${extension}` !== this.dialogRenameFile.item.filename &&
            this.existsFilename(`${name}.${extension}`)
        )
            return this.$t('Files.InvalidNameAlreadyExists').toString()
        return ''
    }

    get createDirectoryError(): string {
        return this.nameError(this.dialogCreateDirectory.name)
    }

    get renameDirectoryError(): string {
        if (this.dialogRenameDirectory.newName === this.dialogRenameDirectory.item.filename) return ''
        return this.nameError(this.dialogRenameDirectory.newName)
    }

    @Watch('currentPath')
    onCurrentPathChanged(): void {
        this.contextMenu.shown = false
    }

    nameError(name: string): string {
        if (!name) return this.$t('Files.InvalidNameEmpty').toString()
        if (this.existsFilename(name)) return this.$t('Files.InvalidNameAlreadyExists').toString()
        return ''
    }

    existsFilename(name: string): boolean {
        return this.files.some((file) => file.filename === name)
    }

    focusSoon(field: SsTextField | undefined): void {
        setTimeout(() => field?.focus(true), 200)
    }

    createDirectory(): void {
        this.dialogCreateDirectory.name = ''
        this.dialogCreateDirectory.show = true
        this.$nextTick(() => this.focusSoon(this.inputFieldCreateDirectory))
    }

    createDirectoryAction(): void {
        if (this.createDirectoryError) return
        this.dialogCreateDirectory.show = false
        this.$socket.emit(
            'server.files.post_directory',
            { path: this.currentPath + '/' + this.dialogCreateDirectory.name },
            { action: 'files/getCreateDir' }
        )
    }

    refreshFileList(): void {
        this.$socket.emit('server.files.get_directory', { path: this.currentPath }, { action: 'files/getDirectory' })
    }

    advancedSearch(value: string | number | null, search: string, item?: FileStateFile): boolean {
        // The kit table passes the whole item; upstream's v-data-table passed each cell value
        const haystack = item ? item.filename : value
        return (
            haystack != null &&
            search != null &&
            typeof haystack === 'string' &&
            haystack.toLowerCase().indexOf(search.toLowerCase()) !== -1
        )
    }

    getThumbnail(item: FileStateFile): string {
        const filename = item.filename.slice(0, item.filename.lastIndexOf('.'))
        const preview = this.files.find((file) => file.filename === filename + '.jpg')
        if (!preview) return ''
        return `${this.apiUrl}/server/files/${escapePath(this.currentPath)}/${escapePath(
            preview.filename
        )}?timestamp=${preview.modified.getTime()}`
    }

    clickRow(item: FileStateFile, force = false): void {
        if (this.contextMenu.shown && !force) return
        if (force) this.contextMenu.shown = false

        if (item.isDirectory) this.currentPath += '/' + item.filename
        else if (item.filename.endsWith('zip')) this.downloadFile(item.filename)
        else if (item.filename.endsWith('mp4')) {
            this.videoDialogFilename = escapePath(`${this.currentPath}/${item.filename}`)
            this.boolVideoDialog = true
        }
    }

    clickRowGoBack(): void {
        this.currentPath = this.currentPath.slice(0, this.currentPath.lastIndexOf('/'))
    }

    clickPathNavGoToDirectory(segment: { location: string }): void {
        this.currentPath = `${this.rootDirectory}${segment.location}`
    }

    showContextMenu(e: MouseEvent | LongpressEvent, item: FileStateFile): void {
        if (this.contextMenu.shown) return
        e?.preventDefault()
        this.contextMenu.x = e?.clientX || e?.pageX || window.innerWidth / 2
        this.contextMenu.y = e?.clientY || e?.pageY || window.innerHeight / 2
        this.contextMenu.item = item
        this.$nextTick(() => (this.contextMenu.shown = true))
    }

    downloadFile(filename: string): void {
        window.open(this.apiUrl + '/server/files/' + escapePath(this.currentPath + '/' + filename))
    }

    async downloadSelectedFiles(): Promise<void> {
        const items: string[] = []

        const addElementToItems = async (absolutPath: string, directory: FileStateFile[]) => {
            for (const file of directory) {
                const filePath = `${absolutPath}/${file.filename}`

                if (file.isDirectory && file.childrens) {
                    await addElementToItems(filePath, file.childrens)
                    continue
                }

                items.push(filePath)

                if (file.filename.endsWith('.mp4')) {
                    const filenameJpg = `${file.filename.slice(0, file.filename.lastIndexOf('.'))}.jpg`
                    if (this.files.some((f) => f.filename === filenameJpg)) items.push(`${absolutPath}/${filenameJpg}`)
                }
            }
        }

        await addElementToItems(this.currentPath, this.selectedFiles)

        this.$socket.emit(
            'server.files.zip',
            { items, dest: `timelapse/timelapse-${zipTimestamp(new Date())}.zip` },
            { action: 'files/downloadZip', loading: 'timelapseDownloadZip' }
        )

        this.selectedFiles = []
    }

    renameFile(item: FileStateFile): void {
        this.dialogRenameFile.newName = item.filename.slice(0, item.filename.lastIndexOf('.'))
        this.dialogRenameFile.item = item
        this.dialogRenameFile.show = true
        this.$nextTick(() => this.focusSoon(this.inputFieldRenameFile))
    }

    renameFileAction(): void {
        if (this.renameFileError) return
        const oldNameWithoutExtension = this.dialogRenameFile.item.filename.slice(
            0,
            this.dialogRenameFile.item.filename.lastIndexOf('.')
        )
        const fileExtension = this.dialogRenameFile.item.filename.split('.').pop()

        this.dialogRenameFile.show = false

        // Rename the file regardless of its extension
        this.$socket.emit(
            'server.files.move',
            {
                source: `${this.currentPath}/${this.dialogRenameFile.item.filename}`,
                dest: `${this.currentPath}/${this.dialogRenameFile.newName}.${fileExtension}`,
            },
            { action: 'files/getMove' }
        )

        if (fileExtension !== 'mp4') return

        // The jpg is the mp4's thumbnail, so both keep the same name
        const fileJpg = this.files.find((file) => file.filename === `${oldNameWithoutExtension}.jpg`)
        if (fileJpg) {
            this.$socket.emit('server.files.move', {
                source: `${this.currentPath}/${oldNameWithoutExtension}.jpg`,
                dest: `${this.currentPath}/${this.dialogRenameFile.newName}.jpg`,
            })
        }
    }

    renameDirectory(item: FileStateFile): void {
        this.dialogRenameDirectory.item = item
        this.dialogRenameDirectory.newName = item.filename
        this.dialogRenameDirectory.show = true
        this.$nextTick(() => this.focusSoon(this.inputFieldRenameDirectory))
    }

    renameDirectoryAction(): void {
        if (this.renameDirectoryError) return
        this.dialogRenameDirectory.show = false
        this.$socket.emit(
            'server.files.move',
            {
                source: this.currentPath + '/' + this.dialogRenameDirectory.item.filename,
                dest: this.currentPath + '/' + this.dialogRenameDirectory.newName,
            },
            { action: 'files/getMove' }
        )
    }

    removeFile(): void {
        const filename = this.contextMenu.item.filename.slice(0, this.contextMenu.item.filename.lastIndexOf('.'))
        const fileExtension = this.contextMenu.item.filename.split('.').pop()

        this.$socket.emit(
            'server.files.delete_file',
            { path: this.currentPath + '/' + this.contextMenu.item.filename },
            { action: 'files/getDeleteFile' }
        )

        if (fileExtension !== 'mp4') return

        // An mp4's thumbnail jpg goes with it
        const previewFilename = filename + '.jpg'
        if (this.files.some((file) => file.filename === previewFilename))
            this.$socket.emit(
                'server.files.delete_file',
                { path: this.currentPath + '/' + previewFilename },
                { action: 'files/getDeleteFile' }
            )
    }

    deleteDirectory(item: FileStateFile): void {
        this.dialogDeleteDirectory.item = item
        this.dialogDeleteDirectory.show = true
    }

    deleteDirectoryAction(): void {
        this.$socket.emit(
            'server.files.delete_directory',
            { path: this.currentPath + '/' + this.dialogDeleteDirectory.item.filename, force: true },
            { action: 'files/getDeleteDir' }
        )
    }

    deleteSelectedFiles(): void {
        this.selectedFiles.forEach((item: FileStateGcodefile | FileStateFile) => {
            if (item.isDirectory) {
                this.$socket.emit(
                    'server.files.delete_directory',
                    { path: this.currentPath + '/' + item.filename, force: true },
                    { action: 'files/getDeleteDir' }
                )
                return
            }

            const filename = item.filename.slice(0, item.filename.lastIndexOf('.'))
            const fileExtension = item.filename.split('.').pop()

            this.$socket.emit(
                'server.files.delete_file',
                { path: this.currentPath + '/' + item.filename },
                { action: 'files/getDeleteFile' }
            )

            if (fileExtension !== 'mp4') return

            const previewFilename = filename + '.jpg'
            if (this.files.some((file) => file.filename === previewFilename))
                this.$socket.emit(
                    'server.files.delete_file',
                    { path: this.currentPath + '/' + previewFilename },
                    { action: 'files/getDeleteFile' }
                )
        })

        this.selectedFiles = []
    }
}
</script>

<style scoped>
.tlf {
    display: grid;
    gap: 10px;
    padding: 4px 16px 10px;
    font-family: var(--ss-font);
}
.tlf__bar,
.tlf__path {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}
.tlf__search {
    flex: 1 1 220px;
    max-width: 320px;
}
.tlf__searchicon {
    margin-right: 6px;
    color: var(--ss-icon-faint);
}
.tlf__spacer {
    flex: 1;
}
.tlf__path {
    color: var(--ss-text);
    font-size: 12.5px;
}
.tlf__pathlabel {
    color: var(--ss-text-strong);
    font-weight: 600;
}
.tlf__path :deep(.navigation-segment) {
    color: var(--ss-accent-text);
    cursor: pointer;
}
.tlf__path :deep(.navigation-divider) {
    margin: 0 4px;
    color: var(--ss-text-faint);
}
.tlf__disk {
    color: var(--ss-text-faint);
    font-variant-numeric: tabular-nums;
    cursor: default;
}
.tlf__table {
    padding: 0 6px 6px;
}
.tlf__row {
    cursor: pointer;
    user-select: none;
}
.tlf__row[data-selected] {
    background: var(--ss-accent-soft);
}
.tlf__row:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.tlf__sel {
    width: 40px;
    padding-right: 0 !important;
}
.tlf__icon {
    width: 44px;
    color: var(--ss-icon);
}
.tlf__name {
    min-width: 160px;
    color: var(--ss-text-strong);
    overflow-wrap: anywhere;
}
.tlf__num {
    color: var(--ss-text);
    text-align: right;
    white-space: nowrap;
}
.tlf__video {
    display: block;
    width: 100%;
    max-height: 70vh;
    background: #000;
}
</style>
