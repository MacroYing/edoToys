import { useEffect, useState } from 'react'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import type { EditorSettings } from '@/lib/settings'

type RenameProps = {
  open: boolean
  initialTitle: string
  onOpenChange: (open: boolean) => void
  onRename: (title: string) => void
}

export function RenameDialog({ open, initialTitle, onOpenChange, onRename }: RenameProps) {
  const [draft, setDraft] = useState(initialTitle)

  useEffect(() => {
    if (open) setDraft(initialTitle)
  }, [open, initialTitle])

  function commit() {
    const title = draft.trim()
    if (!title) return
    onRename(title)
  }

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent>
        <GlassDialogTitle>Rename note</GlassDialogTitle>
        <GlassDialogDescription>
          Every wiki link that points at this note follows the new title.
        </GlassDialogDescription>
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-[12px] font-medium text-white/50">
            Title
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              autoFocus
              onFocus={(event) => event.target.select()}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  commit()
                  onOpenChange(false)
                }
              }}
              className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.06] px-3 text-sm text-white outline-none placeholder:text-white/25 focus:border-white/25"
              placeholder="Note title"
            />
          </label>
          <GlassDialogFooter>
            <GlassDialogClose variant="quiet">Cancel</GlassDialogClose>
            <GlassDialogClose variant="solid" disabled={!draft.trim()} onClick={commit}>
              Rename
            </GlassDialogClose>
          </GlassDialogFooter>
        </div>
      </GlassDialogContent>
    </GlassDialog>
  )
}

type SettingsProps = {
  open: boolean
  settings: EditorSettings
  onOpenChange: (open: boolean) => void
  onSettingsChange: (patch: Partial<EditorSettings>) => void
}

export function SettingsDialog({ open, settings, onOpenChange, onSettingsChange }: SettingsProps) {
  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent>
        <GlassDialogTitle>Reading & editing</GlassDialogTitle>
        <GlassDialogDescription>
          Comfort settings for this browser. They are saved with the vault.
        </GlassDialogDescription>
        <div className="flex flex-col gap-5">
          <RangeSlider
            label="Text size"
            value={settings.fontSize}
            onChange={(value) => onSettingsChange({ fontSize: value })}
            min={14}
            max={22}
            step={1}
            size="md"
            startIcon="minus"
            endIcon="plus"
          />
          <Switch
            label="Show line numbers"
            description="A quiet gutter for long notes."
            checked={settings.lineNumbers}
            onChange={(checked) => onSettingsChange({ lineNumbers: checked })}
          />
        </div>
        <GlassDialogFooter>
          <GlassDialogClose variant="solid">Done</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}

type AboutProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AboutDialog({ open, onOpenChange }: AboutProps) {
  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent>
        <GlassDialogTitle>Liquid Notes</GlassDialogTitle>
        <GlassDialogDescription>
          A local-first markdown vault with a liquid glass interface.
        </GlassDialogDescription>
        <div className="space-y-3 text-[13px] leading-relaxed text-white/55">
          <p>
            Notes are stored in this browser's localStorage — nothing leaves the device. Wiki links
            like <span className="note-inline">[[Note title]]</span> connect notes, and backlinks are
            collected for you.
          </p>
          <p>
            The glass controls come from the{' '}
            <a
              className="text-white/80 underline decoration-white/25 underline-offset-2 hover:text-white"
              href="https://liquidglass.onemorethink.dev"
              target="_blank"
              rel="noreferrer"
            >
              Liquid Glass UI
            </a>{' '}
            kit. Editing runs on CodeMirror 6 with a live preview, reading runs on marked.
          </p>
          <p className="text-white/35">
            Shortcuts: Mod+N new note · Mod+E switch view · Mod+B bold · Mod+I italic.
          </p>
        </div>
        <GlassDialogFooter>
          <GlassDialogClose variant="quiet">Close</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}

type DeleteProps = {
  open: boolean
  title: string
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export function DeleteAlert({ open, title, onOpenChange, onConfirm }: DeleteProps) {
  return (
    <GlassDialog
      open={open}
      onOpenChange={(next, details) => {
        onOpenChange(next)
        if (!next && (details as { returnValue?: string } | undefined)?.returnValue === 'confirm') {
          onConfirm()
        }
      }}
      alert
    >
      <GlassDialogContent>
        <GlassDialogTitle>Delete “{title}”?</GlassDialogTitle>
        <GlassDialogDescription>
          The note is removed from this browser. This cannot be undone.
        </GlassDialogDescription>
        <GlassDialogFooter>
          <GlassDialogClose value="cancel" variant="quiet">
            Cancel
          </GlassDialogClose>
          <GlassDialogClose value="confirm" variant="destructive">
            Delete
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
