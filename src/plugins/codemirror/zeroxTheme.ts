/**
 * The 0xUI editor look: surfaces, gutter, search panel and tooltips in the
 * design tokens, a syntax palette tuned to the dark UI, and section bands that
 * make the `[section]` headers of a long config easy to scan.
 */
import { EditorView, Decoration, DecorationSet, ViewPlugin, ViewUpdate } from '@codemirror/view'
import { RangeSetBuilder } from '@codemirror/state'
import { HighlightStyle } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

const ink = {
    text: '#d4d4d8',
    faint: '#4b4b55',
    comment: '#686874',
    punct: '#76767f',
    key: '#a3a8b8',
    accent: '#3b82f6',
    accentLight: '#93b8fb',
    strong: '#ededef',
    string: '#a7d39b',
    number: '#f0a56b',
    jinja: '#c4a7e7',
    variable: '#7dd3fc',
}

export const zeroxEditorTheme = EditorView.theme(
    {
        '&': { backgroundColor: 'var(--ss-canvas)', color: ink.text, height: '100%' },
        '&.cm-focused': { outline: 'none' },
        '.cm-scroller': { fontFamily: 'var(--ss-mono)', fontSize: '13px', lineHeight: '1.75' },
        '.cm-content': { padding: '10px 0 48px', caretColor: ink.accent },
        '.cm-line': { padding: '0 18px 0 14px' },
        '.cm-gutters': {
            backgroundColor: 'var(--ss-canvas)',
            color: ink.faint,
            border: 'none',
            paddingLeft: '6px',
        },
        '.cm-lineNumbers .cm-gutterElement': {
            minWidth: '34px',
            padding: '0 8px 0 6px',
            fontVariantNumeric: 'tabular-nums',
        },
        '.cm-foldGutter .cm-gutterElement': { padding: '0 4px', color: ink.faint, transition: 'color 0.15s ease' },
        '.cm-foldGutter .cm-gutterElement:hover': { color: ink.strong },
        '.cm-activeLineGutter': { backgroundColor: 'transparent', color: ink.strong },
        '.cm-activeLine': { backgroundColor: 'rgba(255, 255, 255, 0.035)' },
        '.cm-cursor, .cm-dropCursor': { borderLeft: `2px solid ${ink.accent}` },
        '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
            backgroundColor: 'rgba(59, 130, 246, 0.3) !important',
        },
        '.cm-selectionMatch': { backgroundColor: 'rgba(255, 255, 255, 0.07)' },
        '&.cm-focused .cm-matchingBracket': {
            backgroundColor: 'rgba(59, 130, 246, 0.2)',
            color: ink.strong,
            outline: 'none',
        },
        '.cm-searchMatch': { backgroundColor: 'rgba(240, 165, 107, 0.22)', outline: 'none', borderRadius: '2px' },
        '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: 'rgba(240, 165, 107, 0.45)' },
        '.cm-foldPlaceholder': {
            margin: '0 4px',
            padding: '0 7px',
            border: 'none',
            borderRadius: '4px',
            backgroundColor: 'var(--ss-ink-2)',
            color: ink.key,
        },

        // the find/replace panel in the kit's field and button style
        '.cm-panels': { backgroundColor: 'var(--ss-surface)', color: ink.strong },
        '.cm-panels.cm-panels-bottom': { borderTop: '1px solid var(--ss-line-faint)' },
        '.cm-panel.cm-search': { padding: '10px 40px 10px 14px', fontFamily: 'var(--ss-font)' },
        '.cm-panel.cm-search label': { color: 'var(--ss-text)', fontSize: '12px' },
        '.cm-textfield': {
            margin: '0 6px 0 0',
            padding: '5px 9px',
            border: 'none',
            borderRadius: '6px',
            backgroundColor: 'var(--ss-well)',
            boxShadow: 'inset 0 0 0 1px var(--ss-line)',
            color: ink.strong,
            font: '13px var(--ss-mono)',
        },
        '.cm-textfield:focus': { outline: 'none', boxShadow: `inset 0 0 0 1.5px ${ink.accent}` },
        '.cm-button': {
            margin: '0 6px 0 0',
            padding: '5px 11px',
            border: 'none',
            borderRadius: '6px',
            backgroundColor: 'var(--ss-ink-2)',
            backgroundImage: 'none',
            color: ink.strong,
            font: '500 12.5px var(--ss-font)',
        },
        '.cm-button:hover': { backgroundColor: 'var(--ss-ink-3)' },
        '.cm-panel.cm-search [name=close]': { top: '8px', right: '10px', color: 'var(--ss-icon)', fontSize: '18px' },

        '.cm-tooltip': {
            backgroundColor: 'var(--ss-raised-2)',
            color: ink.strong,
            border: 'none',
            borderRadius: '8px',
            boxShadow: 'var(--ss-shadow-float)',
            overflow: 'hidden',
        },
        '.cm-tooltip-autocomplete > ul': { fontFamily: 'var(--ss-mono)', fontSize: '12.5px' },
        '.cm-tooltip-autocomplete > ul > li': { padding: '3px 10px !important' },
        '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
            backgroundColor: 'var(--ss-accent-soft)',
            color: ink.strong,
        },

        // a band behind each [section] header, and quieter ##### divider lines
        '.cm-zx-section': {
            backgroundColor: 'rgba(59, 130, 246, 0.075)',
            boxShadow: 'inset 2px 0 0 rgba(59, 130, 246, 0.6)',
        },
        '.cm-zx-section.cm-activeLine': { backgroundColor: 'rgba(59, 130, 246, 0.12)' },
        '.cm-zx-rule, .cm-zx-rule span': { color: '#3c3c45 !important' },
    },
    { dark: true }
)

/** Syntax colors for config files, macros (Jinja and G-code), YAML, JSON and CSS. */
export const zeroxHighlightStyle = HighlightStyle.define([
    { tag: [t.lineComment, t.blockComment, t.comment], color: ink.comment, fontStyle: 'italic' },
    { tag: t.squareBracket, color: ink.accent },
    { tag: t.namespace, color: ink.accentLight, fontWeight: '600' },
    { tag: t.className, color: ink.strong, fontWeight: '600' },
    { tag: t.definition(t.propertyName), color: ink.key },
    { tag: [t.string, t.special(t.string)], color: ink.string },
    { tag: [t.number, t.bool, t.atom], color: ink.number },
    { tag: [t.operator, t.punctuation, t.separator], color: ink.punct },
    { tag: [t.bracket, t.brace, t.paren], color: '#8a8a96' },
    { tag: t.tagName, color: ink.jinja },
    { tag: [t.controlKeyword, t.keyword], color: ink.jinja, fontWeight: '600' },
    { tag: [t.propertyName, t.function(t.variableName)], color: ink.variable },
    { tag: t.variableName, color: ink.accentLight, fontWeight: '500' },
    { tag: [t.heading, t.strong], color: ink.strong, fontWeight: '600' },
    { tag: t.emphasis, fontStyle: 'italic' },
    { tag: t.link, color: ink.accentLight, textDecoration: 'underline' },
    { tag: t.invalid, color: '#f87171' },
])

const sectionLine = Decoration.line({ class: 'cm-zx-section' })
const ruleLine = Decoration.line({ class: 'cm-zx-rule' })

function sectionDecorations(view: EditorView): DecorationSet {
    const builder = new RangeSetBuilder<Decoration>()
    for (const { from, to } of view.visibleRanges) {
        for (let pos = from; pos <= to;) {
            const line = view.state.doc.lineAt(pos)
            if (/^\[[^\]]+\]/.test(line.text)) builder.add(line.from, line.from, sectionLine)
            else if (/^#{8,}\s*$/.test(line.text)) builder.add(line.from, line.from, ruleLine)
            pos = line.to + 1
        }
    }
    return builder.finish()
}

/** Section bands for Klipper/Moonraker config files (only the visible lines are scanned). */
export const sectionBands = ViewPlugin.fromClass(
    class {
        decorations: DecorationSet

        constructor(view: EditorView) {
            this.decorations = sectionDecorations(view)
        }

        update(update: ViewUpdate) {
            if (update.docChanged || update.viewportChanged) this.decorations = sectionDecorations(update.view)
        }
    },
    { decorations: (plugin) => plugin.decorations }
)
