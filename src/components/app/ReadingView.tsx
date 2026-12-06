import { useMemo } from 'react'
import { toast } from '@/components/liquid-glass/glass-toast'
import { renderMarkdown } from '@/lib/markdown'
import { useI18n } from '@/lib/i18n'
import type { PageWidth } from '@/lib/settings'

type Props = {
  content: string
  pageWidth: PageWidth
  onOpenWiki: (title: string) => void
}

export default function ReadingView({ content, pageWidth, onOpenWiki }: Props) {
  const { t } = useI18n()
  const copyLabel = t('reading.copy')
  const html = useMemo(() => renderMarkdown(content, copyLabel), [content, copyLabel])

  async function handleClick(event: React.MouseEvent<HTMLElement>) {
    const target = event.target as HTMLElement

    const copyButton = target.closest('[data-copy]')
    if (copyButton && copyButton.closest('pre')) {
      const code = copyButton.closest('pre')?.querySelector('code')
      const text = code?.textContent ?? ''
      try {
        await navigator.clipboard.writeText(text)
        toast.success(t('reading.copied'))
      } catch {
        toast.error(t('reading.copyFailed'))
      }
      return
    }

    const wiki = target.closest('[data-note-target]')
    if (wiki) {
      event.preventDefault()
      const title = wiki.getAttribute('data-note-target')
      if (title) onOpenWiki(title)
    }
  }

  return (
    <div className="prose-host h-full overflow-y-auto" data-width={pageWidth} onClick={handleClick}>
      <article
        className="prose-glass mx-auto px-6 py-8 sm:px-10 sm:py-12"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  )
}
