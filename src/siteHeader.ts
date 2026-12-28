import { t, type Locale } from './localization.ts'

type SiteHeaderOptions = {
  activePage: string
  locale: Locale
  hrefFor: (path: string) => string
  assetFor: (path: string) => string
  showNews: boolean
  storeHref: string
  playgroundHref: string
}

export function siteStoreURL(hostname: string, locale: Locale): string {
  const subdomain = /^(cloud-test|store-test)\./.test(hostname) ? 'store-test' : 'store'
  const path = locale === 'ru' ? '/ru/store' : '/store?lang=en'
  return `https://${subdomain}.adaengine.org${path}`
}

export function renderSiteHeader({ activePage, locale, hrefFor, assetFor, showNews, storeHref, playgroundHref }: SiteHeaderOptions): string {
  const navItems = [
    { label: t('Home', locale), href: hrefFor('/'), active: activePage === 'home' },
    { label: t('Studio', locale), href: hrefFor('/studio'), active: activePage === 'studio' },
    { label: t('Pricing', locale), href: hrefFor('/pricing'), active: activePage === 'pricing' },
    ...(showNews ? [{ label: t('News', locale), href: hrefFor('/blog'), active: activePage === 'blog' }] : []),
    { label: t('Demos', locale), href: hrefFor('/demos'), active: activePage === 'demos' },
    { label: t('Learn', locale), href: hrefFor('/learn'), active: activePage === 'learn' },
    { label: t('Socials', locale), href: hrefFor('/community'), active: activePage === 'community', secondary: true },
    { label: t('Store', locale), href: storeHref, active: activePage === 'store', secondary: true },
    { label: 'Playground', href: playgroundHref, active: activePage === 'cloud', secondary: true },
    { label: t('Donate', locale), href: hrefFor('/donate'), active: activePage === 'donate', secondary: true },
  ]
  const isLearnPage = activePage === 'learn'

  return `
    <header class="header${isLearnPage ? ' header-learn' : ''}" lang="${locale}">
      <section class="container content-restriction header-container">
        <a class="header-logo" href="${hrefFor('/')}" aria-label="${t("Ada home", locale)}">
          <picture class="header-logo-picture">
            <source srcset="${assetFor('images/ae_logo~dark.svg')}" media="(prefers-color-scheme: dark)" />
            <img src="${assetFor('images/ae_logo.svg')}" alt="Ada" />
          </picture>
        </a>
        <button class="burger-container" type="button" aria-label="${t("Open menu", locale)}" aria-expanded="false">
          <span id="burger" aria-hidden="true"><span class="bar topBar"></span><span class="bar bottomBar"></span></span>
        </button>
        <nav aria-label="${t("Main navigation", locale)}">
          <ul class="navigation">
            ${navItems.map((item) => `<li class="navigation-item${'secondary' in item && item.secondary ? ' navigation-item-secondary' : ''}"><a class="navigation-item-link${item.active ? ' is-active' : ''}"${item.active ? ' aria-current="page"' : ''} href="${item.href}">${item.label}</a></li>`).join('')}
            <li class="navigation-item download-button"><a class="navigation-item-link" href="${hrefFor('/build')}"${activePage === 'build' ? ' aria-current="page"' : ''}>${t('Build with Ada', locale)}</a></li>
          </ul>
        </nav>
      </section>
    </header>
  `
}

export function setupSiteHeader(header: HTMLElement, locale: Locale) {
  const burger = header.querySelector<HTMLButtonElement>('.burger-container')
  if (!burger || header.dataset.navigationReady === 'true') return
  header.dataset.navigationReady = 'true'
  let menuOpenTimer: number | undefined
  let menuCloseTimer: number | undefined

  const setMenuOpen = (isOpen: boolean) => {
    window.clearTimeout(menuOpenTimer)
    window.clearTimeout(menuCloseTimer)
    header.classList.toggle('menu-opened', isOpen)
    document.body.classList.toggle('menu-opened', isOpen)
    burger.setAttribute('aria-expanded', String(isOpen))
    burger.setAttribute('aria-label', isOpen ? t('Close menu', locale) : t('Open menu', locale))

    if (isOpen) {
      header.classList.remove('menu-closing')
      header.classList.add('menu-opening')
      menuOpenTimer = window.setTimeout(() => {
        header.classList.remove('menu-opening')
      }, 620)
      return
    }

    header.classList.remove('menu-opening')
    header.classList.add('menu-closing')
    menuCloseTimer = window.setTimeout(() => {
      header.classList.remove('menu-closing')
    }, 760)
  }

  burger.addEventListener('click', () => {
    setMenuOpen(!header.classList.contains('menu-opened'))
  })

  header.querySelectorAll('.navigation-item-link').forEach((link) => {
    link.addEventListener('click', () => setMenuOpen(false))
  })
  header.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !header.classList.contains('menu-opened')) return
    setMenuOpen(false)
    burger.focus({ preventScroll: true })
  })
  header.addEventListener('focusout', (event) => {
    if (event.relatedTarget instanceof Node && !header.contains(event.relatedTarget) && header.classList.contains('menu-opened')) {
      setMenuOpen(false)
    }
  })
  window.matchMedia('(max-width: 803px)').addEventListener('change', () => {
    if (header.classList.contains('menu-opened')) setMenuOpen(false)
  })
}
