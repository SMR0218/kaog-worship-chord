// Music theory transposition & Capo engine

export const KEY_BUTTONS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const NOTE_TO_INDEX = {
  'C': 0, 'B#': 0,
  'C#': 1, 'Db': 1,
  'D': 2,
  'D#': 3, 'Eb': 3,
  'E': 4, 'Fb': 4,
  'F': 5, 'E#': 5,
  'F#': 6, 'Gb': 6,
  'G': 7,
  'G#': 8, 'Ab': 8,
  'A': 9,
  'A#': 10, 'Bb': 10,
  'B': 11, 'Cb': 11
};

const SHARP_SCALE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_SCALE  = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const C_SCALE     = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

const SHARP_KEYS = new Set(['G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m']);
const FLAT_KEYS  = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']);

/**
 * Normalize a key string (e.g., "g" -> "G", "f#m" -> "F#m", "bb" -> "Bb").
 */
export function normalizeKey(keyStr) {
  if (!keyStr || typeof keyStr !== 'string') return 'C';
  const trimmed = keyStr.trim();
  const match = trimmed.match(/^([A-Ga-g])([#b]?)(m?)$/);
  if (!match) return 'C';
  return match[1].toUpperCase() + match[2] + match[3];
}

/**
 * Get chromatic index (0-11) for a note or key name.
 */
export function getKeyIndex(keyStr) {
  const norm = normalizeKey(keyStr).replace(/m$/, '');
  return NOTE_TO_INDEX[norm] ?? 0;
}

/**
 * Choose appropriate chromatic spelling array for a target key.
 */
export function getScaleForKey(targetKey) {
  const norm = normalizeKey(targetKey);
  if (SHARP_KEYS.has(norm)) return SHARP_SCALE;
  if (FLAT_KEYS.has(norm)) return FLAT_SCALE;
  return C_SCALE;
}

/**
 * Compute resulting key name given a base key and semitone offset.
 */
export function getTransposedKeyName(baseKey, semitones) {
  const norm = normalizeKey(baseKey);
  const isMinor = norm.endsWith('m');
  const baseIdx = getKeyIndex(norm);
  const targetIdx = ((baseIdx + semitones) % 12 + 12) % 12;
  // Use KEY_BUTTONS for standard display of major key roots
  const root = KEY_BUTTONS[targetIdx];
  return isMinor ? `${root}m` : root;
}

/**
 * Compute semitone difference from sourceKey to targetKey (-5..+6 or 0..11).
 */
export function getSemitoneDiff(fromKey, toKey) {
  const fromIdx = getKeyIndex(fromKey);
  const toIdx = getKeyIndex(toKey);
  return ((toIdx - fromIdx) % 12 + 12) % 12;
}

/**
 * Transpose a single note name (e.g. "F#", "Bb") by semitones using targetKey spelling.
 */
export function transposeNote(note, semitones, targetKey = 'C') {
  const idx = NOTE_TO_INDEX[note];
  if (idx === undefined) return note;
  const newIdx = ((idx + semitones) % 12 + 12) % 12;
  const scale = getScaleForKey(targetKey);
  return scale[newIdx];
}

/**
 * Check if a token is a valid musical chord.
 */
export function isValidChord(token) {
  if (!token) return false;
  const clean = token.trim();
  if (/^(N\.C\.|NC|\/|%|-)$/i.test(clean)) return true;
  // Root + optional quality + optional /Bass
  const chordRegex = /^[A-G][#b]?(?:maj|min|m|dim|aug|sus|add|M|\+|°|-)?(?:\d{0,2})(?:(?:sus|add|maj|min|dim|aug|m|b|#|\+|-|\d|\(|\))*)(?:\/[A-G][#b]?)?$/;
  return chordRegex.test(clean);
}

/**
 * Transpose a full chord symbol (including minor, 7, maj7, sus4, add9, slash chords like G/B, D/F#).
 */
export function transposeChord(chordStr, semitones, targetKey = 'C') {
  if (!chordStr) return '';
  const trimmed = chordStr.trim();
  if (semitones === 0 && !targetKey) return trimmed;

  // Match root, quality, and optional slash bass
  const match = trimmed.match(/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/);
  if (!match) return trimmed;

  const [, root, quality, bass] = match;
  if (NOTE_TO_INDEX[root] === undefined) return trimmed;

  const newRoot = transposeNote(root, semitones, targetKey);
  const newBass = bass && NOTE_TO_INDEX[bass] !== undefined
    ? '/' + transposeNote(bass, semitones, targetKey)
    : '';

  return `${newRoot}${quality}${newBass}`;
}
