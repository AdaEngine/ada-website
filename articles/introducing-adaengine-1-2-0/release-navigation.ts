import { t } from '../../src/localization.ts'
import { mountReleaseHeader } from '../../src/releaseHeader.ts'

const mount = document.querySelector<HTMLElement>('.release-navigation')
if (mount) {
  const { locale, siteHref } = mountReleaseHeader(mount, {
    siteBase: import.meta.env.BASE_URL,
    localPlayground: import.meta.env.DEV,
  })
  for (const translation of document.querySelectorAll<HTMLElement>('[data-note-language]')) {
    translation.hidden = translation.dataset.noteLanguage !== locale
  }
  const download = document.querySelector<HTMLAnchorElement>('.download-cta')
  const label = download?.querySelector('span')
  if (download && label) {
    const { search } = new URL(download.href)
    download.href = siteHref('/download/' + search)
    download.lang = locale
    label.textContent = t('Download 1.2.0', locale)
  }
}
