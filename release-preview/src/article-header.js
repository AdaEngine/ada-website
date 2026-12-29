import { mountReleaseHeader } from '../../src/releaseHeader.ts';
import { isLocalDraft } from './site-paths.js';

const mount = document.querySelector('.release-navigation');
const header = mount && mountReleaseHeader(mount, {
  siteOrigin: isLocalDraft ? 'https://adaengine.org' : undefined,
});

export function releaseArticleHref(path) {
  if (!header) return path;
  const url = new URL(path, location.href);
  url.searchParams.set('lang', header.locale);
  return url.pathname + url.search + url.hash;
}
