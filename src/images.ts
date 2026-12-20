const officialImageHost = 'asia-en.onepiece-cardgame.com';

type ImageConfig = { base?: string; error?: string };

export function cardImageConfig(value?: string): ImageConfig {
  if (!value?.trim()) return {};
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error();
    if (!url.pathname.endsWith('/')) url.pathname += '/';
    return { base: url.href };
  } catch {
    return { error: 'Card image CDN configuration is invalid: VITE_CARD_IMAGE_CDN_BASE_URL must be an absolute HTTP(S) base URL without credentials, query, or fragment.' };
  }
}

function officialImage(reference: string): { source: string; filename?: string } | undefined {
  try {
    const url = new URL(reference);
    if (url.hostname !== officialImageHost || url.protocol !== 'https:') return undefined;
    const filename = url.pathname.match(/^\/images\/cardlist\/card\/([^/]+\.(?:png|jpe?g|webp))$/i)?.[1];
    return { source: url.href, filename };
  } catch {
    return undefined;
  }
}

export function cardImage(reference: string | undefined, config: ImageConfig): { image?: string; source?: string } {
  if (!reference) return {};
  const official = officialImage(reference);
  if (official) return {
    image: official.filename && config.base ? new URL(official.filename, config.base).href : undefined,
    source: official.source,
  };
  if (reference.startsWith('https://') || reference.startsWith('http://')) return { image: reference };
  return {};
}
