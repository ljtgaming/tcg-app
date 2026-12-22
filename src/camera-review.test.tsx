import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CameraReview from './CameraReview';
import { cameraReviewItems, cameraReviewUnknown, groupCameraReviewRegions, reviewCameraImage } from './camera-review';
import type { CameraReviewReading } from './camera-review';
import type { Catalog, Printing } from './model';

const mocks = vi.hoisted(() => ({ recognize: vi.fn() }));
vi.mock('./camera-entry', async (importOriginal) => ({ ...await importOriginal<typeof import('./camera-entry')>(), recognizeCameraImage: mocks.recognize }));

const printing = (id: string, cardId: string, name: string, variantLabel?: string): Printing => ({ id, cardId, name, variantLabel, gameId: 'one-piece', known: true, origin: 'catalog', setId: 'OP01', setLabel: 'Romance Dawn' });
const zoro = printing('a', 'OP01-001', 'Roronoa Zoro', 'Standard');
const foil = printing('b', 'OP01-001', 'Roronoa Zoro', 'Foil');
const luffy = printing('c', 'OP01-003', 'Monkey.D.Luffy');
const catalog: Catalog = { printings: [zoro, foil, luffy], updatedAt: '', sources: [] };
const photo = () => new File(['photo'], 'cards.png', { type: 'image/png' });
const regions = (count: number) => ({ regions: Array.from({ length: count }, (_, index) => ({ id: `r${index}`, file: photo() })) });
const reading = (id: string, item?: Printing): CameraReviewReading => ({ id, file: photo(), recognition: { text: item?.cardId || '', cardIds: item?.cardId ? [item.cardId] : [], matches: item ? [{ printing: item, match: 'id' }] : [] }, matches: item ? [{ printing: item, match: 'id' }] : [] });
const upload = () => fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [photo()] } });

beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal('Image', undefined); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('bulk camera review data', () => {
  it('recognizes distinct regions separately and counts repeated copies without auto-confirming', async () => {
    const progress = vi.fn();
    mocks.recognize.mockResolvedValueOnce('OP01-003').mockResolvedValueOnce('OP01-001').mockResolvedValueOnce('OP01-003');
    const result = await reviewCameraImage(photo(), { ...catalog, printings: [zoro, luffy] }, { detectRegions: async () => regions(3), onProgress: progress });
    expect(result.regions.map((region) => region.matches[0].printing.id)).toEqual(['c', 'a', 'c']);
    expect(result.items.map((item) => [item.matches[0].printing.id, item.quantity])).toEqual([['c', 2], ['a', 1]]);
    expect(progress).toHaveBeenLastCalledWith({ status: 'Review the suggested cards', progress: 1 });
    expect(catalog.printings).toEqual([zoro, foil, luffy]);
  });

  it('preserves ambiguous, failed, and overlapping or unclear regions instead of inventing matches', async () => {
    mocks.recognize.mockResolvedValueOnce('OP01-001').mockRejectedValueOnce(new Error('Unreadable')).mockResolvedValueOnce('unclear');
    const result = await reviewCameraImage(photo(), catalog, { detectRegions: async () => ({ ...regions(3), warning: 'Overlapping cards may need manual correction.' }) });
    expect(result.items[0].matches.map(({ printing }) => printing.id)).toEqual(['a', 'b']);
    expect(result.items[1].error).toBe('Unreadable');
    expect(result.items[2].matches).toEqual([]);
    expect(result.warning).toContain('Overlapping');
    expect(groupCameraReviewRegions([reading('1'), reading('2')])).toHaveLength(2);
  });

  it('uses whole-photo fallback when separation is unavailable and rejects invalid files', async () => {
    mocks.recognize.mockResolvedValue('OP01-003');
    const result = await reviewCameraImage(photo(), catalog, { detectRegions: async () => ({ regions: [], warning: 'Manual fallback' }) });
    expect(result.regions).toHaveLength(1);
    expect(result.regions[0].matches[0].printing).toEqual(luffy);
    expect(result.warning).toBe('Manual fallback');
    await expect(reviewCameraImage(new File(['x'], 'x.pdf', { type: 'application/pdf' }), catalog)).rejects.toThrow('Choose an image');
  });

  it('splits distinct IDs read in a single unclear region without inventing printings', async () => {
    mocks.recognize.mockResolvedValue('OP01-003\nOP01-001\nOP99-123');
    const result = await reviewCameraImage(photo(), { ...catalog, printings: [zoro, luffy] }, { detectRegions: async () => ({ regions: [], warning: 'Overlap' }) });
    expect(result.items.map((item) => [item.recognition.cardIds[0], item.matches.map(({ printing }) => printing.id)])).toEqual([
      ['OP01-003', ['c']], ['OP01-001', ['a']], ['OP99-123', []],
    ]);
    expect(result.warning).toBe('Overlap');
  });

  it('suggests only clear photo language evidence and keeps mixed repeated languages separate', async () => {
    mocks.recognize.mockResolvedValueOnce('OP01-003\nEnglish\n[Trigger] Draw a card').mockResolvedValueOnce('OP01-003\n日本語 登場時').mockResolvedValueOnce('OP01-003');
    const result = await reviewCameraImage(photo(), catalog, { detectRegions: async () => regions(3) });
    expect(result.items.map((item) => item.language)).toEqual(['EN', 'JP', undefined]);
    expect(cameraReviewItems(result.items.map((item) => ({ printing: luffy, quantity: item.quantity, choice: 'confirmed', language: item.language }))))
      .toEqual([{ printing: luffy, quantity: 1, language: 'EN' }, { printing: luffy, quantity: 1, language: 'JP' }, { printing: luffy, quantity: 1 }]);
  });

  it('retains explicit unknown identities and validates quantities and confirmation', () => {
    expect(cameraReviewItems([{ printing: zoro, quantity: '2', choice: '' }])).toBeUndefined();
    expect(cameraReviewItems([{ printing: zoro, quantity: '0', choice: 'confirmed' }])).toBeUndefined();
    expect(cameraReviewItems([{ printing: zoro, quantity: '2', choice: 'confirmed' }])).toEqual([{ printing: zoro, quantity: 2 }]);
    expect(cameraReviewItems([{ printing: zoro, quantity: '2', choice: 'unknown' }])?.[0].printing).toMatchObject({ known: false, id: expect.stringMatching(/^unknown:/), cardId: 'OP01-001' });
    expect(cameraReviewUnknown(undefined, 'OP99-123')).toMatchObject({ origin: 'manual', known: false, cardId: 'OP99-123', id: expect.stringMatching(/^manual:/) });
  });

  it('keeps optional prices, merges matching prices and does not discard conflicting prices', () => {
    expect(cameraReviewItems([{ printing: zoro, quantity: '2', choice: 'confirmed', price: ' PHP 25 ' }, { printing: zoro, quantity: '1', choice: 'confirmed' }])).toEqual([{ printing: zoro, quantity: 3, price: 'PHP 25' }]);
    expect(cameraReviewItems([{ printing: zoro, quantity: '2', choice: 'confirmed', price: 'PHP 25' }, { printing: zoro, quantity: '1', choice: 'confirmed', price: 'PHP 30' }])).toEqual([{ printing: zoro, quantity: 2, price: 'PHP 25' }, { printing: zoro, quantity: 1, price: 'PHP 30' }]);
  });
});

describe('CameraReview', () => {
  beforeEach(() => { vi.stubGlobal('Image', undefined); vi.stubGlobal('createImageBitmap', undefined); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('shows only Cancel during recognition and switches to Cancel review when recognition finishes', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    let finish: (text: string) => void = () => {};
    mocks.recognize.mockImplementationOnce(() => new Promise<string>((resolve) => { finish = resolve; }));
    render(<CameraReview catalog={catalog} onConfirm={vi.fn()} onCancel={onCancel} />);
    expect(screen.queryByRole('button', { name: 'Cancel review' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm reviewed cards' })).not.toBeInTheDocument();
    upload();
    expect(await screen.findByRole('progressbar')).toBeInTheDocument();
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(screen.queryByRole('button', { name: 'Cancel review' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm reviewed cards' })).not.toBeInTheDocument();
    await user.click(cancel);
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel review' })).toHaveFocus();
    expect(screen.getByText(/Recognition canceled/)).toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Confirm reviewed cards' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel review' }));
    expect(onCancel).toHaveBeenCalledOnce();
    await act(async () => { finish('OP01-003'); });
    expect(screen.queryByRole('listitem', { name: 'Card 1' })).not.toBeInTheDocument();
  });

  it('switches from Cancel to review actions when recognition completes without adding anything', async () => {
    const onConfirm = vi.fn();
    let finish: (text: string) => void = () => {};
    mocks.recognize.mockImplementationOnce(() => new Promise<string>((resolve) => { finish = resolve; }));
    render(<CameraReview catalog={catalog} onConfirm={onConfirm} onCancel={vi.fn()} />);
    upload();
    await screen.findByRole('progressbar');
    act(() => { screen.getByRole('button', { name: 'Cancel' }).focus(); });
    await act(async () => { finish('OP01-003'); });
    expect(await screen.findByRole('listitem', { name: 'Card 1' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel review' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Confirm reviewed cards' })).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('requires explicit confirmation, allows quantity correction, and never calls the callback automatically', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    mocks.recognize.mockResolvedValue('OP01-003');
    render(<CameraReview catalog={catalog} onConfirm={onConfirm} />);
    expect(screen.getByLabelText('Take a photo')).toHaveAttribute('capture', 'environment');
    upload();
    const row = await screen.findByRole('listitem', { name: 'Card 1' });
    expect(within(row).getByText('Monkey.D.Luffy')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirm reviewed cards' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Confirm the exact printing');
    expect(onConfirm).not.toHaveBeenCalled();
    await user.clear(within(row).getByRole('spinbutton'));
    await user.type(within(row).getByRole('spinbutton'), '2');
    await user.click(within(row).getByRole('radio', { name: 'Confirm this exact printing' }));
    await user.click(screen.getByRole('button', { name: 'Confirm reviewed cards' }));
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith([{ printing: luffy, quantity: 2 }]);
  });

  it('allows a price and contextual ownership in review without adding or sharing data implicitly', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    mocks.recognize.mockResolvedValue('OP01-003');
    render(<CameraReview catalog={catalog} onConfirm={onConfirm} showPrice destination="post" renderPrintingInfo={(printing, quantity) => <span>{printing.name}: needed {quantity}</span>} />);
    expect(screen.queryByRole('button', { name: 'Add card manually' })).not.toBeInTheDocument();
    upload();
    const row = await screen.findByRole('listitem', { name: 'Card 1' });
    expect(within(row).getByText('Monkey.D.Luffy: needed 1')).toBeInTheDocument();
    await user.type(within(row).getByRole('textbox', { name: 'Individual price for card 1 (optional)' }), 'PHP 45');
    await user.clear(within(row).getByRole('spinbutton'));
    await user.type(within(row).getByRole('spinbutton'), '3');
    expect(within(row).getByText('Monkey.D.Luffy: needed 3')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
    await user.click(within(row).getByRole('radio', { name: 'Confirm this exact printing' }));
    await user.click(screen.getByRole('button', { name: 'Confirm reviewed cards' }));
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith([{ printing: luffy, quantity: 3, price: 'PHP 45' }]);
  });

  it('supports ambiguous selection, search correction, explicit unknown and removal', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    mocks.recognize.mockResolvedValue('OP01-001');
    render(<CameraReview catalog={catalog} onConfirm={onConfirm} />);
    upload();
    const row = await screen.findByRole('listitem', { name: 'Card 1' });
    expect(within(row).getByText(/More than one printing/)).toBeInTheDocument();
    await user.click(within(row).getByRole('button', { name: /Select Roronoa Zoro.*Foil/ }));
    await user.click(within(row).getByRole('radio', { name: 'Confirm this exact printing' }));
    await user.click(within(row).getByRole('button', { name: 'Correct or search catalog' }));
    const search = within(row).getByRole('textbox', { name: 'Search catalog for card 1' });
    await user.type(search, 'Monkey');
    await user.click(within(row).getByRole('button', { name: /Select Monkey.D.Luffy/ }));
    expect(within(row).getByRole('radio', { name: 'Confirm this exact printing' })).not.toBeChecked();
    await user.click(within(row).getByRole('radio', { name: 'Mark printing as unknown' }));
    await user.click(screen.getByRole('button', { name: 'Confirm reviewed cards' }));
    expect(onConfirm).toHaveBeenCalledWith([{ printing: expect.objectContaining({ id: expect.stringMatching(/^unknown:/), cardId: 'OP01-003', known: false }), quantity: 1 }]);
    await user.click(within(row).getByRole('button', { name: 'Remove card 1' }));
    expect(screen.queryByRole('listitem', { name: 'Card 1' })).not.toBeInTheDocument();
  });

  it('handles errors and manual unknown fallback without a catalog', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    mocks.recognize.mockRejectedValue(new Error('OCR failed'));
    render(<CameraReview onConfirm={onConfirm} />);
    upload();
    expect(await screen.findByText(/OCR failed/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add card manually' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Mark printing as unknown' }));
    await user.type(screen.getByRole('textbox', { name: 'Card ID for card 1' }), 'OP99-123');
    await user.click(screen.getByRole('button', { name: 'Confirm reviewed cards' }));
    expect(onConfirm).toHaveBeenCalledWith([{ printing: expect.objectContaining({ origin: 'manual', cardId: 'OP99-123', known: false }), quantity: 1 }]);
  });

  it('rejects non-images and keeps confirmation failures recoverable', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn().mockRejectedValue(new Error('Could not save'));
    mocks.recognize.mockResolvedValueOnce('OP01-003');
    render(<CameraReview catalog={catalog} onConfirm={onConfirm} />);
    fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] } });
    expect(screen.getByRole('alert')).toHaveTextContent('Choose an image');
    upload();
    expect(await screen.findByRole('listitem', { name: 'Card 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add card manually' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Confirm this exact printing' }));
    await user.click(screen.getByRole('button', { name: 'Confirm reviewed cards' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Could not save'));
    expect(screen.getByRole('button', { name: 'Confirm reviewed cards' })).toBeEnabled();
  });
});
