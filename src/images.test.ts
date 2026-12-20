import { describe, expect, it } from 'vitest';
import { cardImage, cardImageConfig } from './images';

const official = 'https://asia-en.onepiece-cardgame.com/images/cardlist/card/';

describe('card image hosting', () => {
  it('maps exact official filenames to the configured CDN base without changing variants', () => {
    const config = cardImageConfig('https://cards.example.com/one-piece');
    expect(cardImage(`${official}OP06-049.png`, config)).toEqual({ image: 'https://cards.example.com/one-piece/OP06-049.png', source: `${official}OP06-049.png` });
    expect(cardImage(`${official}OP06-049_p1.png`, config).image).toBe('https://cards.example.com/one-piece/OP06-049_p1.png');
    expect(cardImage(`${official}OP06-049_r1.png`, config).image).toBe('https://cards.example.com/one-piece/OP06-049_r1.png');
    expect(cardImage(`${official}OP06-049_p1.png`, cardImageConfig('https://cards.example.com/one-piece/')).image).toBe('https://cards.example.com/one-piece/OP06-049_p1.png');
  });

  it('avoids blocked official requests when no CDN is configured and keeps the source link', () => {
    expect(cardImage(`${official}OP06-049_p1.png`, cardImageConfig())).toEqual({ image: undefined, source: `${official}OP06-049_p1.png` });
    expect(cardImage(undefined, cardImageConfig())).toEqual({});
  });

  it('does not map imported third-party images or unrelated official URLs to the CDN', () => {
    const config = cardImageConfig('https://cards.example.com/one-piece/');
    expect(cardImage('https://example.com/custom.png', config)).toEqual({ image: 'https://example.com/custom.png' });
    expect(cardImage('https://asia-en.onepiece-cardgame.com/cardlist/', config)).toEqual({ image: undefined, source: 'https://asia-en.onepiece-cardgame.com/cardlist/' });
    expect(cardImage('https://asia-en.onepiece-cardgame.com.example.org/images/cardlist/card/X.png', config).image).toBe('https://asia-en.onepiece-cardgame.com.example.org/images/cardlist/card/X.png');
    expect(cardImage('javascript:alert(1)', config)).toEqual({});
  });

  it('reports invalid CDN configuration without using it', () => {
    for (const value of ['not a URL', 'ftp://cards.example.com', 'https://user:password@cards.example.com', 'https://cards.example.com/?query=1', 'https://cards.example.com/#fragment']) {
      const config = cardImageConfig(value);
      expect(config.error).toContain('VITE_CARD_IMAGE_CDN_BASE_URL');
      expect(config.base).toBeUndefined();
      expect(cardImage(`${official}OP06-049.png`, config).image).toBeUndefined();
    }
  });
});
