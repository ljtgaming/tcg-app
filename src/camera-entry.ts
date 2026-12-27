import type { Catalog, Printing } from './model';
import { displaySet, printingLabel } from './model';

export type CameraProgress = { status: string; progress: number };
export type CameraMatch = { printing: Printing; match: 'id' | 'name' | 'japanese' };
export type CameraBaseMatch = CameraMatch & { printings: Printing[] };
export type CameraRecognition = { text: string; cardIds: string[]; matches: CameraMatch[] };
export type CameraScanEvidence = { photo?: string; text: string; status: string };
export type CameraRequest = {
  signal?: AbortSignal;
  onProgress?: (progress: CameraProgress) => void;
  catalog?: Catalog;
};

export function cameraError(error: unknown): string {
  return error instanceof Error && error.message ? error.message : typeof error === 'string' && error ? error : 'Recognition could not be completed.';
}

export function cameraAbortError(): Error {
  return new Error('Recognition canceled.');
}

function canceled(signal?: AbortSignal): void {
  if (signal?.aborted) throw cameraAbortError();
}

function waitFor<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(cameraAbortError());
  return new Promise<T>((resolve, reject) => {
    const abort = () => { reject(cameraAbortError()); };
    signal.addEventListener('abort', abort, { once: true });
    promise.then(resolve, reject).finally(() => { signal.removeEventListener('abort', abort); });
  });
}

export function cameraAssetPaths(baseUrl = import.meta.env.BASE_URL): { workerPath: string; corePath: string; langPath: string } {
  const base = `${baseUrl.replace(/\/?$/, '/')}ocr/`;
  const path = (value: string) => new URL(value, document.baseURI).href;
  return { workerPath: path(`${base}worker.min.js`), corePath: path(base), langPath: path(base) };
}

export function cameraImageFile(file?: File): boolean {
  return Boolean(file && (file.type.startsWith('image/') || (!file.type && /\.(avif|bmp|gif|heic|heif|jpe?g|png|svg|webp)$/i.test(file.name))));
}

function normalize(value: string): string {
  return value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function nameTokens(value: string): string[] {
  return normalize(value).split(' ').filter((token) => token && !['the', 'a', 'an', 'of', 'and', 'to', 'in', 'for', 'on', 'with'].includes(token));
}

function idCharacter(value: string): string {
  const digit: Record<string, string> = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', B: '8' };
  return digit[value] || value;
}

function letterCharacter(value: string): string {
  const letter: Record<string, string> = { '0': 'O', '1': 'I', '2': 'Z', '5': 'S', '8': 'B' };
  return letter[value] || value;
}

function normalizeJapanese(value: string): string {
  return value.normalize('NFKC').replace(/[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}A-Za-z0-9]/gu, '').toLowerCase();
}

export function extractCameraCardIds(text: string, tolerant = true): string[] {
  const ids = new Set<string>();
  const candidates = text.toUpperCase().matchAll(/(?<![A-Z0-9])([A-Z0-9]{1,6})\s*[-–—_. ]\s*([A-Z0-9]{3})(?![A-Z0-9])/g);
  for (const candidate of candidates) {
    let raw = candidate[1];
    const digits = candidate[2];
    const serial = digits.replace(/[A-Z]/g, idCharacter);
    if (!/^\d{3}$/.test(serial)) continue;
    if (raw === 'P') { ids.add(`P-${serial}`); continue; }
    if (/^(?:0P|OP|EB|ST|PRB)[OQ0][0-9OQDISBZL]{2}$/.test(raw)) raw = raw.slice(0, -3) + raw.slice(-2);
    const separated = raw.match(/^(0P|OP|EB|ST|PRB|[A-Z0-9]{2,4})([0-9OQDISBZL]{1,2})$/);
    if (!separated || !/[A-Z]/.test(separated[1])) continue;
    const letters = separated[1].replace(/[0-9]/g, letterCharacter);
    const numbers = separated[2].replace(/[A-Z]/g, idCharacter);
    if (/^[A-Z]{2,4}$/.test(letters) && /^\d{1,2}$/.test(numbers)) ids.add(`${letters}${numbers}-${serial}`);
  }
  if (tolerant) {
    const noisy = text.toUpperCase().matchAll(/(?<![A-Z0-9])((?:0P|OP|EB|ST|PRB)[0-9OQDISBZL]{1,2})\s*[-–—_. ]\s*([A-Z0-9]{3})(?=[A-Z0-9])/g);
    for (const candidate of noisy) {
      const prefix = candidate[1].replace(/[0-9]/g, (letter, index) => index < 2 ? letterCharacter(letter) : letter);
      const serial = candidate[2].replace(/[A-Z]/g, idCharacter);
      if (/^(?:OP|EB|ST|PRB)\d{1,2}$/.test(prefix) && /^\d{3}$/.test(serial)) ids.add(`${prefix}-${serial}`);
    }
  }
  return [...ids];
}

export function findCameraMatches(catalog: Catalog | undefined, text: string): CameraRecognition {
  const cardIds = extractCameraCardIds(text);
  const textLines = text.split(/[\r\n]+/).map(normalize).filter(Boolean);
  const lines = [...textLines, ...textLines.slice(1).map((line, index) => `${textLines[index]} ${line}`)];
  const exactIds = new Set(cardIds);
  const matches = new Map<string, CameraMatch>();
  const nameScores = new Map<string, number>();
  const strictIds = new Set(extractCameraCardIds(text, false));
  for (const printing of catalog?.printings || []) {
    if (printing.cardId && strictIds.has(printing.cardId.toUpperCase())) {
      matches.set(printing.id, { printing, match: 'id' });
    }
  }
  if (matches.size) return { text, cardIds, matches: [...matches.values()] };
  for (const printing of catalog?.printings || []) {
    if (printing.cardId && exactIds.has(printing.cardId.toUpperCase())) matches.set(printing.id, { printing, match: 'id' });
  }
  if (matches.size) return { text, cardIds, matches: [...matches.values()] };
  const japaneseText = normalizeJapanese(text);
  if (japaneseText.length >= 2) for (const printing of catalog?.printings || []) {
    const name = printing.cardText?.japaneseName && normalizeJapanese(printing.cardText.japaneseName);
    if (name && name.length >= 2 && japaneseText.includes(name)) matches.set(printing.id, { printing, match: 'japanese' });
  }
  if (matches.size) return { text, cardIds, matches: [...matches.values()] };
  const candidates = (catalog?.printings || []).filter((printing) => printing.name.trim());
  for (const printing of candidates) {
    const name = normalize(printing.name);
    const tokens = nameTokens(printing.name);
    const significant = tokens.filter((token) => token.length >= 3);
    if (name.length < 4 || !tokens.length || !significant.length) continue;
    let score = 0;
    for (const line of lines) {
      if (line === name) score = Math.max(score, 100);
      else if (line.includes(name) && name.length >= 6) score = Math.max(score, 85);
      else if (tokens.length >= 2 && tokens.every((token) => line.split(' ').includes(token))) score = Math.max(score, 75);
      else if (tokens.length >= 2 && significant.every((token) => line.split(' ').includes(token)) && significant.length >= 2) score = Math.max(score, 65);
      else if (tokens.length === 1 && significant.length === 1 && significant[0].length >= 6 && line.split(' ').includes(significant[0])) score = Math.max(score, 60);
      else if (tokens.length >= 2 && tokens[tokens.length - 1].length >= 4 && line.split(' ').includes(tokens[tokens.length - 1])) score = Math.max(score, 45);
    }
    if (score) nameScores.set(printing.id, score);
  }
  const best = Math.max(0, ...nameScores.values());
  if (best) for (const printing of candidates) {
    if (nameScores.get(printing.id) === best) matches.set(printing.id, { printing, match: 'name' });
  }
  return { text, cardIds, matches: [...matches.values()].slice(0, 30) };
}

export function cameraBaseMatches(matches: CameraMatch[]): CameraBaseMatch[] {
  const groups = new Map<string, CameraBaseMatch>();
  const rank = (printing: Printing) => {
    if (printing.sourceVariantId && /^(base|standard)$/i.test(printing.sourceVariantId) || printing.id.startsWith('catalog:') && printing.id.endsWith(',"base",""]')) return 0;
    if (printing.cardId && printing.sourceCardId === printing.cardId && !printing.sourceVariantId && !printing.variantLabel) return 1;
    if (printing.variantLabel && /^(base|standard)$/i.test(printing.variantLabel)) return 2;
    return !printing.sourceVariantId && !printing.variantLabel ? 3 : 4;
  };
  for (const match of matches) {
    const { printing } = match;
    const name = normalize(printing.name);
    const key = printing.cardId ? `id:${printing.cardId.toLowerCase()}:${name}` : `name:${name || printing.id}`;
    const group = groups.get(key);
    if (group) {
      if (!group.printings.some((item) => item.id === printing.id)) group.printings.push(printing);
      if (rank(printing) < rank(group.printing)) group.printing = printing;
    } else groups.set(key, { ...match, printings: [printing] });
  }
  return [...groups.values()];
}

export function cameraPrintingSummary(printing: Printing): string {
  return [printing.cardId || 'Card ID unknown', displaySet(printing) || 'Set unknown', printingLabel(printing)].join(' · ');
}

export function cameraManualGuidance(destination: 'inventory' | 'post' | 'deck' = 'inventory'): string {
  return destination === 'post' ? 'Manual option: use Search catalog for a post above the scanner.'
    : destination === 'deck' ? 'Manual option: use Search catalog for a deck below the scanner.'
      : 'Manual option: use Manual entry above the catalog.';
}

export async function cameraIdRegions(file: File): Promise<Blob[]> {
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return [];
  const image = await createImageBitmap(file);
  try {
    const regions: Blob[] = [];
    for (const [left, top, width, height, grayscale] of [[.72, .89, .24, .09, false], [.62, .78, .36, .21, true]] as const) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * width * 4));
      canvas.height = Math.max(1, Math.round(image.height * height * 4));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not prepare the card ID area on this browser.');
      context.imageSmoothingEnabled = true;
      context.drawImage(image, image.width * left, image.height * top, image.width * width, image.height * height, 0, 0, canvas.width, canvas.height);
      if (grayscale) {
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        for (let index = 0; index < pixels.data.length; index += 4) {
          const value = (pixels.data[index] + pixels.data[index + 1] + pixels.data[index + 2]) / 3;
          pixels.data[index] = pixels.data[index + 1] = pixels.data[index + 2] = value;
        }
        context.putImageData(pixels, 0, 0);
      }
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Could not prepare the card ID area.')), 'image/png'));
      regions.push(blob);
    }
    return regions;
  } finally { image.close(); }
}

export async function recognizeCameraImage(file: File, options: CameraRequest = {}): Promise<string> {
  canceled(options.signal);
  if (!cameraImageFile(file)) throw new Error('Choose an image file, such as a JPG, PNG, or WebP.');
  options.onProgress?.({ status: 'Preparing on-device recognition', progress: 0 });
  const { createWorker, PSM } = await import('tesseract.js');
  canceled(options.signal);
  const assets = cameraAssetPaths();
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  let terminated = false;
  const terminate = () => {
    if (worker && !terminated) {
      terminated = true;
      const current = worker;
      worker = undefined;
      return current.terminate().catch(() => {});
    }
    return Promise.resolve();
  };
  const abort = () => { void terminate(); };
  options.signal?.addEventListener('abort', abort, { once: true });
  try {
    const open = async (language: 'eng' | 'jpn') => {
      terminated = false;
      const initializing = createWorker(language, 1, {
        ...assets, workerBlobURL: false, gzip: true, cacheMethod: 'none',
        logger: (event) => {
          if (options.signal?.aborted) return;
          const status = event.status.toLowerCase();
          const progress = Number.isFinite(event.progress) ? Math.min(1, Math.max(0, event.progress)) : 0;
          if (status.includes('recogniz')) options.onProgress?.({ status: 'Reading card text', progress: .65 + progress * .35 });
          else if (status.includes('language')) options.onProgress?.({ status: 'Loading local language data', progress: .25 + progress * .2 });
          else if (status.includes('initializ')) options.onProgress?.({ status: 'Preparing on-device recognition', progress: .45 + progress * .2 });
          else if (status.includes('core')) options.onProgress?.({ status: 'Loading local recognition engine', progress: progress * .25 });
        },
        errorHandler: () => {},
      });
      void initializing.then((ready) => { if (options.signal?.aborted) void ready.terminate().catch(() => {}); }, () => {});
      worker = await waitFor(initializing, options.signal);
      await waitFor(worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, preserve_interword_spaces: '1' }), options.signal);
      return worker;
    };
    const english = await open('eng');
    let regions: Blob[] = [];
    try { regions = await cameraIdRegions(file); }
    catch (error) { options.onProgress?.({ status: `Could not focus the card ID; reading the whole image (${cameraError(error)})`, progress: .3 }); }
    canceled(options.signal);
    const texts: string[] = [];
    for (const region of regions) {
      for (const mode of [PSM.SPARSE_TEXT, PSM.SINGLE_BLOCK]) {
        await waitFor(english.setParameters({ tessedit_pageseg_mode: mode, preserve_interword_spaces: '1', tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_' }), options.signal);
        const result = await waitFor(english.recognize(region), options.signal);
        const text = result.data.text || '';
        texts.push(text);
        if (findCameraMatches(options.catalog, text).matches.some((match) => match.match === 'id')) break;
      }
      if (findCameraMatches(options.catalog, texts.join('\n')).matches.some((match) => match.match === 'id')) break;
    }
    if (!findCameraMatches(options.catalog, texts.join('\n')).matches.some((match) => match.match === 'id')) {
      await waitFor(english.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, preserve_interword_spaces: '1', tessedit_char_whitelist: '' }), options.signal);
      const result = await waitFor(english.recognize(file), options.signal);
      texts.push(result.data.text || '');
    }
    canceled(options.signal);
    const japaneseNames = options.catalog?.printings.some((printing) => printing.cardText?.japaneseName);
    if (japaneseNames && !findCameraMatches(options.catalog, texts.join('\n')).matches.length) {
      await terminate();
      options.onProgress?.({ status: 'Checking Japanese card names on-device', progress: .8 });
      const japanese = await open('jpn');
      const result = await waitFor(japanese.recognize(file), options.signal);
      texts.push(result.data.text || '');
    }
    return texts.filter(Boolean).join('\n');
  } catch (error) {
    canceled(options.signal);
    throw error;
  } finally {
    options.signal?.removeEventListener('abort', abort);
    await terminate();
  }
}
