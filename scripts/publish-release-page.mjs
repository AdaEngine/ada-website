import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const output = join(root, 'dist')
const preview = join(root, 'release-preview')
const slug = 'introducing-adaengine-1-1-0'
const route = '/articles/' + slug + '/'
const destination = join(output, route)
const canonical = 'https://adaengine.org' + route
execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'build', '--', '--base=' + route], {
  cwd: preview, stdio: 'inherit',
})

for (const directory of ['assets', 'media']) {
  cpSync(join(preview, 'dist', directory), join(destination, directory), { recursive: true })
}

function publishPage(file, url, title, description) {
  const page = readFileSync(join(preview, 'dist', file), 'utf8')
    .replace(/\s*<meta name="robots" content="noindex,nofollow">/, '')
    .replace(/<title>[^<]*<\/title>/, () => '<title>' + title + '</title>')
    .replace('</head>', () => `  <meta name="description" content="${description}">
  <link rel="canonical" href="${url}">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${canonical}media/release-mascots-poster.webp">
</head>`)
  writeFileSync(join(destination, file), page)
}

publishPage('index.html', canonical, 'AdaEngine 1.1.0',
  'Explore terrain authoring, SAGA rendering, animation tools, Ada Playground and the other highlights of AdaEngine 1.1.0.')
publishPage('adascript.html', canonical + 'adascript.html', 'What’s new in AdaScript · AdaEngine 1.1.0',
  'Learn what changed in AdaScript 1.1.0 with examples of gameplay testing, UI bindings, Swift protocols and ECS modules.')

const localizedDirectory = join(output, 'ru', 'articles', slug)
mkdirSync(localizedDirectory, { recursive: true })
writeFileSync(join(localizedDirectory, 'index.html'), `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>AdaEngine 1.1.0</title>
<link rel="canonical" href="${canonical}">
<meta http-equiv="refresh" content="0;url=${route}?lang=ru">
</head><body><a href="${route}?lang=ru">AdaEngine 1.1.0 — статья на английском</a></body></html>\n`)

const reference = join(output, 'reference')
mkdirSync(reference, { recursive: true })
execFileSync('tar', ['-xzf', join(preview, 'release-reference.tar.gz'), '-C', reference], { stdio: 'inherit' })
