import { initialLocale, localizedNavigation, localizedPath, readSavedLocale, t } from '../../src/localization.ts'
import { hrefFor, playgroundURL } from '../../src/routing.ts'
import { renderSiteHeader, setupSiteHeader, siteStoreURL } from '../../src/siteHeader.ts'

const requestedLanguage = new URLSearchParams(location.search).get('lang')
const language = requestedLanguage === 'en' || requestedLanguage === 'ru' ? requestedLanguage : readSavedLocale()
const locale = initialLocale('/', language, navigator.languages)
const base = import.meta.env.BASE_URL
const siteHref = (path: string) => hrefFor(localizedNavigation(path, locale, locale), base)
const playground = new URL(playgroundURL(location.hostname, import.meta.env.VITE_PLAYGROUND_ORIGIN))
playground.pathname = localizedPath(playground.pathname, locale)
if (locale === 'en') playground.searchParams.set('lang', locale)

const mount = document.querySelector('#release-navigation')
if (mount) {
  mount.innerHTML = renderSiteHeader({
    activePage: 'article',
    locale,
    hrefFor: siteHref,
    assetFor: path => hrefFor(path, base),
    showNews: true,
    storeHref: siteStoreURL(location.hostname, locale),
    playgroundHref: import.meta.env.DEV ? siteHref('/games') : playground.href,
  })
  const header = mount.querySelector<HTMLElement>('.header')
  if (header) setupSiteHeader(header, locale)
}

const download = document.querySelector<HTMLAnchorElement>('.download-cta')
const label = download?.querySelector('span')
if (download && label) {
  const { search } = new URL(download.href)
  download.href = siteHref('/download/' + search)
  download.lang = locale
  label.textContent = t('Download 1.2.0', locale)
}
