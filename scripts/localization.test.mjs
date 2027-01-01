import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { build } from 'vite'
import { Window } from 'happy-dom'
import { initialLocale, localizedPath, preferredLocale, localeStorageKey, localeFromPath, withoutLocale } from '../src/localization.ts'
import { hrefFor, normalizeRoutePath, resolveRoute } from '../src/routing.ts'

const output = mkdtempSync(join(tmpdir(), 'ada-localization-'))
after(() => rmSync(output, { recursive: true, force: true }))
// Keep lazy DOM mutations intact when flattening the production chunks into one test IIFE.
await build({ configFile: false, publicDir: false, logLevel: 'silent', define: { 'import.meta.env.VITE_CLOUD_STANDALONE_SITE': 'true' }, build: {
  outDir: output, rollupOptions: { treeshake: false }, lib: { entry: resolve('src/main.ts'), formats: ['iife'], name: 'AdaWebsite', fileName: () => 'site.js' },
} })
const code = readFileSync(join(output, 'site.js'), 'utf8')
const manifest = JSON.parse(readFileSync('public/demos/manifest.json', 'utf8'))
async function page(path, run, { languages = ['en-US'], saved, storageBlocked = false, saveData = false, hostname = 'adaengine.org', services = false, signedIn = false, releaseFeed, exactRelease } = {}) {
  const w = new Window({ url: 'https://' + hostname + path })
  const redirects = [], navigations = []
  w.location.assign = url => { navigations.push(url) }
  w.location.replace = url => { redirects.push(url) }
  Object.defineProperty(w.navigator, 'languages', { value: languages })
  if (saveData) Object.defineProperty(w.navigator, 'connection', { value: { saveData: true } })
  if (saved) w.localStorage.setItem(localeStorageKey, saved)
  if (storageBlocked) Object.defineProperty(w, 'localStorage', { get() { throw new Error('Storage blocked') } })
  const requests = []
  w.fetch = async url => {
    requests.push(String(url))
    if (services && String(url).startsWith('/v1/')) {
      const path = String(url).split('?')[0]
      const asset = { id: 'asset-1', title: 'Home', description: 'An author description in English', authorName: 'Creator', category: 'textures', rating: 0, reviewCount: 0, downloads: 42, cover: 'image-1', gallery: [], license: 'MIT', version: '1.0.0', bytes: 42000 }
      const data = {
        '/v1/legal': {}, '/v1/availability': { cloudServicesAvailable: false },
        '/v1/me': signedIn ? { id: 'owner', accountId: 'owner', name: 'Home' } : null,
        '/v1/store/categories': { categories: ['2d', '3d', 'textures'], licenses: ['MIT'], limits: { imageBytes: 5000000, galleryImages: 8, archiveBytes: 300000000 } },
        '/v1/store/assets': { total: 1, items: [asset] },
        '/v1/store/assets/asset-1': asset, '/v1/store/assets/asset-1/reviews': [],
        '/v1/auth/exchange': {}, '/v1/catalog': [],
      }[path]
      if (data === undefined) throw new Error('Unexpected service endpoint: ' + path)
      return Response.json(data)
    }
    if (String(url).startsWith('https://api.github.com/repos/AdaEngine/Ada/releases/tags/')) {
      const tag = decodeURIComponent(String(url).split('/').at(-1))
      const release = exactRelease?.tag_name === tag ? exactRelease : releaseFeed?.find(item => item.tag_name === tag)
      return release ? Response.json(release) : new Response(null, { status: 404 })
    }
    if (releaseFeed && String(url).startsWith('https://api.github.com/repos/AdaEngine/Ada/releases?')) return Response.json(releaseFeed)
    if (String(url).endsWith('demos/manifest.json')) return Response.json(manifest)
    if (String(url).endsWith('.swift')) return new Response('let demo = 1')
    throw new Error('Offline fixture')
  }
  w.document.body.innerHTML = '<div id="app"></div>'
  try {
    w.eval(code)
    for (let i = 0; i < 10; i++) await new Promise(resolve => setImmediate(resolve))
    await run(w.document, w, redirects, navigations, requests)
  } finally { await w.happyDOM.close() }
}

test('locale priority is URL, saved choice, browser languages, then English', () => {
  assert.equal(initialLocale('/ru/download', 'en', ['en-US']), 'ru')
  assert.equal(initialLocale('/download', 'en', ['ru-RU']), 'en')
  assert.equal(initialLocale('/download', 'ru', ['en-US']), 'ru')
  assert.equal(initialLocale('/download', null, ['ru-RU', 'en-US']), 'ru')
  assert.equal(initialLocale('/download', null, ['en-US', 'ru-RU']), 'en')
  assert.equal(initialLocale('/download', 'invalid', ['ja-JP']), 'en')
  assert.equal(preferredLocale(['RU_ru']), 'ru')
  assert.equal(preferredLocale([]), 'en')
})

test('prefix handling respects route boundaries, trailing slashes and preview base paths', () => {
  for (const path of ['/', '/build', '/download', '/studio', '/pricing', '/legal/offer', '/legal/details', '/legal/privacy', '/legal/terms', '/legal/gdpr', '/blog', '/learn', '/demos/sprite-example', '/articles/introducing-adaengine-1-0-0', '/community', '/donate']) {
    const ru = localizedPath(path, 'ru')
    assert.deepEqual(resolveRoute(ru, '/'), resolveRoute(path, '/'))
    assert.deepEqual(resolveRoute(hrefFor(ru, '/preview/'), '/preview/'), resolveRoute(path, '/'))
    assert.equal(localizedPath(ru, 'en'), path)
    assert.equal(localizedPath(ru, 'ru'), ru)
  }
  assert.equal(localeFromPath('/russian'), 'en')
  assert.equal(withoutLocale('/russian'), '/russian')
  assert.equal(normalizeRoutePath('/preview/ru/download/', '/preview/'), '/ru/download')
  assert.deepEqual(resolveRoute('/ru/missing', '/'), { name: 'not-found', path: '/missing' })
})

for (const [prefix, label, playground] of [
  ['', 'Build with Ada', 'https://cloud.adaengine.org/games?lang=en'],
  ['/ru', 'Создавайте с Ada', 'https://cloud.adaengine.org/ru/games'],
]) {
  test(`Header and home lead to the build page at ${prefix}/build`, () => page(prefix || '/', doc => {
    for (const selector of ['.header nav li:last-child a', '.hero-actions .primary']) {
      const link = doc.querySelector(selector)
      assert.equal(link.textContent.trim(), label)
      assert.equal(link.getAttribute('href'), prefix + '/build')
    }
  }))

  test(`Build options at ${prefix}/build link to Playground, the CLI guide and Studio downloads`, () => page(prefix + '/build', doc => {
    assert.equal(doc.querySelector('h1').textContent.trim(), label)
    assert.equal(doc.querySelector('link[rel=canonical]').href, 'https://adaengine.org' + prefix + '/build')
    assert.equal(doc.querySelector('nav [aria-current="page"]').getAttribute('href'), prefix + '/build')
    assert.deepEqual(Array.from(doc.querySelectorAll('main a'), link => link.getAttribute('href')), [
      playground, 'https://docs.adaengine.org/adaengine/studiocli/', prefix + '/download',
    ])
  }))

  test(`Agent setup at ${prefix}/build copies the localized prompt shown in the preview`, () => page(prefix + '/build', async (doc, w) => {
    const card = doc.querySelector('.build-cli')
    for (const agent of ['Codex', 'Claude Code', 'Grok Build', 'Antigravity']) assert.ok(card.textContent.includes(agent))
    let copied
    w.navigator.clipboard.writeText = async value => { copied = value }
    card.querySelector('button').click()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(copied, card.querySelector('textarea').value)
    for (const asset of ['adastudio.exe', 'adastudio-macos-universal', 'adastudio-linux-x86_64', 'adastudio-linux-aarch64']) {
      assert.ok(copied.includes(asset), `Missing release asset ${asset}`)
    }
    assert.match(copied, /\.\/adastudio\.exe install latest --format json/)
    assert.match(copied, /shasum -a 256/)
    assert.match(copied, /sha256sum/)
    assert.match(copied, /https:\/\/docs\.adaengine\.org\/adaengine\/studiocli\//)
    assert.match(copied, /adastudio setup <client> --dry-run/)
    assert.match(copied, /adastudio validate/)
    assert.match(copied, prefix ? /Создай/ : /Create/)
    assert.equal(card.querySelector('[role="status"]').textContent, prefix ? 'Скопировано' : 'Copied')
  }))
}

test('A blocked clipboard opens the prompt for manual copying', () => page('/build', async (doc, w) => {
  w.navigator.clipboard.writeText = async () => { throw new Error('Denied') }
  const card = doc.querySelector('.build-cli')
  card.querySelector('button').click()
  await new Promise(resolve => setImmediate(resolve))
  assert.ok(card.querySelector('details').open)
  assert.equal(doc.activeElement, card.querySelector('textarea'))
  assert.match(card.querySelector('[role="status"]').textContent, /manually/)
}))

test('Russian download page localizes dynamic cards and keeps page, query and hash when switching', () => page('/ru/download?from=home#mac', (doc, w, _redirects, navigations) => {
  assert.equal(doc.documentElement.lang, 'ru')
  assert.equal(doc.querySelector('h1').textContent, 'Скачать Ada')
  assert.match(doc.querySelector('[data-download-cards]').textContent, /Установщик|ZIP-архив/)
  assert.equal(doc.querySelector('.navigation-item-link').getAttribute('href'), '/ru')
  assert.equal(doc.querySelector('link[rel=canonical]').href, 'https://adaengine.org/ru/download')
  const picker = doc.querySelector('[data-site-language]')
  assert.equal(picker.value, 'ru')
  picker.value = 'en'
  picker.dispatchEvent(new w.Event('change', { bubbles: true }))
  assert.deepEqual(navigations, ['https://adaengine.org/download?from=home#mac'])
  assert.equal(w.localStorage.getItem(localeStorageKey), 'en')
}))

test('saved English choice overrides a Russian system and stays unprefixed', () => page('/download', doc => {
  assert.equal(doc.documentElement.lang, 'en')
  assert.equal(doc.querySelector('h1').textContent, 'Download Ada')
  assert.equal(doc.querySelector('[data-site-language]').value, 'en')
}, { languages: ['ru-RU'], saved: 'en' }))

test('a first visit uses the system language without losing query or fragment', () => page('/download?source=test#mac', (_doc, _w, redirects) => {
  assert.deepEqual(redirects, ['/ru/download?source=test#mac'])
}, { languages: ['ru-RU', 'en-US'] }))

test('English fallback does not redirect visitors with unsupported languages', () => page('/download', (doc, _w, redirects) => {
  assert.equal(doc.documentElement.lang, 'en')
  assert.deepEqual(redirects, [])
}, { languages: ['ja-JP'] }))

test('home uses the site navigation and keeps its only language picker in the footer', async () => {
  for (const prefix of ['', '/ru']) {
    await page(prefix || '/', doc => {
      assert.equal(doc.querySelectorAll('[data-site-language]').length, 1)
      assert.equal(doc.querySelector('footer [data-site-language]').value, prefix ? 'ru' : 'en')
      assert.equal(doc.querySelector('.header #language-link, .header [data-site-language], .header #motion'), null)
      for (const path of ['studio', 'pricing', 'blog', 'demos', 'learn', 'community', 'donate']) {
        assert.ok(doc.querySelector(`.header nav a[href="${prefix}/${path}"]`), path)
      }
      assert.equal(doc.querySelector('.editor-note a').getAttribute('href'), prefix + '/download')
      assert.deepEqual([...doc.querySelectorAll('main > section')].map(s => s.id), ['top', 'news', 'games', 'engines', 'features'])
      assert.match(doc.querySelector('h1').textContent, prefix ? /ИИ-агентами/ : /AI agents/)
      assert.match(doc.querySelector('.hero p').textContent, /Swift/)
      assert.equal(doc.querySelector('.more-news').getAttribute('href'), prefix + '/blog')
      assert.equal(doc.querySelectorAll('.news-item').length, 3)
      for (const date of doc.querySelectorAll('.news-item time')) assert.match(date.dateTime, /^\d{4}-\d{2}-\d{2}$/)
      const ids = [...doc.querySelectorAll('[id]')].map(el => el.id)
      assert.equal(new Set(ids).size, ids.length)
      for (const img of doc.querySelectorAll('main img[src], main video[src]')) {
        const path = img.getAttribute('src')
        assert.ok(statSync('public' + path).size > 0, path)
      }
    })
  }
})

test('links from the home and news pages open the English 1.2 preview and its two scenes', async () => {
  const route = '/articles/introducing-adaengine-1-2-0/'
  const source = readFileSync('.' + route + 'index.html', 'utf8')
  assert.doesNotMatch(source, /Local release draft|noindex|localhost|127\.0\.0\.1/)
  for (const prefix of ['', '/ru']) {
    await page(prefix || '/', doc => {
      for (const [selector, hash] of [['.lead-story', ''], ['.to-robots', '#spatial-adaui'], ['.to-storm', '#movie-maker'], ['.release-link', '#movie-maker']]) {
        const link = doc.querySelector(selector)
        assert.equal(link.getAttribute('href'), route + hash)
        assert.equal(link.hreflang, 'en')
        if (hash) assert.ok(source.includes(`id="${hash.slice(1)}"`))
      }
    })
    await page(prefix + '/blog', doc => assert.equal(doc.querySelector('.blog-entry-card').getAttribute('href'), route))
  }
})

const desktopReleaseFixture = (version, names = [`AdaStudio-${version}-windows-x64.exe`]) => ({
  tag_name: 'v' + version,
  html_url: 'https://github.com/AdaEngine/Ada/releases/tag/v' + version,
  assets: names.map(name => ({
    name, browser_download_url: `https://github.com/AdaEngine/Ada/releases/download/v${version}/${name}`,
  })),
})
const publishedDesktopPackages = [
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
function assertDownloadPackages(doc, russian) {
  const card = platform => doc.getElementById('download-' + platform).closest('article')
  const names = (platform, selector) => [...card(platform).querySelectorAll(selector)].map(link => link.href.split('/').at(-1))
  assert.equal(doc.querySelector('[data-download-cards]').hidden, false)
  assert.deepEqual(names('windows', 'a.header-buttons'), [publishedDesktopPackages[3], publishedDesktopPackages[5]])
  assert.match(card('windows').querySelectorAll('a.header-buttons')[0].textContent, russian ? /Установщик/ : /Installer/)
  assert.match(card('windows').querySelectorAll('a.header-buttons')[1].textContent, russian ? /Портативный ZIP/ : /Portable ZIP/)
  assert.deepEqual(names('macos', 'a.header-buttons'), [publishedDesktopPackages[1]])
  assert.match(card('macos').querySelector('a.header-buttons').textContent, /ARM64/)
  assert.deepEqual(names('linux', 'a.header-buttons'), [publishedDesktopPackages[7]])
  assert.match(card('windows').querySelector('details summary').textContent, russian ? /Предыдущие сборки/ : /Earlier builds/)
  assert.deepEqual(names('windows', 'details:first-of-type a'), [publishedDesktopPackages[2], publishedDesktopPackages[4]])
  assert.deepEqual(names('windows', 'details:last-of-type a'), [publishedDesktopPackages[8]])
  assert.match(card('windows').querySelector('details:last-of-type summary').textContent, russian ? /Инструменты CLI/ : /CLI tools/)
  assert.deepEqual(names('macos', 'details:first-of-type a'), [publishedDesktopPackages[0]])
  assert.deepEqual(names('macos', 'details:last-of-type a'), [publishedDesktopPackages[9]])
  assert.deepEqual(names('linux', 'details:last-of-type a'), [publishedDesktopPackages[10], publishedDesktopPackages[11]])
  for (const link of doc.querySelectorAll('[data-download-cards] a[href*="/releases/download/"]')) {
    assert.match(link.href, /github\.com\/AdaEngine\/Ada\/releases\/download\/v1\.2\.0\//)
  }
}
test('the verified 1.2 download packages render in English and Russian even without GitHub API access', async () => {
  for (const [prefix, russian] of [['', false], ['/ru', true]]) {
    await page(prefix + '/download?version=1.2.0', doc => {
      assertDownloadPackages(doc, russian)
      assert.equal(doc.querySelector('[data-version-release-link]').href, 'https://github.com/AdaEngine/Ada/releases/tag/v1.2.0')
      assert.equal(doc.querySelector('.platform-download-ios'), null)
    })
    await page(prefix + '/download', doc => {
      assertDownloadPackages(doc, russian)
      assert.equal(doc.querySelector('[data-download-version]').textContent, 'v1.2.0')
      assert.ok(doc.querySelector('.platform-download-ios'))
    }, { releaseFeed: [desktopReleaseFixture('1.0.0')] })
    await page(prefix + '/download?version=1.2.0', doc => {
      assertDownloadPackages(doc, russian)
    }, { releaseFeed: [desktopReleaseFixture('1.2.0', [...publishedDesktopPackages, publishedDesktopPackages[3] + '.sha256'])] })
  }
})
test('a pinned download route never substitutes installers from another release, and links to GitHub', async () => {
  await page('/ru/download?version=1.4.0', doc => {
    assert.match(doc.querySelector('h1').textContent, /Скачать Ada Studio 1\.4\.0/)
    assert.match(doc.querySelector('[data-version-download-status]').textContent, /Не удалось загрузить список/)
    assert.equal(doc.querySelector('[data-version-release-link]').href, 'https://github.com/AdaEngine/Ada/releases')
    assert.equal(doc.querySelector('[data-download-cards] a'), null)
  }, { releaseFeed: [desktopReleaseFixture('1.3.0'), desktopReleaseFixture('1.1.0')] })
  // The exact tag can be available even when it is omitted from the first feed page.
  await page('/download?version=1.3.0', (doc, _w, _redirects, _navigations, requests) => {
    const installers = doc.querySelectorAll('[data-download-cards] a[href*="/releases/download/"]')
    assert.equal(installers.length, 1)
    assert.match(installers[0].href, /\/v1\.3\.0\//)
    assert.ok(requests.includes('https://api.github.com/repos/AdaEngine/Ada/releases/tags/v1.3.0'))
    assert.ok(!requests.some(url => url.includes('/releases?')))
  }, { releaseFeed: [desktopReleaseFixture('1.2.0')], exactRelease: desktopReleaseFixture('1.3.0') })
})

test('the 1.2 preview ships its linked media, cover and chapter anchors', async () => {
  const route = '/articles/introducing-adaengine-1-2-0/'
  const w = new Window({ url: 'https://adaengine.org' + route })
  try {
    for (const entry of ['index.html', 'media/winter-lens.html']) {
      const base = new URL(entry, w.location.href)
      const source = readFileSync('.' + base.pathname, 'utf8')
      const doc = new w.DOMParser().parseFromString(source, 'text/html')
      for (const el of doc.querySelectorAll('[href], [src], [poster]')) {
        for (const attr of ['href', 'src', 'poster']) {
          const value = el.getAttribute(attr)
          if (!value) continue
          const url = new URL(value, base)
          if (value.startsWith('#')) assert.ok(doc.getElementById(value.slice(1)), value)
          if (url.origin !== base.origin || url.pathname.endsWith('/')) continue
          const path = /\.(js|css|html)$/.test(url.pathname) ? '.' + url.pathname : 'public' + url.pathname
          assert.ok(statSync(path).size > 0, path)
        }
      }
    }
  } finally { await w.happyDOM.close() }
})

test('the mobile menu closes on Escape or when focus leaves the header', () => page('/', (doc, w) => {
  const button = doc.querySelector('.burger-container')
  const link = doc.querySelector('.header .navigation-item-link')
  button.click()
  assert.equal(button.getAttribute('aria-expanded'), 'true')
  link.focus()
  link.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.equal(button.getAttribute('aria-expanded'), 'false')
  assert.equal(doc.activeElement, button)
  button.click()
  link.focus()
  doc.querySelector('.hero-actions .primary').focus()
  assert.equal(button.getAttribute('aria-expanded'), 'false')
  assert.ok(!doc.body.classList.contains('menu-opened'))
}))

test('data saving keeps the poster, editor, and all feature panels accessible without autoplay', () => page('/', doc => {
  assert.equal(doc.documentElement.dataset.motion, 'off')
  assert.equal(doc.querySelector('#crossing').hasAttribute('src'), false)
  assert.ok(!doc.querySelector('.editor').inert)
  for (const tab of doc.querySelectorAll('.topics [role=tab]')) {
    tab.click()
    const panel = doc.getElementById(tab.getAttribute('aria-controls'))
    assert.equal(panel.hidden, false)
    const video = panel.querySelector('video')
    if (video) {
      assert.ok(video.controls && video.paused)
      assert.ok(video.getAttribute('poster'))
    }
  }
}, { saveData: true }))

test('showcases update the active game and the localized media dialog', () => page('/ru', doc => {
  assert.equal(doc.querySelector('#game-title').textContent, 'Medival God')
  doc.querySelector('#next').click()
  assert.equal(doc.querySelector('#game-title').textContent, 'Zerg Rush')
  assert.equal(doc.querySelector('#play-zerg').getAttribute('href'), '/ru/demos/zerg-rush')
  doc.querySelector('#prev').click()
  assert.equal(doc.querySelector('#play-zerg').hidden, true)
  doc.querySelector('#inspect').click()
  assert.ok(doc.querySelector('#viewer').open)
  assert.match(doc.querySelector('#media-title').textContent, /Storm Pass/)
  assert.match(doc.querySelector('#dismiss').getAttribute('aria-label'), /Закрыть/)
  doc.querySelector('#dismiss').click()
  assert.equal(doc.querySelector('#viewer').open, false)
}))

test('localized feature tabs support the keyboard, light slider and tilemap switch', () => page('/ru', (doc, w) => {
  const slider = doc.querySelector('#compare')
  slider.value = '72'
  slider.dispatchEvent(new w.Event('input'))
  assert.match(slider.getAttribute('aria-valuetext'), /72%.*13.*28%.*14/)
  doc.querySelector('#light-tab').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'End', bubbles: true }))
  assert.equal(doc.querySelector('#script-tab').getAttribute('aria-selected'), 'true')
  assert.equal(doc.querySelector('#script-panel').hidden, false)
  assert.match(doc.querySelector('#script-panel p').textContent, /AdaScript/)
  doc.querySelector('#map-tab').click()
  assert.equal(doc.querySelector('#script-panel').hidden, true)
  doc.querySelector('.map-switch').click()
  assert.equal(doc.querySelector('#tile-editor').getAttribute('aria-hidden'), 'true')
  assert.equal(doc.querySelector('#tile-game').getAttribute('aria-hidden'), 'false')
}))

for (const [route, heading] of [['studio', 'Ваша следующая игра.'], ['learn', 'Изучайте Ada'], ['community', 'Присоединяйтесь к сообществу'], ['donate', 'Поддержите Ada'], ['blog', 'Новости движка'], ['demos', 'Демо Ada']]) {
  test(`Russian ${route} page renders with a footer language switcher`, () => page(`/ru/${route}`, doc => {
    assert.match(doc.querySelector('h1').textContent, new RegExp(heading))
    assert.equal(doc.querySelector('[data-site-language]').value, 'ru')
  }))
}

test('Russian demo pages localize catalog entries and retain original source and embed URLs', () => page('/ru/demos/sprite-example', doc => {
  assert.equal(doc.querySelector('h1').textContent, 'Спрайт')
  assert.equal(doc.querySelector('iframe').getAttribute('src'), '/demos/sprite-example/embed.html')
  assert.doesNotMatch(doc.querySelector('iframe').getAttribute('allow'), /xr-spatial-tracking/)
  assert.match(doc.querySelector('code').textContent, /let demo = 1/)
}))

test('the localized WebXR room grants headset access and links to the published source', () => page('/ru/demos/webxr-room', doc => {
  const player = doc.querySelector('iframe')
  assert.equal(doc.querySelector('h1').textContent, 'Комната WebXR')
  assert.equal(player.getAttribute('src'), '/demos/webxr-room/embed.html')
  assert.match(player.getAttribute('allow'), /xr-spatial-tracking/)
  assert.match(doc.querySelector('a[href*="github.com/AdaEngine/AdaExamples/blob/"]').href, /\/WebXRRoom\/OpenXRRoom\.swift$/)
}))

test('both WebGPU benchmarks appear in Demos and open the correct workload and language', async () => {
  const benchmarks = [['firefly-current', 'fireflies'], ['orbital-foundry', 'foundry']]
  for (const [prefix, lang] of [['', 'en'], ['/ru', 'ru']]) {
    await page(prefix + '/demos', doc => {
      for (const [slug] of benchmarks) assert.ok(doc.querySelector(`.demo-card[href="${prefix}/demos/${slug}"]`))
    })
    for (const [slug, scene] of benchmarks) {
      await page(`${prefix}/demos/${slug}`, doc => {
        const player = doc.querySelector('.demo-player iframe')
        assert.ok(player)
        const url = new URL(player.src)
        assert.equal(url.searchParams.get('scene'), scene)
        assert.equal(url.searchParams.get('lang'), lang)
        assert.ok(statSync('public' + url.pathname).size > 0)
      })
    }
  }
})

test('original articles are marked as English inside the Russian site', () => page('/ru/articles/introducing-adaengine-1-0-0', doc => {
  assert.equal(doc.querySelector('.article-content').lang, 'en')
  assert.match(doc.querySelector('.article-language-note').textContent, /на английском языке/)
  assert.equal(doc.querySelector('.article-back-link').getAttribute('href'), '/ru/blog')
}))

test('language dropdown remains usable when storage is unavailable', () => page('/ru/download', (doc, w, _redirects, navigations) => {
  const picker = doc.querySelector('[data-site-language]')
  picker.value = 'en'
  assert.doesNotThrow(() => picker.dispatchEvent(new w.Event('change', { bubbles: true })))
  assert.deepEqual(navigations, ['https://adaengine.org/download?lang=en'])
}, { storageBlocked: true }))

test('an explicit English choice works across navigation with storage blocked and a Russian system', () => page('/download?lang=en', (doc, w, redirects, navigations) => {
  assert.equal(doc.documentElement.lang, 'en')
  assert.deepEqual(redirects, [])
  assert.equal(doc.querySelector('.navigation-item-link').getAttribute('href'), '/?lang=en')
  const picker = doc.querySelector('[data-site-language]')
  picker.value = 'ru'
  picker.dispatchEvent(new w.Event('change', { bubbles: true }))
  assert.deepEqual(navigations, ['https://adaengine.org/ru/download?lang=ru'])
}, { languages: ['ru-RU'], storageBlocked: true }))


test('standalone Russian Cloud localizes sign-in, terms and navigation with a footer picker', () => page('/ru/cloud', (doc, w, _redirects, navigations) => {
  assert.match(doc.querySelector('.cloud-signin').textContent, /Войти в Ada/)
  assert.equal(doc.querySelector('.cloud-provider-apple img').getAttribute('src'), '/images/auth/apple-sign-in-white-ru.png')
  assert.match(doc.querySelector('.cloud-signin').textContent, /Отправить код/)
  assert.equal(doc.querySelector('.cloud-agreement a').getAttribute('href'), '/ru/legal/terms')
  assert.equal(doc.querySelector('[data-site-language]').value, 'ru')
  const picker = doc.querySelector('[data-site-language]'); picker.value = 'en'
  picker.dispatchEvent(new w.Event('change', { bubbles: true }))
  assert.deepEqual(navigations, ['https://adaengine.org/cloud'])
}, { services: true }))

test('OAuth completion retains the Russian Cloud path', () => page('/ru/cloud?code=callback', (doc, w) => {
  assert.equal(w.location.pathname, '/ru/cloud')
  assert.equal(w.location.search, '')
  assert(doc.querySelector('.cloud-signin'))
}, { services: true }))

test('Cloud root on its own hostname uses the localized account application and website links', () => page('/ru', doc => {
  assert(doc.querySelector('.cloud-signin'))
  assert.equal(doc.querySelector('.header-logo').getAttribute('href'), 'https://adaengine.org/ru')
}, { hostname: 'cloud.adaengine.org', services: true }))

test('Russian Store translates filters and account UI while preserving creator text', () => page('/ru/store', (doc, w, _redirects, navigations) => {
  assert.match(doc.querySelector('.store-hero').textContent, /Бесплатные ресурсы/)
  assert.equal(doc.querySelector('.store-card h3').textContent, 'Home')
  assert.equal(doc.querySelector('.store-card .store-eyebrow').textContent, 'Текстуры')
  assert.match(doc.querySelector('.store-account-actions').textContent, /Мои ресурсы/)
  assert.equal(doc.querySelector('.store-account-actions a').getAttribute('href'), 'https://cloud.adaengine.org/ru/cloud')
  const picker = doc.querySelector('[data-site-language]'); picker.value = 'en'
  picker.dispatchEvent(new w.Event('change', { bubbles: true }))
  assert.deepEqual(navigations, ['https://adaengine.org/store'])
}, { services: true, signedIn: true }))

test('Store root supports Russian on its own hostname and sign-in stays on the Store origin', () => page('/ru', doc => {
  assert(doc.querySelector('.store-hero'))
  assert.equal(doc.querySelector('.store-account-actions a').getAttribute('href'), '/ru/cloud')
  assert.equal(doc.querySelector('.header-logo').getAttribute('href'), 'https://adaengine.org/ru')
}, { hostname: 'store.adaengine.org', services: true }))


test('Store publishing form localizes fields without rewriting default creator content', () => page('/ru/store', (doc, w) => {
  doc.querySelector('.store-hero .store-primary').onclick(new w.MouseEvent('click', { bubbles: true }))
  const form = doc.querySelector('.store-form')
  assert(form)
  assert.match(form.textContent, /Название ресурса/)
  assert.match(form.textContent, /Отображаемое имя автора/)
  assert.match(form.textContent, /Опубликовать бесплатный ресурс/)
  assert.equal(form.querySelector('input').value, '')
}, { services: true, signedIn: true }))

test('Store detail and review UI translate while asset title and description stay original', () => page('/ru/store', async (doc, w) => {
  doc.querySelector('.store-card').onclick(new w.MouseEvent('click', { bubbles: true }))
  for (let i = 0; i < 10; i++) await new Promise(resolve => setImmediate(resolve))
  assert.equal(doc.querySelector('.store-dialog h2').textContent, 'Home')
  assert.equal(doc.querySelector('.store-description').textContent, 'An author description in English')
  assert.match(doc.querySelector('.store-dialog').textContent, /Отзывы сообщества/)
  assert.equal(doc.querySelector('[aria-label="Ваш отзыв"]').placeholder, 'Как этот ресурс проявил себя в вашем проекте?')
  assert.equal(doc.querySelector('.store-detail-actions a').getAttribute('href'), '/v1/store/assets/asset-1/download')
}, { services: true, signedIn: true }))

for (const product of ['cloud', 'store']) {
  test(`${product} keeps an English choice in internal links when storage is blocked`, () => page(`/${product}?lang=en`, doc => {
    const link = doc.querySelector(product === 'cloud' ? '.cloud-navigation a[href^="/cloud"]' : '.store-account-actions a')
    assert.equal(link.getAttribute('href'), '/cloud?lang=en')
  }, { services: true, storageBlocked: true, languages: ['ru-RU'] }))
}


test('standalone Cloud catalog stays on the localized host instead of redirecting to itself', () => page('/ru/games', (doc, _w, redirects) => {
  assert.match(doc.querySelector('.cloud-grid').textContent, /Открытые игры/)
  assert.equal(doc.querySelector('.cloud-grid a').getAttribute('href'), '/ru/cloud/projects')
  assert.deepEqual(redirects, [])
}, { services: true }))

test('Store navigation keeps the language-prefixed catalog on its own origin', () => page('/ru', doc => {
  const active = doc.querySelector('.navigation-item-link.is-active')
  assert.equal(active.getAttribute('href'), '/ru/store')
}, { hostname: 'store.adaengine.org', services: true }))

test('cross-product English links carry the choice past server root redirects', () => page('/cloud?lang=en', doc => {
  const link = [...doc.querySelectorAll('.navigation-item-link')].find(node => node.textContent === 'Store')
  assert.equal(link.getAttribute('href'), 'https://store.adaengine.org/store?lang=en')
}, { hostname: 'cloud.adaengine.org', services: true }))


test('locale redirects do not exchange the OAuth code in the departing document', () => page('/cloud?code=single-use', (doc, _w, redirects, _navigations, requests) => {
  assert.deepEqual(redirects, ['/ru/cloud?code=single-use'])
  assert.equal(doc.querySelector('.cloud-signin'), null)
  assert.equal(requests.some(url => url.startsWith('/v1/')), false)
}, { services: true, languages: ['ru-RU'] }))

// Public review pages must remain readable when Cloud is down or the visitor has no account.
test('Russian pricing displays all agreed prices, credits and legal links without calling Cloud', () => page('/ru/pricing', (doc, _w, redirects, _navigations, requests) => {
  assert.deepEqual(redirects, [])
  assert.match(doc.querySelector('h1').textContent, /Создавайте бесплатно/)
  assert.match(doc.querySelector('.pricing-card-pro .pricing-price').textContent, /500 ₽.*месяц/)
  assert.equal(doc.querySelectorAll('.pricing-card').length, 4)
  for (const [plan, amount] of [['lite', '250'], ['pro', '500'], ['max', '1000']]) {
    const card = doc.querySelector(`[data-plan="${plan}"]`)
    assert.equal(card.querySelector('.pricing-price').textContent.replace(/\s/g, ''), `${amount}₽/месяц`)
    assert.equal(card.querySelector('.pricing-credit strong').textContent.replace(/\s/g, ''), amount)
    assert.equal(card.querySelector('.pricing-action').getAttribute('href'), 'mailto:support@adaengine.org')
  }
  assert.match(doc.querySelector('.pricing-publishing').textContent, /всех платных тарифах/)
  assert.match(doc.querySelector('.pricing-publishing').textContent, /10 ГБ/)
  assert.match(doc.querySelector('.pricing-availability').textContent, /Онлайн-покупка пока недоступна/)
  assert.equal(doc.querySelector('.pricing-action-primary').getAttribute('href'), 'mailto:support@adaengine.org')
  for (const path of ['offer', 'privacy', 'details']) {
    assert(doc.querySelector(`.footer a[href="/ru/legal/${path}"]`))
  }
  assert(!requests.some(url => /\/v1\//.test(url)))
}))

test('English pricing and language switching preserve the pricing route', () => page('/pricing', (doc, w, _redirects, navigations) => {
  assert.match(doc.querySelector('h1').textContent, /Create for free/)
  assert.match(doc.querySelector('.pricing-price').textContent, /0 ₽/)
  const picker = doc.querySelector('[data-site-language]')
  picker.value = 'ru'
  picker.dispatchEvent(new w.Event('change', { bubbles: true }))
  assert.equal(navigations[0], 'https://adaengine.org/ru/pricing')
}))

for (const [path, expected] of [
  ['offer', /Публичная оферта Ada Cloud/], ['details', /Реквизиты и контакты/],
  ['privacy', /Политика обработки персональных данных/], ['terms', /Условия использования Ada Cloud/],
]) {
  test(`public ${path} is readable offline without sign-in`, () => page(`/ru/legal/${path}`, (doc, _w, redirects, _navigations, requests) => {
    assert.deepEqual(redirects, [])
    assert.match(doc.querySelector('h1').textContent, expected)
    assert.match(doc.querySelector('.public-legal-document').textContent, /Прусаков Владислав Александрович/)
    assert(doc.querySelector('a[href="mailto:support@adaengine.org"]'))
    assert(!requests.some(url => /\/v1\//.test(url)))
    if (path === 'offer') {
      assert.match(doc.querySelector('.public-legal-document').textContent, /500 рублей за месяц/)
      assert.match(doc.querySelector('.public-legal-document').textContent, /Акцепт оферты/)
      assert.match(doc.querySelector('.public-legal-document').textContent, /500 ИИ-кредитов/)
      assert.match(doc.querySelector('.public-legal-document').textContent, /Cloud Lite — 250 рублей за месяц, 250 ИИ-кредитов/)
      assert.match(doc.querySelector('.public-legal-document').textContent, /Cloud Max — 1\s000 рублей за месяц, 1\s000 ИИ-кредитов/)
    }
  }))
}
