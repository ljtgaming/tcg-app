const englishAliases = new Set(['en', 'eng', 'english', 'english (en)', 'en-us', 'en-gb']);
const japaneseAliases = new Set(['jp', 'ja', 'jpn', 'japanese', 'japanese (jp)', 'ja-jp']);

export function normalizeLanguage(value?: string): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const key = value.trim().toLowerCase();
  if (englishAliases.has(key)) return 'EN';
  if (japaneseAliases.has(key)) return 'JP';
  return value;
}

export function languageOptions(values: (string | undefined)[]): string[] {
  const options = new Set(['EN', 'JP']);
  for (const value of values) {
    const normalized = normalizeLanguage(value);
    if (normalized) options.add(normalized);
  }
  return [...options];
}

export function matchesLanguage(stored: string | undefined, selected: string): boolean {
  const selection = normalizeLanguage(selected);
  if (!selection) return true;
  return normalizeLanguage(stored) === selection;
}

const neutralText = /\b(?:one\s+piece(?:\s+card\s+game)?|bandai|made\s+in\s+japan|japan|toei\s+animation|eiichiro\s+oda|shueisha|copyright)\b|©|[A-Z0-9]{1,4}[-–—_.]\d{2,3}\b/gi;
const englishMarker = /\benglish\b|\blanguage\s*[:=]\s*en\b|^\s*en\s*$|^\s*en\s*[:=]/im;
const japaneseMarker = /\bjapanese\b|\blanguage\s*[:=]\s*(?:jp|ja)\b|^\s*(?:jp|ja)\s*$|^\s*(?:jp|ja)\s*[:=]|日本語/imu;
const japaneseKana = /[\p{Script=Hiragana}\p{Script=Katakana}]/gu;
const japaneseKanji = /(?:登場時|攻撃時|自分|相手|効果|能力|対戦|日本語|発動|終了|手札|場に|このカード|ターン)/u;
const englishWords = new Set([
  'a', 'activate', 'active', 'all', 'and', 'are', 'as', 'at', 'attack', 'battle', 'be', 'before',
  'blocker', 'by', 'can', 'card', 'cards', 'character', 'characters', 'cost', 'counter', 'damage',
  'deck', 'discard', 'draw', 'effect', 'end', 'event', 'for', 'from', 'gain', 'gains',
  'game', 'give', 'has', 'have', 'if', 'in', 'is', 'it', 'leader', 'life', 'main', 'may', 'more',
  'not', 'of', 'on', 'once', 'opponent', 'or', 'pay', 'per', 'play', 'power', 'rest', 'rush',
  'search', 'set', 'stage', 'text', 'that', 'the', 'then', 'this', 'to', 'trigger', 'turn', 'up',
  'use', 'when', 'with', 'your', 'you', 'hello', 'world',
]);
const strongEnglishWords = new Set([
  'activate', 'active', 'attack', 'battle', 'blocker', 'character', 'characters', 'cost',
  'counter', 'damage', 'deck', 'discard', 'draw', 'effect', 'event', 'gain', 'gains',
  'give', 'leader', 'life', 'main', 'opponent', 'pay', 'play', 'power', 'rest', 'rush',
  'search', 'stage', 'trigger', 'turn',
]);
const otherLanguageWords = /\b(?:french|german|spanish|korean|chinese|italian|portuguese|français|francais|español|espanol|deutsch|中文|한국어|português|portugues|italiano|bonjour|monde|carte|cartes|votre|vous|une|des|der|die|das|und|ist|hallo|welt|hola|mundo|el|la|los|las|una|tu|del|ciao|mondo|il|che|gli|della|sua|olá|ola|você|voce|não|nao|seu)\b/iu;

export function detectPhotoLanguage(text: string): 'EN' | 'JP' | undefined {
  const evidence = text.normalize('NFKC');
  const englishLabel = englishMarker.test(evidence);
  const japaneseLabel = japaneseMarker.test(evidence);
  const japaneseScript = (evidence.match(japaneseKana) || []).length >= 2 || japaneseKanji.test(evidence);
  const latin = evidence.replace(neutralText, ' ').replace(/[^\p{Script=Latin}\s'-]/gu, ' ');
  const words = latin.match(/\p{Script=Latin}{2,}/gu) || [];
  const meaningful = words.filter((word) => !['op', 'eb', 'st', 'prb', 'mr', 'ms', 'dr', 'don', 'language', 'english', 'japanese'].includes(word.toLowerCase()));
  const knownEnglish = meaningful.filter((word) => englishWords.has(word.toLowerCase()));
  const english = meaningful.some((word) => strongEnglishWords.has(word.toLowerCase()))
    || knownEnglish.length >= 2
    || (meaningful.length >= 2 && meaningful.every((word) => /^\p{Lu}/u.test(word)) && !otherLanguageWords.test(latin));
  if (otherLanguageWords.test(latin)) return undefined;
  if ((englishLabel && japaneseLabel) || (japaneseScript && (englishLabel || english)) || (japaneseLabel && english)) return undefined;
  if (japaneseLabel || japaneseScript) return 'JP';
  if (englishLabel || english) return 'EN';
  return undefined;
}
