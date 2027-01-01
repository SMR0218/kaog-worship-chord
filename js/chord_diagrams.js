// Interactive Guitar Fretboard & Piano Keyboard SVG Diagram Engine
// + Smart Bass Root Mode formatter (e.g., B/D# -> D#, G/B -> B, Am7 -> A)

import { normalizeKey, getKeyIndex } from './transpose.js';

const CHROMATIC_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const ENHARMONIC_TO_PC = {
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

/**
 * Extract the exact Bass Note from any chord symbol for Bass Mode:
 * - Slash chord (e.g. "B/D#", "G/B", "D/F#", "A/C#") -> returns the bass note after "/" ("D#", "B", "F#", "C#")
 * - Regular chord (e.g. "Am7", "Gsus4", "F#m", "Cmaj7") -> returns the clean root note ("A", "G", "F#", "C")
 */
export function extractBassNote(chordStr) {
  if (!chordStr) return '';
  const trimmed = String(chordStr).trim();
  const slashIdx = trimmed.indexOf('/');
  if (slashIdx > 0) {
    const bassPart = trimmed.slice(slashIdx + 1).trim();
    const mBass = bassPart.match(/^([A-G][#b]?)/);
    if (mBass) return mBass[1];
  }
  const mRoot = trimmed.match(/^([A-G][#b]?)/);
  return mRoot ? mRoot[1] : trimmed;
}

/**
 * Parse a chord symbol into { raw, root, quality, bass, rootPc, bassPc, intervals }
 */
export function parseChordSymbol(chordStr) {
  const raw = String(chordStr || '').trim();
  const m = raw.match(/^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/);
  if (!m) return null;
  const root = m[1];
  const quality = (m[2] || '').trim();
  const bass = m[3] || '';
  const rootPc = ENHARMONIC_TO_PC[root] ?? getKeyIndex(normalizeKey(root));
  const bassPc = bass ? (ENHARMONIC_TO_PC[bass] ?? rootPc) : rootPc;

  // Determine chord tone intervals (in semitones from root)
  let intervals = [0, 4, 7]; // Major triad default
  if (/^m(?!aj)/i.test(quality)) {
    intervals = [0, 3, 7]; // Minor triad
  } else if (/dim|°/i.test(quality)) {
    intervals = [0, 3, 6];
  } else if (/aug|\+/i.test(quality)) {
    intervals = [0, 4, 8];
  } else if (/sus2/i.test(quality)) {
    intervals = [0, 2, 7];
  } else if (/sus4|sus$|^4$/i.test(quality)) {
    intervals = [0, 5, 7];
  } else if (/^5$/.test(quality)) {
    intervals = [0, 7];
  }

  // Extensions
  if (/maj7/i.test(quality)) intervals.push(11);
  else if (/7/.test(quality)) intervals.push(10);
  if (/add9|9|2/.test(quality) && !intervals.includes(2)) intervals.push(2);
  if (/6/.test(quality) && !intervals.includes(9)) intervals.push(9);

  return { raw, root, quality, bass, rootPc, bassPc, intervals };
}

// Curated clean open/barre guitar voicings (frets from Low E6 -> High E1; -1 = mute, 0 = open)
const GUITAR_SHAPES = {
  'C': [-1, 3, 2, 0, 1, 0], 'Cm': [-1, 3, 5, 5, 4, 3], 'C7': [-1, 3, 2, 3, 1, 0], 'Cmaj7': [-1, 3, 2, 0, 0, 0], 'Cm7': [-1, 3, 5, 3, 4, 3], 'Csus4': [-1, 3, 3, 0, 1, 1],
  'C#': [-1, 4, 6, 6, 6, 4], 'C#m': [-1, 4, 6, 6, 5, 4], 'C#m7': [-1, 4, 6, 4, 5, 4], 'Db': [-1, 4, 6, 6, 6, 4], 'Dbm': [-1, 4, 6, 6, 5, 4],
  'D': [-1, -1, 0, 2, 3, 2], 'Dm': [-1, -1, 0, 2, 3, 1], 'D7': [-1, -1, 0, 2, 1, 2], 'Dmaj7': [-1, -1, 0, 2, 2, 2], 'Dm7': [-1, -1, 0, 2, 1, 1], 'Dsus4': [-1, -1, 0, 2, 3, 3],
  'D#': [-1, 6, 8, 8, 8, 6], 'Eb': [-1, 6, 8, 8, 8, 6], 'Ebm': [-1, 6, 8, 8, 7, 6], 'Ebmaj7': [-1, 6, 8, 7, 8, 6],
  'E': [0, 2, 2, 1, 0, 0], 'Em': [0, 2, 2, 0, 0, 0], 'E7': [0, 2, 0, 1, 0, 0], 'Em7': [0, 2, 2, 0, 3, 0], 'Emaj7': [0, 2, 1, 1, 0, 0], 'Esus4': [0, 2, 2, 2, 0, 0],
  'F': [1, 3, 3, 2, 1, 1], 'Fm': [1, 3, 3, 1, 1, 1], 'F7': [1, 3, 1, 2, 1, 1], 'Fmaj7': [-1, -1, 3, 2, 1, 0], 'Fm7': [1, 3, 1, 1, 1, 1], 'Fsus4': [1, 3, 3, 3, 1, 1],
  'F#': [2, 4, 4, 3, 2, 2], 'F#m': [2, 4, 4, 2, 2, 2], 'F#m7': [2, 4, 2, 2, 2, 2], 'Gb': [2, 4, 4, 3, 2, 2], 'Gbm': [2, 4, 4, 2, 2, 2],
  'G': [3, 2, 0, 0, 0, 3], 'Gm': [3, 5, 5, 3, 3, 3], 'G7': [3, 2, 0, 0, 0, 1], 'Gmaj7': [3, 2, 0, 0, 0, 2], 'Gm7': [3, 5, 3, 3, 3, 3], 'Gsus4': [3, 3, 0, 0, 1, 3],
  'G#': [4, 6, 6, 5, 4, 4], 'G#m': [4, 6, 6, 4, 4, 4], 'G#m7': [4, 6, 4, 4, 4, 4], 'Ab': [4, 6, 6, 5, 4, 4], 'Abm': [4, 6, 6, 4, 4, 4],
  'A': [-1, 0, 2, 2, 2, 0], 'Am': [-1, 0, 2, 2, 1, 0], 'A7': [-1, 0, 2, 0, 2, 0], 'Amaj7': [-1, 0, 2, 1, 2, 0], 'Am7': [-1, 0, 2, 0, 1, 0], 'Asus4': [-1, 0, 2, 2, 3, 0],
  'A#': [-1, 1, 3, 3, 3, 1], 'Bb': [-1, 1, 3, 3, 3, 1], 'Bbm': [-1, 1, 3, 3, 2, 1], 'Bb7': [-1, 1, 3, 1, 3, 1], 'Bbmaj7': [-1, 1, 3, 2, 3, 1], 'Bbm7': [-1, 1, 3, 1, 2, 1],
  'B': [-1, 2, 4, 4, 4, 2], 'Bm': [-1, 2, 4, 4, 3, 2], 'B7': [-1, 2, 1, 2, 0, 2], 'Bm7': [-1, 2, 4, 2, 3, 2], 'Bsus4': [-1, 2, 4, 4, 5, 2],
  // Common worship slash chords
  'G/B': [-1, 2, 0, 0, 3, 3], 'D/F#': [2, 0, 0, 2, 3, 2], 'C/E': [0, 3, 2, 0, 1, 0], 'C/G': [3, 3, 2, 0, 1, 0],
  'A/C#': [-1, 4, 2, 2, 2, 0], 'E/G#': [4, 2, 2, 1, 0, 0], 'B/D#': [-1, 6, 4, 4, 4, -1], 'F/A': [-1, 0, 3, 2, 1, 1],
  'F/C': [-1, 3, 3, 2, 1, 1], 'Bb/D': [-1, 5, 3, 3, 3, -1], 'G/D': [-1, -1, 0, 0, 0, 3], 'Am/G': [3, 0, 2, 2, 1, 0]
};

function getGuitarFrets(parsed) {
  if (!parsed) return null;
  // Exact lookup first (including slash chords)
  if (GUITAR_SHAPES[parsed.raw]) return GUITAR_SHAPES[parsed.raw];

  const baseKey = `${parsed.root}${parsed.quality}`;
  if (GUITAR_SHAPES[baseKey]) return GUITAR_SHAPES[baseKey];

  // Simplify quality to nearest canonical shape
  let simpQ = '';
  if (/^m(?!aj)/i.test(parsed.quality)) {
    simpQ = /7/.test(parsed.quality) ? 'm7' : 'm';
  } else if (/maj7/i.test(parsed.quality)) {
    simpQ = 'maj7';
  } else if (/sus/i.test(parsed.quality)) {
    simpQ = 'sus4';
  } else if (/7/.test(parsed.quality)) {
    simpQ = '7';
  }
  const canonicalKey = `${parsed.root}${simpQ}`;
  if (GUITAR_SHAPES[canonicalKey]) return GUITAR_SHAPES[canonicalKey];
  if (GUITAR_SHAPES[parsed.root]) return GUITAR_SHAPES[parsed.root];

  // Fallback movable E-shape barre from rootPc
  const fret = ((parsed.rootPc - 4) + 12) % 12 || 12;
  const isMinor = /^m(?!aj)/i.test(parsed.quality);
  return isMinor
    ? [fret, fret + 2, fret + 2, fret, fret, fret]
    : [fret, fret + 2, fret + 2, fret + 1, fret, fret];
}

/**
 * Render crisp SVG Guitar Fretboard Diagram
 */
export function renderGuitarDiagramSvg(chordStr) {
  const parsed = parseChordSymbol(chordStr);
  const frets = getGuitarFrets(parsed);
  if (!frets) return '';

  const positiveFrets = frets.filter((f) => f > 0);
  const minFret = positiveFrets.length ? Math.min(...positiveFrets) : 1;
  const maxFret = positiveFrets.length ? Math.max(...positiveFrets) : 4;
  const baseFret = maxFret <= 4 ? 1 : minFret;

  const padL = 28;
  const padT = 26;
  const strGap = 24;
  const fretGap = 24;
  const numFrets = 4;
  const gridW = strGap * 5;
  const gridH = fretGap * numFrets;
  const svgW = padL + gridW + 20;
  const svgH = padT + gridH + 20;

  let svg = `<svg viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" class="chord-svg-guitar" aria-label="${chordStr} guitar fingering">`;

  // Nut or base fret label
  if (baseFret === 1) {
    svg += `<rect x="${padL - 1}" y="${padT - 3}" width="${gridW + 2}" height="5" rx="2" fill="currentColor" opacity="0.9"/>`;
  } else {
    svg += `<text x="${padL - 10}" y="${padT + fretGap * 0.65}" text-anchor="end" font-size="12" font-weight="800" fill="#fbbf24">${baseFret}fr</text>`;
    svg += `<line x1="${padL}" y1="${padT}" x2="${padL + gridW}" y2="${padT}" stroke="currentColor" stroke-width="2" opacity="0.5"/>`;
  }

  // Horizontal fret lines
  for (let f = 1; f <= numFrets; f++) {
    const y = padT + f * fretGap;
    svg += `<line x1="${padL}" y1="${y}" x2="${padL + gridW}" y2="${y}" stroke="currentColor" stroke-width="1.2" opacity="0.28"/>`;
  }

  // Vertical string lines + open/mute/dot markers
  const strLabels = ['E', 'A', 'D', 'G', 'B', 'e'];
  for (let s = 0; s < 6; s++) {
    const x = padL + s * strGap;
    svg += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + gridH}" stroke="currentColor" stroke-width="${s < 3 ? 1.8 : 1.2}" opacity="0.45"/>`;
    svg += `<text x="${x}" y="${padT + gridH + 15}" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.55">${strLabels[s]}</text>`;

    const val = frets[s];
    if (val === -1) {
      svg += `<text x="${x}" y="${padT - 9}" text-anchor="middle" font-size="13" font-weight="700" fill="#f87171">×</text>`;
    } else if (val === 0) {
      svg += `<circle cx="${x}" cy="${padT - 13}" r="4.5" fill="none" stroke="#38bdf8" stroke-width="2"/>`;
    } else {
      const rel = val - baseFret + 1;
      if (rel >= 1 && rel <= numFrets) {
        const cy = padT + (rel - 0.5) * fretGap;
        svg += `<circle cx="${x}" cy="${cy}" r="7.5" fill="#fbbf24"/>`;
      }
    }
  }

  svg += `</svg>`;
  return svg;
}

/**
 * Render crisp 2-octave SVG Piano Keyboard Diagram highlighting Bass/Root in gold & chord tones in blue.
 */
export function renderPianoDiagramSvg(chordStr) {
  const parsed = parseChordSymbol(chordStr);
  if (!parsed) return '';

  const chordPcs = new Set(parsed.intervals.map((i) => (parsed.rootPc + i) % 12));
  // Show bass note in lower octave (0..11) and chord tones starting in middle octave
  const bassMidi = parsed.bassPc; // 0..11
  const rightStart = parsed.rootPc >= 5 ? 12 : 12; // 12..23
  const rightMidis = new Set();
  for (const iv of parsed.intervals) {
    rightMidis.add(rightStart + parsed.rootPc + iv);
  }
  // Keep within 24 keys (C3..B4 = 0..23)
  const activeChordNotes = new Set();
  for (const m of rightMidis) {
    activeChordNotes.add(m < 24 ? m : m - 12);
  }

  const whitePcs = [0, 2, 4, 5, 7, 9, 11];
  const whiteW = 20;
  const whiteH = 74;
  const blackW = 13;
  const blackH = 46;
  const totalWhites = 14; // 2 octaves
  const svgW = totalWhites * whiteW + 2;
  const svgH = whiteH + 22;

  let svg = `<svg viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" class="chord-svg-piano" aria-label="${chordStr} piano keys">`;

  // Draw white keys first
  const whiteXByMidi = {};
  let wIdx = 0;
  for (let oct = 0; oct < 2; oct++) {
    for (const pc of whitePcs) {
      const midi = oct * 12 + pc;
      const x = 1 + wIdx * whiteW;
      whiteXByMidi[midi] = x;
      const isBass = midi === bassMidi;
      const isTone = activeChordNotes.has(midi);
      const fill = isBass ? '#fbbf24' : (isTone ? '#38bdf8' : '#f8fafc');
      svg += `<rect x="${x}" y="1" width="${whiteW - 1}" height="${whiteH}" rx="3" fill="${fill}" stroke="#334155" stroke-width="1"/>`;
      if (isBass || isTone) {
        const lbl = CHROMATIC_SHARP[pc];
        svg += `<text x="${x + whiteW / 2 - 0.5}" y="${whiteH - 8}" text-anchor="middle" font-size="9" font-weight="800" fill="#0f172a">${lbl}</text>`;
      }
      wIdx++;
    }
  }

  // Draw black keys on top
  const blackOffsets = [
    { pc: 1, afterWhite: 0 },
    { pc: 3, afterWhite: 1 },
    { pc: 6, afterWhite: 3 },
    { pc: 8, afterWhite: 4 },
    { pc: 10, afterWhite: 5 }
  ];
  for (let oct = 0; oct < 2; oct++) {
    for (const b of blackOffsets) {
      const midi = oct * 12 + b.pc;
      const x = 1 + (oct * 7 + b.afterWhite + 1) * whiteW - blackW / 2 - 0.5;
      const isBass = midi === bassMidi;
      const isTone = activeChordNotes.has(midi);
      const fill = isBass ? '#f59e0b' : (isTone ? '#0284c7' : '#0f172a');
      svg += `<rect x="${x}" y="1" width="${blackW}" height="${blackH}" rx="2.5" fill="${fill}" stroke="#020617" stroke-width="1"/>`;
      if (isBass || isTone) {
        svg += `<circle cx="${x + blackW / 2}" cy="${blackH - 9}" r="3.2" fill="#ffffff"/>`;
      }
    }
  }

  // Legend below keyboard
  const bassNoteName = parsed.bass || parsed.root;
  const noteNames = [...chordPcs].map((pc) => CHROMATIC_SHARP[pc]).join(' · ');
  svg += `<text x="${svgW / 2}" y="${whiteH + 16}" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor" opacity="0.8">Bass: ${bassNoteName}  |  Notes: ${noteNames}</text>`;
  svg += `</svg>`;
  return svg;
}
