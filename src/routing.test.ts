import assert from 'node:assert/strict'
import { assetsFor, parseRelease, selectDownloadCatalog, appStoreURL, fallbackRelease, cachedVersionDownloadCatalog, packageAssetsFor, assetArchitecture, assetLabel, loadDownloadCatalog, loadVersionDownloadCatalog } from './downloads.ts'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { markdownToHtml } from './content.ts'
import { playgroundURL, hrefFor, normalizeBasePath, normalizeRoutePath, resolveRoute } from './routing.ts'
import { absoluteSiteUrl, createRouteSeo, siteOrigin } from './seo.ts'
import { activePublicationForProject, publicationAvailable } from './cloudProjects.ts'

const analyticsScript = (mode: 'async' | 'defer') =>
  `<script ${mode} src="https://metrics.adaengine.org/script.js" data-website-id="560e03b9-085c-4df4-b9e8-2beb7e76b575"></script>`

assert.equal(normalizeBasePath('/adawebsite/'), '/adawebsite')
assert.equal(normalizeBasePath('/'), '')
assert.equal(normalizeBasePath('.'), '')
assert.equal(normalizeBasePath('adawebsite'), '/adawebsite')

assert.equal(normalizeRoutePath('/', '/'), '/')
assert.equal(normalizeRoutePath('/blog', '/'), '/blog')
assert.equal(normalizeRoutePath('/adawebsite/', '/adawebsite/'), '/')
assert.equal(normalizeRoutePath('/adawebsite/articles/release-notes', '/adawebsite/'), '/articles/release-notes')
assert.equal(normalizeRoutePath('/articles/release-notes/', '/'), '/articles/release-notes')
assert.equal(normalizeRoutePath('articles/release-notes', '/'), '/articles/release-notes')
assert.equal(normalizeRoutePath('/adawebsite-other/articles/release-notes', '/adawebsite/'), '/adawebsite-other/articles/release-notes')

assert.equal(hrefFor('/', '/'), '/')
assert.equal(hrefFor('/blog', '/'), '/blog')
assert.equal(hrefFor('/', '/adawebsite/'), '/adawebsite/')
assert.equal(hrefFor('/articles/release-notes', '/adawebsite/'), '/adawebsite/articles/release-notes')
assert.equal(hrefFor('articles/release-notes', '/'), '/articles/release-notes')

const activeProjectBuild = { id: 'build-a', pageId: 'project-a', expiresAt: 200, revoked: false }
assert.equal(activePublicationForProject([activeProjectBuild], 'project-a', 100_000), activeProjectBuild)
assert.equal(activePublicationForProject([activeProjectBuild], 'project-b', 100_000), undefined)
assert.equal(activePublicationForProject([{ ...activeProjectBuild, revoked: true }], 'project-a', 100_000), undefined)
assert.equal(activePublicationForProject([activeProjectBuild], 'project-a', 200_000), undefined)
const persistentGame = { id: 'game-a', pageId: 'project-a', mode: 'ugc', approved: true, releaseId: 'release-a', expiresAt: null }
assert.equal(publicationAvailable(persistentGame, 9e15), true)
assert.equal(publicationAvailable({ ...persistentGame, approved: false }), false)
assert.equal(publicationAvailable({ ...persistentGame, revoked: true }), false)
assert.equal(publicationAvailable({ ...persistentGame, releaseId: undefined }), false)
assert.equal(activePublicationForProject([activeProjectBuild, persistentGame], 'project-a', 100_000), persistentGame)
assert.equal(activePublicationForProject([{ ...activeProjectBuild, mode: 'ugc-preview' }], 'project-a', 100_000), undefined)


assert.deepEqual(resolveRoute('/', '/'), { name: 'home' })
assert.deepEqual(resolveRoute('/studio', '/'), { name: 'studio' })
assert.deepEqual(resolveRoute('/studio/', '/'), { name: 'studio' })
assert.deepEqual(resolveRoute('/adawebsite/studio', '/adawebsite/'), { name: 'studio' })
assert.deepEqual(resolveRoute('/blog', '/'), { name: 'blog' })
assert.deepEqual(resolveRoute('/demos', '/'), { name: 'demos' })
assert.deepEqual(resolveRoute('/demos/sprite-example', '/'), { name: 'demo', slug: 'sprite-example' })
assert.deepEqual(resolveRoute('/adawebsite/', '/adawebsite/'), { name: 'home' })
assert.deepEqual(resolveRoute('/adawebsite/blog', '/adawebsite/'), { name: 'blog' })
assert.deepEqual(resolveRoute('/adawebsite/demos', '/adawebsite/'), { name: 'demos' })
assert.deepEqual(resolveRoute('/adawebsite/demos/sprite-example', '/adawebsite/'), { name: 'demo', slug: 'sprite-example' })
assert.deepEqual(resolveRoute('/adawebsite/learn', '/adawebsite/'), { name: 'static-page', page: 'learn' })
assert.deepEqual(resolveRoute('/adawebsite/community', '/adawebsite/'), { name: 'static-page', page: 'community' })
assert.deepEqual(resolveRoute('/adawebsite/donate', '/adawebsite/'), { name: 'static-page', page: 'donate' })
assert.deepEqual(resolveRoute('/adawebsite/articles/release-notes', '/adawebsite/'), {
  name: 'article',
  slug: 'release-notes',
})
assert.deepEqual(resolveRoute('/adawebsite/missing', '/adawebsite/'), { name: 'not-found', path: '/missing' })

assert.equal(siteOrigin, 'https://adaengine.org')
assert.equal(absoluteSiteUrl('/learn'), 'https://adaengine.org/learn')
assert.equal(createRouteSeo({ name: 'studio' }).path, '/studio')
assert.equal(createRouteSeo({ name: 'studio' }).title, 'Ada Studio - Game Creation on Desktop, iPad and Mobile')
assert.deepEqual(createRouteSeo({ name: 'home' }), {
  title: 'Ada - Open-Source Swift Game Engine',
  description: 'Ada is an open-source game engine for Swift developers, with ECS, 2D and 3D rendering, physics, UI, editor tooling, and WebAssembly demos.',
  path: '/',
  image: 'https://adaengine.org/images/social/ada-preview-v2.png',
  type: 'website',
})
assert.deepEqual(createRouteSeo({ name: 'static-page', page: 'learn' }), {
  title: 'Learn Ada - Swift Game Engine Tutorials and Examples',
  description: 'Learn Ada with Swift game development guides, ECS fundamentals, rendering notes, physics examples, and links to source code.',
  path: '/learn',
  image: 'https://adaengine.org/images/social/ada-preview-v2.png',
  type: 'website',
})

const renderedArticle = markdownToHtml(`
## What is Ada?

### Entity Component System

### Entity Component System
`)
assert.match(renderedArticle.html, /<h2 id="what-is-ada">What is Ada\?<\/h2>/)
assert.match(renderedArticle.html, /<h3 id="entity-component-system">Entity Component System<\/h3>/)
assert.match(renderedArticle.html, /<h3 id="entity-component-system-2">Entity Component System<\/h3>/)
assert.deepEqual(renderedArticle.toc, [
  { id: 'what-is-ada', title: 'What is Ada?', level: 2 },
  { id: 'entity-component-system', title: 'Entity Component System', level: 3 },
  { id: 'entity-component-system-2', title: 'Entity Component System', level: 3 },
])

const renderedSwiftCodeBlock = markdownToHtml(`
\`\`\`swift
let engine = AdaEngine()
\`\`\`
`)
assert.doesNotMatch(renderedSwiftCodeBlock.html, /<figcaption>\s*<span>Swift<\/span>\s*<span>Swift<\/span>\s*<\/figcaption>/)
assert.match(renderedSwiftCodeBlock.html, /<figcaption>\s*<span><\/span>\s*<span>Swift<\/span>\s*<\/figcaption>/)

const renderedTitledCodeBlock = markdownToHtml(`
\`\`\`swift title="MovementSystem.swift"
let engine = AdaEngine()
\`\`\`
`)
assert.match(renderedTitledCodeBlock.html, /<figcaption>\s*<span>MovementSystem\.swift<\/span>\s*<span>Swift<\/span>\s*<\/figcaption>/)

const renderedYamlCodeBlock = markdownToHtml(`
\`\`\`yaml
version: 1.0.0
scene: Scene
\`\`\`
`)
assert.match(renderedYamlCodeBlock.html, /<figcaption>\s*<span><\/span>\s*<span>YAML<\/span>\s*<\/figcaption>/)
assert.match(renderedYamlCodeBlock.html, /<code class="language-yaml">/)
assert.match(renderedYamlCodeBlock.html, /<span class="hljs-attr">version:<\/span>/)

const renderedInlineMarkdown = markdownToHtml(
  'For more control, use [`EmptyWindow`](https://adaengine.org/adaengine-docs/documentation/adaapp/emptywindow) and [`disable(_:)`](https://adaengine.org/adaengine-docs/documentation/adaengine/defaultplugins/disable(_:)).',
)
assert.match(
  renderedInlineMarkdown.html,
  /use <a href="https:\/\/adaengine\.org\/adaengine-docs\/documentation\/adaapp\/emptywindow" target="_blank" rel="noreferrer"><code>EmptyWindow<\/code><\/a>/,
)
assert.match(
  renderedInlineMarkdown.html,
  /<a href="https:\/\/adaengine\.org\/adaengine-docs\/documentation\/adaengine\/defaultplugins\/disable\(_:\)" target="_blank" rel="noreferrer"><code>disable\(_:\)<\/code><\/a>/,
)
assert.doesNotMatch(renderedInlineMarkdown.html, /&lt;code&gt;/)

const robots = readFileSync('public/robots.txt', 'utf8')
assert.match(robots, /User-agent: \*/)
assert.match(robots, /Sitemap: https:\/\/adaengine\.org\/sitemap\.xml/)

const rss = readFileSync('public/rss.xml', 'utf8')
assert.match(rss, /<title>Ada News<\/title>/)
assert.match(rss, /<link>https:\/\/adaengine\.org\/blog<\/link>/)
assert.match(rss, /<guid isPermaLink="true">https:\/\/adaengine\.org\/articles\/introducing-adaengine-0-1-0<\/guid>/)
assert.match(rss, /<category>release<\/category>/)

const indexHtml = readFileSync('index.html', 'utf8')
assert.match(indexHtml, /<link rel="alternate" type="application\/rss\+xml" title="Ada News" href="https:\/\/adaengine\.org\/rss\.xml" \/>/)

const sitemap = readFileSync('public/sitemap.xml', 'utf8')
assert.match(sitemap, /<loc>https:\/\/adaengine\.org\/<\/loc>/)
assert.match(sitemap, /<loc>https:\/\/adaengine\.org\/learn<\/loc>/)
assert.match(sitemap, /<loc>https:\/\/adaengine\.org\/demos\/sprite-example<\/loc>/)

const llms = readFileSync('public/llms.txt', 'utf8')
assert.match(llms, /^# Ada/m)
assert.match(llms, /open-source Swift game engine/i)
assert.match(llms, /https:\/\/github\.com\/AdaEngine\/AdaEngine/)

const releaseArticleSource = readFileSync('src/content/articles/introducing-adaengine-0-1-0.md', 'utf8')
assert.match(releaseArticleSource, /author: "SpectralDragon"/)

const authorsSource = readFileSync('Resources/authors.json', 'utf8')
assert.match(authorsSource, /"avatar": "authors\/spectraldragon\.jpg"/)

const contentSource = readFileSync('src/content.ts', 'utf8')
assert.match(contentSource, /data-article-lightbox-image/)

const mainSource = readFileSync('src/main.ts', 'utf8')
assert.doesNotMatch(mainSource, /AdaEngine Team/)
assert.match(mainSource, /class="article-author article-author-link"/)
assert.match(mainSource, /class="article-author-avatar"/)
assert.match(mainSource, /class="article-author-arrow"/)
assert.match(mainSource, /assetFor\(`images\/\$\{path\}`\)/)
assert.match(mainSource, /class="article-image-lightbox"/)
assert.match(mainSource, /setupArticleImageLightbox\(\)/)
assert.match(mainSource, /rel="author noreferrer"/)
assert.match(mainSource, /https:\/\/docs\.adaengine\.org\//)
assert.match(mainSource, /https:\/\/docs\.adaengine\.org\/tutorials\/adaengine/)
assert.match(mainSource, /https:\/\/docs\.adaengine\.org\/adaecs\//)
assert.match(mainSource, /https:\/\/docs\.adaengine\.org\/adaphysics\//)
assert.match(mainSource, /https:\/\/docs\.adaengine\.org\/adaengine\//)
assert.match(mainSource, /https:\/\/docs\.adaengine\.org\/adarender\//)
assert.match(mainSource, /https:\/\/docs\.adaengine\.org\/adaaudio\//)
assert.match(mainSource, /https:\/\/discord\.gg\/JkEPE7nwDu/)
assert.doesNotMatch(mainSource, /https:\/\/discord\.gg\/adaengine/)
assert.match(mainSource, /class="footer-social-links"/)
assert.match(mainSource, /aria-label="\$\{t\("Ada on GitHub"\)\}"/)
assert.match(mainSource, /aria-label="\$\{t\("Ada on Discord"\)\}"/)
assert.match(mainSource, /Follow @ada_engine/)
assert.match(mainSource, /href="https:\/\/x\.com\/ada_engine"/)
assert.doesNotMatch(mainSource, /https:\/\/x\.com\/AdaEngine/)
assert.doesNotMatch(mainSource, /Follow @AdaEngine/)
assert.match(mainSource, /aria-label="\$\{t\("Ada on Telegram"\)\}"/)
assert.match(mainSource, /Failed to initialize page interactions/)
const homeSource = readFileSync('src/home/index.ts', 'utf8')
assert.match(homeSource, /<dialog id="viewer" aria-labelledby="media-title">/)
assert.match(homeSource, /id="dismiss"[^>]+aria-label="\$\{t\('Close'\)\}"[^>]+autofocus/)
assert.match(homeSource, /<video id="crossing".*?muted playsinline preload="none"/)
assert.match(homeSource, /id="studio-image".*?width="3840" height="2088"/)

const stylesheet = readFileSync('src/style.css', 'utf8')
assert.match(stylesheet, /@media \(max-width: 640px\) \{[\s\S]*?\.footer-blueprint-mark \{[\s\S]*?font-size: clamp\(42px, 13vw, 52px\)/)
const mobileReaderSurface = stylesheet.match(/\.article-mobile-reader-nav::before \{[\s\S]*?\n\s*\}/)?.[0] ?? ''
const mobileReaderSurfaceAnimation = stylesheet.match(/@keyframes articleMobileReaderSurfaceWobble \{[\s\S]*?\n\s*\}/)?.[0] ?? ''
const mobileReaderClosingSurface = stylesheet.match(/\.article-mobile-reader-nav\.is-closing::before \{[\s\S]*?\n\s*\}/)?.[0] ?? ''
const mobileReaderNavBlocks = Array.from(stylesheet.matchAll(/\.article-mobile-reader-nav \{[\s\S]*?\n\s*\}/g), ([block]) => block)
const mobileReaderNav = mobileReaderNavBlocks.find((block) => block.includes('--reader-capsule-height')) ?? ''
const mobileReaderButton = stylesheet.match(/\.article-mobile-reader-button \{[\s\S]*?\n\s*\}/)?.[0] ?? ''
const mobileReaderProgressBlocks = Array.from(stylesheet.matchAll(/\.article-mobile-progress \{[\s\S]*?\n\s*\}/g), ([block]) => block)
const mobileReaderProgress = mobileReaderProgressBlocks.find((block) => block.includes('inset: 1px')) ?? ''
const mobileReaderProgressFillBlocks = Array.from(stylesheet.matchAll(/\.article-mobile-progress span \{[\s\S]*?\n\s*\}/g), ([block]) => block)
const mobileReaderProgressFill = mobileReaderProgressFillBlocks.find((block) => block.includes('--reader-progress-fill')) ?? ''
const mobileTocSheetBlocks = Array.from(stylesheet.matchAll(/\.article-mobile-toc-sheet \{[\s\S]*?\n\s*\}/g), ([block]) => block)
const mobileTocSheet = mobileTocSheetBlocks.find((block) => block.includes('max-height: none')) ?? ''
assert.match(stylesheet, /--reader-capsule-radius: calc\(var\(--reader-capsule-height\) \/ 2\)/)
assert.match(stylesheet, /--reader-edge-bleed: 2px/)
assert.match(stylesheet, /--reader-surface-bg:/)
assert.match(stylesheet, /--reader-progress-fill:/)
assert.match(stylesheet, /--reader-content-delay: 0?\.5s/)
assert.match(mobileReaderNav, /height: calc\(var\(--reader-capsule-height\) \+ var\(--reader-edge-bleed\)\)/)
assert.match(mobileReaderButton, /height: var\(--reader-capsule-height\)/)
assert.match(mobileReaderSurface, /background: var\(--reader-surface-bg\)/)
assert.doesNotMatch(mobileReaderSurface, /border-radius: 999px/)
assert.doesNotMatch(mobileReaderSurface, /background: rgba\(13, 22, 38/)
assert.doesNotMatch(mobileReaderSurfaceAnimation, /border-radius: 999px/)
assert.match(mobileReaderClosingSurface, /animation: none/)
assert.match(mobileReaderProgress, /background: transparent/)
assert.match(mobileReaderProgressFill, /border-radius: inherit/)
assert.match(mobileTocSheet, /transition: opacity 0?\.16s ease var\(--reader-content-delay\)/)

assert.ok(readFileSync('index.html', 'utf8').includes(analyticsScript('async')), 'Analytics must not delay the site module')

for (const demo of readdirSync('public/demos', { withFileTypes: true })) {
  if (!demo.isDirectory()) continue

  const embedPath = join('public/demos', demo.name, 'embed.html')
  try {
    assert.ok(readFileSync(embedPath, 'utf8').includes(analyticsScript('defer')), embedPath)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
    throw error
  }
}

assert.deepEqual(resolveRoute('/download', '/'), { name: 'download' })
assert.deepEqual(resolveRoute('/adawebsite/download/', '/adawebsite/'), { name: 'download' })
assert.equal(createRouteSeo({ name: 'download' }).path, '/download')
assert.equal(appStoreURL, 'https://apps.apple.com/app/id6809145006')
const releaseFixture = (tag: string, names: string[]) => ({
  tag_name: tag, html_url: `https://github.com/AdaEngine/AdaEngine/releases/tag/${tag}`, draft: false, prerelease: false,
  assets: names.map(name => ({ name, browser_download_url: `https://github.com/AdaEngine/AdaEngine/releases/download/${tag}/${name}` })),
})
const installerRelease = releaseFixture('editor-v1.0-3', ['AdaEngine-1.0-3-macOS.zip', 'AdaEngine-windows.zip', 'AdaEngine-Linux.AppImage', 'AdaEngine-1.0-3-macOS.zip.sha256'])
const selectedRelease = selectDownloadCatalog([releaseFixture('2.0.0', []), installerRelease], '1.0')!.latest
assert.equal(selectedRelease.version, '1.0')
assert.equal(assetsFor('macos', selectedRelease).length, 1)
assert.equal(assetsFor('windows', selectedRelease).length, 1)
assert.equal(assetsFor('linux', selectedRelease).length, 1)
const staggeredRelease = selectDownloadCatalog([
  releaseFixture('v2.1.0', ['AdaStudio-v2.1.0-windows-x86_64.zip']),
  releaseFixture('editor-v2.0-3', ['AdaEngine-2.0-3-macOS.zip', 'AdaEngine-Linux.AppImage']),
])
assert.equal(staggeredRelease.latest.version, '2.1.0')
assert.equal(staggeredRelease.platforms.windows?.version, '2.1.0')
assert.equal(staggeredRelease.platforms.macos?.version, '2.0')
assert.equal(staggeredRelease.platforms.linux?.version, '2.0')
assert.equal(parseRelease({ ...installerRelease, prerelease: true }), undefined)
assert.equal(parseRelease({ ...installerRelease, html_url: 'javascript:alert(1)' }), undefined)
assert.equal(parseRelease({ ...installerRelease, assets: [{ name: 'bad.exe', browser_download_url: 'https://example.com/bad.exe' }] })?.assets.length, 0)

const canonicalInstaller = {
  ...installerRelease,
  html_url: installerRelease.html_url.replace('/AdaEngine/AdaEngine/', '/AdaEngine/Ada/'),
  assets: installerRelease.assets.map(asset => ({ ...asset, browser_download_url: asset.browser_download_url.replace('/AdaEngine/AdaEngine/', '/AdaEngine/Ada/') })),
}
assert.equal(assetsFor('macos', selectDownloadCatalog([canonicalInstaller], '1.0')!.latest).length, 1)
assert.equal(parseRelease(canonicalInstaller)?.url, canonicalInstaller.html_url)

const publishedAssets = [
  'AdaEngine-1.2.0-20261229-macOS.zip',
  'AdaEngine-1.2.0-20261230-macOS-arm64.zip',
  'AdaStudio-Setup-1.2.0-windows-x86_64.exe',
  'AdaStudio-Setup-1.2.0-hotfix.1-windows-x86_64.exe',
  'AdaStudio-v1.2.0-windows-x86_64.zip',
  'AdaStudio-1.2.0-hotfix.1-windows-x86_64.zip',
  'AdaStudio-1.2.0-x86_64-linux.tar.gz',
  'AdaStudio-1.2.0-hotfix.1-x86_64-linux.tar.gz',
  'adastudio.exe',
  'adastudio-macos-universal',
  'adastudio-linux-x86_64',
  'adastudio-linux-aarch64',
]
const actual = releaseFixture('v1.2.0', [...publishedAssets, 'AdaStudio-Setup-1.2.0-hotfix.1-windows-x86_64.exe.sha256', 'ada-studio-docs.json'])
const actualParsed = parseRelease(actual)!
const names = (assets: { name: string }[]) => assets.map(asset => asset.name)
const windows = packageAssetsFor('windows', actualParsed)
assert.deepEqual(names(windows.preferred), [publishedAssets[3], publishedAssets[5]])
assert.deepEqual(windows.preferred.map(assetLabel), ['Installer', 'Portable ZIP'])
assert.deepEqual(names(windows.earlier), [publishedAssets[2], publishedAssets[4]])
assert.deepEqual(names(windows.cli), [publishedAssets[8]])
const mac = packageAssetsFor('macos', actualParsed)
assert.deepEqual(names(mac.preferred), [publishedAssets[1]])
assert.equal(assetArchitecture(mac.preferred[0]), 'ARM64')
assert.deepEqual(names(mac.earlier), [publishedAssets[0]])
assert.equal(assetArchitecture(mac.earlier[0]), '', 'Do not infer Intel support from an unnamed architecture')
assert.deepEqual(names(mac.cli), [publishedAssets[9]])
const linux = packageAssetsFor('linux', actualParsed)
assert.deepEqual(names(linux.preferred), [publishedAssets[7]])
assert.deepEqual(names(linux.earlier), [publishedAssets[6]])
assert.deepEqual(names(linux.cli), [publishedAssets[10], publishedAssets[11]])
assert.deepEqual(names(fallbackRelease.assets).sort(), [...publishedAssets].sort())
assert.equal(selectDownloadCatalog([installerRelease]).latest.version, '1.2.0', 'Do not let a stale feed downgrade known release')
assert.equal(cachedVersionDownloadCatalog('1.2.0')?.latest.url, 'https://github.com/AdaEngine/Ada/releases/tag/v1.2.0')
assert.equal(cachedVersionDownloadCatalog('1.3.0'), undefined, 'Never substitute a different version for a pinned request')
const oldSnapshot = releaseFixture('v1.2.0', [publishedAssets[2]])
const merged = selectDownloadCatalog([oldSnapshot], '1.2.0')!
assert.deepEqual(names(packageAssetsFor('windows', merged.latest).preferred), [publishedAssets[3], publishedAssets[5]])
assert.equal(selectDownloadCatalog([releaseFixture('v1.10.0', ['AdaStudio-windows.zip']), actual]).latest.version, '1.10.0', 'Sort version components numerically')

const originalFetch = globalThis.fetch
try {
  globalThis.fetch = async () => { throw new Error('Offline fixture') }
  assert.equal((await loadDownloadCatalog()).latest.version, '1.2.0')
  assert.equal((await loadVersionDownloadCatalog('1.2.0'))?.latest.version, '1.2.0')
  assert.equal(await loadVersionDownloadCatalog('9.9.9'), undefined)
  globalThis.fetch = async () => new Response(null, { status: 403 })
  assert.equal((await loadDownloadCatalog()).latest.version, '1.2.0')
  const requests: string[] = []
  globalThis.fetch = async url => {
    requests.push(String(url))
    return Response.json(releaseFixture('v1.3.0', ['AdaStudio-1.3.0-windows-x64.exe']))
  }
  assert.equal((await loadVersionDownloadCatalog('1.3.0'))?.latest.version, '1.3.0')
  assert.deepEqual(requests, ['https://api.github.com/repos/AdaEngine/Ada/releases/tags/v1.3.0'])
} finally { globalThis.fetch = originalFetch }

assert.equal(playgroundURL('adaengine.org'), 'https://cloud.adaengine.org/games')
assert.equal(playgroundURL('store-test.adaengine.org'), 'https://cloud-test.adaengine.org/games')
assert.equal(playgroundURL('cloud.adaengine.org'), 'https://cloud.adaengine.org/games')
assert.equal(playgroundURL('adaengine.org', 'https://preview.example.test'), 'https://preview.example.test/games')
