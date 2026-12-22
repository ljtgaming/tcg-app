import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import ScanCards from './ScanCards';
import type { Catalog } from './model';
import * as camera from './camera-entry';
import * as review from './camera-review';

const catalog: Catalog = { printings: [], sources: [], updatedAt: '' };

function Scanner({ onCancel = vi.fn() }: { onCancel?: () => void }) {
  const [open, setOpen] = useState(false);
  return <ScanCards catalog={catalog} open={open} onOpenChange={setOpen} onCancel={onCancel} onSingleSelect={vi.fn()} onReviewConfirm={vi.fn()} />;
}

describe('unified scan entry', () => {
  it('starts with one card, switches explicitly, and resets to one card on reopening', async () => {
    const user = userEvent.setup();
    render(<Scanner />);
    const entry = screen.getByRole('button', { name: 'Scan cards' });
    expect(entry).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'Multiple cards' })).not.toBeInTheDocument();
    await user.click(entry);
    const single = screen.getByRole('button', { name: 'One card' });
    const bulk = screen.getByRole('button', { name: 'Multiple cards' });
    expect(entry).toHaveAttribute('aria-expanded', 'true');
    expect(single).toHaveAttribute('aria-pressed', 'true');
    expect(bulk).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('heading', { name: 'Camera-assisted entry' })).toBeInTheDocument();
    await user.click(bulk);
    expect(bulk).toHaveFocus();
    expect(bulk).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('heading', { name: 'Camera-assisted entry' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Review cards from a photo' })).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(single).toHaveFocus();
    expect(single).toHaveAttribute('aria-pressed', 'true');
    await user.click(bulk);
    await user.click(entry);
    expect(entry).toHaveFocus();
    expect(entry).toHaveAttribute('aria-expanded', 'false');
    await user.click(entry);
    expect(screen.getByRole('button', { name: 'One card' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('cancels a running single scan when switching and restores focus after review cancellation', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    let signal: AbortSignal | undefined;
    const recognize = vi.spyOn(camera, 'recognizeCameraImage').mockImplementation((_file, options) => {
      signal = options?.signal;
      return new Promise(() => {});
    });
    render(<Scanner onCancel={onCancel} />);
    const entry = screen.getByRole('button', { name: 'Scan cards' });
    await user.click(entry);
    fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [new File(['photo'], 'card.png', { type: 'image/png' })] } });
    expect(signal?.aborted).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Multiple cards' }));
    expect(signal?.aborted).toBe(true);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add card manually' })).not.toBeInTheDocument();
    const bulk = vi.spyOn(review, 'reviewCameraImage').mockResolvedValueOnce({ regions: [], items: [{ id: 'card-1', regionIds: [], matches: [], recognition: { text: '', cardIds: [], matches: [] }, quantity: 1 }] });
    fireEvent.change(screen.getByLabelText('Upload an image'), { target: { files: [new File(['photo'], 'cards.png', { type: 'image/png' })] } });
    expect(await screen.findByRole('listitem', { name: 'Card 1' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel review' }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(entry).toHaveFocus();
    expect(entry).toHaveAttribute('aria-expanded', 'false');
    bulk.mockRestore();
    recognize.mockRestore();
  });
});
