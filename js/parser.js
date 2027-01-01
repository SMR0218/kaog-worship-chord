// ChordPro parser & Smart Two-Line Chord-over-Lyric Converter

import { isValidChord, transposeChord } from './transpose.js';

/**
 * Compute visual column width of a string (CJK/fullwidth = 2, ASCII = 1).
 */
function charVisualWidth(ch) {
  const code = ch.charCodeAt(0);
  // CJK Unified Ideographs, Hiragana, Katakana, Hangul, Fullwidth forms, CJK punctuation
  if (
    (code >= 0x1100 && code <= 0x11ff) ||
    (code >= 0x2e80 && code <= 0x9fff) ||
    (code >= 0xac00 && code <= 0xd7af) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xff01 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0x3000 && code <= 0x303f)
  ) {
    return 2;
  }
  return 1;
}

/**
 * Detect if a line is primarily a chord line (at least one valid chord token,
 * and >= 60% of non-empty tokens are valid chords or barlines).
 */
export function isChordLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return false;
  // Ignore section headers like [Verse], Verse 1:, Chorus, 副歌
  if (/^(\[.*\]|verse|chorus|bridge|pre-chorus|intro|outro|interlude|ending|主歌|副歌|桥段|前奏|间奏|尾奏)/i.test(trimmed)) {
    // Only if it doesn't actually contain bracketed inline chords like [G]这是
    if (!/\[[A-G][#b]?[^\]]*\][^\s]/.test(trimmed)) {
      return false;
    }
  }
  // If line already has [Chord] inline syntax, it's not a plain two-line chord line
  if (/\[[A-G][#b]?[^\]]*\]/.test(trimmed)) return false;

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;

  let chordCount = 0;
  let totalCheckable = 0;
  for (const tok of tokens) {
    const stripped = tok.replace(/[|()[\],]/g, '');
    if (!stripped) continue;
    totalCheckable++;
    if (isValidChord(stripped)) {
      chordCount++;
    }
  }

  return totalCheckable > 0 && chordCount > 0 && (chordCount / totalCheckable) >= 0.6;
}

/**
 * Extract chords with their visual column positions from a chord line.
 */
function extractChordsWithColumns(chordLine) {
  const chords = [];
  let col = 0;
  let i = 0;
  while (i < chordLine.length) {
    const ch = chordLine[i];
    if (/\s/.test(ch)) {
      col += (ch === '\t' ? 4 : 1);
      i++;
      continue;
    }
    // Read token
    let startCol = col;
    let token = '';
    while (i < chordLine.length && !/\s/.test(chordLine[i])) {
      token += chordLine[i];
      col += charVisualWidth(chordLine[i]);
      i++;
    }
    const clean = token.replace(/[|()[\],]/g, '');
    if (clean && isValidChord(clean)) {
      chords.push({ chord: clean, col: startCol });
    }
  }
  return chords;
}

/**
 * Merge a chord line and the lyric line below it into [Chord]Lyric format.
 */
function mergeChordAndLyricLines(chordLine, lyricLine) {
  const chords = extractChordsWithColumns(chordLine);
  if (chords.length === 0) return lyricLine;

  // Map each character index of lyricLine to its visual column
  const charCols = [];
  let col = 0;
  for (let i = 0; i < lyricLine.length; i++) {
    charCols.push(col);
    col += charVisualWidth(lyricLine[i]);
  }
  const totalLyricWidth = col;

  // Determine insertion index in lyricLine for each chord
  const insertions = [];
  for (const item of chords) {
    let insertIdx = lyricLine.length;
    if (item.col < totalLyricWidth) {
      // Find the first character whose visual column is >= item.col (or closest)
      for (let i = 0; i < charCols.length; i++) {
        const w = charVisualWidth(lyricLine[i]);
        if (item.col <= charCols[i] + (w > 1 ? 1 : 0)) {
          insertIdx = i;
          break;
        }
      }
    }
    insertions.push({ idx: insertIdx, chord: item.chord });
  }

  // Group chords by insertion index, preserving order
  let result = '';
  let lastIdx = 0;
  // Sort stable by idx
  insertions.sort((a, b) => a.idx - b.idx);

  for (const ins of insertions) {
    if (ins.idx > lastIdx && ins.idx <= lyricLine.length) {
      result += lyricLine.slice(lastIdx, ins.idx);
      lastIdx = ins.idx;
    } else if (ins.idx > lyricLine.length) {
      result += lyricLine.slice(lastIdx);
      lastIdx = lyricLine.length;
      result += ' ';
    }
    result += `[${ins.chord}]`;
  }
  if (lastIdx < lyricLine.length) {
    result += lyricLine.slice(lastIdx);
  }
  return result.trimEnd();
}

/**
 * Normalize common section header formats into [Section Name].
 */
function normalizeSectionLine(line) {
  const trimmed = line.trim();
  if (/^\[.+\]$/.test(trimmed) && !/\[[A-G][#b]?[^\]]*\]/.test(trimmed)) {
    return trimmed;
  }
  const secMatch = trimmed.match(/^(Verse|Chorus|Bridge|Pre-Chorus|Intro|Outro|Interlude|Ending|Tag|Coda|主歌|副歌|桥段|前奏|间奏|尾奏)(\s*\d*)\s*[:：]?$/i);
  if (secMatch) {
    const label = secMatch[1].charAt(0).toUpperCase() + secMatch[1].slice(1);
    return `[${label}${secMatch[2]}]`;
  }
  return null;
}

/**
 * Convert two-line chord-over-lyric text into bracketed ChordPro format.
 */
export function convertTwoLineToChordPro(rawText) {
  if (!rawText) return '';
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const output = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      output.push('');
      continue;
    }

    const section = normalizeSectionLine(line);
    if (section) {
      output.push(section);
      continue;
    }

    if (isChordLine(line)) {
      const nextLine = i + 1 < lines.length ? lines[i + 1] : '';
      const nextTrimmed = nextLine.trim();
      // If next line is non-empty, not a chord line, and not a section header, merge them
      if (nextTrimmed && !isChordLine(nextLine) && !normalizeSectionLine(nextLine)) {
        output.push(mergeChordAndLyricLines(line, nextLine));
        i++; // skip consumed lyric line
      } else {
        // Instrumental / chord-only line
        const chords = extractChordsWithColumns(line);
        output.push(chords.map(c => `[${c.chord}]`).join('   '));
      }
    } else {
      output.push(line);
    }
  }

  return output.join('\n');
}

/**
 * Normalize a parsed line for duplicate detection:
 * - If the line has lyrics, normalize lyric characters (ignoring spaces, punctuation & case).
 * - If the line is chord-only (e.g. Intro / Interlude), normalize its chord sequence.
 */
function getParsedLineSignature(lineItem) {
  if (!lineItem || lineItem.type !== 'line') return '';
  const rawLyric = lineItem.segments.map((s) => s.lyric || '').join('');
  const normLyric = rawLyric
    .toLowerCase()
    .replace(/[\s，,。\.！!？?、；;：:'"“”‘’()（）\[\]【】《》\-—~·]/g, '');
  if (normLyric.length > 0) {
    return `L:${normLyric}`;
  }
  const normChords = lineItem.segments
    .map((s) => (s.chord || '').trim())
    .filter(Boolean)
    .join('|');
  return normChords ? `C:${normChords}` : '';
}

/**
 * Remove immediate consecutive repeated line blocks inside a section
 * (e.g., 1-line, 2-line, 3-line, or 4-line identical loops such as a Verse/Chorus pasted twice).
 */
function deduplicateLinesInSection(lines) {
  let current = [...lines];
  let changed = true;

  while (changed) {
    changed = false;
    const sigs = current.map(getParsedLineSignature);
    const n = current.length;

    // Check block sizes from largest (up to half of section, max 6 lines) down to 1
    const maxBlock = Math.min(6, Math.floor(n / 2));
    for (let blockSize = maxBlock; blockSize >= 1; blockSize--) {
      for (let i = 0; i <= n - blockSize * 2; i++) {
        let allNonEmpty = true;
        let allMatch = true;
        for (let k = 0; k < blockSize; k++) {
          if (!sigs[i + k]) {
            allNonEmpty = false;
            break;
          }
          if (sigs[i + k] !== sigs[i + blockSize + k]) {
            allMatch = false;
            break;
          }
        }
        if (allNonEmpty && allMatch) {
          // Drop the repeated second copy
          current.splice(i + blockSize, blockSize);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
  }

  return current;
}

/**
 * Deduplicate repeated sections (Intro, Verse, Chorus, Bridge, etc.) and repeated lyric loops
 * so both Live Stage View and Single-Page PDF stay crisp, readable, and never waste space.
 */
export function deduplicateParsedItems(parsed) {
  // 1. Group parsed items into sections
  const sections = [];
  let currentSec = { header: null, lines: [] };

  for (const item of parsed) {
    if (item.type === 'section') {
      if (currentSec.header || currentSec.lines.length > 0) {
        sections.push(currentSec);
      }
      currentSec = { header: item, lines: [] };
    } else if (item.type === 'line') {
      currentSec.lines.push(item);
    }
  }
  if (currentSec.header || currentSec.lines.length > 0) {
    sections.push(currentSec);
  }

  // 2. Deduplicate lines inside each section, then drop whole sections whose body already appeared
  const seenSectionBodies = new Set();
  const output = [];

  for (const sec of sections) {
    const cleanLines = deduplicateLinesInSection(sec.lines);
    if (cleanLines.length === 0) continue;

    const bodySig = cleanLines.map(getParsedLineSignature).filter(Boolean).join('\n');
    if (bodySig && seenSectionBodies.has(bodySig)) {
      // Exact repeated Intro / Verse / Chorus / Bridge — skip duplicate
      continue;
    }
    if (bodySig) seenSectionBodies.add(bodySig);

    if (output.length > 0) {
      output.push({ type: 'blank' });
    }
    if (sec.header) {
      output.push(sec.header);
    }
    for (const ln of cleanLines) {
      output.push(ln);
    }
  }

  return output;
}

/**
 * Parse a ChordPro content string into structured sections and lines for rendering.
 * Each line becomes an array of segments: { chord: string | null, lyric: string }
 * Transposition and automatic duplicate-section deduplication are applied on the fly.
 */
export function parseChordProForRender(content, semitones = 0, targetKey = 'C', options = {}) {
  const { deduplicate = true } = options;
  const lines = (content || '').replace(/\r\n/g, '\n').split('\n');
  const parsed = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      parsed.push({ type: 'blank' });
      continue;
    }

    // Check if it's a section header like [Verse 1], [Chorus], [Bridge], [副歌]
    // Make sure it's NOT a chord-only line like [G] or [G] [D]
    const sectionMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (sectionMatch) {
      const inner = sectionMatch[1].trim();
      if (!isValidChord(inner)) {
        parsed.push({ type: 'section', label: inner });
        continue;
      }
    }

    // Parse inline [Chord]Lyric pairs
    const segments = [];
    const regex = /\[([^\]]+)\]/g;
    let lastIndex = 0;
    let match;

    // Text before the first chord
    while ((match = regex.exec(rawLine)) !== null) {
      if (match.index > lastIndex) {
        const leadingText = rawLine.slice(lastIndex, match.index);
        if (segments.length === 0) {
          segments.push({ chord: null, lyric: leadingText });
        } else {
          segments[segments.length - 1].lyric += leadingText;
        }
      }

      const rawChord = match[1].trim();
      const transposed = transposeChord(rawChord, semitones, targetKey);
      segments.push({ chord: transposed, lyric: '' });
      lastIndex = regex.lastIndex;
    }

    // Remaining text after last chord
    if (lastIndex < rawLine.length) {
      const trailingText = rawLine.slice(lastIndex);
      if (segments.length === 0) {
        segments.push({ chord: null, lyric: trailingText });
      } else {
        segments[segments.length - 1].lyric += trailingText;
      }
    }

    const hasAnyChord = segments.some(s => s.chord !== null);
    parsed.push({ type: 'line', segments, hasAnyChord });
  }

  return deduplicate ? deduplicateParsedItems(parsed) : parsed;
}
