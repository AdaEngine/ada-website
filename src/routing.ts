import { withoutLocale } from './localization.ts'

export type StaticPageName = 'learn' | 'community' | 'donate'
export type LegalPageName = 'offer' | 'details' | 'terms' | 'privacy' | 'gdpr'
export const legalPages: LegalPageName[] = ['offer', 'details', 'terms', 'privacy', 'gdpr']

export type Route =
  | { name: 'home' }
  | { name: 'build' }
  | { name: 'download' }
  | { name: 'studio' }
  | { name: 'pricing' }
  | { name: 'legal'; page: LegalPageName }
  | { name: 'blog' }
  | { name: 'demos' }
  | { name: 'demo'; slug: string }
  | { name: 'static-page'; page: StaticPageName }
  | { name: 'article'; slug: string }
  | { name: 'not-found'; path: string }

export function normalizeBasePath(baseUrl: string): string {
  const basePath = baseUrl.trim().replace(/\/$/, '')

  if (!basePath || basePath === '.' || basePath === '/') {
    return ''
  }

  return basePath.startsWith('/') ? basePath : `/${basePath}`
}

export function normalizeRoutePath(pathname: string, baseUrl: string): string {
  const basePath = normalizeBasePath(baseUrl)
  let normalizedPath = pathname || '/'

  if (!normalizedPath.startsWith('/')) {
    normalizedPath = `/${normalizedPath}`
  }

  if (basePath && (normalizedPath === basePath || normalizedPath.startsWith(`${basePath}/`))) {
    normalizedPath = normalizedPath.slice(basePath.length) || '/'
  }

  normalizedPath = normalizedPath.replace(/\/$/, '') || '/'

  return normalizedPath.startsWith('/') ? normalizedPath : `/${normalizedPath}`
}

export function hrefFor(path: string, baseUrl: string): string {
  const basePath = normalizeBasePath(baseUrl)
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  if (!basePath) {
    return normalizedPath
  }

  return `${basePath}${normalizedPath === '/' ? '/' : normalizedPath}`
}

const staticPages: StaticPageName[] = ['learn', 'community', 'donate']

export function resolveRoute(pathname: string, baseUrl: string): Route {
  const path = withoutLocale(normalizeRoutePath(pathname, baseUrl))

  if (path === '/') {
    return { name: 'home' }
  }

  if (path === '/build') return { name: 'build' }

  if (path === '/download') {
    return { name: 'download' }
  }

  if (path === '/studio') {
    return { name: 'studio' }
  }

  if (path === '/pricing') return { name: 'pricing' }
  const legalPage = legalPages.find(page => path === `/legal/${page}`)
  if (legalPage) return { name: 'legal', page: legalPage }

  if (path === '/blog') {
    return { name: 'blog' }
  }

  if (path === '/demos') {
    return { name: 'demos' }
  }

  const demoMatch = path.match(/^\/demos\/([^/]+)$/)

  if (demoMatch) {
    return { name: 'demo', slug: decodeURIComponent(demoMatch[1]) }
  }

  const staticPage = staticPages.find((page) => path === `/${page}`)

  if (staticPage) {
    return { name: 'static-page', page: staticPage }
  }

  const articleMatch = path.match(/^\/articles\/([^/]+)$/)

  if (articleMatch) {
    return { name: 'article', slug: decodeURIComponent(articleMatch[1]) }
  }

  return { name: 'not-found', path }
}

export function playgroundURL(hostname: string, origin?: string): string {
  const fallback = /^(cloud-test|store-test)\./.test(hostname) ? 'https://cloud-test.adaengine.org' : 'https://cloud.adaengine.org'
  return new URL('/games', origin || fallback).href
}
