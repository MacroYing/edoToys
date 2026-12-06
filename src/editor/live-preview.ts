import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import type { Range } from '@codemirror/state'
import { Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view'
import type { DecorationSet, ViewUpdate } from '@codemirror/view'

class TaskWidget extends WidgetType {
  constructor(
    readonly pos: number,
    readonly checked: boolean,
  ) {
    super()
  }

  eq(other: TaskWidget): boolean {
    return other.pos === this.pos && other.checked === this.checked
  }

  toDOM(view: EditorView): HTMLElement {
    const box = document.createElement('span')
    box.className = this.checked ? 'cm-task-box cm-task-checked' : 'cm-task-box'
    box.setAttribute('role', 'checkbox')
    box.setAttribute('aria-checked', String(this.checked))
    box.setAttribute('title', this.checked ? 'Mark as not done' : 'Mark as done')
    box.addEventListener('mousedown', (event) => {
      event.preventDefault()
      event.stopPropagation()
      view.dispatch({
        changes: {
          from: this.pos,
          to: this.pos + 3,
          insert: this.checked ? '[ ]' : '[x]',
        },
      })
    })
    return box
  }

  ignoreEvent(): boolean {
    return false
  }
}

class BulletWidget extends WidgetType {
  toDOM(): HTMLElement {
    const dot = document.createElement('span')
    dot.className = 'cm-md-bullet'
    dot.textContent = '\u2022'
    return dot
  }
}

type Span = { from: number; to: number }

function mergeSpans(spans: Span[]): Span[] {
  const sorted = [...spans].sort((a, b) => a.from - b.from || a.to - b.to)
  const merged: Span[] = []
  for (const span of sorted) {
    const last = merged[merged.length - 1]
    if (last && span.from <= last.to) {
      last.to = Math.max(last.to, span.to)
    } else {
      merged.push({ ...span })
    }
  }
  return merged
}

function selectionTouches(state: EditorState, from: number, to: number): boolean {
  return state.selection.ranges.some((range) => range.from <= to && range.to >= from)
}

function inCode(state: EditorState, pos: number): boolean {
  let node = syntaxTree(state).resolveInner(pos, 1)
  while (node) {
    if (node.name === 'FencedCode' || node.name === 'InlineCode' || node.name === 'CodeBlock') {
      return true
    }
    node = node.parent as typeof node
  }
  return false
}

function appendLineDecoration(
  ranges: Range<Decoration>[],
  state: EditorState,
  lineNumber: number,
  className: string,
) {
  if (lineNumber < 1 || lineNumber > state.doc.lines) return
  ranges.push(Decoration.line({ class: className }).range(state.doc.line(lineNumber).from))
}

function pushMark(ranges: Range<Decoration>[], from: number, to: number, className: string) {
  if (to > from) ranges.push(Decoration.mark({ class: className }).range(from, to))
}

function buildDecorations(view: EditorView, onOpenWiki?: (title: string) => void): DecorationSet {
  const { state } = view
  const ranges: Range<Decoration>[] = []
  const hidden: Span[] = []
  const activeLine = view.hasFocus ? state.doc.lineAt(state.selection.main.head).number : -1
  const doc = state.doc

  const hide = (from: number, to: number) => {
    if (to > from) hidden.push({ from, to })
  }

  const tree = syntaxTree(state)
  tree.iterate({
    from: Math.max(0, view.viewport.from - 300),
    to: Math.min(doc.length, view.viewport.to + 300),
    enter: (ref) => {
      const node = ref.node
      const name = ref.name

      if (/^ATXHeading[1-6]$/.test(name)) {
        appendLineDecoration(ranges, state, doc.lineAt(ref.from).number, `cm-md-h${name.slice(-1)}`)
        return
      }

      if (name === 'SetextHeading1' || name === 'SetextHeading2') {
        const level = name.slice(-1)
        const first = doc.lineAt(ref.from).number
        const last = doc.lineAt(ref.to).number
        for (let line = first; line <= last; line += 1) {
          appendLineDecoration(ranges, state, line, `cm-md-h${level}`)
        }
        return
      }

      if (name === 'HeaderMark') {
        const lineNumber = doc.lineAt(ref.from).number
        if (lineNumber === activeLine) return
        const after = ref.to < doc.length ? doc.sliceString(ref.to, ref.to + 1) : ''
        hide(ref.from, ref.to + (after === ' ' ? 1 : 0))
        return
      }

      if (name === 'QuoteMark') {
        appendLineDecoration(ranges, state, doc.lineAt(ref.from).number, 'cm-md-quote')
        if (doc.lineAt(ref.from).number !== activeLine) {
          const after = ref.to < doc.length ? doc.sliceString(ref.to, ref.to + 1) : ''
          hide(ref.from, ref.to + (after === ' ' ? 1 : 0))
        }
        return
      }

      if (name === 'FencedCode') {
        const first = doc.lineAt(ref.from).number
        const last = doc.lineAt(ref.to).number
        for (let line = first; line <= last; line += 1) {
          const className =
            line === first ? 'cm-md-code-first' : line === last ? 'cm-md-code-last' : 'cm-md-code-line'
          appendLineDecoration(ranges, state, line, className)
        }
        return false
      }

      if (name === 'ListMark') {
        const lineNumber = doc.lineAt(ref.from).number
        if (lineNumber === activeLine) return
        const item = node.parent
        let isTaskItem = false
        let cursor = item?.firstChild
        while (cursor) {
          if (cursor.name === 'Task') {
            isTaskItem = true
            break
          }
          cursor = cursor.nextSibling
        }
        const after = ref.to < doc.length ? doc.sliceString(ref.to, ref.to + 1) : ''
        const to = ref.to + (after === ' ' ? 1 : 0)
        if (item && item.name === 'ListItem' && isTaskItem) {
          hide(ref.from, to)
        } else if (item && item.parent?.name === 'BulletList') {
          ranges.push(Decoration.replace({ widget: new BulletWidget() }).range(ref.from, to))
        }
        return false
      }

      if (name === 'HorizontalRule') {
        const lineNumber = doc.lineAt(ref.from).number
        if (lineNumber === activeLine) return
        appendLineDecoration(ranges, state, lineNumber, 'cm-md-hr-rule')
        hide(doc.line(lineNumber).from, doc.line(lineNumber).to)
        return false
      }

      if (name === 'TaskMarker') {
        appendLineDecoration(ranges, state, doc.lineAt(ref.from).number, 'cm-md-task-line')
        const checked = doc.sliceString(ref.from, ref.to).includes('x')
        if (ref.to - ref.from === 3) {
          ranges.push(
            Decoration.replace({ widget: new TaskWidget(ref.from, checked) }).range(ref.from, ref.to),
          )
        }
        return
      }

      if (name === 'StrongEmphasis' || name === 'Emphasis' || name === 'Strikethrough' || name === 'InlineCode') {
        const className =
          name === 'StrongEmphasis'
            ? 'cm-md-strong'
            : name === 'Emphasis'
              ? 'cm-md-em'
              : name === 'Strikethrough'
                ? 'cm-md-strike'
                : 'cm-md-code'
        const markNames =
          name === 'Strikethrough'
            ? ['StrikethroughMark']
            : name === 'InlineCode'
              ? ['CodeMark']
              : ['EmphasisMark']
        const marks: Array<{ from: number; to: number }> = []
        let child = node.firstChild
        while (child) {
          if (markNames.includes(child.name)) marks.push({ from: child.from, to: child.to })
          child = child.nextSibling
        }
        const innerFrom = marks[0]?.to ?? ref.from
        const innerTo = marks.length > 1 ? marks[marks.length - 1].from : ref.to
        pushMark(ranges, innerFrom, innerTo, className)
        if (!selectionTouches(state, ref.from, ref.to)) {
          for (const mark of marks) hide(mark.from, mark.to)
        }
        return false
      }

      if (name === 'Link') {
        const linkMarks: Array<{ from: number; to: number }> = []
        const syntax: Array<{ from: number; to: number }> = []
        let child = node.firstChild
        while (child) {
          if (child.name === 'LinkMark') linkMarks.push({ from: child.from, to: child.to })
          else if (child.name === 'URL' || child.name === 'LinkTitle') syntax.push({ from: child.from, to: child.to })
          child = child.nextSibling
        }
        if (linkMarks.length >= 2) {
          pushMark(ranges, linkMarks[0].to, linkMarks[1].from, 'cm-md-link')
        }
        if (!selectionTouches(state, ref.from, ref.to)) {
          for (const mark of linkMarks) hide(mark.from, mark.to)
          for (const mark of syntax) hide(mark.from, mark.to)
        }
        return false
      }

      if (name === 'Image') {
        return false
      }

      return undefined
    },
  })

  // Wiki links: [[target]] / [[target|label]] on lines that are not being edited.
  const startLine = doc.lineAt(view.viewport.from).number
  const endLine = doc.lineAt(view.viewport.to).number
  for (let lineNumber = startLine; lineNumber <= endLine; lineNumber += 1) {
    if (lineNumber === activeLine) continue
    const line = doc.line(lineNumber)
    const pattern = /\[\[([^\]|\n]+?)(?:\|([^\]\n]+?))?\]\]/g
    let match: RegExpExecArray | null
    while ((match = pattern.exec(line.text)) !== null) {
      const from = line.from + match.index
      const to = from + match[0].length
      if (inCode(state, from)) continue
      if (selectionTouches(state, from, to)) continue
      const target = match[1].trim()
      const label = (match[2] ?? match[1]).trim()
      const aliasPrefix = match[2] ? match[0].indexOf('|') : -1
      hide(from, from + 2)
      if (aliasPrefix >= 0) hide(from + 2, from + aliasPrefix + 1)
      hide(to - 2, to)
      const labelFrom = aliasPrefix >= 0 ? from + aliasPrefix + 1 : from + 2
      ranges.push(
        Decoration.mark({
          class: 'cm-md-wiki',
          attributes: { 'data-wiki-target': target },
        }).range(labelFrom, to - 2),
      )
      void label
    }
  }

  void onOpenWiki

  for (const span of mergeSpans(hidden)) {
    ranges.push(Decoration.replace({}).range(span.from, span.to))
  }

  return Decoration.set(ranges, true)
}

export function livePreview(onOpenWiki?: (title: string) => void): import('@codemirror/state').Extension {
  return [
    ViewPlugin.fromClass(
      class {
        decorations: DecorationSet

        constructor(view: EditorView) {
          this.decorations = buildDecorations(view, onOpenWiki)
        }

        update(update: ViewUpdate) {
          if (update.docChanged || update.viewportChanged || update.selectionSet || update.focusChanged) {
            this.decorations = buildDecorations(update.view, onOpenWiki)
          }
        }
      },
      { decorations: (value) => value.decorations },
    ),
    EditorView.domEventHandlers({
      mousedown(event) {
        const target = (event.target as HTMLElement | null)?.closest('.cm-md-wiki') as HTMLElement | null
        const title = target?.dataset.wikiTarget
        if (!title || !onOpenWiki) return false
        event.preventDefault()
        onOpenWiki(title)
        return true
      },
    }),
  ]
}
