import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { Compartment, EditorState } from '@codemirror/state'
import type { Extension } from '@codemirror/state'
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  keymap,
  lineNumbers,
  placeholder,
} from '@codemirror/view'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { EditorFont, PageWidth } from '@/lib/settings'
import { livePreview } from './live-preview'

export type EditorSettings = {
  fontSize: number
  lineNumbers: boolean
  editorFont: EditorFont
  spellcheck: boolean
}

export type EditorHandle = {
  wrap: (before: string, after?: string) => void
  prefix: (prefix: string) => void
  insert: (text: string) => void
  scrollToLine: (line: number) => void
  focus: () => void
}

type Props = {
  doc: string
  settings: EditorSettings
  pageWidth: PageWidth
  placeholderLabel: string
  onChange: (next: string) => void
  onOpenWiki?: (title: string) => void
}

const baseTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'transparent',
    color: 'var(--app-ink)',
    fontFamily: 'var(--editor-font)',
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'inherit', lineHeight: '1.8', overflow: 'auto' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--app-ink)' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--app-selection)',
  },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    border: 'none',
    color: 'var(--app-ink-3)',
  },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 0', fontSize: '0.72em' },
  '.cm-placeholder': { color: 'var(--app-ink-3)' },
})

function applyWrap(view: EditorView, before: string, after = before) {
  const { from, to } = view.state.selection.main
  view.dispatch({
    changes: [
      { from, insert: before },
      { from: to, insert: after },
    ],
    selection: { anchor: from + before.length, head: to + before.length },
  })
  view.focus()
}

const MarkdownEditor = forwardRef<EditorHandle, Props>(function MarkdownEditor(
  { doc, settings, pageWidth, placeholderLabel, onChange, onOpenWiki },
  ref,
) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const viewRef = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  const onOpenWikiRef = useRef(onOpenWiki)

  onChangeRef.current = onChange
  onOpenWikiRef.current = onOpenWiki

  const [lineNumbersCompartment] = useState(() => new Compartment())
  const [spellcheckCompartment] = useState(() => new Compartment())
  const docRef = useRef(doc)
  const initialSettings = useRef(settings)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const initial = initialSettings.current

    const extensions: Extension[] = [
      history(),
      drawSelection(),
      highlightActiveLine(),
      lineNumbersCompartment.of(initial.lineNumbers ? lineNumbers() : []),
      spellcheckCompartment.of(
        EditorView.contentAttributes.of({ spellcheck: String(initial.spellcheck) }),
      ),
      markdown({ base: markdownLanguage }),
      EditorView.lineWrapping,
      placeholder(placeholderLabel),
      baseTheme,
      keymap.of([
        ...defaultKeymap,
        ...historyKeymap,
        indentWithTab,
        {
          key: 'Mod-b',
          run: (view) => {
            applyWrap(view, '**')
            return true
          },
        },
        {
          key: 'Mod-i',
          run: (view) => {
            applyWrap(view, '*')
            return true
          },
        },
      ]),
      livePreview((title) => onOpenWikiRef.current?.(title)),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) onChangeRef.current(update.state.doc.toString())
      }),
    ]

    const view = new EditorView({
      state: EditorState.create({ doc: docRef.current, extensions }),
      parent: host,
    })
    viewRef.current = view
    return () => {
      view.destroy()
      viewRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const lineNumbersKey = settings.lineNumbers
  const spellcheckKey = settings.spellcheck

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: lineNumbersCompartment.reconfigure(lineNumbersKey ? lineNumbers() : []),
    })
  }, [lineNumbersKey, lineNumbersCompartment])

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: spellcheckCompartment.reconfigure(
        EditorView.contentAttributes.of({ spellcheck: String(spellcheckKey) }),
      ),
    })
  }, [spellcheckKey, spellcheckCompartment])

  useImperativeHandle(
    ref,
    () => ({
      wrap(before: string, after = before) {
        const view = viewRef.current
        if (view) applyWrap(view, before, after)
      },
      prefix(prefix: string) {
        const view = viewRef.current
        if (!view) return
        const { state } = view
        const { from, to } = state.selection.main
        const first = state.doc.lineAt(from).number
        const last = state.doc.lineAt(to).number
        const lines = []
        for (let number = first; number <= last; number += 1) lines.push(state.doc.line(number))
        const headingMatch = /^(#{1,6}) $/.exec(prefix)
        const allHave = lines.every((line) => line.text.startsWith(prefix))
        const changes: Array<{ from: number; to: number; insert: string }> = []

        if (headingMatch) {
          for (const line of lines) {
            const existing = /^(#{1,6})\s+/.exec(line.text)
            const remove = existing ? existing[0].length : 0
            changes.push({
              from: line.from,
              to: line.from + remove,
              insert: allHave ? '' : prefix,
            })
          }
        } else {
          for (const line of lines) {
            const existing = /^(\s*)([-*+]\s+|\d+\.\s+|\[[ xX]\]\s+|>[ ]?)/.exec(line.text)
            const remove = existing ? existing[0].length : 0
            changes.push({
              from: line.from,
              to: line.from + remove,
              insert: allHave ? '' : prefix,
            })
          }
        }

        view.dispatch({ changes })
        view.focus()
      },
      insert(text: string) {
        const view = viewRef.current
        if (!view) return
        const { from, to } = view.state.selection.main
        view.dispatch({
          changes: { from, to, insert: text },
          selection: { anchor: from + text.length },
        })
        view.focus()
      },
      scrollToLine(line: number) {
        const view = viewRef.current
        if (!view) return
        const number = Math.min(Math.max(1, line), view.state.doc.lines)
        const target = view.state.doc.line(number)
        view.dispatch({
          selection: { anchor: target.from },
          scrollIntoView: true,
        })
        view.focus()
      },
      focus() {
        viewRef.current?.focus()
      },
    }),
    [lineNumbersCompartment],
  )

  const style = {
    '--editor-font-size': `${settings.fontSize}px`,
  } as CSSProperties

  return (
    <div ref={hostRef} className="editor-host h-full"
      data-font={settings.editorFont}
      data-width={pageWidth}
      style={style} />
  )
})

export default MarkdownEditor
