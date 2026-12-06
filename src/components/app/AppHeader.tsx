import {
  BookOpen,
  Bold,
  Code2,
  Copy,
  Download,
  FilePlus2,
  Heading1,
  Heading2,
  Italic,
  Info,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Menu as MenuIcon,
  MoreHorizontal,
  Pencil,
  Plus,
  Quote,
  Settings2,
  Strikethrough,
  Trash2,
  Upload,
} from 'lucide-react'
import { GlassButton } from '@/components/liquid-glass'
import {
  GlassMenu,
  GlassMenuCheckboxItem,
  GlassMenuContent,
  GlassMenuItem,
  GlassMenuSeparator,
  GlassMenuShortcut,
  GlassMenuSub,
  GlassMenuSubContent,
  GlassMenuSubTrigger,
  GlassMenuTrigger,
} from '@/components/liquid-glass/glass-menu'

export type FormatAction =
  | 'bold'
  | 'italic'
  | 'strike'
  | 'code'
  | 'link'
  | 'h1'
  | 'h2'
  | 'bullet'
  | 'ordered'
  | 'quote'
  | 'task'

type Props = {
  activeTitle: string | null
  view: 'write' | 'read'
  hasNote: boolean
  onOpenSidebar: () => void
  onNewNote: () => void
  onRename: () => void
  onDuplicate: () => void
  onDelete: () => void
  onImportClick: () => void
  onExport: () => void
  onToggleView: () => void
  onOpenSettings: () => void
  onOpenAbout: () => void
  onFormat: (action: FormatAction) => void
}

const formatItems: Array<{ action: FormatAction; label: string; icon: React.ReactNode }> = [
  { action: 'bold', label: 'Bold', icon: <Bold /> },
  { action: 'italic', label: 'Italic', icon: <Italic /> },
  { action: 'strike', label: 'Strikethrough', icon: <Strikethrough /> },
  { action: 'code', label: 'Inline code', icon: <Code2 /> },
  { action: 'link', label: 'Link', icon: <Link2 /> },
  { action: 'h1', label: 'Heading 1', icon: <Heading1 /> },
  { action: 'h2', label: 'Heading 2', icon: <Heading2 /> },
  { action: 'bullet', label: 'Bullet list', icon: <List /> },
  { action: 'ordered', label: 'Numbered list', icon: <ListOrdered /> },
  { action: 'quote', label: 'Quote', icon: <Quote /> },
  { action: 'task', label: 'Task', icon: <ListChecks /> },
]

export default function AppHeader({
  activeTitle,
  view,
  hasNote,
  onOpenSidebar,
  onNewNote,
  onRename,
  onDuplicate,
  onDelete,
  onImportClick,
  onExport,
  onToggleView,
  onOpenSettings,
  onOpenAbout,
  onFormat,
}: Props) {
  return (
    <header className="flex h-16 w-full min-w-0 shrink-0 items-center gap-2 px-3 sm:px-4">
      <GlassButton
        size="lg"
        icon={<MenuIcon className="size-5" />}
        aria-label="Open the note list"
        className="w-12 !px-0 lg:hidden"
        onClick={onOpenSidebar}
      />

      <div className="flex min-w-0 items-center gap-2">
        <span className="brand-mark">L</span>
        <span className="hidden text-[15px] font-semibold tracking-tight text-white/90 sm:block">
          Liquid Notes
        </span>
      </div>

      <div className="hidden min-w-0 flex-1 px-3 md:block">
        <p className="truncate text-sm text-white/40">{activeTitle ?? 'No note open'}</p>
      </div>

      <div className="ml-auto flex items-center gap-2 md:ml-0">
        <GlassButton
          material="tinted"
          size="lg"
          icon={<Plus className="size-4" />}
          className="bg-indigo-500 text-white shadow-[0_14px_34px_-16px_rgba(99,102,241,0.95)] max-sm:w-12 max-sm:!px-0"
          aria-label="New note"
          onClick={onNewNote}
        >
          <span className="hidden sm:inline">New note</span>
        </GlassButton>

        <GlassMenu>
          <GlassMenuTrigger className="w-12 px-0" aria-label="More actions">
            <MoreHorizontal className="size-5" />
          </GlassMenuTrigger>
          <GlassMenuContent align="end" sideOffset={8} className="w-60">
            <GlassMenuItem onSelect={onNewNote}>
              <FilePlus2 />
              New note
              <GlassMenuShortcut>Mod+N</GlassMenuShortcut>
            </GlassMenuItem>
            <GlassMenuItem onSelect={onRename} disabled={!hasNote}>
              <Pencil />
              Rename…
            </GlassMenuItem>
            <GlassMenuItem onSelect={onDuplicate} disabled={!hasNote}>
              <Copy />
              Duplicate
            </GlassMenuItem>
            <GlassMenuItem onSelect={onDelete} disabled={!hasNote} destructive>
              <Trash2 />
              Delete…
            </GlassMenuItem>

            <GlassMenuSeparator />

            <GlassMenuSub>
              <GlassMenuSubTrigger disabled={!hasNote || view === 'read'}>
                <Bold />
                Format
              </GlassMenuSubTrigger>
              <GlassMenuSubContent>
                {formatItems.map((item) => (
                  <GlassMenuItem key={item.action} onSelect={() => onFormat(item.action)}>
                    {item.icon}
                    {item.label}
                  </GlassMenuItem>
                ))}
              </GlassMenuSubContent>
            </GlassMenuSub>

            <GlassMenuCheckboxItem
              value="reading-view"
              checked={view === 'read'}
              onCheckedChange={onToggleView}
              disabled={!hasNote}
            >
              <BookOpen />
              Reading view
              <GlassMenuShortcut>Mod+E</GlassMenuShortcut>
            </GlassMenuCheckboxItem>

            <GlassMenuSeparator />

            <GlassMenuItem onSelect={onImportClick}>
              <Upload />
              Import markdown…
            </GlassMenuItem>
            <GlassMenuItem onSelect={onExport} disabled={!hasNote}>
              <Download />
              Export note
            </GlassMenuItem>

            <GlassMenuSeparator />

            <GlassMenuItem onSelect={onOpenSettings}>
              <Settings2 />
              Reading settings…
            </GlassMenuItem>
            <GlassMenuItem onSelect={onOpenAbout}>
              <Info />
              About Liquid Notes
            </GlassMenuItem>
          </GlassMenuContent>
        </GlassMenu>
      </div>
    </header>
  )
}
