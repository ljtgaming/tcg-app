import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import LanguageSelect from './LanguageSelect';
import { detectPhotoLanguage, languageOptions, matchesLanguage, normalizeLanguage } from './language';

describe('photo language evidence', () => {
  it('detects English and Japanese card text evidence', () => {
    expect(detectPhotoLanguage('OP01-001\n[On Play] Draw 1 card.')).toBe('EN');
    expect(detectPhotoLanguage('This card gains 1000 power.')).toBe('EN');
    expect(detectPhotoLanguage('Roronoa Zoro')).toBe('EN');
    expect(detectPhotoLanguage('Language: English')).toBe('EN');
    expect(detectPhotoLanguage('登場時：カードを1枚引く。')).toBe('JP');
    expect(detectPhotoLanguage('OP01-001\nモンキー・D・ルフィ')).toBe('JP');
    expect(detectPhotoLanguage('Mr.4＆ミス・メリークリスマス')).toBe('JP');
    expect(detectPhotoLanguage('日本語')).toBe('JP');
    expect(detectPhotoLanguage('Language: Japanese')).toBe('JP');
  });

  it('leaves mixed, unsupported and insufficient photo evidence unknown', () => {
    for (const text of ['', 'OP18-051', '5000 / 1000', '???', 'unreadable', 'ONE PIECE CARD GAME\nBANDAI\nMADE IN JAPAN', '©Eiichiro Oda/Shueisha, Toei Animation', 'English / Japanese', 'English text 日本語', 'Draw 1 card\nカードを引く', '中文', 'Français', 'Français 日本語', 'English text Français', 'Bonjour Monde', '海賊王', 'ア', 'artwork', 'Luffy', 'DON!! x1', 'ON', 'eng', 'jpn']) {
      expect(detectPhotoLanguage(text), text).toBeUndefined();
    }
  });
});

describe('language lookup', () => {
  it('normalizes aliases without modifying existing free text', () => {
    for (const alias of ['EN', 'en', ' english ', 'English', 'English (EN)', 'eng']) expect(normalizeLanguage(alias)).toBe('EN');
    for (const alias of ['JP', 'jp', ' Japanese ', 'Japanese', 'Japanese (JP)', 'jpn', 'ja']) expect(normalizeLanguage(alias)).toBe('JP');
    expect(normalizeLanguage()).toBeUndefined();
    expect(normalizeLanguage('  ')).toBeUndefined();
    expect(normalizeLanguage('FR')).toBe('FR');
    expect(normalizeLanguage(' French ')).toBe(' French ');
    expect(normalizeLanguage('Korean')).toBe('Korean');
  });

  it('offers canonical options and preserves each nonstandard value', () => {
    expect(languageOptions([])).toEqual(['EN', 'JP']);
    expect(languageOptions(['English', 'JP', 'FR', 'japanese', 'FR', undefined, '', 'French', 'Korean'])).toEqual(['EN', 'JP', 'FR', 'French', 'Korean']);
    expect(languageOptions([' French '])).toEqual(['EN', 'JP', ' French ']);
  });

  it('groups aliases for filtering and does not change stored values', () => {
    const stored = ['English', 'en', 'JP', 'Japanese', 'FR', ' French '];
    expect(stored.filter((value) => matchesLanguage(value, 'EN'))).toEqual(['English', 'en']);
    expect(stored.filter((value) => matchesLanguage(value, 'Japanese'))).toEqual(['JP', 'Japanese']);
    expect(stored.filter((value) => matchesLanguage(value, 'FR'))).toEqual(['FR']);
    expect(matchesLanguage('French', 'FR')).toBe(false);
    expect(matchesLanguage(' French ', ' French ')).toBe(true);
    expect(matchesLanguage(undefined, 'EN')).toBe(false);
    expect(matchesLanguage(undefined, '')).toBe(true);
    expect(stored).toEqual(['English', 'en', 'JP', 'Japanese', 'FR', ' French ']);
  });
});

describe('LanguageSelect', () => {
  it('provides an accessible lookup and emits an empty value for Not specified', () => {
    const onChange = vi.fn();
    render(<LanguageSelect value="" onChange={onChange} />);
    const select = screen.getByRole('combobox', { name: 'Language' });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Not specified', 'English (EN)', 'Japanese (JP)']);
    expect(select).toHaveValue('');
    fireEvent.change(select, { target: { value: 'EN' } });
    expect(onChange).toHaveBeenLastCalledWith('EN');
    fireEvent.change(select, { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('shows stored nonstandard values and maps aliases without calling onChange', () => {
    const onChange = vi.fn();
    const { rerender } = render(<LanguageSelect value="English" onChange={onChange} options={['English', 'JP', 'FR']} label="Card language" />);
    const select = screen.getByRole('combobox', { name: 'Card language' });
    expect(select).toHaveValue('EN');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Not specified', 'English (EN)', 'Japanese (JP)', 'FR']);
    rerender(<LanguageSelect value="Korean" onChange={onChange} />);
    expect(select).toHaveValue('Korean');
    expect(screen.getByRole('option', { name: 'Korean' })).toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'JP' } });
    expect(onChange).toHaveBeenCalledWith('JP');
  });
});
