export type DesktopPlatform = 'windows' | 'macos' | 'linux'
export type ReleaseAsset = { name: string; url: string }
export type DownloadRelease = { version: string; url: string; assets: ReleaseAsset[] }
export type DownloadCatalog = {
  latest: DownloadRelease
  platforms: Partial<Record<DesktopPlatform, DownloadRelease>>
}

export const appStoreURL = 'https://apps.apple.com/app/id6809145006'
// Last verified public release. Keep links usable when the GitHub API is unavailable.
export const fallbackRelease: DownloadRelease = {
  version: '1.0.0',
  url: 'https://github.com/AdaEngine/Ada/releases/tag/editor-v1.0.0-20261013',
  assets: [{
    name: 'AdaEngine-1.0.0-20261013-macOS.zip',
    url: 'https://github.com/AdaEngine/Ada/releases/download/editor-v1.0.0-20261013/AdaEngine-1.0.0-20261013-macOS.zip',
  }],
}

function releaseURL(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === 'github.com' && !url.username && !url.password
      && ['/AdaEngine/Ada/releases/', '/AdaEngine/AdaEngine/releases/'].some(path => url.pathname.startsWith(path)) ? url.href : undefined
  } catch { return undefined }
}

export function parseRelease(value: unknown): DownloadRelease | undefined {
  if (!value || typeof value !== 'object') return undefined
  const item = value as Record<string, unknown>
  const url = releaseURL(item.html_url)
  if (item.draft || item.prerelease || typeof item.tag_name !== 'string' || !url) return undefined
  const editorVersion = item.tag_name.match(/^editor-v(\d+\.\d+(?:\.\d+)?)-\d+$/)?.[1]
  const version = editorVersion ?? item.tag_name.replace(/^(?:editor-)?v/, '')
  if (!/^\d+\.\d+(?:\.\d+)?(?:[-.][a-zA-Z0-9]+)*$/.test(version)) return undefined
  const assets: ReleaseAsset[] = []
  if (Array.isArray(item.assets)) {
    for (const asset of item.assets) {
      if (!asset || typeof asset !== 'object') continue
      const downloadURL = releaseURL(asset.browser_download_url)
      if (typeof asset.name === 'string' && downloadURL) assets.push({ name: asset.name, url: downloadURL })
    }
  }
  return { version, url, assets }
}

export function assetsFor(platform: DesktopPlatform, release: DownloadRelease): ReleaseAsset[] {
  return release.assets.filter(({ name }) => {
    if (/\.(?:sha\d*|sig|asc|blockmap)$/i.test(name)) return false
    if (platform === 'windows') return /\.(?:exe|msi)$/i.test(name) || /(?:windows|win32|win64).*\.zip$/i.test(name)
    if (platform === 'macos') return /\.(?:dmg|pkg)$/i.test(name) || /(?:macos|mac|darwin|osx).*\.zip$/i.test(name)
    return /\.appimage$/i.test(name) || /linux.*\.(?:zip|tar\.gz|tar\.xz|deb|rpm)$/i.test(name)
  })
}

export function assetLabel(asset: ReleaseAsset): string {
  if (/(?:arm64|aarch64|apple-silicon)/i.test(asset.name)) return 'Download · ARM64'
  if (/(?:x86_64|amd64|x64|intel)/i.test(asset.name)) return 'Download · Intel / AMD'
  return 'Download'
}

export function selectDownloadCatalog(data: unknown): DownloadCatalog
export function selectDownloadCatalog(data: unknown, version: string): DownloadCatalog | undefined
export function selectDownloadCatalog(data: unknown, version?: string): DownloadCatalog | undefined {
  const releases = Array.isArray(data)
    ? data.map(parseRelease).filter((release): release is DownloadRelease => release !== undefined)
    : []
  const platforms = ['macos', 'windows', 'linux'] as const
  const candidates = version === undefined
    ? [...releases, fallbackRelease]
    : releases.filter(release => release.version === version)
  const hasInstaller = (release: DownloadRelease, platform: DesktopPlatform) => assetsFor(platform, release).length > 0
  const latest = candidates.find(release => platforms.some(platform => hasInstaller(release, platform)))
  if (!latest) return undefined
  return {
    latest,
    platforms: Object.fromEntries(platforms.map(platform => [platform, candidates.find(release => hasInstaller(release, platform))])),
  }
}

export const fallbackDownloadCatalog = selectDownloadCatalog(undefined)

async function fetchReleases(): Promise<unknown> {
  try {
    const response = await fetch('https://api.github.com/repos/AdaEngine/Ada/releases?per_page=20', {
      headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(5000),
    })
    if (response.ok) return await response.json()
  } catch { /* Use locally available information if GitHub is unreachable. */ }
}

export async function loadDownloadCatalog(): Promise<DownloadCatalog> {
  return selectDownloadCatalog(await fetchReleases())
}

export async function loadVersionDownloadCatalog(version: string): Promise<DownloadCatalog | undefined> {
  return selectDownloadCatalog(await fetchReleases(), version)
}
