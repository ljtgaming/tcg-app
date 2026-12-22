import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Printing } from './model';
import { CardArtwork, PrintingSummary, QuantityField } from './ui-primitives';

const official = 'https://asia-en.onepiece-cardgame.com/images/cardlist/card/OP16-015_p1.png';
const printing: Printing = { id: 'printing', gameId: 'one-piece', cardId: 'OP16-015', name: 'Monkey.D.Luffy', setLabel: 'Romance Dawn', variantLabel: 'Foil', sourceVariantId: 'p1', imageReference: official, known: true, origin: 'catalog' };

afterEach(() => { vi.unstubAllEnvs(); });

describe('CardArtwork', () => {
  it('keeps official artwork accessible without requesting the blocked source when the CDN is unset', () => {
    vi.stubEnv('VITE_CARD_IMAGE_CDN_BASE_URL', '');
    const { container } = render(<CardArtwork printing={printing} className="custom-art" />);
    expect(container.firstChild).toHaveClass('custom-art');
    expect(screen.queryByAltText('')).not.toBeInTheDocument();
    expect(screen.getByText('Image unavailable')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Open official image for Monkey.D.Luffy (OP16-015, Foil)' });
    expect(link).toHaveAttribute('href', official);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('uses CDN artwork and falls back to the official link on error, but can suppress the link', () => {
    vi.stubEnv('VITE_CARD_IMAGE_CDN_BASE_URL', 'https://cards.example.com/one-piece');
    const { rerender } = render(<CardArtwork printing={printing} />);
    const image = screen.getByAltText('');
    expect(image).toHaveAttribute('src', 'https://cards.example.com/one-piece/OP16-015_p1.png');
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText('No artwork')).not.toBeInTheDocument();
    fireEvent.error(image);
    expect(screen.queryByAltText('')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open official image/ })).toHaveAttribute('href', official);
    rerender(<CardArtwork printing={printing} link={false} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('uses an override, keeps third-party images direct and does not invent a reference from ambiguous images', () => {
    vi.stubEnv('VITE_CARD_IMAGE_CDN_BASE_URL', 'https://cards.example.com');
    const onOpen = vi.fn();
    const { rerender } = render(<CardArtwork printing={printing} referenceOverride="https://example.com/alternate.png" onOpen={onOpen} alt="Artwork for Monkey.D.Luffy — Foil" />);
    expect(screen.getByAltText('Artwork for Monkey.D.Luffy — Foil')).toHaveAttribute('src', 'https://example.com/alternate.png');
    const button = screen.getByRole('button', { hidden: true });
    expect(button).toHaveAttribute('tabindex', '-1');
    expect(button).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    fireEvent.click(button);
    expect(onOpen).toHaveBeenCalledOnce();
    rerender(<CardArtwork printing={{ ...printing, imageReference: JSON.stringify(['https://example.com/a.png', 'https://example.com/b.png']), sourceVariantId: undefined }} />);
    expect(screen.queryByAltText('')).not.toBeInTheDocument();
    expect(screen.getByText('No artwork')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('selects a matching variant in structured artwork and can use a sole source-set image', () => {
    vi.stubEnv('VITE_CARD_IMAGE_CDN_BASE_URL', '');
    const { rerender } = render(<CardArtwork printing={{ ...printing, imageReference: JSON.stringify(['https://example.com/base.png', 'https://example.com/variant_p1.png']) }} />);
    expect(screen.getByAltText('')).toHaveAttribute('src', 'https://example.com/variant_p1.png');
    rerender(<CardArtwork printing={{ ...printing, imageReference: undefined, sourceSet: JSON.stringify([{ name: 'Romance Dawn', imageUrl: 'https://example.com/set.png' }]) }} />);
    expect(screen.getByAltText('')).toHaveAttribute('src', 'https://example.com/set.png');
  });
});

describe('QuantityField', () => {
  it('is an accessible numeric field and emits raw strings, including invalid edits', async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    const { rerender } = render(<QuantityField value={2} onChange={change} id="quantity" label="Copies" required />);
    const field = screen.getByRole('spinbutton', { name: 'Copies' });
    expect(field).toHaveAttribute('id', 'quantity');
    expect(field).toHaveAttribute('min', '1');
    expect(field).toHaveAttribute('step', '1');
    expect(field).toHaveAttribute('inputmode', 'numeric');
    expect(field).toBeRequired();
    expect(field).toHaveValue(2);
    await user.clear(field);
    expect(change).toHaveBeenLastCalledWith('');
    rerender(<QuantityField value="0" onChange={change} ariaLabel="Copies for Luffy" />);
    expect(screen.getByRole('spinbutton', { name: 'Copies for Luffy' })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('positive whole number');
    fireEvent.change(field, { target: { value: '3' } });
    expect(change).toHaveBeenLastCalledWith('3');
  });

  it('associates supplied errors, preserves disabled state and removes stale errors', () => {
    const change = vi.fn();
    const { rerender } = render(<QuantityField value="1" onChange={change} error="Choose at least one copy." disabled />);
    const field = screen.getByRole('spinbutton', { name: 'Quantity' });
    const error = screen.getByRole('alert');
    expect(field).toBeDisabled();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAttribute('aria-describedby', error.id);
    expect(error).toHaveTextContent('Choose at least one copy.');
    rerender(<QuantityField value="1" onChange={change} />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(field).not.toHaveAttribute('aria-invalid');
    expect(field).not.toHaveAttribute('aria-describedby');
  });

  it('rejects fractional and unsafe quantities without altering their editable strings', () => {
    const change = vi.fn();
    const { rerender } = render(<QuantityField value="1.5" onChange={change} />);
    expect(screen.getByRole('spinbutton')).toHaveValue(1.5);
    expect(screen.getByRole('alert')).toHaveTextContent('positive whole number');
    rerender(<QuantityField value="9007199254740992" onChange={change} />);
    expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-invalid', 'true');
    rerender(<QuantityField value="01" onChange={change} />);
    expect(screen.getByRole('spinbutton')).not.toHaveAttribute('aria-invalid');
  });
});

describe('PrintingSummary', () => {
  it('shows separate name, ID, set and variant labels and supports selective visibility', () => {
    const { rerender } = render(<PrintingSummary printing={printing} className="custom-summary" />);
    expect(screen.getByText('Monkey.D.Luffy')).toBeInTheDocument();
    expect(screen.getByText('OP16-015')).toBeInTheDocument();
    expect(screen.getByText('Romance Dawn')).toBeInTheDocument();
    expect(screen.getByText('Foil')).toBeInTheDocument();
    expect(screen.getByText('Foil').closest('.printing-summary')).toHaveClass('custom-summary');
    expect(screen.getByText('Foil').closest('.printing-summary')).toHaveTextContent('Monkey.D.Luffy · OP16-015 · Romance Dawn · Foil');
    rerender(<PrintingSummary printing={printing} showName={false} showId={false} showSet={false} />);
    expect(screen.queryByText('Monkey.D.Luffy')).not.toBeInTheDocument();
    expect(screen.queryByText('OP16-015')).not.toBeInTheDocument();
    expect(screen.queryByText('Romance Dawn')).not.toBeInTheDocument();
    expect(screen.getByText('Foil')).toBeInTheDocument();
  });

  it('distinguishes missing metadata from explicit unknown printings and keeps supplied variants', () => {
    const { rerender } = render(<PrintingSummary printing={{ ...printing, cardId: undefined, setLabel: undefined, variantLabel: undefined, sourceVariantId: undefined }} />);
    expect(screen.getByText('Card ID unknown')).toBeInTheDocument();
    expect(screen.getByText('Set unknown')).toBeInTheDocument();
    expect(screen.getByText('Standard / unspecified variant')).toBeInTheDocument();
    expect(screen.queryByText('Unknown printing')).not.toBeInTheDocument();
    rerender(<PrintingSummary printing={{ ...printing, known: false }} />);
    expect(screen.getByText('Foil')).toBeInTheDocument();
    expect(screen.getByText('Unknown printing')).toBeInTheDocument();
    rerender(<PrintingSummary printing={{ ...printing, known: false, variantLabel: undefined, sourceVariantId: undefined }} />);
    expect(screen.getByText('Unknown printing')).toBeInTheDocument();
    expect(screen.queryByText('Standard / unspecified variant')).not.toBeInTheDocument();
    rerender(<PrintingSummary printing={{ ...printing, variantLabel: undefined }} />);
    expect(screen.getByText('Variant p1')).toBeInTheDocument();
  });
});
