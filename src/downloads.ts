export type DesktopPlatform = 'windows' | 'macos' | 'linux'
export type ReleaseAsset = { name: string; url: string }
export type DownloadRelease = { version: string; url: string; assets: ReleaseAsset[] }
export type DownloadCatalog = {
  latest: DownloadRelease
  platforms: Partial<Record<DesktopPlatform, DownloadRelease>>
}

export const appStoreURL = 'https://apps.apple.com/app/id6809145006'
export const releasesURL = 'https://github.com/AdaEngine/Ada/releases'

// Last verified public release. Keep its exact asset links usable when GitHub's
// anonymous API is unavailable or a cached release feed is behind.
const fallbackTag = 'v1.2.0'
const fallbackAssetNames = [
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
export const fallbackRelease: DownloadRelease = {
  version: '1.2.0',
  url: `${releasesURL}/tag/${fallbackTag}`,
  assets: fallbackAssetNames.map(name => ({
    name, url: `${releasesURL}/download/${fallbackTag}/${name}`,
  })),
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

const platforms = ['macos', 'windows', 'linux'] as const
const cliPlatform = (name: string): DesktopPlatform | undefined => {
  if (/^adastudio\.exe$/i.test(name)) return 'windows'
  if (/^adastudio-macos-(?:universal|arm64|x86_64)$/i.test(name)) return 'macos'
  if (/^adastudio-linux-(?:x86_64|aarch64)$/i.test(name)) return 'linux'
}

export function cliAssetsFor(platform: DesktopPlatform, release: DownloadRelease): ReleaseAsset[] {
  return release.assets.filter(({ name }) => cliPlatform(name) === platform)
}

export function assetArchitecture(asset: ReleaseAsset): string {
  if (/universal/i.test(asset.name)) return 'Universal'
  if (/(?:arm64|aarch64|apple-silicon)/i.test(asset.name)) return 'ARM64'
  if (/(?:x86_64|amd64|x64|intel)/i.test(asset.name)) return 'Intel / AMD'
  return ''
}

export function assetLabel(asset: ReleaseAsset): string {
  if (cliPlatform(asset.name)) return 'CLI'
  if (/\.(?:exe|msi|pkg)$/i.test(asset.name)) return 'Installer'
  if (/\.dmg$/i.test(asset.name)) return 'Disk image'
  if (/\.appimage$/i.test(asset.name)) return 'AppImage'
  if (/\.deb$/i.test(asset.name)) return 'Debian package'
  if (/\.rpm$/i.test(asset.name)) return 'RPM package'
  if (/(?:windows|win32|win64).*\.zip$/i.test(asset.name)) return 'Portable ZIP'
  if (/\.zip$/i.test(asset.name)) return 'ZIP archive'
  return 'Archive'
}

export function assetRevision(asset: ReleaseAsset): string {
  return asset.name.match(/hotfix[.-]\d+/i)?.[0]
    ?? asset.name.match(/(?:^|[-.])(20\d{6})(?:[-.]|$)/)?.[1]
    ?? ''
}

const hotfix = (asset: ReleaseAsset) => Number(asset.name.match(/hotfix[.-](\d+)/i)?.[1] ?? 0)
const buildDate = (asset: ReleaseAsset) => Number(asset.name.match(/(?:^|[-.])(20\d{6})(?:[-.]|$)/)?.[1] ?? 0)

const packageOrder = ['Installer', 'Disk image', 'AppImage', 'Debian package', 'RPM package', 'Portable ZIP', 'ZIP archive', 'Archive']
export function assetsFor(platform: DesktopPlatform, release: DownloadRelease): ReleaseAsset[] {
  return release.assets.filter(({ name }) => {
    if (cliPlatform(name) || /\.(?:sha\d*|sig|asc|blockmap)$/i.test(name)) return false
    if (platform === 'windows') return /\.(?:exe|msi)$/i.test(name) || /(?:windows|win32|win64).*\.zip$/i.test(name)
    if (platform === 'macos') return /\.(?:dmg|pkg)$/i.test(name) || /(?:macos|mac|darwin|osx).*\.zip$/i.test(name)
    return /\.appimage$/i.test(name) || /linux.*\.(?:zip|tar\.gz|tar\.xz|deb|rpm)$/i.test(name)
  }).sort((a, b) => packageOrder.indexOf(assetLabel(a)) - packageOrder.indexOf(assetLabel(b))
    || hotfix(b) - hotfix(a) || buildDate(b) - buildDate(a))
}

// Retain previous builds but do not present them as equally recommended packages.
// Compare revisions only within the same package type and declared architecture.
// A dated Mac archive without an architecture is kept explicitly in earlier
// builds when a newer dated archive of that type declares its architecture.
export function packageAssetsFor(platform: DesktopPlatform, release: DownloadRelease) {
  const preferred: ReleaseAsset[] = []
  const earlier: ReleaseAsset[] = []
  const desktop = assetsFor(platform, release)
  for (const asset of desktop) {
    const sameKind = (other: ReleaseAsset) => assetLabel(other) === assetLabel(asset)
      && assetArchitecture(other) === assetArchitecture(asset)
    const hasNewerRevision = desktop.some(other => sameKind(other) &&
      (hotfix(other) > hotfix(asset) || hotfix(other) === hotfix(asset) && buildDate(other) > buildDate(asset)))
    const olderUnspecifiedMac = platform === 'macos' && !assetArchitecture(asset) && buildDate(asset) > 0
      && desktop.some(other => assetLabel(other) === assetLabel(asset) && Boolean(assetArchitecture(other)) && buildDate(other) > buildDate(asset))
    if (hasNewerRevision || olderUnspecifiedMac) earlier.push(asset)
    else preferred.push(asset)
  }
  return { preferred, earlier, cli: cliAssetsFor(platform, release) }
}

function versionCompare(a: DownloadRelease, b: DownloadRelease): number {
  const parts = (release: DownloadRelease) => release.version.split(/[-.]/).slice(0, 3).map(Number)
  const left = parts(a)
  const right = parts(b)
  for (let i = 0; i < 3; i++) {
    const difference = (right[i] || 0) - (left[i] || 0)
    if (difference) return difference
  }
  // Favor the verified release over another tag of the same version; a real
  // API entry for the verified tag has already been combined with our snapshot.
  return Number(b.url === fallbackRelease.url) - Number(a.url === fallbackRelease.url)
}

function verifiedCandidates(data: unknown): DownloadRelease[] {
  const releases = Array.isArray(data)
    ? data.map(parseRelease).filter((release): release is DownloadRelease => release !== undefined)
    : []
  const canonical = releases.find(release => release.version === fallbackRelease.version
    && release.url.replace('/AdaEngine/AdaEngine/', '/AdaEngine/Ada/') === fallbackRelease.url)
  // API links win for matching names. Keep the known hotfix links if the feed
  // cached this release before the hotfix assets were attached.
  const snapshot = canonical ? {
    ...fallbackRelease,
    assets: [...new Map([...fallbackRelease.assets, ...canonical.assets].map(asset => [asset.name, asset])).values()],
  } : fallbackRelease
  return [...releases.filter(release => release !== canonical), snapshot].sort(versionCompare)
}

export function selectDownloadCatalog(data: unknown): DownloadCatalog
export function selectDownloadCatalog(data: unknown, version: string): DownloadCatalog | undefined
export function selectDownloadCatalog(data: unknown, version?: string): DownloadCatalog | undefined {
  const candidates = verifiedCandidates(data).filter(release => version === undefined || release.version === version)
  const hasInstaller = (release: DownloadRelease, platform: DesktopPlatform) => assetsFor(platform, release).length > 0
  const hasCLI = (release: DownloadRelease, platform: DesktopPlatform) => cliAssetsFor(platform, release).length > 0
  const latest = candidates.find(release => platforms.some(platform => hasInstaller(release, platform)))
    ?? (version !== undefined ? candidates.find(release => platforms.some(platform => hasCLI(release, platform))) : undefined)
  if (!latest) return undefined
  return {
    latest,
    platforms: Object.fromEntries(platforms.map(platform => [platform,
      candidates.find(release => hasInstaller(release, platform))
        ?? candidates.find(release => hasCLI(release, platform))])),
  }
}

export const fallbackDownloadCatalog = selectDownloadCatalog(undefined)
export function cachedVersionDownloadCatalog(version: string): DownloadCatalog | undefined {
  return selectDownloadCatalog(undefined, version)
}

const releaseAPI = 'https://api.github.com/repos/AdaEngine/Ada/releases'
async function fetchReleaseData(url: string): Promise<unknown> {
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(5000),
    })
    if (response.ok) return await response.json()
  } catch { /* The verified snapshot and GitHub release links remain usable. */ }
}

export async function loadDownloadCatalog(): Promise<DownloadCatalog> {
  return selectDownloadCatalog(await fetchReleaseData(`${releaseAPI}?per_page=20`))
}

export async function loadVersionDownloadCatalog(version: string): Promise<DownloadCatalog | undefined> {
  // A specific tag need not be in the first page of the global release feed.
  const exact = await fetchReleaseData(`${releaseAPI}/tags/${encodeURIComponent('v' + version)}`)
  if (parseRelease(exact)?.version === version) return selectDownloadCatalog([exact], version)
  const cached = cachedVersionDownloadCatalog(version)
  if (cached) return cached
  // Legacy editor-vX.Y.Z-date tags can only be resolved via the feed.
  return selectDownloadCatalog(await fetchReleaseData(`${releaseAPI}?per_page=20`), version)
}
