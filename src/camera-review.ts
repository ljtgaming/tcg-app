import { unknownPrinting } from './catalog';
import { cameraError, cameraImageFile, findCameraMatches, recognizeCameraImage } from './camera-entry';
import type { CameraMatch, CameraRecognition, CameraRequest } from './camera-entry';
import { detectPhotoLanguage } from './language';
import type { Catalog, Printing } from './model';
import { gameId, newId, positiveQuantity } from './model';
import type { CameraReviewItem } from './camera-review-types';

export type CameraReviewBounds = { x: number; y: number; width: number; height: number };
export type CameraReviewRegion = { id: string; file: File; bounds?: CameraReviewBounds };
export type CameraReviewDetection = { regions: CameraReviewRegion[]; warning?: string };
export type CameraReviewReading = CameraReviewRegion & { recognition: CameraRecognition; matches: CameraMatch[]; error?: string };
export type CameraReviewSuggestion = { id: string; regionIds: string[]; matches: CameraMatch[]; recognition: CameraRecognition; quantity: number; error?: string; language?: string };
export type CameraReviewResult = { regions: CameraReviewReading[]; items: CameraReviewSuggestion[]; warning?: string };
export type CameraReviewOptions = Omit<CameraRequest, 'catalog'> & {
  detectRegions?: (file: File) => Promise<CameraReviewDetection>;
  recognize?: (file: File, options: CameraRequest) => Promise<string>;
};

const fullBounds = { x: 0, y: 0, width: 1, height: 1 };

function abort(signal?: AbortSignal) {
  if (signal?.aborted) throw new Error('Recognition canceled.');
}

function region(file: File, bounds?: CameraReviewBounds, id = 'region-1'): CameraReviewRegion {
  return { id, file, ...(bounds && { bounds }) };
}

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not prepare a card region.')), 'image/png'));
}

async function loadImage(file: File): Promise<{ image: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    const image = await createImageBitmap(file);
    return { image, width: image.width, height: image.height, close: () => image.close() };
  }
  if (typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function') throw new Error('This browser cannot separate card regions.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('Could not open this photo.')); image.src = url; });
    return { image, width: image.naturalWidth, height: image.naturalHeight, close: () => { if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url); } };
  } catch (error) { if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url); throw error; }
}

function grid(bounds: CameraReviewBounds, width: number, height: number): CameraReviewBounds[] {
  const ratio = (bounds.width * width) / (bounds.height * height);
  if (ratio > 1.2 && ratio < 7) {
    const count = Math.max(2, Math.min(8, Math.round(ratio / .72)));
    return Array.from({ length: count }, (_, index) => ({ x: bounds.x + bounds.width * index / count, y: bounds.y, width: bounds.width / count, height: bounds.height }));
  }
  if (ratio < .43 && ratio > .14) {
    const count = Math.max(2, Math.min(8, Math.round(.72 / ratio)));
    return Array.from({ length: count }, (_, index) => ({ x: bounds.x, y: bounds.y + bounds.height * index / count, width: bounds.width, height: bounds.height / count }));
  }
  return [bounds];
}

function boundsFromPixels(image: CanvasImageSource, width: number, height: number): CameraReviewBounds[] {
  const scale = Math.min(1, 420 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('This browser cannot separate card regions.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const w = canvas.width, h = canvas.height;
  const corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
  const colors = corners.map(([x, y]) => { const offset = (y * w + x) * 4; return [data[offset], data[offset + 1], data[offset + 2]]; });
  const background = [0, 1, 2].map((channel) => colors.map((color) => color[channel]).sort((a, b) => a - b)[1]);
  const foreground = new Uint8Array(w * h);
  for (let i = 0; i < foreground.length; i++) {
    const p = i * 4;
    const delta = Math.max(Math.abs(data[p] - background[0]), Math.abs(data[p + 1] - background[1]), Math.abs(data[p + 2] - background[2]));
    if (delta > 42 && data[p + 3] > 80) foreground[i] = 1;
  }
  const seen = new Uint8Array(w * h);
  const components: { area: number; minX: number; minY: number; maxX: number; maxY: number }[] = [];
  for (let start = 0; start < foreground.length; start++) {
    if (!foreground[start] || seen[start]) continue;
    const queue = [start]; seen[start] = 1;
    let minX = start % w, maxX = minX, minY = Math.floor(start / w), maxY = minY;
    for (let i = 0; i < queue.length; i++) {
      const index = queue[i], x = index % w, y = Math.floor(index / w);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      const neighbors = [x > 0 ? index - 1 : -1, x < w - 1 ? index + 1 : -1, y > 0 ? index - w : -1, y < h - 1 ? index + w : -1];
      for (const neighbor of neighbors) if (neighbor >= 0 && foreground[neighbor] && !seen[neighbor]) { seen[neighbor] = 1; queue.push(neighbor); }
    }
    const width = maxX - minX + 1, height = maxY - minY + 1;
    if (queue.length >= w * h * .015 && width >= w * .1 && height >= h * .15 && queue.length / (width * height) > .16) {
      components.push({ area: queue.length, minX, minY, maxX, maxY });
    }
  }
  components.sort((a, b) => b.area - a.area);
  if (components.length) {
    const significant = components.filter((component) => component.area >= components[0].area * .2);
    if (significant.length > 1) {
      const separated = significant.filter((component) => !significant.some((other) => other !== component && other.minX <= component.minX && other.minY <= component.minY && other.maxX >= component.maxX && other.maxY >= component.maxY));
      if (separated.length > 1) return separated.map((component) => ({
        x: Math.max(0, component.minX - 2) / w, y: Math.max(0, component.minY - 2) / h,
        width: Math.min(w, component.maxX + 3) / w - Math.max(0, component.minX - 2) / w,
        height: Math.min(h, component.maxY + 3) / h - Math.max(0, component.minY - 2) / h,
      })).sort((a, b) => Math.abs(a.y - b.y) > .15 ? a.y - b.y : a.x - b.x);
    }
    const component = components[0];
    const bounds = { x: Math.max(0, component.minX - 2) / w, y: Math.max(0, component.minY - 2) / h,
      width: Math.min(w, component.maxX + 3) / w - Math.max(0, component.minX - 2) / w,
      height: Math.min(h, component.maxY + 3) / h - Math.max(0, component.minY - 2) / h };
    return grid(bounds, width, height);
  }
  return grid(fullBounds, width, height);
}

export async function detectCameraReviewRegions(file: File): Promise<CameraReviewDetection> {
  if (!cameraImageFile(file)) throw new Error('Choose an image file, such as a JPG, PNG, or WebP.');
  if (typeof document === 'undefined') return { regions: [region(file, fullBounds)], warning: 'Card separation is unavailable in this browser. Review the whole photo and add any missed cards manually.' };
  let loaded: Awaited<ReturnType<typeof loadImage>>;
  try { loaded = await loadImage(file); }
  catch (error) { return { regions: [region(file, fullBounds)], warning: `Could not separate card regions (${cameraError(error)}). Review the whole photo or add cards manually.` }; }
  try {
    if (!loaded.width || !loaded.height) throw new Error('The photo has no readable dimensions.');
    const bounds = boundsFromPixels(loaded.image, loaded.width, loaded.height);
    if (bounds.length === 1 && bounds[0].x === 0 && bounds[0].y === 0 && bounds[0].width === 1 && bounds[0].height === 1) return { regions: [region(file, fullBounds)], warning: 'Only one region could be identified. Overlapping or unclear cards may need to be added manually.' };
    const regions: CameraReviewRegion[] = [];
    for (const [index, box] of bounds.entries()) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(box.width * loaded.width)); canvas.height = Math.max(1, Math.round(box.height * loaded.height));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not prepare card regions on this browser.');
      context.drawImage(loaded.image, box.x * loaded.width, box.y * loaded.height, box.width * loaded.width, box.height * loaded.height, 0, 0, canvas.width, canvas.height);
      const blob = await canvasBlob(canvas);
      regions.push(region(new File([blob], `card-region-${index + 1}.png`, { type: 'image/png' }), box, `region-${index + 1}`));
    }
    return { regions, ...(bounds.length === 1 ? { warning: 'Only one region could be identified. Overlapping or unclear cards may need to be added manually.' } : { warning: 'Review each region and add any overlapping or missed cards manually.' }) };
  } catch (error) {
    return { regions: [region(file, fullBounds)], warning: `Could not separate card regions (${cameraError(error)}). Review the whole photo or add cards manually.` };
  } finally { loaded.close(); }
}

export function groupCameraReviewRegions(regions: CameraReviewReading[]): CameraReviewSuggestion[] {
  const groups: CameraReviewSuggestion[] = [];
  function add(reading: CameraReviewReading) {
    const key = reading.matches.length ? reading.matches.map(({ printing }) => printing.id).sort().join('\n') : '';
    const language = detectPhotoLanguage(reading.recognition.text);
    const previous = key ? groups.find((group) => !group.error && group.language === language && group.matches.length && group.matches.map(({ printing }) => printing.id).sort().join('\n') === key) : undefined;
    if (previous) { previous.quantity++; previous.regionIds.push(reading.id); return; }
    groups.push({ id: `review-${groups.length + 1}`, regionIds: [reading.id], matches: reading.matches, recognition: reading.recognition, quantity: 1, ...(reading.error && { error: reading.error }), ...(language && { language }) });
  }
  for (const reading of regions) {
    if (reading.recognition.cardIds.length > 1) {
      for (const cardId of reading.recognition.cardIds) {
        const matches = reading.matches.filter(({ printing }) => printing.cardId?.toUpperCase() === cardId);
        const recognition = { text: reading.recognition.text, cardIds: [cardId], matches };
        add({ ...reading, recognition, matches });
      }
    } else add(reading);
  }
  return groups;
}

export async function reviewCameraImage(file: File, catalog?: Catalog, options: CameraReviewOptions = {}): Promise<CameraReviewResult> {
  abort(options.signal);
  if (!cameraImageFile(file)) throw new Error('Choose an image file, such as a JPG, PNG, or WebP.');
  options.onProgress?.({ status: 'Looking for separate cards', progress: 0 });
  const detection = await (options.detectRegions || detectCameraReviewRegions)(file);
  abort(options.signal);
  const regions = detection.regions.length ? detection.regions : [region(file, fullBounds)];
  const readings: CameraReviewReading[] = [];
  for (const [index, candidate] of regions.entries()) {
    abort(options.signal);
    options.onProgress?.({ status: `Reading card ${index + 1} of ${regions.length}`, progress: index / regions.length });
    try {
      const text = await (options.recognize || recognizeCameraImage)(candidate.file, { catalog, signal: options.signal, onProgress: (progress) => options.onProgress?.({
        status: `Card ${index + 1} of ${regions.length}: ${progress.status}`, progress: (index + progress.progress) / regions.length,
      }) });
      abort(options.signal);
      const recognition = findCameraMatches(catalog, text);
      if (recognition.cardIds.length > 1) recognition.matches = recognition.cardIds.flatMap((id) => findCameraMatches(catalog, id).matches);
      readings.push({ ...candidate, recognition, matches: recognition.matches });
    } catch (error) {
      abort(options.signal);
      const recognition = findCameraMatches(catalog, '');
      readings.push({ ...candidate, recognition, matches: [], error: cameraError(error) });
    }
  }
  options.onProgress?.({ status: 'Review the suggested cards', progress: 1 });
  return { regions: readings, items: groupCameraReviewRegions(readings), warning: detection.warning };
}

export function cameraReviewUnknown(printing?: Printing, cardId?: string, name?: string): Printing {
  if (printing?.origin === 'catalog') return unknownPrinting(printing);
  if (printing) return { ...printing, known: false };
  const id = cardId?.trim();
  const label = name?.trim();
  return { id: id || label ? `manual:${JSON.stringify([gameId, id || '', label || ''])}` : newId('manual'), gameId, ...(id && { cardId: id }), name: label || (id ? `Unknown card (${id})` : 'Unknown card'), known: false, origin: 'manual' };
}

export function cameraReviewItems(items: { printing?: Printing; quantity: string | number; choice: '' | 'confirmed' | 'unknown'; language?: string; price?: string }[]): CameraReviewItem[] | undefined {
  const result: CameraReviewItem[] = [];
  for (const item of items) {
    const quantity = positiveQuantity(item.quantity);
    if (!quantity || !item.printing || !item.choice) return undefined;
    if (item.choice === 'confirmed' && !item.printing.known && item.printing.origin !== 'catalog') return undefined;
    const printing = item.choice === 'unknown' ? cameraReviewUnknown(item.printing) : { ...item.printing, known: true };
    const price = item.price?.trim();
    if (printing.origin === 'manual') {
      printing.name = printing.name.trim() || 'Unknown card';
      if (printing.cardId !== undefined) printing.cardId = printing.cardId.trim() || undefined;
    }
    const existing = result.find((entry) => entry.printing.id === printing.id && entry.language === item.language && (!entry.price || !price || entry.price === price));
    if (existing) {
      const combined = existing.quantity + quantity;
      if (!Number.isSafeInteger(combined)) return undefined;
      existing.quantity = combined;
      if (price) existing.price = price;
    }
    else result.push({ printing, quantity, ...(item.language && { language: item.language }), ...(price && { price }) });
  }
  return result;
}
