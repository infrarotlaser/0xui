<template>
    <div ref="view" class="codeview" @mouseup="mouseUp" @keydown="keyPress"></div>
</template>

<script lang="ts">
import { Component, PropSync, Prop, Vue, Watch } from 'vue-property-decorator'
import { EditorView, basicSetup } from 'codemirror'
import { EditorState } from '@codemirror/state'

@Component({})
export default class CodeStream extends Vue {
    @PropSync('currentline') currentLineNumber!: number
    @Prop({ type: String, default: '' }) declare document: string
    @Prop({ type: Boolean, default: false }) declare isSimulating: boolean
    @Prop({ type: Boolean, default: false }) declare shown: boolean

    view: EditorView | undefined = undefined

    private mounted() {
        this.view = new EditorView({
            doc: this.document,
            extensions: [basicSetup, EditorState.readOnly.of(true)],
            parent: this.$refs['view'] as HTMLElement,
        })
    }

    mouseUp() {
        if (this.view) {
            const line = this.view.state.doc.lineAt(this.view.state.selection.ranges[0].from)
            this.$emit('update:currentline', line.to)
            this.view.contentDOM.blur()
            this.$emit('got-focus')
        }
    }

    keyPress() {
        if (this.view) {
            const line = this.view.state.doc.lineAt(this.view.state.selection.ranges[0].from)
            this.$emit('update:currentline', line.to)
            this.$emit('got-focus')
        }
    }

    @Watch('document')
    documentUpdated() {
        if (this.view && this.shown) {
            this.view.dispatch({
                changes: {
                    from: 0,
                    to: this.view.state.doc.length,
                    insert: this.document,
                },
            })
        }
    }

    @Watch('currentLineNumber')
    currentlineUpdated(to: number) {
        if (this.view && this.shown) {
            const line = this.view.state.doc.lineAt(to)
            this.view.dispatch({
                selection: {
                    anchor: line.from,
                    head: line.from,
                },
                scrollIntoView: true,
            })
        }
    }
}
</script>

<style scoped>
.codeview {
    height: 100%;
    overflow: auto;
}
.codeview :deep(.cm-editor) {
    height: 100%;
    background: var(--ss-well);
    color: var(--ss-text-strong);
    font-size: 12px;
}
.codeview :deep(.cm-scroller) {
    font-family: var(--ss-mono);
    line-height: 1.55;
}
.codeview :deep(.cm-gutters) {
    border-right: 1px solid var(--ss-line-faint);
    background: var(--ss-well);
    color: var(--ss-text-faint);
}
.codeview :deep(.cm-activeLine),
.codeview :deep(.cm-activeLineGutter) {
    background-color: var(--ss-accent-soft) !important;
}
.codeview :deep(.cm-cursor) {
    border-left-color: var(--ss-accent);
}
.codeview :deep(.cm-selectionBackground) {
    background: var(--ss-ink-3) !important;
}
.codeview :deep(.cm-focused) {
    outline: none;
}
</style>
