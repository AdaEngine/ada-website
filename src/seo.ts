import type { Article } from './content'
import type { DemoEntry } from './demos'
import type { Route, StaticPageName } from './routing'
import { localizedPath, t, type Locale } from './localization.ts'
import { draftLegal, legalDocument } from './cloudLegal.ts'
import { cloudPaidPlans } from './cloudPlans.ts'

export type SeoMetadata = {
  title: string
  description: string
  path: string
  image: string
  type: 'website' | 'article'
  robots?: string
}

export const siteOrigin = 'https://adaengine.org'
export const siteName = 'Ada'
export const defaultSeoImage = `${siteOrigin}/images/social/ada-preview-v2.png`

export function localizeSeo(meta: SeoMetadata, locale: Locale): SeoMetadata {
  return { ...meta, title: t(meta.title, locale), description: t(meta.description, locale), path: localizedPath(meta.path, locale) }
}

const staticPageSeo: Record<StaticPageName, SeoMetadata> = {
  learn: {
    title: 'Learn Ada - Swift Game Engine Tutorials and Examples',
    description:
      'Learn Ada with Swift game development guides, ECS fundamentals, rendering notes, physics examples, and links to source code.',
    path: '/learn',
    image: defaultSeoImage,
    type: 'website',
  },
  community: {
    title: 'Ada Community - Swift Game Development Contributors',
    description:
      'Join the Ada community, follow development, discuss Swift game engine ideas, and contribute to the open-source project.',
    path: '/community',
    image: defaultSeoImage,
    type: 'website',
  },
  donate: {
    title: 'Support Ada - Open-Source Swift Game Engine',
    description:
      'Support Ada development through donations, code contributions, examples, bug reports, and documentation improvements.',
    path: '/donate',
    image: defaultSeoImage,
    type: 'website',
  },
}

export function absoluteSiteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) {
    return path
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${siteOrigin}${normalizedPath === '/' ? '/' : normalizedPath.replace(/\/$/, '')}`
}

export function createRouteSeo(route: Route): SeoMetadata {
  if (route.name === 'pricing') {
    return { title: 'Ada Cloud Pricing — Free, Lite, Pro and Max', description: `Ada Engine is free and open source. Cloud plans: ${cloudPaidPlans.map(plan => `${plan.name} ${plan.priceRUB} RUB/month`).join(', ')}. Publishing is included in every paid plan.`, path: '/pricing', image: defaultSeoImage, type: 'website' }
  }
  if (route.name === 'legal') {
    const document = legalDocument(route.page, draftLegal)
    return { title: `${document.title} — Ada`, description: document.sections[0].text, path: `/legal/${route.page}`, image: defaultSeoImage, type: 'website' }
  }
  if (route.name === 'home') {
    return {
      title: 'Ada - Open-Source Swift Game Engine',
      description:
        'Ada is an open-source game engine for Swift developers, with ECS, 2D and 3D rendering, physics, UI, editor tooling, and WebAssembly demos.',
      path: '/',
      image: defaultSeoImage,
      type: 'website',
    }
  }

  if (route.name === 'build') {
    return {
      title: 'Build with Ada',
      description: 'Start a game in Playground, use the Ada Studio CLI, or download Ada Studio for your computer.',
      path: '/build',
      image: defaultSeoImage,
      type: 'website',
    }
  }

  if (route.name === 'download') {
    return { title: 'Download Ada — Mac, Windows, Linux and iOS', description: 'Download Ada for your platform. Find desktop releases, source code and the iOS app on the App Store.', path: '/download', image: defaultSeoImage, type: 'website' }
  }

  if (route.name === 'studio') {
    return {
      title: 'Ada Studio - Game Creation on Desktop, iPad and Mobile',
      description: 'Meet Ada Studio. Build scenes, write Swift and AdaScript, and work with an AI agent on desktop and iPad. Bring your game ideas to life on mobile.',
      path: '/studio',
      image: `${siteOrigin}/images/studio/desktop.png`,
      type: 'website',
    }
  }

  if (route.name === 'blog') {
    return {
      title: 'Ada News - Swift Game Engine Updates',
      description:
        'Read Ada updates, release notes, engineering deep dives, and Swift game development articles from the project team.',
      path: '/blog',
      image: defaultSeoImage,
      type: 'website',
    }
  }

  if (route.name === 'demos') {
    return {
      title: 'Ada Demos - Games and Swift Examples',
      description:
        'Play Ada demos in your browser, download games for Windows and explore the Swift source code.',
      path: '/demos',
      image: defaultSeoImage,
      type: 'website',
    }
  }

  if (route.name === 'static-page') {
    return staticPageSeo[route.page]
  }

  if (route.name === 'demo') {
    return {
      title: 'Ada Demo - Swift WebAssembly Example',
      description: 'This Ada demo page lists a Swift WebAssembly example when the demo is available.',
      path: `/demos/${route.slug}`,
      image: defaultSeoImage,
      type: 'website',
      robots: 'noindex, follow',
    }
  }

  if (route.name === 'article') {
    return {
      title: 'Ada Article',
      description: 'This Ada article page is available when the requested article has been published.',
      path: `/articles/${route.slug}`,
      image: defaultSeoImage,
      type: 'article',
      robots: 'noindex, follow',
    }
  }

  return {
    title: 'Page Not Found - Ada',
    description: 'This Ada page could not be found. Return to the open-source Swift game engine homepage.',
    path: route.name === 'not-found' ? route.path : '/',
    image: defaultSeoImage,
    type: 'website',
    robots: 'noindex, follow',
  }
}

export function createArticleSeo(article: Article, locale: Locale = 'en'): SeoMetadata {
  return {
    title: `${article.title} - ${t('Ada News', locale)}`,
    description: article.description,
    path: localizedPath(`/articles/${article.slug}`, locale),
    image: article.image ? absoluteSiteUrl(article.image) : defaultSeoImage,
    type: 'article',
  }
}

export function createDemoSeo(demo: DemoEntry, locale: Locale = 'en'): SeoMetadata {
  if (demo.download) {
    const browser = demo.hasBuild && demo.embed ? demo.browser : undefined
    return {
      title: `${t(demo.title, locale)} - ${t('Ada Demos', locale)} · ${browser ? 'WebGPU · ' : ''}${demo.download.platform}`,
      description: t(browser?.description ?? demo.description, locale),
      path: localizedPath(`/demos/${demo.slug}`, locale),
      image: absoluteSiteUrl(demo.download.screenshots[0].src),
      type: 'website',
    }
  }
  return {
    title: `${t(demo.title, locale)} - ${t('Ada WebAssembly Demo', locale)}`,
    description: `${t(demo.description, locale)} ${t('View the Swift source and run the WebAssembly build for this Ada demo.', locale)}`,
    path: localizedPath(`/demos/${demo.slug}`, locale),
    image: defaultSeoImage,
    type: 'website',
  }
}

export function createStructuredData(meta: SeoMetadata): Array<Record<string, unknown>> {
  const url = absoluteSiteUrl(meta.path)

  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: siteName,
    url: siteOrigin,
    description:
      'Ada is an open-source Swift game engine for 2D and 3D games, ECS architecture, rendering, physics, UI, and demos.',
  }

  if (meta.path === '/') {
    return [
      website,
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareSourceCode',
        name: siteName,
        codeRepository: 'https://github.com/AdaEngine/AdaEngine',
        programmingLanguage: 'Swift',
        license: 'https://github.com/AdaEngine/AdaEngine/blob/main/LICENSE',
        url,
        description: meta.description,
      },
    ]
  }

  if (meta.type === 'article') {
    return [
      website,
      {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: meta.title,
        description: meta.description,
        image: meta.image,
        mainEntityOfPage: url,
        publisher: {
          '@type': 'Organization',
          name: siteName,
          url: siteOrigin,
        },
      },
    ]
  }

  return [
    website,
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: meta.title,
      description: meta.description,
      url,
      isPartOf: {
        '@type': 'WebSite',
        name: siteName,
        url: siteOrigin,
      },
    },
  ]
}
