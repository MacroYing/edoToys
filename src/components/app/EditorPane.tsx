import type { ReactNode, RefObject } from 'react'
import {
  Bold,
  Code2,
  Download,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Plus,
  Quote,
  Strikethrough,
} from 'lucide-react'
import { GlassActionButton, GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassTabs } from '@/components/liquid-glass'
import type { FormatAction } from '@/components/app/AppHeader'
import type { Note } from '@/lib/store'
import type { EditorHandle, EditorSettings } from '@/editor/MarkdownEditor'
import MarkdownEditor from '@/editor/MarkdownEditor'
import NoteTabs from '@/components/app/NoteTabs'
import ReadingView from '@/components/app/ReadingView'

export type ViewMode = 'write' | 'read'

type Props = {
  note: Note | null
  view: ViewMode
  settings: EditorSettings
  notes: Note[]
  tabs: string[]
  activeId: string | null
  editorRef: RefObject<EditorHandle | null>
  onSelect: (id: string) => void
  onCloseTab: (id: string) => void
  onRenameTab: (note: Note) => void
  onNewNote: () => void
  onChange: (content: string) => void
  onToggleView: (view: ViewMode) => void
  onFormat: (action: FormatAction) => void
  onExport: () => Promise<void>
  onOpenWiki: (title: string) => void
}

const formatting: Array<{ action: FormatAction; label: string; icon: ReactNode }> = [
  { action: 'bold', label: 'Bold', icon: <Bold /> },
  { action: 'italic', label: 'Italic', icon: <Italic /> },
  { action: 'strike', label: 'Strikethrough', icon: <Strikethrough /> },
  { action: 'code', label: 'Inline code', icon: <Code2 /> },
  { action: 'link', label: 'Link', icon: <Link2 /> },
  { action: 'h2', label: 'Heading', icon: <Heading2 /> },
  { action: 'bullet', label: 'Bullet list', icon: <List /> },
  { action: 'ordered', label: 'Numbered list', icon: <ListOrdered /> },
  { action: 'quote', label: 'Quote', icon: <Quote /> },
]

export default function EditorPane({
  note,
  view,
  settings,
  notes,
  tabs,
  activeId,
  editorRef,
  onSelect,
  onCloseTab,
  onRenameTab,
  onNewNote,
  onChange,
  onToggleView,
  onFormat,
  onExport,
  onOpenWiki,
}: Props) {
  if (!note) {
    return (
      <section className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)]">
        <div className="flex min-h-0 flex-col items-center justify-center gap-5 rounded-2xl border border-white/10 bg-[#080a14]/50 px-8 text-center">
          <p className="max-w-sm text-sm leading-relaxed text-white/40">
            This vault lives in your browser. Create a note to start writing — everything is saved
            locally as you type.
          </p>
          <GlassButton
            material="tinted"
            size="lg"
            className="bg-indigo-500 text-white"
            icon={<Plus className="size-[18px]" />}
            onClick={onNewNote}
          >
            New note
          </GlassButton>
        </div>
      </section>
    )
  }

  return (
    <section className="grid min-h-0 min-w-0 grid-rows-[auto_auto_minmax(0,1fr)] gap-2">
      <NoteTabs
        tabs={tabs}
        notes={notes}
        activeId={activeId}
        onSelect={onSelect}
        onClose={onCloseTab}
        onRename={onRenameTab}
        onNewNote={onNewNote}
      />

      <div className="flex h-14 min-w-0 items-center gap-2 px-0.5">
        <GlassTabs
          options={[
            { value: 'write', label: 'Write' },
            { value: 'read', label: 'Read' },
          ]}
          value={view}
          onValueChange={(next) => {
            if (next === 'write' || next === 'read') onToggleView(next)
          }}
          aria-label="Note view"
          size="md"
        />

        <div className="hidden min-w-0 lg:block">
          <GlassButtonGroup aria-label="Formatting" size="md">
            {formatting.map((item) => (
              <GlassButtonGroupItem
                key={item.action}
                reveal={item.label}
                aria-label={item.label}
                disabled={view === 'read'}
                onClick={() => onFormat(item.action)}
              >
                {item.icon}
              </GlassButtonGroupItem>
            ))}
          </GlassButtonGroup>
        </div>

        <div className="flex-1" />

        <GlassActionButton
          material="tinted"
          size="md"
          className="bg-emerald-500 text-white"
          icon={<Download className="size-4" />}
          pendingLabel="Exporting"
          successLabel="Exported"
          resetAfter={2600}
          onAction={onExport}
        >
          Export
        </GlassActionButton>
      </div>

      <div className="relative min-h-0 min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-[#080a14]/50">
        {view === 'write' ? (
          <MarkdownEditor
            key={note.id}
            ref={editorRef}
            doc={note.content}
            settings={settings}
            onChange={onChange}
            onOpenWiki={onOpenWiki}
          />
        ) : (
          <ReadingView content={note.content} onOpenWiki={onOpenWiki} />
        )}
      </div>
    </section>
  )
}
