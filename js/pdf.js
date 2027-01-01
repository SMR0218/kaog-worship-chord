// Pure-JS Single-Page A4 PDF Generator for Chinese Worship Chord Sheets
// Supports both "With Chords & Key" and "Lyrics Only", guaranteed to fit 100% on ONE A4 page.

import { parseChordProForRender } from './parser.js';

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;
// 200 DPI A4 canvas for crisp CJK rendering
const PAGE_W = 1654;
const PAGE_H = 2339;
const MARGIN_X = 100;
const MARGIN_TOP = 88;
const MARGIN_BOTTOM = 96;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const COL_GAP = 64;

const FONT_LYRIC = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, sans-serif';
const FONT_CHORD = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';

function createBlankPageCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  return { canvas, ctx };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Filter parsed ChordPro items for Lyrics-Only mode:
 * - Drops chord-only lines (e.g. Intro/Interlude chords)
 * - Drops sections that end up with no lyric lines underneath
 * - Collapses redundant blank lines
 */
function prepareItems(parsed, includeChords) {
  if (includeChords) {
    // Collapse consecutive blanks
    const out = [];
    for (const item of parsed) {
      if (item.type === 'blank' && (out.length === 0 || out[out.length - 1].type === 'blank')) continue;
      out.push(item);
    }
    while (out.length > 0 && out[out.length - 1].type === 'blank') out.pop();
    return out;
  }

  // Lyrics-only mode: group by section, keep only lyric lines
  const filtered = [];
  let pendingSection = null;

  for (const item of parsed) {
    if (item.type === 'section') {
      pendingSection = item;
      continue;
    }
    if (item.type === 'blank') {
      if (filtered.length > 0 && filtered[filtered.length - 1].type !== 'blank') {
        filtered.push(item);
      }
      continue;
    }
    if (item.type === 'line') {
      const pureText = item.segments.map((s) => s.lyric || '').join('').trim();
      if (!pureText) continue; // skip chord-only instrumental line

      if (pendingSection) {
        filtered.push(pendingSection);
        pendingSection = null;
      }
      filtered.push({
        type: 'line',
        hasAnyChord: false,
        segments: [{ chord: null, lyric: pureText }]
      });
    }
  }

  while (filtered.length > 0 && filtered[filtered.length - 1].type === 'blank') {
    filtered.pop();
  }
  return filtered;
}

/**
 * Wrap plain text into lines fitting within maxWidth.
 */
function wrapPlainText(ctx, text, maxWidth) {
  const rows = [];
  let line = '';
  for (const ch of text) {
    const test = line + ch;
    if (line && ctx.measureText(test).width > maxWidth) {
      rows.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) rows.push(line);
  return rows;
}

/**
 * Build layout blocks for a given scale & column width so we can measure exact total height
 * and render cleanly in either 1 column or 2 columns on a single A4 page.
 */
function buildLayoutBlocks(ctx, items, includeChords, scale, colWidth) {
  const chordFontSize = Math.max(15, Math.round(27 * scale));
  const lyricFontSize = Math.max(17, Math.round((includeChords ? 32 : 36) * scale));
  const chordHeight = Math.round(chordFontSize * 1.28);
  const lyricHeight = Math.round(lyricFontSize * 1.38);
  const lineGap = Math.max(8, Math.round(15 * scale));
  const blankHeight = Math.max(10, Math.round(18 * scale));
  const secFontSize = Math.max(14, Math.round(22 * scale));
  const secPillH = Math.round(secFontSize * 1.65);

  const blocks = [];

  for (const item of items) {
    if (item.type === 'blank') {
      blocks.push({ type: 'blank', height: blankHeight });
      continue;
    }

    if (item.type === 'section') {
      const topPad = blocks.length === 0 ? 0 : Math.round(10 * scale);
      const bottomPad = Math.round(14 * scale);
      blocks.push({
        type: 'section',
        label: item.label.toUpperCase(),
        secFontSize,
        secPillH,
        topPad,
        bottomPad,
        height: topPad + secPillH + bottomPad
      });
      continue;
    }

    if (item.type === 'line') {
      if (!includeChords) {
        const text = item.segments.map((s) => s.lyric || '').join('').trim();
        ctx.font = `400 ${lyricFontSize}px ${FONT_LYRIC}`;
        const wrapped = wrapPlainText(ctx, text, colWidth);
        for (const wLine of wrapped) {
          blocks.push({
            type: 'lyric-row',
            text: wLine,
            lyricFontSize,
            height: lyricHeight + lineGap
          });
        }
        continue;
      }

      const hasChords = item.hasAnyChord;
      const hasLyrics = item.segments.some((s) => (s.lyric || '').trim().length > 0);
      const rowHeight = (hasChords ? chordHeight : 0) + (hasLyrics ? lyricHeight : 0) + lineGap;

      const visualRows = [];
      let row = [];
      let rowW = 0;

      for (const seg of item.segments) {
        const chordText = seg.chord || '';
        const lyricText = seg.lyric || '';

        ctx.font = `700 ${chordFontSize}px ${FONT_CHORD}`;
        const chordW = chordText ? ctx.measureText(chordText).width + Math.round(16 * scale) : 0;

        ctx.font = `400 ${lyricFontSize}px ${FONT_LYRIC}`;
        const lyricW = lyricText ? ctx.measureText(lyricText).width : 0;

        const segW = Math.max(chordW, lyricW, chordText ? Math.round(36 * scale) : 0);

        if (row.length > 0 && rowW + segW > colWidth) {
          visualRows.push(row);
          row = [];
          rowW = 0;
        }
        row.push({ chord: chordText, lyric: lyricText, width: segW });
        rowW += segW;
      }
      if (row.length > 0) visualRows.push(row);

      for (const vRow of visualRows) {
        blocks.push({
          type: 'chord-row',
          segments: vRow,
          hasChords,
          hasLyrics,
          chordFontSize,
          lyricFontSize,
          chordHeight,
          height: rowHeight
        });
      }
    }
  }

  return blocks;
}

function totalBlocksHeight(blocks) {
  let h = 0;
  for (const b of blocks) h += b.height;
  return h;
}

/**
 * Split blocks into 2 balanced columns without leaving a section header orphaned at the bottom of column 1.
 */
function splitIntoTwoColumns(blocks, availH) {
  const totalH = totalBlocksHeight(blocks);
  const targetH = Math.min(availH, totalH / 2 + 40);

  let col1 = [];
  let h1 = 0;
  let splitIdx = blocks.length;

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (h1 + b.height > targetH && col1.length > 0) {
      // Avoid leaving a section header orphaned at the end of col 1
      if (col1[col1.length - 1].type === 'section' && col1.length > 1) {
        col1.pop();
        splitIdx = i - 1;
      } else {
        splitIdx = i;
      }
      break;
    }
    col1.push(b);
    h1 += b.height;
  }

  const col2 = blocks.slice(splitIdx);
  // Trim leading blank in col2
  while (col2.length > 0 && col2[0].type === 'blank') col2.shift();

  const h2 = totalBlocksHeight(col2);
  return { col1, col2, maxHeight: Math.max(totalBlocksHeight(col1), h2) };
}

function drawBlocks(ctx, blocks, startX, startY) {
  let y = startY;
  ctx.textBaseline = 'top';

  for (const b of blocks) {
    if (b.type === 'blank') {
      y += b.height;
      continue;
    }

    if (b.type === 'section') {
      y += b.topPad;
      ctx.font = `700 ${b.secFontSize}px ${FONT_LYRIC}`;
      const textW = ctx.measureText(b.label).width;
      const padX = Math.round(b.secFontSize * 0.72);
      const pillW = textW + padX * 2;
      const pillH = b.secPillH;

      drawRoundedRect(ctx, startX, y, pillW, pillH, pillH / 2);
      ctx.fillStyle = '#e0f2fe';
      ctx.fill();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#0369a1';
      ctx.fillText(b.label, startX + padX, y + Math.round((pillH - b.secFontSize) / 2) - 1);
      y += pillH + b.bottomPad;
      continue;
    }

    if (b.type === 'lyric-row') {
      ctx.font = `400 ${b.lyricFontSize}px ${FONT_LYRIC}`;
      ctx.fillStyle = '#0f172a';
      ctx.fillText(b.text, startX, y);
      y += b.height;
      continue;
    }

    if (b.type === 'chord-row') {
      let x = startX;
      for (const seg of b.segments) {
        if (b.hasChords && seg.chord) {
          ctx.font = `700 ${b.chordFontSize}px ${FONT_CHORD}`;
          ctx.fillStyle = '#1d4ed8';
          ctx.fillText(seg.chord, x, y);
        }
        if (b.hasLyrics && seg.lyric) {
          ctx.font = `400 ${b.lyricFontSize}px ${FONT_LYRIC}`;
          ctx.fillStyle = '#0f172a';
          ctx.fillText(seg.lyric, x, y + (b.hasChords ? b.chordHeight : 0));
        }
        x += seg.width;
      }
      y += b.height;
    }
  }
}

function renderSongToSinglePageCanvas({ song, origKey, soundingKey, playedKey, capo, transposeSteps, displayShift, includeChords }) {
  const parsed = parseChordProForRender(song.content, displayShift, playedKey);
  const items = prepareItems(parsed, includeChords);

  const { canvas, ctx } = createBlankPageCanvas();
  let y = MARGIN_TOP;

  // --- Header ---
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#64748b';
  ctx.font = `600 24px ${FONT_LYRIC}`;
  ctx.fillText(includeChords ? 'KAOG中文部 · 敬拜团和弦谱' : 'KAOG中文部 · 敬拜歌词谱', MARGIN_X, y);
  y += 40;

  // Song Title
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 52px ${FONT_LYRIC}`;
  ctx.fillText(song.title || '未命名歌曲', MARGIN_X, y);

  // Top-right Badge
  const shiftLabel = transposeSteps === 0 ? '' : ` (${transposeSteps > 0 ? '+' : ''}${transposeSteps})`;
  const badgeText = includeChords
    ? (capo > 0
      ? `音高 ${soundingKey}${shiftLabel} · Capo ${capo} → 弹 ${playedKey} 调`
      : `调性: ${soundingKey}${shiftLabel}`)
    : '纯歌词版（无和弦）';

  ctx.font = `700 26px ${FONT_LYRIC}`;
  const badgeTextW = ctx.measureText(badgeText).width;
  const badgePadX = 22;
  const badgeW = badgeTextW + badgePadX * 2;
  const badgeH = 50;
  const badgeX = PAGE_W - MARGIN_X - badgeW;
  const badgeY = y + 4;

  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 14);
  ctx.fillStyle = includeChords ? '#eff6ff' : '#f1f5f9';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = includeChords ? '#2563eb' : '#64748b';
  ctx.stroke();

  ctx.fillStyle = includeChords ? '#1d4ed8' : '#334155';
  ctx.fillText(badgeText, badgeX + badgePadX, badgeY + 11);

  y += 70;

  // Metadata subtitle
  const metaParts = includeChords
    ? [song.artist, `原调 ${origKey}`, song.tempo].filter(Boolean)
    : [song.artist].filter(Boolean);
  if (metaParts.length > 0) {
    ctx.fillStyle = '#475569';
    ctx.font = `500 25px ${FONT_LYRIC}`;
    ctx.fillText(metaParts.join('  ·  '), MARGIN_X, y);
    y += 40;
  }

  // Divider
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y);
  ctx.lineTo(PAGE_W - MARGIN_X, y);
  ctx.stroke();
  y += 30;

  // --- Auto-Fit Single Page Body Layout ---
  const footerTop = PAGE_H - MARGIN_BOTTOM;
  const availH = footerTop - y;

  // Step 1: Try single-column fitting smoothly from scale 1.0 down to 0.68
  let chosenMode = 'single';
  let chosenBlocks = null;
  let chosenTwoCol = null;

  for (let scale = 1.0; scale >= 0.68; scale -= 0.03) {
    const blocks = buildLayoutBlocks(ctx, items, includeChords, scale, CONTENT_W);
    if (totalBlocksHeight(blocks) <= availH) {
      chosenMode = 'single';
      chosenBlocks = blocks;
      break;
    }
  }

  // Step 2: If a very long song won't fit single-column at >= 0.68 scale, switch to clean 2-column A4!
  if (!chosenBlocks) {
    const colW = Math.floor((CONTENT_W - COL_GAP) / 2);
    for (let scale = 0.88; scale >= 0.42; scale -= 0.03) {
      const blocks = buildLayoutBlocks(ctx, items, includeChords, scale, colW);
      const split = splitIntoTwoColumns(blocks, availH);
      if (split.maxHeight <= availH) {
        chosenMode = 'two-col';
        chosenTwoCol = { ...split, colW };
        break;
      }
    }
    // Ultimate safety fallback if song is extraordinarily long
    if (!chosenTwoCol) {
      const blocks = buildLayoutBlocks(ctx, items, includeChords, 0.40, colW);
      chosenMode = 'two-col';
      chosenTwoCol = { ...splitIntoTwoColumns(blocks, availH), colW };
    }
  }

  if (chosenMode === 'single') {
    drawBlocks(ctx, chosenBlocks, MARGIN_X, y);
  } else {
    drawBlocks(ctx, chosenTwoCol.col1, MARGIN_X, y);
    // Subtle vertical divider between columns
    const divX = MARGIN_X + chosenTwoCol.colW + Math.floor(COL_GAP / 2);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(divX, y);
    ctx.lineTo(divX, y + chosenTwoCol.maxHeight);
    ctx.stroke();
    drawBlocks(ctx, chosenTwoCol.col2, MARGIN_X + chosenTwoCol.colW + COL_GAP, y);
  }

  // --- Footer ---
  const footerY = PAGE_H - 64;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, footerY - 14);
  ctx.lineTo(PAGE_W - MARGIN_X, footerY - 14);
  ctx.stroke();

  ctx.textBaseline = 'top';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 22px ${FONT_LYRIC}`;
  ctx.fillText(includeChords ? 'KAOG中文部 · 敬拜团和弦谱' : 'KAOG中文部 · 敬拜歌词谱', MARGIN_X, footerY);

  const pageStr = '第 1 / 1 页';
  const pageStrW = ctx.measureText(pageStr).width;
  ctx.fillText(pageStr, PAGE_W - MARGIN_X - pageStrW, footerY);

  return canvas;
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(',')[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Package a single JPEG A4 page into a standard PDF 1.4 binary.
 */
function buildSinglePagePdf(jpegBytes, imgWidth, imgHeight) {
  const encoder = new TextEncoder();
  const chunks = [];
  let offset = 0;
  const xrefOffsets = [0];

  function pushBytes(arr) {
    chunks.push(arr);
    offset += arr.length;
  }

  function pushStr(str) {
    pushBytes(encoder.encode(str));
  }

  function startObj(id) {
    xrefOffsets[id] = offset;
    pushStr(`${id} 0 obj\n`);
  }

  function endObj() {
    pushStr('\nendobj\n');
  }

  pushStr('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

  startObj(2);
  pushStr('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  endObj();

  const wPt = A4_WIDTH_PT.toFixed(2);
  const hPt = A4_HEIGHT_PT.toFixed(2);

  startObj(3);
  pushStr(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] ` +
    `/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`
  );
  endObj();

  startObj(4);
  pushStr(
    `<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} ` +
    `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream');
  endObj();

  const drawCmd = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`;
  const drawBytes = encoder.encode(drawCmd);
  startObj(5);
  pushStr(`<< /Length ${drawBytes.length} >>\nstream\n`);
  pushBytes(drawBytes);
  pushStr('endstream');
  endObj();

  const xrefStart = offset;
  const totalObjects = xrefOffsets.length;
  pushStr(`xref\n0 ${totalObjects}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id < totalObjects; id++) {
    const pos = String(xrefOffsets[id]).padStart(10, '0');
    pushStr(`${pos} 00000 n \n`);
  }

  pushStr(`trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const result = new Uint8Array(offset);
  let cursor = 0;
  for (const c of chunks) {
    result.set(c, cursor);
    cursor += c.length;
  }
  return result;
}

/**
 * Generate and download a guaranteed single-page A4 PDF for the given song.
 * @param {boolean} includeChords - true for chords & key, false for lyrics only
 */
export function downloadSongAsPdf({ song, origKey, soundingKey, playedKey, capo, transposeSteps, displayShift, includeChords = true }) {
  const canvas = renderSongToSinglePageCanvas({
    song,
    origKey,
    soundingKey,
    playedKey,
    capo,
    transposeSteps,
    displayShift,
    includeChords
  });

  const jpegBytes = dataUrlToUint8Array(canvas.toDataURL('image/jpeg', 0.92));
  const pdfBytes = buildSinglePagePdf(jpegBytes, PAGE_W, PAGE_H);
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  const safeTitle = (song.title || 'song').replace(/[\\/:*?"<>|]/g, '_');
  const suffix = includeChords
    ? (capo > 0 ? `${soundingKey}调-Capo${capo}弹${playedKey}` : `${soundingKey}调`)
    : '纯歌词';
  const filename = `${safeTitle}-${suffix}.pdf`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { filename, pageCount: 1, byteLength: pdfBytes.length };
}
