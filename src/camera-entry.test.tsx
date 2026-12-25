import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Catalog, Printing } from './model';
import CameraEntry from './CameraEntry';
import { cameraAssetPaths, cameraBaseMatches, cameraImageFile, extractCameraCardIds, findCameraMatches, recognizeCameraImage } from './camera-entry';

const mocks = vi.hoisted(() => ({
  createWorker: vi.fn(), recognize: vi.fn(), terminate: vi.fn(), setParameters: vi.fn(),
}));

vi.mock('tesseract.js', () => ({
  createWorker: mocks.createWorker,
  PSM: { SPARSE_TEXT: '11', SINGLE_BLOCK: '6' },
}));

const printing = (id: string, cardId: string, name: string, variantLabel?: string): Printing => ({
  id, cardId, name, gameId: 'one-piece', known: true, origin: 'catalog', setId: 'OP01', setLabel: 'Romance Dawn', variantLabel,
});
const zoro = printing('a', 'OP01-001', 'Roronoa Zoro', 'Standard');
const foil = printing('b', 'OP01-001', 'Roronoa Zoro', 'Foil');
const luffy = printing('c', 'OP01-003', 'Monkey.D.Luffy');
const catalog: Catalog = { printings: [zoro, foil, luffy], updatedAt: '', sources: [] };
const file = (name = 'card.png', type = 'image/png') => new File(['photo'], name, { type });
const select = (name = 'Upload an image', selected = file()) => fireEvent.change(screen.getByLabelText(name), { target: { files: [selected] } });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.recognize.mockResolvedValue({ data: { text: 'OP01-001' } });
  mocks.setParameters.mockResolvedValue(undefined);
  mocks.terminate.mockResolvedValue(undefined);
  mocks.createWorker.mockResolvedValue({ recognize: mocks.recognize, terminate: mocks.terminate, setParameters: mocks.setParameters });
});

describe('camera recognition helpers', () => {
  it('extracts and normalizes common card ID OCR forms without inventing printings', () => {
    expect(extractCameraCardIds('OP01-001 / 0P01-OO1 / EB0I-0O2 / P-001 / ST10-112_p2 / 123-456 / OP01-12')).toEqual(['OP01-001', 'EB01-002', 'P-001', 'ST10-112']);
    expect(extractCameraCardIds('OP18-0512 / 0P18-051E20', false)).toEqual([]);
    expect(extractCameraCardIds('OP18-0512 / 0P18-051E20')).toEqual(['OP18-051']);
    expect(extractCameraCardIds('OPOO1-003')).toEqual(['OP01-003']);
    expect(cameraImageFile(file())).toBe(true);
    expect(cameraImageFile(file('card.JPG', ''))).toBe(true);
    expect(cameraImageFile(file('card.pdf', 'application/pdf'))).toBe(false);
  });

  it('prioritizes ID and retains distinct printings, then falls back to a name and no match', () => {
    expect(findCameraMatches(catalog, 'OP01-001\nMonkey.D.Luffy').matches).toEqual([{ printing: zoro, match: 'id' }, { printing: foil, match: 'id' }]);
    expect(findCameraMatches(catalog, 'MONKEY D LUFFY').matches).toEqual([{ printing: luffy, match: 'name' }]);
    expect(findCameraMatches(catalog, 'Zoro').matches).toEqual([{ printing: zoro, match: 'name' }, { printing: foil, match: 'name' }]);
    expect(findCameraMatches(catalog, 'Roronoa\nZoro').matches).toEqual([{ printing: zoro, match: 'name' }, { printing: foil, match: 'name' }]);
    expect(findCameraMatches(catalog, 'There are no legible words').matches).toEqual([]);
    expect(findCameraMatches(undefined, 'OP01-001').matches).toEqual([]);
    expect(catalog.printings).toEqual([zoro, foil, luffy]);
  });

  it('groups scan variants by base card without inventing or merging a printing', () => {
    const crossSet = { ...foil, id: 'cross-set', setId: 'OP02', setLabel: 'Other set' };
    const differentName = { ...zoro, id: 'different-name', name: 'Another card' };
    const base = { ...zoro, id: 'base', variantLabel: undefined, sourceCardId: 'OP01-001' };
    const matches = [zoro, foil, crossSet, luffy, differentName, base].map((printing) => ({ printing, match: 'id' as const }));
    const groups = cameraBaseMatches(matches);
    expect(groups).toHaveLength(3);
    expect(groups[0].printing).toBe(base);
    expect(groups[0].printings).toEqual([zoro, foil, crossSet, base]);
    expect(groups[1].printing).toBe(luffy);
    expect(groups[2].printing).toBe(differentName);
    expect(cameraBaseMatches([{ printing: foil, match: 'id' }, { printing: zoro, match: 'id' }])[0].printing).toBe(foil);
    expect(catalog.printings).toEqual([zoro, foil, luffy]);
  });

  it('uses noisy ID crops only when a known catalog ID matches and supports supplied Japanese names', () => {
    const card = printing('photo', 'OP18-051', 'Mr.4 & Miss.MerryChristmas');
    const japanese = { ...card, cardText: { japaneseName: 'Mr.4＆ミス・メリークリスマス' } };
    const supplied = { ...catalog, printings: [japanese] };
    expect(findCameraMatches(supplied, 'OP18-0512').matches).toEqual([{ printing: japanese, match: 'id' }]);
    expect(findCameraMatches(supplied, 'OP18-9992').matches).toEqual([]);
    expect(findCameraMatches(supplied, 'Mr.4 & ミス・メリークリスマス').matches).toEqual([{ printing: japanese, match: 'japanese' }]);
    expect(findCameraMatches(catalog, 'ミス・メリークリスマス').matches).toEqual([]);
  });

  it('loads Japanese OCR locally only when English fails and Japanese names are supplied', async () => {
    const japanese = { ...printing('photo', 'OP18-051', 'Mr.4 & Miss.MerryChristmas'), cardText: { japaneseName: 'ミス・メリークリスマス' } };
    const supplied = { ...catalog, printings: [japanese] };
    mocks.recognize.mockResolvedValueOnce({ data: { text: 'unreadable' } }).mockResolvedValueOnce({ data: { text: 'ミス・メリークリスマス' } });
    const result = await recognizeCameraImage(file(), { catalog: supplied });
    expect(result).toContain('ミス・メリークリスマス');
    expect(mocks.createWorker).toHaveBeenCalledWith('jpn', 1, expect.objectContaining({ langPath: expect.stringMatching(/\/ocr\/$/) }));
    expect(findCameraMatches(supplied, result).matches).toEqual([{ printing: japanese, match: 'japanese' }]);
  });

  it('uses only local OCR assets and terminates on success or failure', async () => {
    expect(cameraAssetPaths('/tcg/')).toEqual({
      workerPath: expect.stringMatching(/\/tcg\/ocr\/worker\.min\.js$/),
      corePath: expect.stringMatching(/\/tcg\/ocr\/$/),
      langPath: expect.stringMatching(/\/tcg\/ocr\/$/),
    });
    const image = file();
    const progress = vi.fn();
    mocks.createWorker.mockImplementationOnce(async (_lang, _mode, options) => {
      options.logger({ status: 'recognizing text', progress: .5 });
      return { recognize: mocks.recognize, terminate: mocks.terminate, setParameters: mocks.setParameters };
    });
    await expect(recognizeCameraImage(image, { onProgress: progress })).resolves.toBe('OP01-001');
    expect(mocks.createWorker).toHaveBeenCalledWith('eng', 1, expect.objectContaining({
      workerPath: expect.stringMatching(/\/ocr\/worker\.min\.js$/),
      corePath: expect.stringMatching(/\/ocr\/$/), langPath: expect.stringMatching(/\/ocr\/$/), workerBlobURL: false, gzip: true, cacheMethod: 'none',
    }));
    expect(mocks.recognize).toHaveBeenCalledWith(image);
    expect(mocks.setParameters).toHaveBeenCalledWith({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' });
    expect(progress).toHaveBeenCalledWith({ status: 'Reading card text', progress: .825 });
    expect(mocks.terminate).toHaveBeenCalledOnce();
    mocks.recognize.mockRejectedValueOnce(new Error('Unreadable'));
    await expect(recognizeCameraImage(image)).rejects.toThrow('Unreadable');
    expect(mocks.terminate).toHaveBeenCalledTimes(2);
  });

  it('rejects an in-flight recognition immediately when canceled', async () => {
    let start: () => void = () => {};
    const started = new Promise<void>((resolve) => { start = resolve; });
    mocks.recognize.mockImplementationOnce(() => { start(); return new Promise(() => {}); });
    const controller = new AbortController();
    const result = recognizeCameraImage(file(), { signal: controller.signal });
    await started;
    controller.abort();
    await expect(result).rejects.toThrow('Recognition canceled');
    expect(mocks.terminate).toHaveBeenCalledOnce();
  });
});

describe('CameraEntry', () => {
  it('offers capture and upload, shows progress, and requires an explicit exact selection', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    let finish: (value: { data: { text: string } }) => void = () => {};
    mocks.recognize.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    render(<CameraEntry catalog={catalog} onSelect={onSelect} />);
    expect(screen.getByLabelText('Take a photo')).toHaveAttribute('capture', 'environment');
    expect(screen.getByLabelText('Upload an image')).toHaveAttribute('accept', 'image/*');
    expect(screen.getByText(/photos are not uploaded/)).toBeInTheDocument();
    select();
    expect(await screen.findByRole('status')).toHaveTextContent('Preparing');
    expect(onSelect).not.toHaveBeenCalled();
    await act(async () => { finish({ data: { text: 'OP01-001' } }); });
    expect(await screen.findByText('More than one printing may match.', { exact: false })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Select Roronoa Zoro.*Foil/ }));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(foil, 'OP01-001');
    expect(screen.queryByRole('button', { name: 'Enter manually' })).not.toBeInTheDocument();
    expect(catalog.printings).toEqual([zoro, foil, luffy]);
  });

  it('handles unreadable, no-match, retry and manual fallback without adding anything', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    mocks.recognize.mockResolvedValueOnce({ data: { text: 'unreadable text' } }).mockRejectedValueOnce(new Error('OCR failed')).mockResolvedValueOnce({ data: { text: 'Monkey D Luffy' } });
    render(<CameraEntry catalog={catalog} onSelect={onSelect} destination="post" />);
    select();
    expect(await screen.findByText(/No clear catalog match/)).toBeInTheDocument();
    expect(screen.getByText(/Manual option: use Search catalog for a post/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enter manually' })).not.toBeInTheDocument();
    expect(onSelect).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Retry recognition' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('OCR failed');
    await user.click(screen.getByRole('button', { name: 'Retry recognition' }));
    expect(await screen.findByRole('button', { name: /Select Monkey.D.Luffy/ })).toBeInTheDocument();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('cancels a running request and ignores a late result, and rejects non-images', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    let finish: (value: { data: { text: string } }) => void = () => {};
    mocks.recognize.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    render(<CameraEntry catalog={catalog} onSelect={onSelect} />);
    select('Upload an image', file('not-image.pdf', 'application/pdf'));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose an image file');
    expect(mocks.createWorker).not.toHaveBeenCalled();
    select();
    await screen.findByRole('status');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText(/Recognition canceled/)).toBeInTheDocument();
    await act(async () => { finish({ data: { text: 'OP01-001' } }); });
    expect(screen.queryByText('Possible catalog matches')).not.toBeInTheDocument();
    expect(onSelect).not.toHaveBeenCalled();
    await waitFor(() => expect(mocks.terminate).toHaveBeenCalled());
  });
});
