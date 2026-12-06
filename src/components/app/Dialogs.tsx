import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Download, Upload } from 'lucide-react'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { GlassButton } from '@/components/liquid-glass'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { useI18n } from '@/lib/i18n'
import type { AppSettings } from '@/lib/settings'

type RenameProps = {
  open: boolean
  initialTitle: string
  onOpenChange: (open: boolean) => void
  onRename: (title: string) => void
}

export function RenameDialog({ open, initialTitle, onOpenChange, onRename }: RenameProps) {
  const { t } = useI18n()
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
        <GlassDialogTitle>{t('rename.title')}</GlassDialogTitle>
        <GlassDialogDescription>{t('rename.desc')}</GlassDialogDescription>
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-[11.5px] font-medium text-ink-3">
            {t('rename.label')}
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
              className="ln-input"
              placeholder={t('rename.placeholder')}
            />
          </label>
          <GlassDialogFooter>
            <GlassDialogClose variant="quiet">{t('common.cancel')}</GlassDialogClose>
            <GlassDialogClose variant="solid" disabled={!draft.trim()} onClick={commit}>
              {t('rename.action')}
            </GlassDialogClose>
          </GlassDialogFooter>
        </div>
      </GlassDialogContent>
    </GlassDialog>
  )
}

type Section = 'general' | 'appearance' | 'data' | 'about'

type SettingsProps = {
  open: boolean
  settings: AppSettings
  storageKb: number
  onOpenChange: (open: boolean) => void
  onSettingsChange: (patch: Partial<AppSettings>) => void
  onExportBackup: () => void
  onImportClick: () => void
  onRequestClearAll: () => void
}

export function SettingsDialog({
  open,
  settings,
  storageKb,
  onOpenChange,
  onSettingsChange,
  onExportBackup,
  onImportClick,
  onRequestClearAll,
}: SettingsProps) {
  const { t } = useI18n()
  const [section, setSection] = useState<Section>('general')

  const tabs: Array<{ value: Section; label: string }> = [
    { value: 'general', label: t('settings.general') },
    { value: 'appearance', label: t('settings.appearance') },
    { value: 'data', label: t('settings.data') },
    { value: 'about', label: t('settings.about') },
  ]

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent tint={0.94} className="flex min-h-[min(34rem,calc(100dvh_-_2.5rem))] w-[min(58rem,calc(100vw_-_2rem))] flex-col gap-0 overflow-hidden p-0">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div>
            <GlassDialogTitle>{t('settings.title')}</GlassDialogTitle>
            <GlassDialogDescription className="mt-1!">{t('settings.subtitle')}</GlassDialogDescription>
          </div>
          <GlassDialogClose variant="quiet" className="shrink-0">
            {t('common.done')}
          </GlassDialogClose>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-1 sm:grid-cols-[11rem_minmax(0,1fr)]">
          <nav className="grid grid-cols-2 gap-1 border-b border-line p-2 sm:flex sm:flex-col sm:border-r sm:border-b-0">
            {tabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setSection(tab.value)}
                data-active={section === tab.value}
                className="ln-nav-item shrink-0"
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="min-h-0 overflow-y-auto px-6 py-5">
            {section === 'general' ? (
              <div className="max-w-md space-y-0">
                <div className="border-b border-line py-3.5">
                  <GlassSelect
                    label={t('settings.language')}
                    value={settings.language}
                    onValueChange={(value) =>
                      onSettingsChange({ language: value as AppSettings['language'] })
                    }
                    className="w-full"
                    options={[
                      { value: 'system', label: t('settings.languageAuto') },
                      { value: 'zh', label: t('settings.languageZh') },
                      { value: 'en', label: t('settings.languageEn') },
                    ]}
                  />
                </div>
                <div className="border-b border-line py-3.5">
                  <GlassSelect
                    label={t('settings.defaultView')}
                    value={settings.defaultView}
                    onValueChange={(value) =>
                      onSettingsChange({ defaultView: value as AppSettings['defaultView'] })
                    }
                    className="w-full"
                    options={[
                      { value: 'write', label: t('settings.viewWrite') },
                      { value: 'read', label: t('settings.viewRead') },
                    ]}
                  />
                </div>
                <div className="border-b border-line py-3.5">
                  <GlassSelect
                    label={t('settings.sort')}
                    value={settings.sortNotes}
                    onValueChange={(value) =>
                      onSettingsChange({ sortNotes: value as AppSettings['sortNotes'] })
                    }
                    className="w-full"
                    options={[
                      { value: 'updated', label: t('settings.sortUpdated') },
                      { value: 'created', label: t('settings.sortCreated') },
                      { value: 'title', label: t('settings.sortTitle') },
                    ]}
                  />
                </div>
                <div className="settings-switch border-b border-line py-3.5 last:border-0">
                  <Switch
                    label={t('settings.confirmDelete')}
                    labelSide="left"
                    checked={settings.confirmDelete}
                    onChange={(checked) => onSettingsChange({ confirmDelete: checked })}
                  />
                </div>
              </div>
            ) : null}

            {section === 'appearance' ? (
              <div className="max-w-md space-y-0">
                <div className="border-b border-line py-3.5">
                  <GlassSelect
                    label={t('settings.theme')}
                    value={settings.theme}
                    onValueChange={(value) =>
                      onSettingsChange({ theme: value as AppSettings['theme'] })
                    }
                    className="w-full"
                    options={[
                      { value: 'system', label: t('settings.themeAuto') },
                      { value: 'light', label: t('settings.themeLight') },
                      { value: 'dark', label: t('settings.themeDark') },
                    ]}
                  />
                </div>
                <div className="border-b border-line py-4">
                  <RangeSlider
                    label={t('settings.textSize')}
                    value={settings.fontSize}
                    onChange={(value) => onSettingsChange({ fontSize: value })}
                    min={14}
                    max={22}
                    step={1}
                    size="md"
                    startIcon="minus"
                    endIcon="plus"
                  />
                </div>
                <div className="border-b border-line py-3.5">
                  <GlassSelect
                    label={t('settings.editorFont')}
                    value={settings.editorFont}
                    onValueChange={(value) =>
                      onSettingsChange({ editorFont: value as AppSettings['editorFont'] })
                    }
                    className="w-full"
                    options={[
                      { value: 'sans', label: t('settings.fontSans') },
                      { value: 'mono', label: t('settings.fontMono') },
                    ]}
                  />
                </div>
                <div className="border-b border-line py-3.5">
                  <GlassSelect
                    label={t('settings.pageWidth')}
                    value={settings.pageWidth}
                    onValueChange={(value) =>
                      onSettingsChange({ pageWidth: value as AppSettings['pageWidth'] })
                    }
                    className="w-full"
                    options={[
                      { value: 'narrow', label: t('settings.widthNarrow') },
                      { value: 'regular', label: t('settings.widthRegular') },
                      { value: 'wide', label: t('settings.widthWide') },
                    ]}
                  />
                </div>
                <div className="settings-switch border-b border-line py-3.5">
                  <Switch
                    label={t('settings.lineNumbers')}
                    labelSide="left"
                    checked={settings.lineNumbers}
                    onChange={(checked) => onSettingsChange({ lineNumbers: checked })}
                  />
                </div>
                <div className="settings-switch border-b border-line py-3.5 last:border-0">
                  <Switch
                    label={t('settings.spellcheck')}
                    labelSide="left"
                    checked={settings.spellcheck}
                    onChange={(checked) => onSettingsChange({ spellcheck: checked })}
                  />
                </div>
              </div>
            ) : null}

            {section === 'data' ? (
              <div className="max-w-md space-y-0">
                <div className="flex items-center justify-between gap-4 border-b border-line py-3.5">
                  <span className="text-[13px] text-ink-2">{t('settings.storage')}</span>
                  <span className="text-[12px] tabular-nums text-ink-3">
                    {t('settings.storageValue', { size: storageKb })}
                  </span>
                </div>
                <div className="flex flex-col gap-2.5 border-b border-line py-3.5">
                  <GlassButton material="tinted" icon={<Download className="size-[15px]" />} onClick={onExportBackup}>
                    {t('settings.exportBackup')}
                  </GlassButton>
                  <GlassButton material="tinted" icon={<Upload className="size-[15px]" />} onClick={onImportClick}>
                    {t('settings.importMarkdown')}
                  </GlassButton>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-line py-3.5">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[13px] text-ink-2">{t('settings.clearAll')}</span>
                    <span className="text-[11.5px] text-ink-3">{t('settings.clearDesc')}</span>
                  </div>
                  <GlassButton
                    size="sm"
                    className="shrink-0 text-[#c0352b] dark:text-[#ff8b7e]"
                    onClick={onRequestClearAll}
                  >
                    {t('settings.clearAction')}
                  </GlassButton>
                </div>
              </div>
            ) : null}

            {section === 'about' ? (
              <div className="max-w-lg space-y-3 text-[13px] leading-relaxed text-ink-2">
                <p>{t('settings.aboutP1')}</p>
                <p>{t('settings.aboutP2')}</p>
                <p className="text-[11.5px] text-ink-3">{t('about.shortcuts')}</p>
                <p className="text-[11.5px] text-ink-3">
                  {t('about.version', { version: '1.0.0' })}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </GlassDialogContent>
    </GlassDialog>
  )
}

type AboutProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AboutDialog({ open, onOpenChange }: AboutProps) {
  const { t } = useI18n()
  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent>
        <GlassDialogTitle>{t('about.title')}</GlassDialogTitle>
        <GlassDialogDescription>{t('about.desc')}</GlassDialogDescription>
        <div className="space-y-3 text-[12.5px] leading-relaxed text-ink-2">
          <p>{t('about.p1')}</p>
          <p>{t('about.p2')}</p>
          <p className="text-[11px] text-ink-3">{t('about.shortcuts')}</p>
        </div>
        <GlassDialogFooter>
          <GlassDialogClose variant="solid">{t('common.close')}</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}

type ConfirmProps = {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export function ConfirmAlert({ open, title, description, confirmLabel, onOpenChange, onConfirm }: ConfirmProps) {
  const { t } = useI18n()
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
        <GlassDialogTitle>{title}</GlassDialogTitle>
        <GlassDialogDescription>{description}</GlassDialogDescription>
        <GlassDialogFooter>
          <GlassDialogClose value="cancel" variant="quiet">
            {t('common.cancel')}
          </GlassDialogClose>
          <GlassDialogClose value="confirm" variant="destructive">
            {confirmLabel}
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
