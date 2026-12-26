import { renderLanguageSwitcher, setupLanguageSwitcher } from './languagePicker'
import { getLocale, initialLocale, localizedPath, localeFromPath, locales, readSavedLocale, setLocale, t, withoutLocale } from './localization'
import './style.css'
import './home.css'
import { renderStudioContent } from './studio'
import './theme.css'
import './build.css'
import './commercial.css'
import { renderPricingContent, renderPublicLegalContent } from './commercial'
import { appStoreURL, assetsFor, assetLabel, fallbackDownloadCatalog, fallbackRelease, loadDownloadCatalog, type DownloadCatalog, type DesktopPlatform } from './downloads'
import { languageClass, renderHighlightedCodeLines } from './codeHighlight'
import { articles, getArticleBySlug, type ArticleAuthor, type ArticleHeading } from './content'
import { findDemoBySlug, groupDemosByTag, loadDemoSource, loadDemosManifest, type DemoEntry, type DemosManifest } from './demos'
import { playgroundURL, hrefFor as createHref, normalizeRoutePath, resolveRoute, type StaticPageName } from './routing'
import { absoluteSiteUrl, createArticleSeo, createDemoSeo, createRouteSeo, createStructuredData, localizeSeo, siteName, type SeoMetadata } from './seo'

const app = document.querySelector<HTMLDivElement>('#app') ?? failMissingApp()
const baseUrl = import.meta.env.BASE_URL
const entryPath = normalizeRoutePath(window.location.pathname, baseUrl)
const queryLanguage = new URLSearchParams(window.location.search).get('lang')
const queryLocale = queryLanguage === 'en' || queryLanguage === 'ru' ? queryLanguage : null
const language = initialLocale(entryPath, queryLocale ?? readSavedLocale(), navigator.languages ?? [navigator.language])
setLocale(language)
document.documentElement.lang = language
if (language !== localeFromPath(entryPath)) {
  window.location.replace(`${createHref(localizedPath(entryPath, language), baseUrl)}${window.location.search}${window.location.hash}`)
}

function failMissingApp(): never {
  throw new Error('Root app container #app was not found')
}

type FeatureItem = {
  title: string
  description: string
  details: string
  code?: string
  image?: string
  gif?: string
}

type ShowcaseItem = {
  title: string
  eyebrow: string
  description: string
  action: string
  href: string
  image: string
}

const fallbackArticleImage = 'images/main/tilemap.png'
const blogArticleImages = ['images/main/tilemap.png', 'images/main/space_invaders.jpeg', 'images/main/duck_hunt.png']
const githubRepository = 'AdaEngine/AdaEngine'

const showcaseItems: ShowcaseItem[] = [
  {
    title: 'Ada Editor',
    eyebrow: t('Editor'),
    description: t('A native scene editor and Swift-first workspace for building Ada projects.'),
    action: t('Open Ada Editor'),
    href: 'https://docs.adaengine.org/adaengine/studioguide/',
    image: 'images/main/ada-editor.png',
  },
  {
    title: 'Sloppy Client',
    eyebrow: t('Client'),
    description: t('A focused desktop client for project-oriented AI agent sessions and day-to-day work.'),
    action: t('Open Sloppy Client'),
    href: 'https://github.com/TeamSloppy/Sloppy/tree/main/Apps/Client',
    image: 'images/main/sloppy-client.png',
  },
]

type StaticPageContent = {
  title: string
  lead: string
  sections: Array<{
    title: string
    body: string
    links?: Array<{ label: string; href: string }>
  }>
}

type LearnCard = {
  title: string
  body: string
  href: string
  icon?: 'book' | 'play' | 'layout'
}

type CommunityLink = {
  title: string
  subtitle: string
  href: string
  icon?: string
  iconMarkup?: string
  iconClass?: string
}

type DonationOption = {
  title: string
  subtitle: string
  body: string
  href: string
  action: string
  icon: string
  tone: 'boosty' | 'donation-alerts'
}

const staticPages: Record<StaticPageName, StaticPageContent> = {
  learn: {
    title: t('Learn Ada'),
    lead: t('Master game development in Swift. From your first sprite to advanced Metal rendering techniques.'),
    sections: [
      {
        title: t('Documentation'),
        body: t('Read guides, API notes and examples for the engine core, ECS, renderer, physics and UI systems.'),
        links: [{ label: t('Open documentation'), href: 'https://docs.adaengine.org/' }],
      },
      {
        title: t('Examples'),
        body: t('Explore sample projects such as tilemaps, arcade games and Swift-first game prototypes.'),
        links: [{ label: t('Browse examples'), href: 'https://github.com/AdaEngine/AdaEngine/tree/main/Examples' }],
      },
      {
        title: t('Features'),
        body: t('Return to the home page feature overview for a quick summary of what Ada can do.'),
        links: [{ label: t('View features'), href: `${hrefFor('/')}#features` }],
      },
    ],
  },
  community: {
    title: t('Community'),
    lead: t('Join Ada discussions, follow development and help the project grow together with other Swift developers.'),
    sections: [
      {
        title: t('GitHub Discussions'),
        body: t('Ask questions, share ideas and discuss engine development directly with the community.'),
        links: [{ label: t('Join discussions'), href: 'https://github.com/AdaEngine/AdaEngine/discussions' }],
      },
      {
        title: t('Source Code'),
        body: t('Report issues, contribute fixes and review the current engine implementation on GitHub.'),
        links: [{ label: t('Open repository'), href: 'https://github.com/AdaEngine/AdaEngine' }],
      },
    ],
  },
  donate: {
    title: t('Donate'),
    lead: t('Ada is free and open source forever. Donations help support ongoing development, examples and documentation.'),
    sections: [
      {
        title: t('Support the project'),
        body: t('If Ada is useful to you, consider supporting development through the donation page.'),
        links: [{ label: t('Donate on Boosty'), href: 'https://boosty.to/adaengine' }],
      },
      {
        title: t('Contribute instead'),
        body: t('Code contributions, bug reports, examples and documentation improvements are also a great way to help.'),
        links: [{ label: t('Contribute on GitHub'), href: 'https://github.com/AdaEngine/AdaEngine' }],
      },
    ],
  },
}

const learnSections: Array<{ title: string; cards: LearnCard[] }> = [
  {
    title: t('Getting Started'),
    cards: [
      {
        title: t('Get Started'),
        body: t('Install the engine and create your first window in under 5 minutes.'),
        href: 'https://docs.adaengine.org/tutorials/adaengine',
        icon: 'book',
      },
      {
        title: 'ECS',
        body: t('Understand the Entity-Component-System architecture that powers Ada.'),
        href: 'https://docs.adaengine.org/adaecs/',
        icon: 'play',
      },
      {
        title: t('2D Physics Tutorial'),
        body: t('Add rigid bodies, collision shapes, and handle physics callbacks.'),
        href: 'https://docs.adaengine.org/adaphysics/',
        icon: 'layout',
      },
    ],
  },
  {
    title: t('API Reference & Documentation'),
    cards: [
      {
        title: t('Core Framework'),
        body: t('Math, Collections, and basic Engine systems.'),
        href: 'https://docs.adaengine.org/adaengine/',
      },
      {
        title: t('Rendering Pipeline'),
        body: t('Materials, Shaders, Render Graphs, and Metal integration.'),
        href: 'https://docs.adaengine.org/adarender/',
      },
      {
        title: t('Audio System'),
        body: t('Spatial audio, sound effects, and music streaming.'),
        href: 'https://docs.adaengine.org/adaaudio/',
      },
    ],
  },
]

const communityLinks: CommunityLink[] = [
  {
    title: 'GitHub',
    subtitle: t('Contribute to source code'),
    href: 'https://github.com/AdaEngine/AdaEngine',
    icon: 'images/socials/github.svg',
  },
  {
    title: 'Discord',
    subtitle: t('Live chat & support'),
    href: 'https://discord.gg/JkEPE7nwDu',
    icon: 'images/socials/discord.svg',
  },
  {
    title: 'Reddit',
    subtitle: t('r/AdaEngine discussions'),
    href: 'https://www.reddit.com/r/AdaEngine/',
    icon: 'images/socials/reddit.svg',
  },
  {
    title: 'Telegram',
    subtitle: t('Announcements channel'),
    href: 'https://t.me/adaengine',
    iconClass: 'community-link-icon-telegram',
    iconMarkup:
      '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M42.2 8.7 35.8 39c-.5 2.1-1.8 2.6-3.6 1.6l-9.9-7.3-4.8 4.6c-.5.5-1 .9-2 .9l.7-10.1L34.6 12c.8-.7-.2-1.1-1.2-.4L10.6 25.9.8 22.8c-2.1-.7-2.2-2.1.4-3.1L39.5 4.9c1.8-.7 3.4.4 2.7 3.8Z"/></svg>',
  },
  {
    title: 'X (Twitter)',
    subtitle: t('Follow @ada_engine'),
    href: 'https://x.com/ada_engine',
    iconClass: 'community-link-icon-x',
    iconMarkup:
      '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M28.4 20.6 43.1 4h-3.5L26.9 18.4 16.7 4H5l15.5 21.9L5 43.4h3.5L22 28.1l10.8 15.3h11.7L28.4 20.6Zm-4.8 5.4-1.6-2.2L9.6 6.5H15l10 14 1.6 2.2 13 18.2h-5.4L23.6 26Z"/></svg>',
  },
]

const donationOptions: DonationOption[] = [
  {
    title: 'Boosty',
    subtitle: t('Monthly Sponsorship'),
    body: t('Become a backer on Boosty to get early access to updates, exclusive tutorials, and your name in the engine credits.'),
    href: 'https://boosty.to/adaengine',
    action: t('Support on Boosty'),
    icon: 'images/icons/ic_boosty.svg',
    tone: 'boosty',
  },
  {
    title: 'DonationAlerts',
    subtitle: t('One-time Donation'),
    body: t('Prefer to make a one-time contribution? You can support us via DonationAlerts with various payment methods.'),
    href: 'https://www.donationalerts.com/r/adaengine',
    action: t('Donate via DA'),
    icon: 'images/donation_alerts_logo.svg',
    tone: 'donation-alerts',
  },
]

const features: FeatureItem[] = [
  {
    title: t('Data Driven'),
    description: t('Ada build around custom Entity Component System. Simple to use, fast and cache-friendly for your game architecture.'),
    details:
      t('Ada is built around a custom, data-oriented Entity Component System inspired by modern Swift APIs. Components keep game state small and explicit, while systems operate through typed queries, resources, schedules and macros such as @Component and @System. This makes gameplay code modular, cache-friendly and easier to scale from a tiny prototype to a full scene with input, animation, physics and rendering working together.'),
    code: `@Component\nstruct Player: Entity { }\n\nstruct PlayerSystem: System {\n    func update(context: UpdateSceneContext) { }\n}`,
    gif: 'images/features/data-driven.gif',
  },
  {
    title: t('2D Renderer'),
    description:
      t('Supports real-time 2D rendering for your games and apps. Write custom shaders, materials and render pipelines.'),
    details:
      t('Ada ships with a high-level 2D rendering stack for sprites, text, tilemaps, cameras and custom materials. The demos cover sprite animation, transparency, lighting, text rendering, WGSL experiments and stress scenes, while the renderer still leaves room for lower-level control when you need custom shaders or pipeline work. It is designed for Swift-first game code where drawing a scene should feel direct, but not boxed in.'),
    image: 'images/icons/ic_duck.png',
    gif: 'images/features/2d-renderer.gif',
  },
  {
    title: t('2D Physics'),
    description: t('Ada supports Box2D v3 physics with parallel calculations, lightweight memory usage and fast simulation.'),
    details:
      t('The Physics2D plugin integrates Box2D with Ada entities through components such as PhysicsBody2DComponent and Collision2DComponent. Simulation runs on the fixed-update schedule, then syncs transforms back into the scene so gameplay systems can react through the same ECS flow as the rest of the engine. It includes collision events, debug drawing support and world resources for direct access when a game needs deeper physics control.'),
    image: 'images/icons/ic_box2d.svg',
    gif: 'images/features/2d-physics.gif',
  },
  {
    title: t('Render Graphs'),
    description: t('Construct your own render pipeline using powerful render graphs.'),
    details:
      t('Rendering is organized around RenderGraph resources, nodes, slots, subgraphs and an executor that runs the graph each frame. Core 2D and 3D pipelines are assembled as graphs, and cameras can point at specific render subgraphs for flexible composition. Diagnostics can snapshot nodes, edges, subgraphs and frame records, which makes custom pipelines easier to reason about when you add post-processing, offscreen passes or specialized rendering stages.'),
    image: 'images/icons/ic_render_graph.svg',
    gif: 'images/features/render-graphs.gif',
  },
  {
    title: t('Custom UI Engine'),
    description: t('Create your own UI using a SwiftUI-like approach that fits naturally into Ada scenes.'),
    details:
      t('AdaUI brings a SwiftUI-like declarative layer into Ada with views, result builders, environment values, layout containers, gestures, animation, text fields, scroll views and navigation primitives. UI can live naturally beside game scenes, and the engine includes tooling such as a 3D AdaUI debug view for inspecting live UI trees. The goal is to make editor panels, HUDs and in-game interfaces feel native to the same Swift codebase as your gameplay.'),
    code: `struct MainView: View {\n    @Environment(\\.scene) var scene\n\n    var body: some View {\n        Text("Hello, World!")\n    }\n}`,
    gif: 'images/features/custom-ui.gif',
  },
  {
    title: t('Free and Open Source'),
    description: t('Ada is 100% free for you. Licensed by MIT. Learn, modify or use without royalties or runtime fees.'),
    details:
      t('Ada is MIT licensed and developed in the open, with source, tutorials, generated API documentation, demos and build guides available from the repository. You can study the engine internals, modify them for your project, ship without royalties or runtime fees, and contribute fixes, examples or documentation back to the community. The project is still evolving, so the roadmap is visible where the code actually lives.'),
    image: 'images/icons/ic_opensource.svg',
    gif: 'images/features/open-source.gif',
  },
  {
    title: 'AdaScript',
    description: t('Write gameplay scripts with AdaScript, powered by the Gravity language runtime and integrated with Ada ECS.'),
    details:
      t('AdaScript brings the Gravity scripting runtime into Ada for fast gameplay iteration. Scripts declare their component queries and use capability-scoped access to read or update reflected ECS fields, so scripted systems participate in the same scheduling and access rules as native Swift systems. Keep performance-critical code in Swift and move tuning, behaviours and gameplay logic into reloadable scripts.'),
    gif: 'images/features/adascript.gif',
  },
  {
    title: t('3D Rendering'),
    description: t('Build 3D scenes with cameras, materials, lighting, skyboxes and extensible render pipelines.'),
    details:
      t('Ada’s 3D stack is built around the same render-graph architecture as its core renderer. Compose camera views, materials, meshes, lights, environment settings and skyboxes into a Swift-first scene, then extend the pipeline with your own passes and subgraphs when a project needs custom post-processing or rendering techniques.'),
    gif: 'images/features/3d-rendering.gif',
  },
  {
    title: t('3D Physics'),
    description: t('Simulate rigid bodies, collisions and constraints in 3D with the integrated Box3D physics engine.'),
    details:
      t('Ada includes a Box3D-backed 3D physics path for rigid body simulation, collision queries and joint constraints. It is designed to work alongside Ada entities and transforms, with a dedicated example target for validating 3D physics scenes. Box3D brings a C17 rigid-body simulation core while Ada keeps the scene-facing API in Swift.'),
    gif: 'images/features/3d-physics.gif',
  },
]

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function isSafeAuthorUrl(value: string): boolean {
  return /^https?:\/\//.test(value)
}

function featureDetails(item: FeatureItem): string {
  return item.details
}

function formatDate(date: string): string {
  return new Intl.DateTimeFormat(getLocale() === 'ru' ? 'ru-RU' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(date))
}

function hrefFor(path: string): string {
  if (/^store(?:-test)?\./.test(window.location.hostname) && /^\/cloud(\/|$)/.test(path)) {
    return localizedProductURL(new URL(path, window.location.hostname.startsWith('store-test.') ? 'https://cloud-test.adaengine.org' : 'https://cloud.adaengine.org').href)
  }
  const servicePath = /^\/(cloud|games|legal|store)(?:\/|[?#]|$)/.test(withoutLocale(path))
  const mainSite = (import.meta.env.VITE_MAIN_SITE_URL as string | undefined) ?? (/^(store|cloud)(?:-test)?\./.test(window.location.hostname) ? 'https://adaengine.org' : undefined)
  path = localizedPath(path, getLocale())
  if (mainSite && !servicePath) return localizedProductURL(new URL(path, mainSite).href)
  const href = createHref(path, baseUrl)
  // Carry an explicit choice when browser privacy settings block localStorage.
  if (queryLocale) {
    const url = new URL(href, window.location.origin)
    url.searchParams.set('lang', getLocale())
    return `${url.pathname}${url.search}${url.hash}`
  }
  return href
}

function localizedProductURL(value: string): string {
  const url = new URL(value)
  url.pathname = localizedPath(url.pathname, getLocale())
  if (getLocale() === 'en') url.searchParams.set('lang', 'en')
  return url.href
}

function assetFor(path: string): string {
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  const normalizedPath = path.replace(/^\/+/, '')
  return `${normalizedBase}${normalizedPath}`
}

function upsertMeta(attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)

  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }

  element.content = content
}

function removeMeta(attribute: 'name' | 'property', key: string) {
  document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)?.remove()
}

function applySeo(meta: SeoMetadata) {
  meta = localizeSeo(meta, getLocale())
  const canonicalUrl = absoluteSiteUrl(meta.path)
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')

  if (!canonical) {
    canonical = document.createElement('link')
    canonical.rel = 'canonical'
    document.head.appendChild(canonical)
  }

  document.title = meta.title
  canonical.href = canonicalUrl
  for (const node of document.head.querySelectorAll('link[data-language-alternate]')) node.remove()
  for (const locale of [...locales, 'x-default'] as const) {
    const link = document.createElement('link')
    link.rel = 'alternate'
    link.hreflang = locale
    link.href = absoluteSiteUrl(localizedPath(meta.path, locale === 'x-default' ? 'en' : locale))
    link.dataset.languageAlternate = 'true'
    document.head.appendChild(link)
  }
  upsertMeta('property', 'og:locale', getLocale() === 'ru' ? 'ru_RU' : 'en_US')

  upsertMeta('name', 'description', meta.description)
  upsertMeta('property', 'og:site_name', siteName)
  upsertMeta('property', 'og:title', meta.title)
  upsertMeta('property', 'og:description', meta.description)
  upsertMeta('property', 'og:type', meta.type)
  upsertMeta('property', 'og:url', canonicalUrl)
  upsertMeta('property', 'og:image', meta.image)
  upsertMeta('property', 'og:image:alt', meta.title)
  upsertMeta('name', 'twitter:card', 'summary_large_image')
  upsertMeta('name', 'twitter:title', meta.title)
  upsertMeta('name', 'twitter:description', meta.description)
  upsertMeta('name', 'twitter:image', meta.image)
  upsertMeta('name', 'twitter:image:alt', meta.title)

  if (meta.robots) {
    upsertMeta('name', 'robots', meta.robots)
  } else {
    removeMeta('name', 'robots')
  }

  for (const node of document.head.querySelectorAll('script[data-seo-structured-data]')) {
    node.remove()
  }

  for (const item of createStructuredData(meta)) {
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.dataset.seoStructuredData = 'true'
    script.textContent = JSON.stringify(item)
    document.head.appendChild(script)
  }
}

function formatStarCount(count: number): string {
  if (count < 1000) return String(count)
  if (count < 1_000_000) return `${(count / 1000).toFixed(count < 10_000 ? 1 : 0)}k`
  return `${(count / 1_000_000).toFixed(1)}m`
}

async function setupGitHubStars() {
  const starBadge = document.querySelector<HTMLElement>('[data-github-stars]')
  const starCount = document.querySelector<HTMLElement>('[data-github-stars-value]')
  if (!starCount) return

  try {
    const response = await fetch(`https://api.github.com/repos/${githubRepository}`, {
      headers: { Accept: 'application/vnd.github+json' },
    })
    if (!response.ok) return
    const repository = (await response.json()) as { stargazers_count?: number }
    if (typeof repository.stargazers_count !== 'number') return
    const formattedCount = formatStarCount(repository.stargazers_count)
    starCount.textContent = formattedCount
    starBadge?.setAttribute('aria-label', `${formattedCount} ${t("GitHub stars")}`)
  } catch {
    // Keep the GitHub link usable even if the public API is unavailable.
  }
}

function playgroundHref(): string {
  return import.meta.env.DEV ? hrefFor('/games') : localizedProductURL(playgroundURL(window.location.hostname, import.meta.env.VITE_PLAYGROUND_ORIGIN as string | undefined))
}

function renderHeader(): string {
  const currentRoute = resolveRoute(window.location.pathname, import.meta.env.BASE_URL)
  const isStoreView = /^\/store(\/|$)/.test(withoutLocale(entryPath)) || (/^store(?:-test)?\./.test(window.location.hostname) && withoutLocale(entryPath) === '/')
  const isCloudView = /^\/(cloud|games)(\/|$)/.test(withoutLocale(entryPath)) || (/^cloud(?:-test)?\./.test(window.location.hostname) && withoutLocale(entryPath) === '/')
  const activePage = isStoreView ? 'store' : isCloudView ? 'cloud' : currentRoute.name === 'static-page' ? currentRoute.page : currentRoute.name === 'demo' ? 'demos' : currentRoute.name
  const navItems = [
    { label: t('Home'), href: hrefFor('/'), active: activePage === 'home' },
    { label: t('Studio'), href: hrefFor('/studio'), active: activePage === 'studio' },
    { label: t('Pricing'), href: hrefFor('/pricing'), active: activePage === 'pricing' },
    ...(articles.length ? [{ label: t('News'), href: hrefFor('/blog'), active: activePage === 'blog' }] : []),
    { label: t('Demos'), href: hrefFor('/demos'), active: activePage === 'demos' },
    { label: t('Learn'), href: hrefFor('/learn'), active: activePage === 'learn' },
    { label: t('Socials'), href: hrefFor('/community'), active: activePage === 'community', secondary: true },
    { label: t('Store'), href: isStoreView ? hrefFor('/store') : `https://${/^(cloud-test|store-test)\./.test(window.location.hostname) ? 'store-test' : 'store'}.adaengine.org${getLocale() === 'ru' ? '/ru/store' : '/store?lang=en'}`, active: isStoreView, secondary: true },
    { label: 'Playground', href: playgroundHref(), active: isCloudView, secondary: true },
    { label: t('Donate'), href: hrefFor('/donate'), active: activePage === 'donate', secondary: true },
  ]
  const isLearnPage = activePage === 'learn'

  return `
    <header class="header${isLearnPage ? ' header-learn' : ''}">
      <section class="container content-restriction header-container">
        <a class="header-logo" href="${hrefFor('/')}" aria-label="${t("Ada home")}">
          <picture class="header-logo-picture">
            <source srcset="${assetFor('images/ae_logo~dark.svg')}" media="(prefers-color-scheme: dark)" />
            <img src="${assetFor('images/ae_logo.svg')}" alt="Ada" />
          </picture>
        </a>
        <button class="burger-container" type="button" aria-label="${t("Open menu")}" aria-expanded="false">
          <span id="burger" aria-hidden="true"><span class="bar topBar"></span><span class="bar bottomBar"></span></span>
        </button>
        <nav aria-label="${t("Main navigation")}">
          <ul class="navigation">
            ${navItems.map((item) => `<li class="navigation-item${'secondary' in item && item.secondary ? ' navigation-item-secondary' : ''}"><a class="navigation-item-link${item.active ? ' is-active' : ''}"${item.active ? ' aria-current="page"' : ''} href="${item.href}">${item.label}</a></li>`).join('')}
            <li class="navigation-item download-button"><a class="navigation-item-link" href="${hrefFor('/build')}"${activePage === 'build' ? ' aria-current="page"' : ''}>${t('Build with Ada')}</a></li>
          </ul>
        </nav>
      </section>
    </header>
  `
}

function renderHero(): string {
  return `
    <section class="home-introduction" aria-labelledby="home-title">
      <div class="home-section-rail"><span>${t("01 / Introduction")}</span><span>${t("Open source. Endless possibilities.")}</span></div>
      <div class="hero-section">
      <div class="hero-copy">
        <p class="hero-eyebrow"><span class="home-status-dot" aria-hidden="true"></span> ${t("A game engine for Swift developers")}</p>
        <h1 class="ae-header-title" id="home-title">${t("Your ideas.")}<br />${t("Built in")} <span>Swift.</span></h1>
        <p class="hero-subtitle">${t("An open-source engine for the worlds you want to create. Build 2D and 3D games with modern Swift and tools that feel right at home.")}</p>
        <div class="hero-actions">
          <a class="header-buttons" href="${hrefFor('/build')}">${t('Build with Ada')}</a>
          <a class="header-buttons-github" href="https://github.com/${githubRepository}" aria-label="${t("Ada on GitHub")}">
            <span class="github-button-label">
              <svg class="github-button-icon" viewBox="0 0 438.549 438.549" aria-hidden="true" focusable="false"><path d="M409.132 114.573c-19.608-33.596-46.205-60.194-79.798-79.8C295.736 15.166 259.057 5.365 219.27 5.365c-39.78 0-76.47 9.804-110.062 29.408-33.596 19.605-60.192 46.204-79.8 79.8C9.803 148.168 0 184.853 0 224.63c0 47.78 13.94 90.745 41.827 128.906 27.884 38.164 63.906 64.572 108.063 79.227 5.14.954 8.945.283 11.42-1.996 2.474-2.282 3.71-5.14 3.71-8.562 0-.57-.05-5.708-.144-15.417-.098-9.71-.144-18.18-.144-25.406l-6.567 1.136c-4.187.767-9.47 1.092-15.846 1-6.375-.09-12.992-.757-19.843-2-6.854-1.23-13.23-4.085-19.13-8.558-5.898-4.473-10.085-10.328-12.56-17.556l-2.855-6.57c-1.903-4.374-4.9-9.233-8.992-14.56-4.093-5.33-8.232-8.944-12.42-10.847l-1.998-1.43c-1.332-.952-2.568-2.1-3.71-3.43-1.143-1.33-1.998-2.663-2.57-3.997-.57-1.335-.097-2.43 1.428-3.29 1.525-.858 4.28-1.275 8.28-1.275l5.708.853c3.807.763 8.516 3.042 14.133 6.85 5.615 3.807 10.23 8.755 13.847 14.843 4.38 7.807 9.657 13.755 15.846 17.848 6.184 4.093 12.42 6.136 18.7 6.136 6.28 0 11.703-.476 16.273-1.423 4.565-.95 8.848-2.382 12.847-4.284 1.713-12.758 6.377-22.56 13.988-29.41-10.847-1.14-20.6-2.857-29.263-5.14-8.658-2.286-17.605-5.996-26.835-11.14-9.235-5.137-16.896-11.516-22.985-19.126-6.09-7.614-11.088-17.61-14.987-29.98-3.9-12.373-5.852-26.647-5.852-42.825 0-23.035 7.52-42.637 22.557-58.817-7.044-17.318-6.38-36.732 1.997-58.24 5.52-1.715 13.706-.428 24.554 3.853 10.85 4.284 18.794 7.953 23.84 10.995 5.046 3.04 9.09 5.618 12.135 7.708 17.706-4.947 35.977-7.42 54.82-7.42s37.116 2.473 54.822 7.42l10.85-6.85c7.418-4.57 16.18-8.757 26.26-12.564 10.09-3.806 17.803-4.854 23.135-3.14 8.562 21.51 9.325 40.923 2.28 58.24 15.035 16.18 22.558 35.788 22.558 58.818 0 16.178-1.958 30.497-5.853 42.966-3.9 12.47-8.94 22.457-15.125 29.98-6.19 7.52-13.9 13.85-23.13 18.985-9.233 5.14-18.183 8.85-26.84 11.135-8.663 2.286-18.416 4.004-29.264 5.146 9.894 8.563 14.842 22.078 14.842 40.54v60.237c0 3.422 1.19 6.28 3.572 8.562 2.38 2.278 6.136 2.95 11.276 1.994 44.163-14.653 80.185-41.062 108.068-79.226 27.88-38.16 41.826-81.126 41.826-128.906-.01-39.77-9.818-76.454-29.414-110.05z"/></svg>
              GitHub
            </span>
            <span class="github-stars" data-github-stars aria-label="${t("Loading GitHub stars")}">
              <svg class="github-star-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m12 2.6 2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.5l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.6z"/></svg>
              <span data-github-stars-value>...</span>
            </span>
          </a>
          <a class="home-docs-action" href="https://docs.adaengine.org/">${t("Read the docs")} <span aria-hidden="true">↗</span></a>
        </div>
        <div class="home-platforms" aria-label="${t("Available platforms")}"><span>macOS</span><span>iOS</span><span>Windows</span><span>Linux</span><span>Web</span></div>
      </div>
      <figure class="home-editor-preview">
        <div class="home-preview-bar"><span>Ada Editor</span><span>${t("Built to make things")} <span aria-hidden="true">↗</span></span></div>
        <div class="home-editor-image"><img src="${assetFor('images/studio/desktop.png')}" alt="${t("Ada Editor showing a Swift project and source code")}" fetchpriority="high" /></div>
        <figcaption><span>${t("Native tools. Your creative space.")}</span><span>Swift / 2D / 3D</span></figcaption>
      </figure>
      </div>
    </section>
  `
}

function renderShowcaseGallery(): string {
  return `
    <section class="showcase-gallery safe-area-insets" aria-labelledby="showcase-gallery-title">
      <h2 class="showcase-gallery-title" id="showcase-gallery-title">${t("Showcase")}</h2>
      <div class="showcase-carousel" aria-roledescription="carousel" aria-label="${t("Project screenshots")}">
        ${showcaseItems
          .map(
            (item, index) => `
              <article class="showcase-slide${index === 0 ? ' is-active' : ''}" aria-label="${escapeHtml(item.title)}" aria-hidden="${index === 0 ? 'false' : 'true'}">
                <div class="showcase-slide-copy">
                  <div class="showcase-carousel-dots" aria-label="${t("Choose project")}">
                    ${showcaseItems.map((dotItem, dotIndex) => `<button class="showcase-carousel-dot${dotIndex === index ? ' is-active' : ''}" type="button" data-showcase-index="${dotIndex}" aria-label="Show ${escapeHtml(dotItem.title)}" aria-current="${dotIndex === index ? 'true' : 'false'}"></button>`).join('')}
                  </div>
                  <span class="showcase-slide-kicker">${escapeHtml(item.eyebrow)}</span>
                  <h3>${escapeHtml(item.title)}</h3>
                  <p>${escapeHtml(item.description)}</p>
                  <a class="showcase-slide-action" href="${item.href}" target="_blank" rel="noreferrer" tabindex="${index === 0 ? '0' : '-1'}">${escapeHtml(item.action)}</a>
                </div>
                <div class="showcase-slide-media">
                  <img src="${assetFor(item.image)}" alt="${escapeHtml(item.title)} screenshot" loading="lazy" />
                </div>
              </article>
            `,
          )
          .join('')}
      </div>
    </section>
  `
}

function renderTagList(tags: string[] = []): string {
  if (!tags.length) return ''

  return `<ul class="tags">${tags.map((tag) => `<li>${t(tag)}</li>`).join('')}</ul>`
}

function renderLatestNews(): string {
  if (!articles.length) return ''

  return `
    <section id="latest-news" class="latest-news home-section" aria-labelledby="home-news-title">
      <div class="home-section-rail"><span>${t("03 / From the team")}</span><a href="${hrefFor('/blog')}">${t("All news")} <span aria-hidden="true">↗</span></a></div>
      <div class="home-section-intro"><h2 id="home-news-title">${t("The latest from Ada.")}</h2><p>${t("Updates, ideas and things we’re building.")}</p></div>
      <div class="home-articles-grid">
        ${articles.slice(0, 4).map((article) => `
          <article class="home-article-preview">
            <a href="${hrefFor(`/articles/${article.slug}`)}">
              <div class="home-news-image"><img src="${assetFor(article.image ?? fallbackArticleImage)}" alt="${escapeHtml(article.title)}" loading="lazy" decoding="async" /></div>
              <div class="home-news-copy">
                <div class="home-news-meta"><span>${formatDate(article.date)}</span><span>${escapeHtml(article.author.name)}</span></div>
                <h3>${escapeHtml(article.title)} <span aria-hidden="true">↗</span></h3>
                <p>${escapeHtml(article.description)}</p>
                ${renderTagList(article.tags)}
              </div>
            </a>
          </article>
        `).join('')}
      </div>
    </section>
  `
}

function renderBlogTag(tags: string[] = []): string {
  const tag = tags[0] ?? t('News')
  const tone = ['release', 'tutorial', 'engineering', 'markdown', 'frontmatter', 'vite'].find((value) =>
    tag.toLowerCase().includes(value),
  )

  return `<span class="blog-entry-tag blog-entry-tag-${tone ?? 'default'}">${escapeHtml(t(tag))}</span>`
}

function blogArticleImageFor(article: { image?: string }, index: number): string {
  return article.image ?? blogArticleImages[index % blogArticleImages.length] ?? fallbackArticleImage
}

function renderBlogPage() {
  app.innerHTML = `
    ${renderHeader()}
    <main class="page-shell blog-page-shell">
      <section class="container content-restriction blog-page">
        <header class="blog-page-hero">
          <p class="page-eyebrow">${t("01 / Engine news")}</p>
          <h1>${t("Engine News")}</h1>
          <p>${t("Updates, release notes, and engineering deep dives from the Ada team.")}</p>
        </header>
        ${
          articles.length
            ? `<div class="blog-timeline">
                ${articles
                  .map(
                    (article, index) => `
                      <article class="blog-entry">
                        <aside class="blog-entry-meta" aria-label="${t("Article metadata")}">
                          <time datetime="${article.date}">${formatDate(article.date)}</time>
                          ${renderBlogTag(article.tags)}
                        </aside>
                        <a class="blog-entry-card" href="${hrefFor(`/articles/${article.slug}`)}">
                          <img class="blog-entry-cover" src="${assetFor(blogArticleImageFor(article, index))}" alt="" loading="lazy" />
                          <span class="blog-entry-cover-overlay" aria-hidden="true"></span>
                          <span class="blog-entry-content">
                            <h2>${escapeHtml(article.title)}</h2>
                            <p>${escapeHtml(article.description)}</p>
                            <span class="blog-entry-action">${t("Read full article →")}</span>
                          </span>
                        </a>
                      </article>
                    `,
                  )
                  .join('')}
              </div>`
            : `<div class="blog-empty">
                <h2>${t("No articles yet")}</h2>
                <p>${t("Fresh Ada updates will appear here soon.")}</p>
              </div>`
        }
      </section>
    </main>
    ${renderFooter()}
  `
}

function renderDemosPage(manifest: DemosManifest) {
  const groups = groupDemosByTag(manifest.demos)
  const categoryLinks = groups
    .map(
      (group) => `
        <a class="article-toc-link demo-category-link" href="#demo-group-${escapeHtml(group.tag)}" data-demo-category-link="demo-group-${escapeHtml(group.tag)}">
          <span>${escapeHtml(group.title)}</span>
          <small>${group.demos.length}</small>
        </a>
      `,
    )
    .join('')

  app.innerHTML = `
    ${renderHeader()}
    <main class="page-shell demos-page-shell">
      <section class="container content-restriction demos-page">
        <header class="demos-hero">
          <p class="eyebrow">${t("Games and Swift examples")}</p>
          <h1>${t("Ada Demos")}</h1>
          <p>${t("Play Ada demos in your browser, download games for Windows and explore the Swift source code.")}</p>
        </header>
        ${
          groups.length
            ? `<div class="demos-browse-layout">
                <aside class="demo-category-nav" aria-label="${t("Demo categories")}">
                  <div class="article-toc-panel demo-category-panel">
                    <p class="article-toc-title">${t("Categories")}</p>
                    <nav class="article-toc-list demo-category-list">${categoryLinks}</nav>
                  </div>
                </aside>
                <div class="demo-groups">
                  ${groups
                    .map(
                      (group) => `
                        <section class="demo-group" aria-labelledby="demo-group-${escapeHtml(group.tag)}">
                          <div class="demo-group-heading">
                            <h2 id="demo-group-${escapeHtml(group.tag)}">${escapeHtml(group.title)}</h2>
                            <span>${group.demos.length} ${getLocale() === 'ru' ? 'демо' : group.demos.length === 1 ? 'demo' : 'demos'}</span>
                          </div>
                          <div class="demo-card-grid">
                            ${group.demos.map(renderDemoCard).join('')}
                          </div>
                        </section>
                      `,
                    )
                    .join('')}
                </div>
              </div>`
            : `<div class="demo-empty">
                <h2>${t("No demos published yet")}</h2>
                <p>${t("The website will show demos after the Ada export workflow publishes the first manifest.")}</p>
              </div>`
        }
      </section>
    </main>
    ${renderFooter()}
  `
}

function downloadSize(bytes: number): string {
  return `${Math.ceil(bytes / 1048576)} ${getLocale() === 'ru' ? 'МБ' : 'MB'}`
}

function renderDemoCard(demo: DemoEntry): string {
  const download = demo.download
  const canPlay = demo.hasBuild && demo.embed
  const meta = download
    ? `${canPlay ? 'WebGPU · ' : ''}${download.platform} · ZIP · ${downloadSize(download.bytes)}`
    : demo.sourcePath
  const action = download ? (canPlay ? t('Play in browser') : t('View game')) : t('Open demo')
  return `
    <a class="demo-card" href="${hrefFor(`/demos/${demo.slug}`)}">
      <span class="demo-card-tag">${escapeHtml(demo.tagTitle)}</span>
      <h3>${escapeHtml(demo.title)}</h3>
      <p>${escapeHtml(demo.description)}</p>
      <span class="demo-card-meta">${escapeHtml(meta)}</span>
      ${download || canPlay ? `<span class="demo-card-action">${action}</span>` : `<span class="demo-card-action demo-card-action-muted">${t("Source only")}</span>`}
    </a>
  `
}

function renderDemoPlayer(demo: DemoEntry): string {
  if (!demo.hasBuild || !demo.embed) {
    if (demo.download) return ''
    return `<section class="demo-player demo-player-empty">
      <h2>${t('Build artifact is not available')}</h2>
      <p>${t('This demo is listed in the manifest, but the WebAssembly export was not published.')}</p>
    </section>`
  }

  const { browser } = demo
  const src = assetFor(demo.embed) + (browser ? `?lang=${getLocale()}` : '')
  const permissions = browser
    ? 'autoplay; fullscreen'
    : 'fullscreen; gamepad; keyboard-map; clipboard-read; clipboard-write; webgpu' + (demo.product === 'WebXRRoom' ? '; xr-spatial-tracking' : '')

  return `
    <section class="demo-player" aria-label="${escapeHtml(demo.title)} (${t('Embedded demo')})">
      ${browser ? `<div class="demo-game-guide" id="demo-game-guide">
        <p>${escapeHtml(t(browser.requirements))}</p>
        <ul aria-label="${t('Controls')}">
          ${browser.controls.map(({ key, action }) => `<li><kbd>${escapeHtml(key)}</kbd> ${escapeHtml(t(action))}</li>`).join('')}
        </ul>
      </div>` : ''}
      <button class="demo-player-fullscreen" type="button" aria-label="${t('Open demo fullscreen')}" title="${t('Open fullscreen')}" data-demo-fullscreen>
        <svg class="demo-player-fullscreen-enter-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <svg class="demo-player-fullscreen-exit-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
      <iframe title="${escapeHtml(demo.title)}" src="${escapeHtml(src)}" allow="${permissions}"${browser ? ' aria-describedby="demo-game-guide"' : ' allowfullscreen webkitallowfullscreen'}></iframe>
    </section>
  `
}

function renderGameDownload(download: NonNullable<DemoEntry['download']>, repositoryUrl: string, hasPlayer: boolean) {
  const first = download.screenshots[0]
  return `
    <section class="demo-release" aria-label="${t('Game download')}">
      <figure class="demo-gallery">
        <a href="${assetFor(first.src)}" target="_blank" rel="noreferrer" data-demo-image>
          <img width="1728" height="972" src="${assetFor(first.src)}" alt="${escapeHtml(t(first.alt))}" ${hasPlayer ? 'loading="lazy"' : 'fetchpriority="high"'} />
        </a>
        <figcaption>${download.screenshots.map((shot, index) => `
          <button type="button" aria-pressed="${index === 0}" data-demo-shot="${index}">${escapeHtml(t(shot.label))}</button>
        `).join('')}</figcaption>
      </figure>
      <div class="demo-install">
        <a class="demo-download-link" href="${escapeHtml(download.url)}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>
          ${t('Download for')} ${escapeHtml(download.platform)}
        </a>
        <p class="demo-file-size">ZIP · ${downloadSize(download.bytes)}</p>
        <p>${escapeHtml(t(download.requirements))}</p>
        <p>${escapeHtml(t(download.install))}</p>
        <h2>${t('Controls')}</h2>
        <p>${escapeHtml(t(download.controls))}</p>
        <a class="demo-source-link" target="_blank" rel="noreferrer" href="${escapeHtml(repositoryUrl)}/${escapeHtml(download.projectPath)}">${t('Full project on GitHub')} ↗</a>
      </div>
    </section>
  `
}

function setupGameScreenshots(download: NonNullable<DemoEntry['download']>) {
  const link = document.querySelector<HTMLAnchorElement>('[data-demo-image]')
  const image = link?.querySelector('img')
  if (!link || !image) return
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-demo-shot]')
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    const shot = download.screenshots[index]
    link.href = image.src = assetFor(shot.src)
    image.alt = t(shot.alt)
    buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)))
  }))
}

async function renderDemoPage(slug: string) {
  const manifest = await loadDemosManifest()
  const demo = findDemoBySlug(manifest, slug)

  if (!demo) {
    renderNotFound(t('Demo not found'), t('Check the address or return to the demos page.'))
    return
  }

  applySeo(createDemoSeo(demo, getLocale()))

  const source = await loadDemoSource(demo)
  const repository = demo.sourceRepository ?? manifest.repository
  const repositoryRef = demo.sourceRef ?? manifest.commit ?? 'main'
  const sourceUrl = `https://github.com/${repository}/blob/${repositoryRef}/${demo.sourcePath}`
  const hasPlayer = demo.hasBuild && Boolean(demo.embed)

  app.innerHTML = `
    ${renderHeader()}
    <main class="page-shell demo-detail-shell">
      <article class="container content-restriction demo-detail-page${hasPlayer && demo.browser ? ' demo-browser-game' : ''}">
        <header class="demo-detail-hero">
          <a class="article-back-link" href="${hrefFor('/demos')}">${t("Back to Demos")}</a>
          <span class="demo-card-tag">${escapeHtml(demo.tagTitle)}</span>
          <h1>${escapeHtml(demo.title)}</h1>
          <p>${escapeHtml(demo.description)}</p>
          ${demo.download ? '' : `<a class="demo-source-link" href="${sourceUrl}" target="_blank" rel="noreferrer">${escapeHtml(demo.sourcePath)}</a>`}
        </header>
        ${renderDemoPlayer(demo)}
        ${demo.download ? renderGameDownload(demo.download, `https://github.com/${repository}/tree/${repositoryRef}`, hasPlayer) : ''}
        <section class="demo-source-section" aria-labelledby="demo-source-title">
          <div class="demo-source-heading">
            <h2 id="demo-source-title">${t("Source")}</h2>
            <a class="demo-source-github-link" href="${sourceUrl}" target="_blank" rel="noreferrer">
              <svg class="demo-source-github-icon" viewBox="0 0 438.549 438.549" aria-hidden="true" focusable="false"><path d="M409.132 114.573c-19.608-33.596-46.205-60.194-79.798-79.8C295.736 15.166 259.057 5.365 219.27 5.365c-39.78 0-76.47 9.804-110.062 29.408-33.596 19.605-60.192 46.204-79.8 79.8C9.803 148.168 0 184.853 0 224.63c0 47.78 13.94 90.745 41.827 128.906 27.884 38.164 63.906 64.572 108.063 79.227 5.14.954 8.945.283 11.42-1.996 2.474-2.282 3.71-5.14 3.71-8.562 0-.57-.05-5.708-.144-15.417-.098-9.71-.144-18.18-.144-25.406l-6.567 1.136c-4.187.767-9.47 1.092-15.846 1-6.375-.09-12.992-.757-19.843-2-6.854-1.23-13.23-4.085-19.13-8.558-5.898-4.473-10.085-10.328-12.56-17.556l-2.855-6.57c-1.903-4.374-4.9-9.233-8.992-14.56-4.093-5.33-8.232-8.944-12.42-10.847l-1.998-1.43c-1.332-.952-2.568-2.1-3.71-3.43-1.143-1.33-1.998-2.663-2.57-3.997-.57-1.335-.097-2.43 1.428-3.29 1.525-.858 4.28-1.275 8.28-1.275l5.708.853c3.807.763 8.516 3.042 14.133 6.85 5.615 3.807 10.23 8.755 13.847 14.843 4.38 7.807 9.657 13.755 15.846 17.848 6.184 4.093 12.42 6.136 18.7 6.136 6.28 0 11.703-.476 16.273-1.423 4.565-.95 8.848-2.382 12.847-4.284 1.713-12.758 6.377-22.56 13.988-29.41-10.847-1.14-20.6-2.857-29.263-5.14-8.658-2.286-17.605-5.996-26.835-11.14-9.235-5.137-16.896-11.516-22.985-19.126-6.09-7.614-11.088-17.61-14.987-29.98-3.9-12.373-5.852-26.647-5.852-42.825 0-23.035 7.52-42.637 22.557-58.817-7.044-17.318-6.38-36.732 1.997-58.24 5.52-1.715 13.706-.428 24.554 3.853 10.85 4.284 18.794 7.953 23.84 10.995 5.046 3.04 9.09 5.618 12.135 7.708 17.706-4.947 35.977-7.42 54.82-7.42s37.116 2.473 54.822 7.42l10.85-6.85c7.418-4.57 16.18-8.757 26.26-12.564 10.09-3.806 17.803-4.854 23.135-3.14 8.562 21.51 9.325 40.923 2.28 58.24 15.035 16.18 22.558 35.788 22.558 58.818 0 16.178-1.958 30.497-5.853 42.966-3.9 12.47-8.94 22.457-15.125 29.98-6.19 7.52-13.9 13.85-23.13 18.985-9.233 5.14-18.183 8.85-26.84 11.135-8.663 2.286-18.416 4.004-29.264 5.146 9.894 8.563 14.842 22.078 14.842 40.54v60.237c0 3.422 1.19 6.28 3.572 8.562 2.38 2.278 6.136 2.95 11.276 1.994 44.163-14.653 80.185-41.062 108.068-79.226 27.88-38.16 41.826-81.126 41.826-128.906-.01-39.77-9.818-76.454-29.414-110.05z"/></svg>
              <span>${t("Open on GitHub")}</span>
              <svg class="demo-source-external-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </a>
          </div>
          <figure class="article-code-block demo-source-code">
            <figcaption>
              <span>${escapeHtml(demo.sourcePath)}</span>
              <span>Swift</span>
            </figcaption>
            <pre class="code-with-line-numbers"><code class="${languageClass('swift')}">${renderHighlightedCodeLines(source, 'swift')}</code></pre>
          </figure>
        </section>
      </article>
    </main>
    ${renderFooter()}
  `
  if (demo.download) setupGameScreenshots(demo.download)
}

function renderFeatures(): string {
  const orderedFeatures = [...features.slice(-3), ...features.slice(0, -3)]

  return `
    <section id="features" class="features-container home-section" aria-labelledby="home-features-title">
      <div class="home-section-rail"><span>${t("02 / Capabilities")}</span><span>${t("A complete creative toolkit")}</span></div>
      <div class="home-section-intro"><h2 id="home-features-title">${t("Small details.")}<br />${t("Big possibilities.")}</h2><p>${t("Everything you need to bring a world to life, built around the way you write Swift.")}</p></div>
      <div class="features-grid">
        ${orderedFeatures
          .map(
            (item, index) => `
              <button class="engine-info-item-container feature-card feature-card-${index + 1}" type="button" data-feature-index="${features.indexOf(item)}" data-feature-position="${index + 1}" aria-haspopup="dialog">
                ${renderFeatureContent(item)}
                <div class="engine-info-item-text">
                  <span class="feature-number">${String(index + 1).padStart(2, '0')} / ${t("Engine")}</span>
                  <h3>${item.title}</h3>
                  <p>${item.description}</p>
                </div>
                <span class="feature-card-action">${t("Explore feature")} <span aria-hidden="true">↗</span></span>
              </button>
            `,
          )
          .join('')}
      </div>
    </section>
  `
}

function renderFeatureContent(item: FeatureItem): string {
  const gifPath = item.gif ? assetFor(item.gif) : ''

  return `
    <div class="engine-info-item-content feature-media-slot" data-feature-preview>
      ${gifPath ? `<img class="feature-media-gif" src="${gifPath}" alt="" loading="lazy" decoding="async" />` : ''}
      <span class="feature-media-loader" aria-label="${t("Loading animated feature preview")}">
        <span class="feature-media-spinner" aria-hidden="true"></span>
        <span>${t("Loading preview")}</span>
      </span>
    </div>
  `
}

function renderFeatureModal(): string {
  return `
    <div class="feature-modal" role="dialog" aria-modal="true" aria-labelledby="feature-modal-title" hidden>
      <div class="feature-modal-backdrop" data-modal-close></div>
      <section class="feature-modal-panel">
        <button class="feature-modal-close" type="button" aria-label="${t("Close feature details")}" title="${t("Close")}" data-modal-close>
          <span class="feature-modal-close-label">${t("Close")}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
        </button>
        <div class="feature-modal-layout">
          <div class="feature-modal-visual" id="feature-modal-visual"></div>
          <div class="feature-modal-copy">
            <p class="eyebrow" id="feature-modal-kicker">${t("Feature")}</p>
            <h2 id="feature-modal-title"></h2>
            <p id="feature-modal-description"></p>
          </div>
        </div>
      </section>
    </div>
  `
}

function renderFooterSocialLinks(): string {
  const githubIcon =
    '<svg viewBox="0 0 438.549 438.549" aria-hidden="true" focusable="false"><path d="M409.132 114.573c-19.608-33.596-46.205-60.194-79.798-79.8C295.736 15.166 259.057 5.365 219.27 5.365c-39.78 0-76.47 9.804-110.062 29.408-33.596 19.605-60.192 46.204-79.8 79.8C9.803 148.168 0 184.853 0 224.63c0 47.78 13.94 90.745 41.827 128.906 27.884 38.164 63.906 64.572 108.063 79.227 5.14.954 8.945.283 11.42-1.996 2.474-2.282 3.71-5.14 3.71-8.562 0-.57-.05-5.708-.144-15.417-.098-9.71-.144-18.18-.144-25.406l-6.567 1.136c-4.187.767-9.47 1.092-15.846 1-6.375-.09-12.992-.757-19.843-2-6.854-1.23-13.23-4.085-19.13-8.558-5.898-4.473-10.085-10.328-12.56-17.556l-2.855-6.57c-1.903-4.374-4.9-9.233-8.992-14.56-4.093-5.33-8.232-8.944-12.42-10.847l-1.998-1.43c-1.332-.952-2.568-2.1-3.71-3.43-1.143-1.33-1.998-2.663-2.57-3.997-.57-1.335-.097-2.43 1.428-3.29 1.525-.858 4.28-1.275 8.28-1.275l5.708.853c3.807.763 8.516 3.042 14.133 6.85 5.615 3.807 10.23 8.755 13.847 14.843 4.38 7.807 9.657 13.755 15.846 17.848 6.184 4.093 12.42 6.136 18.7 6.136 6.28 0 11.703-.476 16.273-1.423 4.565-.95 8.848-2.382 12.847-4.284 1.713-12.758 6.377-22.56 13.988-29.41-10.847-1.14-20.6-2.857-29.263-5.14-8.658-2.286-17.605-5.996-26.835-11.14-9.235-5.137-16.896-11.516-22.985-19.126-6.09-7.614-11.088-17.61-14.987-29.98-3.9-12.373-5.852-26.647-5.852-42.825 0-23.035 7.52-42.637 22.557-58.817-7.044-17.318-6.38-36.732 1.997-58.24 5.52-1.715 13.706-.428 24.554 3.853 10.85 4.284 18.794 7.953 23.84 10.995 5.046 3.04 9.09 5.618 12.135 7.708 17.706-4.947 35.977-7.42 54.82-7.42s37.116 2.473 54.822 7.42l10.85-6.85c7.418-4.57 16.18-8.757 26.26-12.564 10.09-3.806 17.803-4.854 23.135-3.14 8.562 21.51 9.325 40.923 2.28 58.24 15.035 16.18 22.558 35.788 22.558 58.818 0 16.178-1.958 30.497-5.853 42.966-3.9 12.47-8.94 22.457-15.125 29.98-6.19 7.52-13.9 13.85-23.13 18.985-9.233 5.14-18.183 8.85-26.84 11.135-8.663 2.286-18.416 4.004-29.264 5.146 9.894 8.563 14.842 22.078 14.842 40.54v60.237c0 3.422 1.19 6.28 3.572 8.562 2.38 2.278 6.136 2.95 11.276 1.994 44.163-14.653 80.185-41.062 108.068-79.226 27.88-38.16 41.826-81.126 41.826-128.906-.01-39.77-9.818-76.454-29.414-110.05z"/></svg>'
  const discordIcon =
    '<svg viewBox="0 0 127.14 96.36" aria-hidden="true" focusable="false"><path d="M107.7 8.07A105.15 105.15 0 0 0 81.47 0a72.06 72.06 0 0 0-3.36 6.83A97.68 97.68 0 0 0 49 6.83 72.37 72.37 0 0 0 45.64 0a105.89 105.89 0 0 0-26.25 8.09C2.79 32.65-1.71 56.6.54 80.21a105.73 105.73 0 0 0 32.17 16.15 77.7 77.7 0 0 0 6.89-11.11 68.42 68.42 0 0 1-10.85-5.18c.91-.66 1.8-1.34 2.66-2a75.57 75.57 0 0 0 64.32 0c.87.71 1.76 1.39 2.66 2a68.68 68.68 0 0 1-10.87 5.19 77 77 0 0 0 6.89 11.1 105.25 105.25 0 0 0 32.19-16.14c2.64-27.38-4.51-51.11-18.9-72.15ZM42.45 65.69C36.18 65.69 31 60 31 53s5-12.74 11.43-12.74S54 46 53.89 53s-5.05 12.69-11.44 12.69Zm42.24 0C78.41 65.69 73.25 60 73.25 53s5-12.74 11.44-12.74S96.23 46 96.12 53s-5.04 12.69-11.43 12.69Z"/></svg>'
  const twitterIcon =
    '<svg viewBox="0 0 512 512" aria-hidden="true" focusable="false"><path d="M459.37 151.716c.325 4.548.325 9.097.325 13.645 0 138.72-105.583 298.558-298.558 298.558-59.452 0-114.68-17.219-161.137-47.106 8.447.974 16.568 1.299 25.34 1.299 49.055 0 94.213-16.568 130.274-44.832-46.132-.975-84.792-31.188-98.112-72.772 6.498.974 12.995 1.624 19.818 1.624 9.421 0 18.843-1.3 27.614-3.573-48.081-9.747-84.143-51.98-84.143-102.985v-1.299c13.969 7.797 30.214 12.67 47.431 13.319-28.264-18.843-46.781-51.005-46.781-87.391 0-19.492 5.197-37.36 14.294-52.954 51.655 63.675 129.3 105.258 216.365 109.807-1.624-7.797-2.599-15.918-2.599-24.04 0-57.828 46.782-104.934 104.934-104.934 30.213 0 57.502 12.67 76.67 33.137 23.715-4.548 46.456-13.32 66.599-25.34-7.798 24.366-24.366 44.833-46.132 57.827 21.117-2.273 41.584-8.122 60.426-16.243-14.292 20.791-32.161 39.308-52.628 54.253z"/></svg>'
  const telegramIcon =
    '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path d="M42.2 8.7 35.8 39c-.5 2.1-1.8 2.6-3.6 1.6l-9.9-7.3-4.8 4.6c-.5.5-1 .9-2 .9l.7-10.1L34.6 12c.8-.7-.2-1.1-1.2-.4L10.6 25.9.8 22.8c-2.1-.7-2.2-2.1.4-3.1L39.5 4.9c1.8-.7 3.4.4 2.7 3.8Z"/></svg>'

  return `
    <nav class="footer-social-links" aria-label="${t("Social links")}">
      <a class="footer-social-link" href="https://github.com/AdaEngine/AdaEngine" target="_blank" rel="noreferrer" aria-label="${t("Ada on GitHub")}">${githubIcon}</a>
      <a class="footer-social-link" href="https://discord.gg/JkEPE7nwDu" target="_blank" rel="noreferrer" aria-label="${t("Ada on Discord")}">${discordIcon}</a>
      <a class="footer-social-link" href="https://x.com/ada_engine" target="_blank" rel="noreferrer" aria-label="${t("Ada on Twitter")}">${twitterIcon}</a>
      <a class="footer-social-link" href="https://t.me/adaengine" target="_blank" rel="noreferrer" aria-label="${t("Ada on Telegram")}">${telegramIcon}</a>
    </nav>
  `
}

function renderFooter(): string {
  return `
    <footer class="footer">
      <div class="footer-dot-field" aria-hidden="true"></div>
      <div class="footer-container">
        <div class="footer-columns">
          <section>
            <h3>Ada</h3>
            <a href="${hrefFor('/studio')}">${t("Studio")}</a>
            <a href="${hrefFor('/download')}">${t("Download")}</a>
            <a href="${hrefFor('/pricing')}">${t("Pricing")}</a>
            <a href="https://github.com/AdaEngine/AdaEngine">${t("Source code")}<span class="footer-external-mark" aria-hidden="true">↗</span></a>
          </section>
          <section>
            <h3>${t("Project")}</h3>
            ${articles.length ? `<a href="${hrefFor('/blog')}">${t("Blog")}</a>` : ''}
            <a href="${hrefFor('/learn')}">${t("Learn")}</a>
            <a href="${hrefFor('/community')}">${t("Community")}</a>
          </section>
          <section>
            <h3>${t("Information")}</h3>
            <a href="${hrefFor('/donate')}">${t("Donate")}</a>
            <a href="https://github.com/AdaEngine/AdaEngine/blob/main/LICENSE">${t("License")}<span class="footer-external-mark" aria-hidden="true">↗</span></a>
            <a href="${hrefFor('/legal/offer')}">${t("Public offer")}</a>
            <a href="${hrefFor('/legal/privacy')}">${t("Privacy Policy")}</a>
            <a href="${hrefFor('/legal/details')}">${t("Business details")}</a>
          </section>
        </div>
        <div class="footer-bottom">
          <p>${t("© 2021-2026 Vladislav Prusakov and contributors. All rights reserved.")}</p>
          ${renderFooterSocialLinks()}
          ${renderLanguageSwitcher()}
        </div>
        <div class="footer-blueprint-mark" aria-hidden="true">Ada</div>
      </div>
    </footer>
  `
}

function renderLearnIcon(icon?: LearnCard['icon']): string {
  if (!icon) return ''

  const paths = {
    book: '<path d="M7 5.5h8.5a2.5 2.5 0 0 1 2.5 2.5v11H9.5A2.5 2.5 0 0 0 7 21.5V5.5Z"/><path d="M7 5.5A2.5 2.5 0 0 1 9.5 3H18v16"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="m10.5 8.5 5 3.5-5 3.5v-7Z"/>',
    layout: '<rect x="4" y="5" width="16" height="14" rx="1.5"/><path d="M9 5v14"/><path d="M4 10h16"/>',
  }

  return `
    <span class="learn-card-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        ${paths[icon]}
      </svg>
    </span>
  `
}

function renderLearnPage() {
  const page = staticPages.learn

  app.innerHTML = `
    ${renderHeader()}
    <main class="page-shell learn-page-shell">
      <section class="container content-restriction learn-page">
        <header class="learn-hero">
          <p class="page-eyebrow">${t("01 / Learn Ada")}</p>
          <h1>${page.title}</h1>
          <p>${page.lead}</p>
        </header>
        ${learnSections
          .map((section) => {
            const sectionId = `learn-section-${learnSections.indexOf(section)}`

            return `
              <section class="learn-section" aria-labelledby="${sectionId}">
                <h2 id="${sectionId}">${section.title}</h2>
                <div class="learn-grid">
                  ${section.cards
                    .map(
                      (card) => `
                        <a class="learn-card" href="${card.href}">
                          ${renderLearnIcon(card.icon)}
                          <h3>${card.title}</h3>
                          <p>${card.body}</p>
                        </a>
                      `,
                    )
                    .join('')}
                </div>
              </section>
            `
          })
          .join('')}
      </section>
    </main>
    ${renderFooter()}
  `
}

function renderStaticPage(pageName: StaticPageName) {
  if (pageName === 'learn') {
    renderLearnPage()
    return
  }

  if (pageName === 'community') {
    renderCommunityPage()
    return
  }

  if (pageName === 'donate') {
    renderDonationPage()
    return
  }
}

function renderDonationPage() {
  app.innerHTML = `
    ${renderHeader()}
    <main class="page-shell donation-page-shell">
      <section class="container content-restriction donation-page">
        <header class="donation-hero">
          <p class="page-eyebrow">${t("01 / Support the project")}</p>
          <h1>${t("Support Ada")}</h1>
          <p>${t("Ada is an independent open-source project. Your support helps us dedicate more time to development and tooling.")}</p>
        </header>
        <div class="donation-options" aria-label="${t("Donation options")}">
          ${donationOptions
            .map(
              (option) => `
                <article class="donation-card donation-card-${option.tone}">
                  <span class="donation-card-logo" aria-hidden="true">
                    <img src="${assetFor(option.icon)}" alt="" loading="lazy" />
                  </span>
                  <div class="donation-card-brand">${option.title}</div>
                  <h2>${option.subtitle}</h2>
                  <p>${option.body}</p>
                  <a class="donation-card-action" href="${option.href}" target="_blank" rel="noreferrer">${option.action}</a>
                </article>
              `,
            )
            .join('')}
        </div>
        <section class="donation-contribute" aria-labelledby="donation-contribute-title">
          <h2 id="donation-contribute-title">${t("Code Contributions")}</h2>
          <p>
            ${t("Can't support financially? Code contributions are equally valuable! Check out our")}
            <a href="https://github.com/AdaEngine/AdaEngine/issues?q=is%3Aissue%20state%3Aopen%20label%3A%22good%20first%20issue%22" target="_blank" rel="noreferrer">${t("good first issues")}</a>
            ${t("on GitHub to get started.")}
          </p>
        </section>
      </section>
    </main>
    ${renderFooter()}
  `
}

function renderCommunityPage() {
  app.innerHTML = `
    ${renderHeader()}
    <main class="page-shell community-page-shell">
      <section class="container content-restriction community-page">
        <header class="community-hero">
          <p class="page-eyebrow">${t("01 / Made together")}</p>
          <h1>${t("Join the Community")}</h1>
          <p>${t("Connect with other developers, share your projects, and contribute to the engine.")}</p>
        </header>
        <div class="community-link-grid" aria-label="${t("Ada community links")}">
          ${communityLinks
            .map(
              (link) => `
                <a class="community-link-card" href="${link.href}" target="_blank" rel="noreferrer">
                  <span class="community-link-icon ${link.iconClass ?? ''}">
                    ${
                      link.iconMarkup ??
                      `<img src="${assetFor(link.icon ?? '')}" alt="" width="42" height="42" loading="lazy" />`
                    }
                  </span>
                  <span class="community-link-copy">
                    <strong>${link.title}</strong>
                    <span>${link.subtitle}</span>
                  </span>
                </a>
              `,
            )
            .join('')}
        </div>
      </section>
    </main>
    ${renderFooter()}
  `
}

function renderHomePage() {
  // Keep the showcase implementation ready for a later re-enable.
  const showShowcase = false
  const discord = communityLinks.find((link) => link.title === 'Discord')!

  app.innerHTML = `
    <div class="home-page">
      ${renderHeader()}
      <main class="page-shell home-main">
        <div class="container content-restriction">
          ${renderHero()}
          ${showShowcase ? renderShowcaseGallery() : ''}
          ${renderFeatures()}
          ${renderLatestNews()}
          <section class="home-community" aria-labelledby="home-community-title">
            <div class="home-section-rail"><span>${t("04 / Made together")}</span><span>${t("Independent. Open. Community-built.")}</span></div>
            <div class="home-community-content"><div><h2 id="home-community-title">${t("Make something")}<br />${t("of your own.")}</h2><p>${t("Share your work, ask a question, or help shape what comes next.")}</p></div><a class="home-community-action" href="${discord.href}">${t("Join the community")} <span aria-hidden="true">↗</span></a></div>
          </section>
        </div>
      </main>
      ${renderFooter()}
    </div>
    ${renderFeatureModal()}
  `
}

function renderArticlePage(slug: string) {
  const article = getArticleBySlug(slug)

  if (!article) {
    renderNotFound(t('Article not found'), t('Check the address or return to the blog.'))
    return
  }

  applySeo(createArticleSeo(article, getLocale()))

  app.innerHTML = `
    ${renderHeader()}
    <main class="page-shell article-page-shell">
      <div class="container article-reading-layout">
        <article class="safe-area-insets article-page">
          <header class="article-hero">
            <a class="article-back-link" href="${hrefFor('/blog')}">${t("Back to News")}</a>
            ${renderBlogTag(article.tags)}
            <h1 lang="en">${article.title}</h1>
            <div class="article_info">
              ${renderArticleAuthor(article.author)}
              <span aria-hidden="true">•</span>
              <time datetime="${article.date}">${formatDate(article.date)}</time>
              <span aria-hidden="true">•</span>
              <span>${article.readingTime} ${getLocale() === 'ru' ? 'мин чтения' : 'min read'}</span>
            </div>
            <p class="article-item-description">${article.description}</p>
          </header>
          ${getLocale() === 'ru' ? `<p class="article-language-note">${t('This article is currently available in English.')}</p>` : ''}
          <div class="article-content" lang="en">${article.html}</div>
        </article>
        ${renderArticleReaderNavigation(article.toc)}
      </div>
    </main>
    ${renderArticleImageLightbox()}
    ${renderFooter()}
  `
}

function renderArticleImageLightbox(): string {
  return `
    <div class="article-image-lightbox" role="dialog" aria-modal="true" aria-label="${t("Fullscreen article image")}" hidden data-article-lightbox>
      <button class="article-image-lightbox-backdrop" type="button" aria-label="${t("Close fullscreen image")}" data-article-lightbox-close></button>
      <figure class="article-image-lightbox-frame">
        <button class="article-image-lightbox-close demo-player-fullscreen" type="button" aria-label="${t("Close fullscreen image")}" title="${t("Close")}" data-article-lightbox-close>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
          </svg>
        </button>
        <img src="" alt="" data-article-lightbox-preview />
        <figcaption data-article-lightbox-caption hidden></figcaption>
      </figure>
    </div>
  `
}

function renderArticleAuthor(author: ArticleAuthor): string {
  const label = `${getLocale() === 'ru' ? 'Автор:' : 'By'} ${author.name}`
  const avatar = author.avatar
    ? `<img class="article-author-avatar" src="${escapeHtml(authorAvatarAssetFor(author.avatar))}" alt="${escapeHtml(`${t("Avatar")}: ${author.name}`)}" loading="lazy" />`
    : ''
  const content = `
    ${avatar}
    <span class="article-author-label">${escapeHtml(label)}</span>
  `

  if (!author.url || !isSafeAuthorUrl(author.url)) {
    return `<span class="article-author">${content}</span>`
  }

  return `
    <a class="article-author article-author-link" href="${escapeHtml(author.url)}" target="_blank" rel="author noreferrer">
      ${content}
      <svg class="article-author-arrow" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="M5 3.5h7.5V11M12.25 3.75 4 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </a>
  `
}

function authorAvatarAssetFor(path: string): string {
  if (/^(https?:|data:|blob:|\/)/.test(path) || path.startsWith('images/')) {
    return assetFor(path)
  }

  return assetFor(`images/${path}`)
}

function renderArticleTocLinks(toc: ArticleHeading[], context: 'desktop' | 'mobile'): string {
  return toc
    .map(
      (heading) => `
        <a class="article-toc-link article-toc-link-level-${heading.level}" href="#${heading.id}" data-article-toc-link="${heading.id}" data-toc-context="${context}">
          <span>${escapeHtml(heading.title)}</span>
        </a>
      `,
    )
    .join('')
}

function renderArticleReaderNavigation(toc: ArticleHeading[]): string {
  if (!toc.length) return ''

  const links = renderArticleTocLinks(toc, 'desktop')
  const mobileLinks = renderArticleTocLinks(toc, 'mobile')
  const firstHeading = toc[0]?.title ?? t('Start')

  return `
    <aside class="article-toc" aria-label="${t("On this page")}">
      <div class="article-toc-panel">
        <p class="article-toc-title">${t("On this page")}</p>
        <div class="article-toc-progress" aria-hidden="true">
          <span data-article-progress-fill></span>
        </div>
        <p class="article-toc-progress-label"><span data-article-progress-label>0%</span> ${t("read")}</p>
        <nav class="article-toc-list">${links}</nav>
      </div>
    </aside>
    <div class="article-mobile-reader-nav" data-mobile-reader-nav>
      <button class="article-mobile-reader-button" type="button" data-mobile-toc-toggle aria-expanded="false" aria-controls="article-mobile-toc-sheet" aria-label="${t("Open article sections")}">
        <span class="article-mobile-progress" aria-hidden="true">
          <span data-article-progress-fill></span>
        </span>
        <span class="article-mobile-reader-copy">
          <span data-article-progress-label>0%</span>
          <strong data-current-section>${escapeHtml(firstHeading)}</strong>
        </span>
        <span class="article-mobile-reader-action" aria-hidden="true">
          <span></span>
          <span></span>
          <span></span>
        </span>
      </button>
      <div class="article-mobile-toc-sheet" id="article-mobile-toc-sheet" data-mobile-toc-sheet hidden>
        <div class="article-mobile-toc-header">
          <span>${t("On this page")}</span>
          <span><span data-article-progress-label>0%</span> ${t("read")}</span>
        </div>
        <nav class="article-mobile-toc-list">${mobileLinks}</nav>
      </div>
    </div>
  `
}

function renderNotFound(title = t('Page not found'), description = t('This route does not exist yet.')) {
  app.innerHTML = `
    ${renderHeader()}
    <main class="page-shell">
      <section class="container content-restriction safe-area-insets status-page">
        <p class="page-eyebrow">${t("404 / Page unavailable")}</p>
        <h1>${title}</h1>
        <p>${description}</p>
        <a class="header-buttons" href="${hrefFor('/')}">${t("Home")}</a>
      </section>
    </main>
    ${renderFooter()}
  `
}

function setupArticleReadingNavigation() {
  const content = document.querySelector<HTMLElement>('.article-content')
  const mobileNav = document.querySelector<HTMLElement>('[data-mobile-reader-nav]')
  const mobileToggle = document.querySelector<HTMLButtonElement>('[data-mobile-toc-toggle]')
  const mobileSheet = document.querySelector<HTMLElement>('[data-mobile-toc-sheet]')
  const headings = Array.from(document.querySelectorAll<HTMLElement>('.article-content h2[id], .article-content h3[id]'))
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-article-toc-link]'))
  const progressFills = Array.from(document.querySelectorAll<HTMLElement>('[data-article-progress-fill]'))
  const progressLabels = Array.from(document.querySelectorAll<HTMLElement>('[data-article-progress-label]'))
  const currentSectionLabels = Array.from(document.querySelectorAll<HTMLElement>('[data-current-section]'))

  if (!content || !headings.length || !links.length) return

  let mobileSheetCloseTimer: number | undefined
  let lastActiveId: string | undefined

  const setMobileSheetOpen = (isOpen: boolean) => {
    if (!mobileToggle || !mobileSheet || !mobileNav) return

    window.clearTimeout(mobileSheetCloseTimer)
    mobileToggle.setAttribute('aria-expanded', String(isOpen))

    if (isOpen) {
      mobileSheet.hidden = false
      mobileNav.classList.remove('is-closing')
      mobileNav.classList.add('is-open')
      return
    }

    mobileNav.classList.remove('is-open')
    mobileNav.classList.add('is-closing')
    mobileSheetCloseTimer = window.setTimeout(() => {
      mobileSheet.hidden = true
      mobileNav.classList.remove('is-closing')
    }, 520)
  }

  const scrollToHeading = (headingId: string) => {
    const heading = document.getElementById(headingId)
    if (!heading) return

    heading.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setMobileSheetOpen(false)
  }

  const scrollTocLinkIntoView = (link: HTMLElement) => {
    const container = link.closest<HTMLElement>('.article-toc-list, .article-mobile-toc-list')
    if (!container) return

    const containerRect = container.getBoundingClientRect()
    const linkRect = link.getBoundingClientRect()
    const scrollPadding = 16
    const isAboveView = linkRect.top < containerRect.top + scrollPadding
    const isBelowView = linkRect.bottom > containerRect.bottom - scrollPadding

    if (!isAboveView && !isBelowView) return

    const scrollDelta = isAboveView
      ? linkRect.top - containerRect.top - scrollPadding
      : linkRect.bottom - containerRect.bottom + scrollPadding

    container.scrollTo({
      top: container.scrollTop + scrollDelta,
      behavior: 'smooth',
    })
  }

  links.forEach((link) => {
    link.addEventListener('click', (event) => {
      const headingId = link.dataset.articleTocLink
      if (!headingId) return

      event.preventDefault()
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${headingId}`)
      scrollToHeading(headingId)
    })
  })

  mobileToggle?.addEventListener('click', () => {
    const isOpen = mobileToggle.getAttribute('aria-expanded') === 'true'
    setMobileSheetOpen(!isOpen)
  })

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setMobileSheetOpen(false)
  })

  document.addEventListener('click', (event) => {
    if (!mobileNav || !event.target) return
    if (!mobileNav.contains(event.target as Node)) setMobileSheetOpen(false)
  })

  const updateReadingState = () => {
    const viewportAnchor = window.scrollY + Math.min(180, window.innerHeight * 0.28)
    const activeHeading =
      headings
        .slice()
        .reverse()
        .find((heading) => heading.getBoundingClientRect().top + window.scrollY <= viewportAnchor) ?? headings[0]
    const activeId = activeHeading.id
    const contentStart = content.offsetTop
    const contentEnd = content.offsetTop + content.scrollHeight - window.innerHeight
    const progress = contentEnd <= contentStart ? 1 : Math.min(1, Math.max(0, (window.scrollY - contentStart) / (contentEnd - contentStart)))
    const progressText = `${Math.round(progress * 100)}%`
    const activeTitle = activeHeading.textContent?.trim() || 'Start'
    const didActiveSectionChange = activeId !== lastActiveId

    lastActiveId = activeId

    progressFills.forEach((fill) => {
      fill.style.transform = `scaleX(${progress})`
    })
    progressLabels.forEach((label) => {
      label.textContent = progressText
    })
    currentSectionLabels.forEach((label) => {
      label.textContent = activeTitle
    })
    links.forEach((link) => {
      const isActive = link.dataset.articleTocLink === activeId
      link.classList.toggle('is-active', isActive)
      link.setAttribute('aria-current', isActive ? 'true' : 'false')

      if (isActive && didActiveSectionChange) {
        scrollTocLinkIntoView(link)
      }
    })
  }

  window.addEventListener('scroll', updateReadingState, { passive: true })
  window.addEventListener('resize', updateReadingState)
  updateReadingState()
}

function setupDemoCategoryNavigation() {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-demo-category-link]'))
  const sections = links
    .map((link) => document.getElementById(link.dataset.demoCategoryLink ?? '')?.closest<HTMLElement>('.demo-group'))
    .filter((section): section is HTMLElement => Boolean(section))

  if (!links.length || !sections.length) return

  let lastActiveHeadingId: string | undefined

  const scrollCategoryLinkIntoView = (link: HTMLElement) => {
    const list = link.closest<HTMLElement>('.demo-category-list')
    if (!list || list.scrollWidth <= list.clientWidth) return

    const listRect = list.getBoundingClientRect()
    const linkRect = link.getBoundingClientRect()
    const scrollPadding = 12
    const isBeforeView = linkRect.left < listRect.left + scrollPadding
    const isAfterView = linkRect.right > listRect.right - scrollPadding
    if (!isBeforeView && !isAfterView) return

    const scrollDelta = isBeforeView
      ? linkRect.left - listRect.left - scrollPadding
      : linkRect.right - listRect.right + scrollPadding

    list.scrollTo({ left: list.scrollLeft + scrollDelta, behavior: 'smooth' })
  }

  const setActiveCategory = () => {
    const viewportAnchor = window.scrollY + Math.min(180, window.innerHeight * 0.28)
    const activeSection =
      sections
        .slice()
        .reverse()
        .find((section) => section.getBoundingClientRect().top + window.scrollY <= viewportAnchor) ?? sections[0]
    const activeHeadingId = activeSection.querySelector<HTMLElement>('h2[id]')?.id
    const didActiveCategoryChange = activeHeadingId !== lastActiveHeadingId

    lastActiveHeadingId = activeHeadingId

    links.forEach((link) => {
      const isActive = link.dataset.demoCategoryLink === activeHeadingId
      link.classList.toggle('is-active', isActive)
      if (isActive) {
        link.setAttribute('aria-current', 'location')
      } else {
        link.removeAttribute('aria-current')
      }

      if (isActive && didActiveCategoryChange) {
        scrollCategoryLinkIntoView(link)
      }
    })
  }

  links.forEach((link) => {
    link.addEventListener('click', (event) => {
      const headingId = link.dataset.demoCategoryLink
      const heading = headingId ? document.getElementById(headingId) : null
      if (!heading || !headingId) return

      event.preventDefault()
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${headingId}`)
      heading.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  })

  window.addEventListener('scroll', setActiveCategory, { passive: true })
  window.addEventListener('resize', setActiveCategory)
  setActiveCategory()
}

function renderDownloadCards(catalog: DownloadCatalog): string {
  const platforms: Array<{ id: DesktopPlatform; title: string; description: string }> = [
    { id: 'macos', title: 'Mac', description: t('The native editor for your Mac. Build with AdaScript and Swift.') },
    { id: 'windows', title: 'Windows', description: t('Create Ada games on your Windows PC.') },
    { id: 'linux', title: 'Linux', description: t('Build with the open-source engine on Linux.') },
  ]
  return platforms.map(({ id, title, description }) => {
    const release = catalog.platforms[id]
    const assets = release ? assetsFor(id, release) : []
    return `<article class="platform-download" aria-labelledby="download-${id}">
      <span class="platform-symbol platform-symbol-image" aria-hidden="true" style="--platform-icon: url('${assetFor(`images/downloads/${id}.svg`)}')"></span>
      <h2 id="download-${id}">${title}</h2><p>${description}</p>
      <div class="platform-download-actions">${release && assets.length
        ? assets.map(asset => `<a class="header-buttons" href="${escapeHtml(asset.url)}">${t(assetLabel(asset))} <span>v${escapeHtml(release.version)}</span></a>`).join('')
        : `<span class="download-status">${t("Installer coming soon")}</span><a class="download-source-link" href="${escapeHtml(catalog.latest.url)}">${t("Get the source code ↗")}</a>`
      }</div>
    </article>`
  }).join('') + `<article class="platform-download platform-download-ios" aria-labelledby="download-ios">
    <span class="platform-symbol" aria-hidden="true">▯</span>
    <h2 id="download-ios">iOS</h2><p>${t("Create and run AdaScript projects on iPad.")}</p>
    <div class="platform-download-actions"><a class="app-store-badge" href="${appStoreURL}" aria-label="${t("Download on the App Store")}"><img src="${assetFor('images/downloads/app-store.svg')}" alt="${t("Download on the App Store")}" width="120" height="40" /></a></div>
  </article>`
}

function renderAgentPrompt(): string {
  const prompt = [
    t('Help me set up Ada Studio for this AI client. Check my OS and look for adastudio, including inside the installed editor. Check adastudio --help before using commands.'),
    t('If Studio is missing, ask before installing anything. Find the official installer for my OS and CPU under Assets at https://github.com/AdaEngine/Ada/releases.'),
    t('Windows x64: download adastudio.exe and run ./adastudio.exe install latest --format json in PowerShell. The installed CLI is adastudio.exe inside installedPath.'),
    t('macOS on Apple silicon or Intel: download adastudio-macos-universal and its .sha256 from the same release. Verify it with shasum -a 256 -c adastudio-macos-universal.sha256, then run chmod +x adastudio-macos-universal and ./adastudio-macos-universal install latest --format json. The installed CLI is Contents/MacOS/adastudio inside the app at installedPath.'),
    t('Linux: download adastudio-linux-x86_64 or adastudio-linux-aarch64 for my CPU and its .sha256 from the same release. With <asset> replaced by that file name, run sha256sum -c <asset>.sha256. After verification, run chmod +x <asset> and ./<asset> install latest --format json. The installed CLI is adastudio inside installedPath.'),
    t('If I request a specific release, use its exact tag in place of latest. If a checksum fails, stop. If there is no compatible installer or Studio archive, explain what is missing and use the CLI guide at https://docs.adaengine.org/adaengine/studiocli/ or the download page at https://adaengine.org/download.'),
    t('Find this client with adastudio mcp configure --list. Replace <client> with its ID and preview adastudio setup <client> --dry-run. Show me the MCP and skill changes. Ask before applying them and tell me if I should restart the client.'),
    t('Create a new AdaScript project in a separate folder. Make a 2D game where the arrow keys move a robot who collects five stars. Show the score and a win screen. Run adastudio validate --project . from the project folder, fix any errors and explain how to play.'),
  ].join('\n\n')

  return `
    <ul class="build-agents">
      <li>Claude Code</li><li>Codex</li><li>Grok Build</li><li>Antigravity</li>
    </ul>
    <details class="build-prompt">
      <summary id="prompt-label">${t('Preview prompt')}</summary>
      <textarea readonly rows="7" aria-labelledby="prompt-label">${escapeHtml(prompt)}</textarea>
    </details>`
}

function setupAgentPrompt() {
  const card = app.querySelector('.build-cli')
  const details = card?.querySelector('details')
  const text = card?.querySelector('textarea')
  const button = card?.querySelector('button')
  const status = card?.querySelector('[role="status"]')
  if (!details || !text || !button || !status) return

  let reset: number | undefined
  button.addEventListener('click', async () => {
    window.clearTimeout(reset)
    try {
      await navigator.clipboard.writeText(text.value)
      status.textContent = t('Copied')
      reset = window.setTimeout(() => { status.textContent = '' }, 2500)
    } catch {
      details.open = true
      text.focus()
      text.select()
      status.textContent = t('Copy the selected prompt manually.')
    }
  })
}

function renderBuildPage() {
  const options = [
    {
      id: 'playground',
      context: t('In your browser'),
      name: 'Playground',
      description: t('Try a game idea in your browser. Build a scene and play it right away, without installing anything.'),
      artwork: `<img src="${assetFor('images/build/mascots.webp')}" alt="" />`,
      action: t('Open Playground'),
      href: playgroundHref(),
      icon: 'M5 12h14m-6-6 6 6-6 6',
    },
    {
      id: 'cli',
      context: t('With an AI agent'),
      name: 'Ada Studio CLI',
      description: t('Paste the prompt into your agent to connect Ada Studio and build a game where you collect stars.'),
      artwork: `<code class="build-terminal"><span>$ <b>adastudio</b> setup codex</span><span>$ <i></i></span></code>`,
      action: t('CLI guide'),
      href: 'https://docs.adaengine.org/adaengine/studiocli/',
      icon: 'M6 18 18 6M6 6h12v12',
    },
    {
      id: 'studio',
      context: t('On your desktop'),
      name: 'Ada Studio',
      description: t('Design levels, animate characters and write scripts in one editor. Test your game as you work.'),
      artwork: `<img src="${assetFor('images/build/studio-animation.webp')}" alt="" />`,
      action: t('Download Ada Studio'),
      href: hrefFor('/download'),
      icon: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    },
  ]

  app.innerHTML = `${renderHeader()}
    <main class="page-shell build-page">
      <div class="container build-content">
        <header class="build-hero">
          <img src="${assetFor('images/ae_logo_white.svg')}" width="48" height="34" alt="" />
          <h1>${t('Build with Ada')}</h1>
          <p>${t('Where do you want to start?')}</p>
        </header>
        <div class="build-grid">
          ${options.map(option => `
            <article class="build-card build-${option.id}">
              <div class="build-art" aria-hidden="true">${option.artwork}</div>
              <div class="build-copy">
                <span>${option.context}</span>
                <h2>${option.name}</h2>
                <p>${option.description}</p>
                ${option.id === 'cli' ? renderAgentPrompt() : ''}
                <div class="build-actions">
                  ${option.id === 'cli' ? `
                    <button class="build-action" type="button">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/></svg>
                      ${t('Copy prompt')}
                    </button>` : ''}
                  <a class="build-action" href="${escapeHtml(option.href)}">${option.action}
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${option.icon}"/></svg>
                  </a>
                </div>
                ${option.id === 'cli' ? '<div role="status"></div>' : ''}
              </div>
            </article>`).join('')}
        </div>
      </div>
    </main>${renderFooter()}`
  setupAgentPrompt()
}

function renderDownloadPage() {
  app.innerHTML = `${renderHeader()}
    <main class="page-shell download-page-shell"><section class="container content-restriction download-page">
      <header class="download-hero"><p class="hero-eyebrow">${t("Make something of your own")}</p>
        <h1>${t("Download Ada")}</h1><p>${t("Choose your platform. Start building.")}</p>
        <div class="download-release-links">
          <a class="download-release" href="${hrefFor('/articles/introducing-adaengine-1-1-0')}">${t("What's new in 1.1.0")} <span aria-hidden="true">↗</span></a>
          <a class="download-release" data-release-link href="${fallbackRelease.url}">${t("Release notes ·")} <span data-download-version>v${fallbackRelease.version}</span> ↗</a>
        </div>
      </header>
      <div class="download-grid" data-download-cards>${renderDownloadCards(fallbackDownloadCatalog)}</div>
      <p class="download-footnote">${t("Ada is free and open source. Desktop downloads appear here as installers are released.")}</p>
    </section></main>${renderFooter()}`
}

async function refreshDownloads() {
  const cards = document.querySelector('[data-download-cards]')
  if (!cards) return
  const catalog = await loadDownloadCatalog()
  const release = catalog.latest
  document.querySelectorAll('[data-download-version]').forEach(node => { node.textContent = `v${release.version}` })
  document.querySelectorAll<HTMLAnchorElement>('[data-release-link]').forEach(link => { link.href = release.url })
  cards.innerHTML = renderDownloadCards(catalog)
}

async function renderRoute() {
  // Let the localized document handle OAuth callbacks after the redirect.
  if (language !== localeFromPath(entryPath)) return
  app.classList.remove('store-app')
  const path = withoutLocale(entryPath)
  const route = resolveRoute(window.location.pathname, import.meta.env.BASE_URL)
  if (route.name === 'pricing' || route.name === 'legal') {
    applySeo(createRouteSeo(route))
    app.innerHTML = `${renderHeader()}${route.name === 'pricing' ? renderPricingContent(hrefFor, getLocale()) : renderPublicLegalContent(route.page, hrefFor, getLocale())}${renderFooter()}`
    return
  }
  if ((/^\/store(\/|$)/.test(path) || (window.location.hostname.startsWith('store.') || window.location.hostname.startsWith('store-test.')) && path === '/')) {
    const { renderStore } = await import('./store')
    await renderStore(app, renderHeader, setupHeaderNavigation, renderFooter)
    return
  }
  if (/^\/(cloud|games)(\/|$)/.test(path) || (/^cloud(?:-test)?\./.test(window.location.hostname) && path === '/')) {
    const { renderCloud } = await import('./cloud')
    await renderCloud(app, renderHeader, setupHeaderNavigation, undefined, renderFooter)
    return
  }
  applySeo(createRouteSeo(route))

  if (route.name === 'studio') {
    app.innerHTML = `${renderHeader()}${renderStudioContent(hrefFor, assetFor)}${renderFooter()}`
    return
  }

  if (route.name === 'build') {
    renderBuildPage()
    return
  }

  if (route.name === 'download') {
    renderDownloadPage()
    return
  }

  if (route.name === 'home') {
    renderHomePage()
    return
  }

  if (route.name === 'blog') {
    renderBlogPage()
    return
  }

  if (route.name === 'demos') {
    renderDemosPage(await loadDemosManifest())
    return
  }

  if (route.name === 'demo') {
    await renderDemoPage(route.slug)
    return
  }

  if (route.name === 'static-page') {
    renderStaticPage(route.page)
    return
  }

  if (route.name === 'article') {
    renderArticlePage(route.slug)
    return
  }

  renderNotFound()
}

function setupHeaderNavigation() {
  setupLanguageSwitcher(baseUrl)
  const header = document.querySelector<HTMLElement>('.header')
  const burger = document.querySelector<HTMLButtonElement>('.burger-container')
  if (!header || header.dataset.navigationReady === 'true') return
  header.dataset.navigationReady = 'true'
  let menuOpenTimer: number | undefined
  let menuCloseTimer: number | undefined

  const setMenuOpen = (isOpen: boolean) => {
    if (!header || !burger) return

    window.clearTimeout(menuOpenTimer)
    window.clearTimeout(menuCloseTimer)
    header.classList.toggle('menu-opened', isOpen)
    document.body.classList.toggle('menu-opened', isOpen)
    burger.setAttribute('aria-expanded', String(isOpen))
    burger.setAttribute('aria-label', isOpen ? t('Close menu') : t('Open menu'))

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

  burger?.addEventListener('click', () => {
    setMenuOpen(!header?.classList.contains('menu-opened'))
  })

  document.querySelectorAll('.navigation-item-link').forEach((link) => {
    link.addEventListener('click', () => {
      setMenuOpen(false)
    })
  })

}

function setupInteractions() {
  setupHeaderNavigation()
  setupFeatureGifPreviews()

  const modal = document.querySelector<HTMLElement>('.feature-modal')
  const modalTitle = document.querySelector<HTMLElement>('#feature-modal-title')
  const modalDescription = document.querySelector<HTMLElement>('#feature-modal-description')
  const modalKicker = document.querySelector<HTMLElement>('#feature-modal-kicker')
  const modalVisual = document.querySelector<HTMLElement>('#feature-modal-visual')

  const closeModal = () => {
    if (!modal) return
    modal.hidden = true
    document.body.classList.remove('modal-opened')
  }

  document.querySelectorAll<HTMLElement>('[data-feature-index]').forEach((card) => {
    card.addEventListener('click', () => {
      const index = Number(card.dataset.featureIndex)
      const feature = features[index]
      if (!feature || !modal || !modalTitle || !modalDescription || !modalKicker || !modalVisual) return
      modalTitle.textContent = feature.title
      modalDescription.textContent = featureDetails(feature)
      modalKicker.textContent = `${t("Feature")} ${String(Number(card.dataset.featurePosition) || index + 1).padStart(2, '0')}`
      modal.hidden = false
      document.body.classList.add('modal-opened')
      modalVisual.innerHTML = renderFeatureModalMedia(feature)
      setupFeatureGifPreviews()
    })
  })

  document.querySelectorAll('[data-modal-close]').forEach((button) => button.addEventListener('click', closeModal))
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeModal()
  })

  setupShowcaseCarousel()
  setupHeroGifAmbientLight()
  setupDemoFullscreen()
  setupDemoAmbientLight()
  setupDemoCategoryNavigation()
  setupArticleReadingNavigation()
  setupArticleImageLightbox()
  setupArticleComparisons()
}

function setupFeatureGifPreviews() {
  document.querySelectorAll<HTMLElement>('[data-feature-preview]:not([data-preview-listeners-ready])').forEach((slot) => {
    const preview = slot.querySelector<HTMLImageElement>('.feature-media-gif')
    if (!preview) return

    slot.dataset.previewListenersReady = 'true'
    const markLoaded = () => slot.classList.add('is-loaded')
    preview.addEventListener('load', markLoaded, { once: true })
    preview.addEventListener('error', () => slot.classList.add('has-load-error'), { once: true })

    if (preview.complete && preview.naturalWidth > 0) markLoaded()
  })
}

function setupHeroGifAmbientLight() {
  const visual = document.querySelector<HTMLElement>('[data-hero-gif-src]')
  const source = visual?.dataset.heroGifSrc
  if (!visual || !source) return

  const preview = new Image()
  preview.onload = () => {
    preview.className = 'hero-gif'
    preview.alt = ''
    preview.decoding = 'async'
    visual.querySelector('.ae-logo-header')?.replaceWith(preview)

    const sampler = document.createElement('canvas')
    sampler.width = 1
    sampler.height = 1
    const context = sampler.getContext('2d', { willReadFrequently: true })
    if (!context) return

    let ambient = { red: 34, green: 148, blue: 255 }
    const sampleAmbient = () => {
      try {
        context.clearRect(0, 0, 1, 1)
        context.drawImage(preview, 0, 0, 1, 1)
        const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data
        if (alpha > 0 && red + green + blue > 8) {
          ambient = {
            red: Math.round(ambient.red * 0.7 + red * 0.3),
            green: Math.round(ambient.green * 0.7 + green * 0.3),
            blue: Math.round(ambient.blue * 0.7 + blue * 0.3),
          }
          visual.style.setProperty('--hero-ambient', `${ambient.red} ${ambient.green} ${ambient.blue}`)
          visual.classList.add('has-ambient-light')
        }
      } catch {
        // Keep the GIF usable even if the browser cannot sample its pixels.
      }
      window.setTimeout(sampleAmbient, 600)
    }

    sampleAmbient()
  }
  preview.src = source
}

function renderFeatureModalMedia(item: FeatureItem): string {
  const gifPath = item.gif ? assetFor(item.gif) : ''

  return `
    <div class="feature-modal-media feature-media-slot" data-feature-preview>
      ${gifPath ? `<img class="feature-media-gif" src="${gifPath}" alt="" decoding="async" />` : ''}
      <span class="feature-media-loader" aria-label="${t("Loading animated feature preview")}">
        <span class="feature-media-spinner" aria-hidden="true"></span>
        <span>${t("Loading preview")}</span>
      </span>
    </div>
  `
}

function setupArticleComparisons() {
  document.querySelectorAll<HTMLInputElement>('[data-article-comparison-range]').forEach((range) => {
    const frame = range.closest('[data-article-comparison]')?.querySelector<HTMLElement>('.article-comparison-frame')
    if (!frame) return
    range.addEventListener('input', () => {
      frame.style.setProperty('--comparison-position', `${range.value}%`)
      range.setAttribute('aria-valuetext', `${range.value}% ${range.dataset.beforeLabel}`)
    })
  })
}

function setupArticleImageLightbox() {
  const lightbox = document.querySelector<HTMLElement>('[data-article-lightbox]')
  const preview = lightbox?.querySelector<HTMLImageElement>('[data-article-lightbox-preview]')
  const caption = lightbox?.querySelector<HTMLElement>('[data-article-lightbox-caption]')
  const closeButton = lightbox?.querySelector<HTMLButtonElement>('.article-image-lightbox-close')
  let previouslyFocused: Element | null = null

  if (!lightbox || !preview || !caption) return

  const closeLightbox = () => {
    lightbox.hidden = true
    preview.removeAttribute('src')
    document.body.classList.remove('article-lightbox-open')

    if (previouslyFocused instanceof HTMLElement) {
      previouslyFocused.focus()
    }
  }

  const openLightbox = (image: HTMLImageElement) => {
    const figure = image.closest('figure')
    const figureCaption = figure?.querySelector('figcaption')?.textContent?.trim() ?? ''

    previouslyFocused = document.activeElement
    preview.src = image.currentSrc || image.src
    preview.alt = image.alt
    caption.textContent = figureCaption
    caption.hidden = !figureCaption
    lightbox.hidden = false
    document.body.classList.add('article-lightbox-open')
    closeButton?.focus()
  }

  document.querySelectorAll<HTMLImageElement>('[data-article-lightbox-image]').forEach((image) => {
    image.addEventListener('click', () => openLightbox(image))
    image.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      openLightbox(image)
    })
  })

  lightbox.querySelectorAll('[data-article-lightbox-close]').forEach((control) => {
    control.addEventListener('click', closeLightbox)
  })

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !lightbox.hidden) closeLightbox()
  })
}

function setupDemoFullscreen() {
  const player = document.querySelector<HTMLElement>('.demo-player:not(.demo-player-empty)')
  const button = player?.querySelector<HTMLButtonElement>('[data-demo-fullscreen]')
  if (!player || !button) return
  const gameFrame = player.closest('.demo-browser-game') ? player.querySelector('iframe') : null

  const fullscreenDocument = document as Document & {
    webkitFullscreenElement?: Element | null
    webkitFullscreenEnabled?: boolean
    webkitExitFullscreen?: () => Promise<void> | void
  }
  const fullscreenPlayer = player as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void
  }
  const canUseNativeFullscreen =
    document.fullscreenEnabled ||
    fullscreenDocument.webkitFullscreenEnabled ||
    typeof player.requestFullscreen === 'function' ||
    typeof fullscreenPlayer.webkitRequestFullscreen === 'function'

  const fullscreenElement = () => document.fullscreenElement ?? fullscreenDocument.webkitFullscreenElement ?? null
  const isNativeFullscreen = () => fullscreenElement() === player
  let isViewportFullscreen = false

  const enterViewportFullscreen = () => {
    isViewportFullscreen = true
    player.classList.add('is-viewport-fullscreen')
    document.body.classList.add('demo-viewport-fullscreen-open')
    updateFullscreenState()
  }

  const exitViewportFullscreen = () => {
    isViewportFullscreen = false
    player.classList.remove('is-viewport-fullscreen')
    document.body.classList.remove('demo-viewport-fullscreen-open')
    updateFullscreenState()
  }

  const requestNativeFullscreen = async () => {
    if (!canUseNativeFullscreen) {
      return false
    }

    if (typeof player.requestFullscreen === 'function') {
      await player.requestFullscreen()
      return true
    }

    if (typeof fullscreenPlayer.webkitRequestFullscreen === 'function') {
      await fullscreenPlayer.webkitRequestFullscreen()
      return true
    }

    return false
  }

  const requestPlayerFullscreen = async () => {
    try {
      const requestedNativeFullscreen = await requestNativeFullscreen()
      if (requestedNativeFullscreen) {
        return
      }
    } catch (error) {
      console.warn('Native fullscreen is unavailable, using viewport fullscreen fallback', error)
    }

    enterViewportFullscreen()
  }

  const exitPlayerFullscreen = async () => {
    if (isViewportFullscreen) {
      exitViewportFullscreen()
      return
    }

    if (typeof document.exitFullscreen === 'function') {
      await document.exitFullscreen()
      return
    }

    await fullscreenDocument.webkitExitFullscreen?.()
  }

  const updateFullscreenState = () => {
    const isFullscreen = isNativeFullscreen() || isViewportFullscreen
    player.classList.toggle('is-fullscreen', isFullscreen)
    button.setAttribute('aria-label', isFullscreen ? t('Exit demo fullscreen') : t('Open demo fullscreen'))
    button.title = isFullscreen ? t('Exit fullscreen') : t('Open fullscreen')
  }

  button.addEventListener('click', async () => {
    try {
      if (isNativeFullscreen() || isViewportFullscreen) {
        await exitPlayerFullscreen()
        return
      }

      await requestPlayerFullscreen()
      gameFrame?.focus({ preventScroll: true })
    } catch (error) {
      console.error('Failed to toggle demo fullscreen', error)
    }
  })

  document.addEventListener('fullscreenchange', updateFullscreenState)
  document.addEventListener('webkitfullscreenchange', updateFullscreenState)
  const handleEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && isViewportFullscreen) {
      exitViewportFullscreen()
    }
  }
  document.addEventListener('keydown', handleEscape)
  gameFrame?.addEventListener('load', () => {
    gameFrame.contentDocument?.addEventListener('keydown', handleEscape)
  })
  updateFullscreenState()
}

function setupDemoAmbientLight() {
  const player = document.querySelector<HTMLElement>('.demo-player:not(.demo-player-empty)')
  const iframe = player?.querySelector<HTMLIFrameElement>('iframe')
  if (!player || !iframe || player.closest('.demo-browser-game')) return

  const sampler = document.createElement('canvas')
  sampler.width = 1
  sampler.height = 1
  const context = sampler.getContext('2d', { willReadFrequently: true })
  if (!context) return

  let frameHandle = 0
  let idleFrames = 0
  let ambientColor = { red: 34, green: 211, blue: 238 }

  const updateAmbientColor = (red: number, green: number, blue: number) => {
    ambientColor = {
      red: Math.round(ambientColor.red * 0.7 + red * 0.3),
      green: Math.round(ambientColor.green * 0.7 + green * 0.3),
      blue: Math.round(ambientColor.blue * 0.7 + blue * 0.3),
    }
    player.style.setProperty('--demo-ambient', `${ambientColor.red} ${ambientColor.green} ${ambientColor.blue}`)
    player.classList.add('has-ambient-light')
  }

  const handleAmbientMessage = (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return

    const data = event.data
    if (!data || typeof data !== 'object' || data.type !== 'ada-demo-ambient') return
    if (!Array.isArray(data.color) || data.color.length < 3) return

    const [red, green, blue] = data.color.map(Number)
    if (![red, green, blue].every(Number.isFinite)) return

    updateAmbientColor(red, green, blue)
  }

  const sampleAmbient = () => {
    try {
      const canvas = iframe.contentDocument?.querySelector('canvas')
      if (!canvas || canvas.width <= 0 || canvas.height <= 0) {
        idleFrames += 1
        frameHandle = window.setTimeout(sampleAmbient, idleFrames < 120 ? 250 : 1000)
        return
      }

      const sampleX = Math.max(0, Math.floor(canvas.width * 0.5))
      const sampleY = Math.max(0, Math.floor(canvas.height * 0.42))
      context.clearRect(0, 0, 1, 1)
      context.drawImage(canvas, sampleX, sampleY, 1, 1, 0, 0, 1, 1)

      const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data
      if (alpha > 0 && red + green + blue > 8) {
        updateAmbientColor(red, green, blue)
      }
      idleFrames = 0
      frameHandle = window.setTimeout(sampleAmbient, 450)
    } catch {
      idleFrames += 1
      frameHandle = window.setTimeout(sampleAmbient, idleFrames < 12 ? 450 : 1200)
    }
  }

  iframe.addEventListener('load', () => {
    window.clearTimeout(frameHandle)
    idleFrames = 0
    frameHandle = window.setTimeout(sampleAmbient, 500)
  })
  window.addEventListener('message', handleAmbientMessage)
  frameHandle = window.setTimeout(sampleAmbient, 500)
}

function setupShowcaseCarousel() {
  const carousel = document.querySelector<HTMLElement>('.showcase-carousel')
  const slides = Array.from(document.querySelectorAll<HTMLElement>('.showcase-slide'))
  const dots = Array.from(document.querySelectorAll<HTMLButtonElement>('.showcase-carousel-dot'))
  if (!carousel || slides.length < 2) return

  let activeIndex = 0
  let timer: number | undefined

  const setActiveSlide = (nextIndex: number) => {
    activeIndex = (nextIndex + slides.length) % slides.length
    slides.forEach((slide, index) => {
      const isActive = index === activeIndex
      slide.classList.toggle('is-active', isActive)
      slide.setAttribute('aria-hidden', String(!isActive))
      slide.querySelectorAll<HTMLAnchorElement>('a').forEach((link) => {
        link.tabIndex = isActive ? 0 : -1
      })
    })
    dots.forEach((dot, index) => {
      dot.classList.toggle('is-active', index === activeIndex)
      dot.setAttribute('aria-current', index === activeIndex ? 'true' : 'false')
    })
  }

  const start = () => {
    window.clearInterval(timer)
    timer = window.setInterval(() => {
      setActiveSlide(activeIndex + 1)
    }, 5000)
  }

  dots.forEach((dot, index) => {
    dot.addEventListener('click', () => {
      setActiveSlide(index)
      start()
    })
  })

  carousel.addEventListener('mouseenter', () => window.clearInterval(timer))
  carousel.addEventListener('mouseleave', start)
  carousel.addEventListener('focusin', () => window.clearInterval(timer))
  carousel.addEventListener('focusout', start)

  setActiveSlide(0)
  start()
}

void renderRoute()
  .catch((error) => {
    console.error(error)
    renderNotFound(t('Page failed to load'), t('Refresh the page or try again in a moment.'))
  })
  .then(() => {
    try {
      setupInteractions()
    } catch (error) {
      console.error('Failed to initialize page interactions', error)
    }

    void setupGitHubStars()
    void refreshDownloads()
  })
