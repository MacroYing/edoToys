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
  Moon,
  MoreHorizontal,
  Pencil,
  Plus,
  Quote,
  Settings2,
  Strikethrough,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react'
import type { ReactNode } from 'react'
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
import { useI18n } from '@/lib/i18n'
import type { ResolvedTheme, ViewMode } from '@/lib/settings'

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

export type FormatItem = { action: FormatAction; label: string; icon: ReactNode }

export function useFormatItems(): FormatItem[] {
  const { t } = useI18n()
  return [
    { action: 'bold', label: t('format.bold'), icon: <Bold /> },
    { action: 'italic', label: t('format.italic'), icon: <Italic /> },
    { action: 'strike', label: t('format.strike'), icon: <Strikethrough /> },
    { action: 'code', label: t('format.code'), icon: <Code2 /> },
    { action: 'link', label: t('format.link'), icon: <Link2 /> },
    { action: 'h1', label: t('format.h1'), icon: <Heading1 /> },
    { action: 'h2', label: t('format.h2'), icon: <Heading2 /> },
    { action: 'bullet', label: t('format.bullet'), icon: <List /> },
    { action: 'ordered', label: t('format.ordered'), icon: <ListOrdered /> },
    { action: 'quote', label: t('format.quote'), icon: <Quote /> },
    { action: 'task', label: t('format.task'), icon: <ListChecks /> },
  ]
}

type Props = {
  activeTitle: string | null
  view: ViewMode
  hasNote: boolean
  theme: ResolvedTheme
  onOpenSidebar: () => void
  onNewNote: () => void
  onRename: () => void
  onDuplicate: () => void
  onDelete: () => void
  onImportClick: () => void
  onExport: () => void
  onToggleView: () => void
  onToggleTheme: () => void
  onOpenSettings: () => void
  onOpenAbout: () => void
  onFormat: (action: FormatAction) => void
}

export default function AppHeader({
  activeTitle,
  view,
  hasNote,
  theme,
  onOpenSidebar,
  onNewNote,
  onRename,
  onDuplicate,
  onDelete,
  onImportClick,
  onExport,
  onToggleView,
  onToggleTheme,
  onOpenSettings,
  onOpenAbout,
  onFormat,
}: Props) {
  const { t } = useI18n()
  const formatItems = useFormatItems()

  return (
    <header className="relative z-20 flex h-14 w-full shrink-0 items-center gap-1.5 border-b border-line px-3 sm:px-5">
      <GlassButton
        size="md"
        icon={<MenuIcon className="size-[18px]" />}
        aria-label={t('header.openList')}
        className="w-10 !px-0 lg:hidden"
        onClick={onOpenSidebar}
      />

      <div className="flex min-w-0 items-center gap-2 sm:ml-1">
        <span className="brand-mark">L</span>
        <span className="hidden text-[15px] font-semibold tracking-[-0.02em] text-ink sm:block">
          {t('app.title')}
        </span>
      </div>

      {activeTitle ? (
        <>
          <span className="mx-1 hidden h-4 w-px shrink-0 bg-line md:block" />
          <span className="hidden max-w-[34vw] min-w-0 truncate text-[13px] text-ink-3 md:block">
            {activeTitle}
          </span>
        </>
      ) : null}

      <div className="ml-auto flex items-center gap-1.5">
        <GlassButton
          size="md"
          icon={theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
          aria-label={theme === 'dark' ? t('header.themeToLight') : t('header.themeToDark')}
          className="w-10 !px-0"
          onClick={onToggleTheme}
        />
        <GlassButton
          size="md"
          icon={<Settings2 className="size-[18px]" />}
          aria-label={t('header.settings')}
          className="w-10 !px-0"
          onClick={onOpenSettings}
        />

        <GlassButton
          material="tinted"
          size="md"
          icon={<Plus className="size-4" />}
          aria-label={t('header.newNote')}
          className="bg-solid text-solid-ink max-sm:w-10 max-sm:!px-0"
          onClick={onNewNote}
        >
          <span className="hidden sm:inline">{t('header.newNote')}</span>
        </GlassButton>

        <GlassMenu>
          <GlassMenuTrigger className="w-10 px-0" aria-label={t('header.more')}>
            <MoreHorizontal className="size-[18px]" />
          </GlassMenuTrigger>
          <GlassMenuContent align="end" sideOffset={8} className="w-60">
            <GlassMenuItem onSelect={onNewNote}>
              <FilePlus2 />
              {t('header.newNote')}
              <GlassMenuShortcut>Mod+N</GlassMenuShortcut>
            </GlassMenuItem>
            <GlassMenuItem onSelect={onRename} disabled={!hasNote}>
              <Pencil />
              {t('menu.rename')}
            </GlassMenuItem>
            <GlassMenuItem onSelect={onDuplicate} disabled={!hasNote}>
              <Copy />
              {t('menu.duplicate')}
            </GlassMenuItem>
            <GlassMenuItem onSelect={onDelete} disabled={!hasNote} destructive>
              <Trash2 />
              {t('menu.delete')}
            </GlassMenuItem>

            <GlassMenuSeparator />

            <GlassMenuSub>
              <GlassMenuSubTrigger disabled={!hasNote}>
                <Bold />
                {t('menu.format')}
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
              {t('menu.readingView')}
              <GlassMenuShortcut>Mod+E</GlassMenuShortcut>
            </GlassMenuCheckboxItem>

            <GlassMenuSeparator />

            <GlassMenuItem onSelect={onImportClick}>
              <Upload />
              {t('menu.import')}
            </GlassMenuItem>
            <GlassMenuItem onSelect={onExport} disabled={!hasNote}>
              <Download />
              {t('export.menu')}
            </GlassMenuItem>

            <GlassMenuSeparator />

            <GlassMenuItem onSelect={onOpenSettings}>
              <Settings2 />
              {t('menu.settings')}
            </GlassMenuItem>
            <GlassMenuItem onSelect={onOpenAbout}>
              <Info />
              {t('menu.about')}
            </GlassMenuItem>
          </GlassMenuContent>
        </GlassMenu>
      </div>
    </header>
  )
}
