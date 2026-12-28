import { initialLocale, localizedNavigation, localizedPath, readSavedLocale } from './localization.ts'
import { hrefFor, playgroundURL } from './routing.ts'
import { renderSiteHeader, setupSiteHeader, siteStoreURL } from './siteHeader.ts'

export function mountReleaseHeader(
  mount: HTMLElement,
  { siteBase = '/', siteOrigin, localPlayground = false }: {
    siteBase?: string
    siteOrigin?: string
    localPlayground?: boolean
  } = {},
) {
  const requested = new URLSearchParams(location.search).get('lang')
  const language = requested === 'en' || requested === 'ru' ? requested : readSavedLocale()
  const locale = initialLocale('/', language, navigator.languages)
  const assetFor = (path: string) => {
    const url = hrefFor(path, siteBase)
    return siteOrigin ? new URL(url, siteOrigin).href : url
  }
  const siteHref = (path: string) => assetFor(localizedNavigation(path, locale, locale))
  const playground = new URL(playgroundURL(location.hostname, import.meta.env.VITE_PLAYGROUND_ORIGIN))
  playground.pathname = localizedPath(playground.pathname, locale)
  if (locale === 'en') playground.searchParams.set('lang', locale)

  mount.innerHTML = renderSiteHeader({
    activePage: 'article',
    locale,
    hrefFor: siteHref,
    assetFor,
    showNews: true,
    storeHref: siteStoreURL(location.hostname, locale),
    playgroundHref: localPlayground ? siteHref('/games') : playground.href,
  })
  const header = mount.querySelector<HTMLElement>('.header')
  if (header) setupSiteHeader(header, locale)
  return { locale, siteHref }
}
