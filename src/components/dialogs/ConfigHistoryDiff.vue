<template>
    <div class="chd">
        <section v-for="section in diff.sections" :key="section.name" class="chd__section">
            <header class="chd__head">
                <span class="chd__name">
                    <span class="chd__bracket">[</span>
                    <span class="chd__type">{{ sectionType(section.name) }}</span>
                    <span v-if="sectionRest(section.name)" class="chd__rest">{{ sectionRest(section.name) }}</span>
                    <span class="chd__bracket">]</span>
                </span>
                <span v-if="fromSaveConfig(section)" class="chd__tag" :title="$t('Ss.ConfigHistory.SaveConfigHint')">
                    SAVE_CONFIG
                </span>
                <span
                    v-if="section.status !== 'changed'"
                    class="chd__tag"
                    :class="section.status === 'added' ? 'chd__tag--add' : 'chd__tag--del'">
                    {{ statusLabel(section.status) }}
                </span>
            </header>

            <div v-for="row in meshRows(section)" :key="row.key" class="chd__row chd__row--mesh">
                <span class="chd__key">{{ row.key }}</span>
                <span class="chd__values">
                    <span v-if="row.old !== null && row.old === row.new" class="chd__same">{{ row.old }}</span>
                    <template v-else>
                        <del v-if="row.old !== null" class="chd__old">{{ row.old }}</del>
                        <span v-if="row.old !== null && row.new !== null" class="chd__arrow" aria-hidden="true">→</span>
                        <ins v-if="row.new !== null" class="chd__new" data-tone="number">{{ row.new }}</ins>
                    </template>
                </span>
            </div>

            <template v-for="option in section.options">
                <div
                    v-if="!option.multiline"
                    :key="option.key"
                    class="chd__row"
                    :data-status="section.status === 'changed' ? option.status : null">
                    <span class="chd__key">{{ option.key }}</span>
                    <span class="chd__values">
                        <del v-if="option.old !== null" class="chd__old">{{ valueText(option.old) }}</del>
                        <span v-if="option.old !== null && option.new !== null" class="chd__arrow" aria-hidden="true">
                            →
                        </span>
                        <ins v-if="option.new !== null" class="chd__new" :data-tone="tone(option.new)">
                            {{ valueText(option.new) }}
                        </ins>
                    </span>
                </div>
                <div v-else :key="option.key" class="chd__multi">
                    <button
                        type="button"
                        class="chd__row chd__row--toggle"
                        :aria-expanded="String(isOpen(section.name, option.key))"
                        :title="$tc('Ss.ConfigHistory.LinesChanged', changedLines(option))"
                        @click="toggle(section.name, option.key)">
                        <span class="chd__key">
                            <ss-icon
                                :icon="icons.ChevronRight"
                                :size="13"
                                class="chd__twisty"
                                :data-open="isOpen(section.name, option.key) ? '' : null" />
                            {{ option.key }}
                        </span>
                        <span class="chd__count">
                            <span v-if="added(option)" class="chd__plus">+{{ added(option) }}</span>
                            <span v-if="removed(option)" class="chd__minus">−{{ removed(option) }}</span>
                            <span class="chd__count-text">
                                {{ $tc('Ss.ConfigHistory.LinesChanged', changedLines(option)) }}
                            </span>
                        </span>
                    </button>
                    <div v-if="isOpen(section.name, option.key)" class="chd__lines">
                        <div v-for="(line, i) in collapsed(option)" :key="i" class="chd__line" :data-type="line.type">
                            <template v-if="line.type === 'skip'">
                                <span class="chd__mark" aria-hidden="true">⋯</span>
                                <span class="chd__text">
                                    {{ $tc('Ss.ConfigHistory.UnchangedLines', line.count) }}
                                </span>
                            </template>
                            <template v-else>
                                <span class="chd__mark" aria-hidden="true">{{ marks[line.type] }}</span>
                                <span class="chd__text">{{ line.text || ' ' }}</span>
                            </template>
                        </div>
                    </div>
                </div>
            </template>
        </section>
    </div>
</template>

<script lang="ts">
/**
 * What changed between two versions of a config: one block per section in
 * the editor's colors, old values struck through and new ones highlighted,
 * macros (multi-line values) as an expandable line diff.
 */
import Vue from 'vue'
import { Component, Prop, Watch } from 'vue-property-decorator'
import { ChevronRight } from 'lucide'
import SsIcon from '@/components/ss/SsIcon.vue'
import {
    ChangeStatus,
    collapseUnchanged,
    ConfigDiff,
    LineDiffItem,
    MeshInfo,
    OptionChange,
    SectionChange,
} from '@/plugins/configHistory'

@Component({ components: { SsIcon } })
export default class ConfigHistoryDiff extends Vue {
    @Prop({ type: Object, required: true }) declare readonly diff: ConfigDiff

    icons = { ChevronRight }
    marks = { same: ' ', add: '+', del: '−' }
    open: string[] = []

    @Watch('diff')
    onDiffChanged(): void {
        this.open = []
        this.openSingle()
    }

    mounted(): void {
        this.openSingle()
    }

    /** A lone macro change opens by itself. */
    openSingle(): void {
        const multi = this.diff.sections.flatMap((s) =>
            s.options.filter((o) => o.multiline).map((o) => [s.name, o.key])
        )
        if (multi.length === 1) this.open = [multi[0].join('\n')]
    }

    sectionType(name: string): string {
        return name.split(/\s+/)[0]
    }

    sectionRest(name: string): string {
        return name.split(/\s+/).slice(1).join(' ')
    }

    statusLabel(status: ChangeStatus): string {
        return this.$t(status === 'added' ? 'Ss.ConfigHistory.Added' : 'Ss.ConfigHistory.Removed').toString()
    }

    valueText(value: string): string {
        return value === '' ? this.$t('Ss.ConfigHistory.EmptyValue').toString() : value
    }

    /** Colors a value like the editor does: numbers and booleans orange, the rest green. */
    tone(value: string): string {
        return /^(-?\d+(\.\d+)?(e-?\d+)?|true|false)$/i.test(value.trim()) ? 'number' : 'string'
    }

    /** Values from the SAVE_CONFIG block get its tag, also in a section that starts above it. */
    fromSaveConfig(section: SectionChange): boolean {
        return section.saveConfig || (section.options.length > 0 && section.options.every((o) => o.saveConfig))
    }

    /** A bed mesh profile as two rows: its size and how far its points spread. */
    meshRows(section: SectionChange): { key: string; old: string | null; new: string | null }[] {
        if (!section.mesh) return []
        const size = (info: MeshInfo | null) =>
            info && info.xCount !== null && info.yCount !== null
                ? this.$t('Ss.ConfigHistory.MeshSizeValue', { x: info.xCount, y: info.yCount }).toString()
                : null
        const range = (info: MeshInfo | null) =>
            info && info.range !== null
                ? this.$t('Ss.ConfigHistory.MeshRangeValue', { range: info.range.toFixed(3) }).toString()
                : null
        const { old: before, new: after } = section.mesh
        return [
            { key: this.$t('Ss.ConfigHistory.MeshSize').toString(), old: size(before), new: size(after) },
            { key: this.$t('Ss.ConfigHistory.MeshRange').toString(), old: range(before), new: range(after) },
        ].filter((row) => row.old !== null || row.new !== null)
    }

    key(section: string, option: string): string {
        return `${section}\n${option}`
    }

    isOpen(section: string, option: string): boolean {
        return this.open.includes(this.key(section, option))
    }

    toggle(section: string, option: string): void {
        const key = this.key(section, option)
        const i = this.open.indexOf(key)
        if (i === -1) this.open.push(key)
        else this.open.splice(i, 1)
    }

    added(option: OptionChange): number {
        return (option.lines ?? []).filter((l) => l.type === 'add').length
    }

    removed(option: OptionChange): number {
        return (option.lines ?? []).filter((l) => l.type === 'del').length
    }

    changedLines(option: OptionChange): number {
        return this.added(option) + this.removed(option)
    }

    collapsed(option: OptionChange): LineDiffItem[] {
        return collapseUnchanged(option.lines ?? [], 2)
    }
}
</script>

<style scoped>
/* Syntax colors from the editor (src/plugins/codemirror/zeroxTheme.ts) */
.chd {
    --chd-key: #a3a8b8;
    --chd-namespace: #93b8fb;
    --chd-bracket: #3b82f6;
    --chd-string: #a7d39b;
    --chd-number: #f0a56b;
    --chd-comment: #686874;
    --chd-text: #d4d4d8;
    display: grid;
    gap: 10px;
    font: 12.5px/1.6 var(--ss-mono);
}
.chd__section {
    overflow: hidden;
    border-radius: var(--ss-r-md);
    background: var(--ss-canvas);
    box-shadow: inset 0 0 0 1px var(--ss-line-faint);
}
.chd__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 5px 12px;
    background: rgba(59, 130, 246, 0.075);
    box-shadow: inset 2px 0 0 rgba(59, 130, 246, 0.6);
}
.chd__name {
    min-width: 0;
    overflow-wrap: anywhere;
    font-weight: 600;
}
.chd__bracket {
    color: var(--chd-bracket);
    font-weight: 400;
}
.chd__type {
    color: var(--chd-namespace);
}
.chd__rest {
    margin-left: 0.6ch;
    color: var(--ss-text-strong);
}
.chd__tag {
    padding: 0 7px;
    border-radius: var(--ss-r-pill);
    background: var(--ss-ink-2);
    color: var(--ss-text);
    font: 500 10.5px/18px var(--ss-font);
    letter-spacing: 0.02em;
}
.chd__tag--add {
    background: var(--ss-success-soft);
    color: var(--ss-success-text);
}
.chd__tag--del {
    background: var(--ss-danger-soft);
    color: var(--ss-danger-text);
}
.chd__row {
    display: grid;
    grid-template-columns: minmax(120px, 30%) minmax(0, 1fr);
    gap: 4px 14px;
    align-items: baseline;
    width: 100%;
    padding: 4px 12px;
    border: 0;
    border-top: 1px solid var(--ss-line-faint);
    background: none;
    color: var(--chd-text);
    font: inherit;
    text-align: left;
}
.chd__key {
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
    color: var(--chd-key);
    overflow-wrap: anywhere;
}
.chd__values {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 8px;
    min-width: 0;
}
.chd__old,
.chd__new {
    padding: 0 4px;
    border-radius: 4px;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
}
.chd__old {
    color: var(--chd-comment);
    text-decoration: line-through;
    text-decoration-color: var(--ss-danger-text);
}
.chd__new {
    background: var(--ss-success-soft);
    color: var(--chd-string);
    text-decoration: none;
}
.chd__new[data-tone='number'] {
    color: var(--chd-number);
}
.chd__same {
    padding: 0 4px;
    color: var(--chd-text);
}
.chd__arrow {
    color: var(--chd-comment);
}
.chd__row[data-status='added'] .chd__key::before,
.chd__row[data-status='removed'] .chd__key::before {
    width: 1.2ch;
    flex: none;
}
.chd__row[data-status='added'] .chd__key::before {
    content: '+';
    color: var(--ss-success-text);
}
.chd__row[data-status='removed'] .chd__key::before {
    content: '−';
    color: var(--ss-danger-text);
}
.chd__row--toggle {
    cursor: pointer;
    transition: background-color 0.15s ease;
}
@media (hover: hover) {
    .chd__row--toggle:hover {
        background: var(--ss-ink-1);
    }
}
.chd__row--toggle:focus-visible {
    outline: 2px solid var(--ss-accent);
    outline-offset: -2px;
}
.chd__twisty {
    margin-left: -3px;
    color: var(--ss-icon);
    transition: transform var(--ss-d-snappy) var(--ss-e-snappy);
}
.chd__twisty[data-open] {
    transform: rotate(90deg);
}
/* the counts say it; the sentence is for screen readers */
.chd__count-text {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
}
.chd__count {
    position: relative;
    display: flex;
    gap: 8px;
    color: var(--ss-text);
    font-family: var(--ss-mono);
    font-size: 12px;
}
.chd__plus {
    color: var(--ss-success-text);
    font-variant-numeric: tabular-nums;
}
.chd__minus {
    color: var(--ss-danger-text);
    font-variant-numeric: tabular-nums;
}
.chd__lines {
    max-height: 360px;
    overflow: auto;
    padding: 4px 0;
    border-top: 1px solid var(--ss-line-faint);
    background: var(--ss-well);
    font-size: 12px;
    line-height: 1.65;
}
.chd__line {
    display: grid;
    grid-template-columns: 2.4ch minmax(0, 1fr);
    padding: 0 12px 0 6px;
    color: var(--chd-text);
}
.chd__line[data-type='add'] {
    background: var(--ss-success-soft);
}
.chd__line[data-type='del'] {
    background: var(--ss-danger-soft);
}
.chd__line[data-type='add'] .chd__mark {
    color: var(--ss-success-text);
}
.chd__line[data-type='del'] .chd__mark {
    color: var(--ss-danger-text);
}
.chd__line[data-type='skip'] {
    color: var(--chd-comment);
    font-family: var(--ss-font);
    font-style: italic;
}
.chd__mark {
    color: var(--chd-comment);
    text-align: center;
    user-select: none;
}
.chd__text {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}
@media (max-width: 599px) {
    .chd__row {
        grid-template-columns: minmax(0, 40%) minmax(0, 1fr);
        gap: 2px 10px;
        padding: 4px 10px;
    }
}
</style>
