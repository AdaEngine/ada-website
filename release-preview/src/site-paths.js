export const releaseBase = import.meta.env.BASE_URL;
export const isLocalDraft = releaseBase === '/';
export const mediaPath = name => releaseBase + 'media/' + name;
