// Pure-JS A4 PDF Generator for Chinese Worship Chord Sheets (Zero CDN, Safari & Offline Ready)

import { parseChordProForRender } from './parser.js';

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;
// 200 DPI A4 canvas for crisp CJK rendering
const PAGE_W = 1654;
const PAGE_H = 2339;
const MARGIN_X = 105;
const MARGIN_TOP = 90;
const MARGIN_BOTTOM = 105;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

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

function renderSongToCanvases({ song, origKey, soundingKey, playedKey, capo, transposeSteps, displayShift }) {
  const parsed = parseChordProForRender(song.content, displayShift, playedKey);
  const pages = [];
  let current = createBlankPageCanvas();
  let { ctx } = current;
  let y = MARGIN_TOP;

  function startNewPage() {
    pages.push(current.canvas);
    current = createBlankPageCanvas();
    ctx = current.ctx;
    y = MARGIN_TOP;
  }

  function ensureSpace(neededHeight) {
    if (y + neededHeight > PAGE_H - MARGIN_BOTTOM) {
      startNewPage();
    }
  }

  // --- Page 1 Header ---
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#64748b';
  ctx.font = `600 24px ${FONT_LYRIC}`;
  ctx.fillText('KAOG中文部 · 敬拜团和弦谱', MARGIN_X, y);
  y += 42;

  // Song Title
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 54px ${FONT_LYRIC}`;
  ctx.fillText(song.title || '未命名歌曲', MARGIN_X, y);

  // Right-side Key / Capo badge
  const shiftLabel = transposeSteps === 0 ? '' : ` (${transposeSteps > 0 ? '+' : ''}${transposeSteps})`;
  const keyBadgeText = capo > 0
    ? `音高 ${soundingKey}${shiftLabel} · Capo ${capo} → 弹 ${playedKey} 调`
    : `调性: ${soundingKey}${shiftLabel}`;

  ctx.font = `700 28px ${FONT_LYRIC}`;
  const badgeTextW = ctx.measureText(keyBadgeText).width;
  const badgePadX = 24;
  const badgeW = badgeTextW + badgePadX * 2;
  const badgeH = 54;
  const badgeX = PAGE_W - MARGIN_X - badgeW;
  const badgeY = y + 4;

  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 14);
  ctx.fillStyle = '#eff6ff';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#2563eb';
  ctx.stroke();

  ctx.fillStyle = '#1d4ed8';
  ctx.fillText(keyBadgeText, badgeX + badgePadX, badgeY + 12);

  y += 74;

  // Metadata subtitle
  const metaParts = [
    song.artist,
    `原调 ${origKey}`,
    song.tempo
  ].filter(Boolean);
  if (metaParts.length > 0) {
    ctx.fillStyle = '#475569';
    ctx.font = `500 26px ${FONT_LYRIC}`;
    ctx.fillText(metaParts.join('  ·  '), MARGIN_X, y);
    y += 44;
  }

  // Divider
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y);
  ctx.lineTo(PAGE_W - MARGIN_X, y);
  ctx.stroke();
  y += 38;

  // --- Body Rendering ---
  const CHORD_FONT_SIZE = 27;
  const LYRIC_FONT_SIZE = 32;
  const CHORD_HEIGHT = 35;
  const LYRIC_HEIGHT = 44;
  const LINE_GAP = 16;

  for (const item of parsed) {
    if (item.type === 'blank') {
      y += 18;
      continue;
    }

    if (item.type === 'section') {
      ensureSpace(105);
      y += 8;
      const label = item.label.toUpperCase();
      ctx.font = `700 23px ${FONT_LYRIC}`;
      const textW = ctx.measureText(label).width;
      const pillW = textW + 32;
      const pillH = 38;

      drawRoundedRect(ctx, MARGIN_X, y, pillW, pillH, 19);
      ctx.fillStyle = '#e0f2fe';
      ctx.fill();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#0369a1';
      ctx.fillText(label, MARGIN_X + 16, y + 8);
      y += pillH + 16;
      continue;
    }

    if (item.type === 'line') {
      const hasChords = item.hasAnyChord;
      const hasLyrics = item.segments.some((s) => (s.lyric || '').trim().length > 0);
      const rowHeight = (hasChords ? CHORD_HEIGHT : 0) + (hasLyrics ? LYRIC_HEIGHT : 0) + LINE_GAP;

      // Measure all segments and wrap cleanly into visual rows
      const visualRows = [];
      let row = [];
      let rowW = 0;

      for (const seg of item.segments) {
        const chordText = seg.chord || '';
        const lyricText = seg.lyric || '';

        ctx.font = `700 ${CHORD_FONT_SIZE}px ${FONT_CHORD}`;
        const chordW = chordText ? ctx.measureText(chordText).width + 18 : 0;

        ctx.font = `400 ${LYRIC_FONT_SIZE}px ${FONT_LYRIC}`;
        const lyricW = lyricText ? ctx.measureText(lyricText).width : 0;

        const segW = Math.max(chordW, lyricW, chordText ? 40 : 0);

        if (row.length > 0 && rowW + segW > CONTENT_W) {
          visualRows.push(row);
          row = [];
          rowW = 0;
        }
        row.push({ chord: chordText, lyric: lyricText, width: segW });
        rowW += segW;
      }
      if (row.length > 0) visualRows.push(row);

      for (const vRow of visualRows) {
        ensureSpace(rowHeight);
        let x = MARGIN_X;
        for (const seg of vRow) {
          if (hasChords && seg.chord) {
            ctx.font = `700 ${CHORD_FONT_SIZE}px ${FONT_CHORD}`;
            ctx.fillStyle = '#1d4ed8';
            ctx.fillText(seg.chord, x, y);
          }
          if (seg.lyric) {
            ctx.font = `400 ${LYRIC_FONT_SIZE}px ${FONT_LYRIC}`;
            ctx.fillStyle = '#0f172a';
            ctx.fillText(seg.lyric, x, y + (hasChords ? CHORD_HEIGHT : 0));
          }
          x += seg.width;
        }
        y += rowHeight;
      }
    }
  }

  pages.push(current.canvas);

  // Add page footers
  const totalPages = pages.length;
  pages.forEach((canvas, idx) => {
    const fCtx = canvas.getContext('2d');
    const footerY = PAGE_H - 72;
    fCtx.strokeStyle = '#e2e8f0';
    fCtx.lineWidth = 1.5;
    fCtx.beginPath();
    fCtx.moveTo(MARGIN_X, footerY - 16);
    fCtx.lineTo(PAGE_W - MARGIN_X, footerY - 16);
    fCtx.stroke();

    fCtx.textBaseline = 'top';
    fCtx.fillStyle = '#94a3b8';
    fCtx.font = `500 22px ${FONT_LYRIC}`;
    fCtx.fillText('KAOG中文部 · 敬拜团和弦谱', MARGIN_X, footerY);

    const pageStr = `第 ${idx + 1} / ${totalPages} 页`;
    const pageStrW = fCtx.measureText(pageStr).width;
    fCtx.fillText(pageStr, PAGE_W - MARGIN_X - pageStrW, footerY);
  });

  return pages;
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
 * Package an array of JPEG page Uint8Arrays into a standard multi-page A4 PDF 1.4 binary.
 */
function buildPdfFromJpegs(jpegPages, imgWidth, imgHeight) {
  const encoder = new TextEncoder();
  const chunks = [];
  let offset = 0;
  const xrefOffsets = [0]; // object 0 is free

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

  // PDF Header (with binary comment bytes)
  pushStr('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const pageCount = jpegPages.length;
  // Object IDs:
  // 1: Catalog
  // 2: Pages
  // For each page i (0..N-1):
  //   pageObjId    = 3 + i * 3
  //   imageObjId   = 4 + i * 3
  //   contentObjId = 5 + i * 3
  const pageObjIds = [];
  for (let i = 0; i < pageCount; i++) {
    pageObjIds.push(3 + i * 3);
  }

  // 1: Catalog
  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

  // 2: Pages
  startObj(2);
  pushStr(`<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>`);
  endObj();

  const wPt = A4_WIDTH_PT.toFixed(2);
  const hPt = A4_HEIGHT_PT.toFixed(2);

  for (let i = 0; i < pageCount; i++) {
    const pageObjId = 3 + i * 3;
    const imageObjId = 4 + i * 3;
    const contentObjId = 5 + i * 3;
    const jpegBytes = jpegPages[i];

    // Page object
    startObj(pageObjId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] ` +
      `/Resources << /XObject << /Im0 ${imageObjId} 0 R >> >> ` +
      `/Contents ${contentObjId} 0 R >>`
    );
    endObj();

    // Image XObject
    startObj(imageObjId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
    );
    pushBytes(jpegBytes);
    pushStr('\nendstream');
    endObj();

    // Content stream
    const drawCmd = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`;
    const drawBytes = encoder.encode(drawCmd);
    startObj(contentObjId);
    pushStr(`<< /Length ${drawBytes.length} >>\nstream\n`);
    pushBytes(drawBytes);
    pushStr('endstream');
    endObj();
  }

  // XRef table
  const xrefStart = offset;
  const totalObjects = xrefOffsets.length;
  pushStr(`xref\n0 ${totalObjects}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id < totalObjects; id++) {
    const pos = String(xrefOffsets[id]).padStart(10, '0');
    pushStr(`${pos} 00000 n \n`);
  }

  // Trailer
  pushStr(`trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  // Concatenate all chunks
  const result = new Uint8Array(offset);
  let cursor = 0;
  for (const c of chunks) {
    result.set(c, cursor);
    cursor += c.length;
  }
  return result;
}

/**
 * Generate and download a clean A4 PDF for the given song in its current key & Capo.
 */
export function downloadSongAsPdf({ song, origKey, soundingKey, playedKey, capo, transposeSteps, displayShift }) {
  const canvases = renderSongToCanvases({
    song,
    origKey,
    soundingKey,
    playedKey,
    capo,
    transposeSteps,
    displayShift
  });

  const jpegPages = canvases.map((c) => dataUrlToUint8Array(c.toDataURL('image/jpeg', 0.92)));
  const pdfBytes = buildPdfFromJpegs(jpegPages, PAGE_W, PAGE_H);
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  const safeTitle = (song.title || 'song').replace(/[\\/:*?"<>|]/g, '_');
  const keyTag = capo > 0 ? `${soundingKey}调-Capo${capo}弹${playedKey}` : `${soundingKey}调`;
  const filename = `${safeTitle}-${keyTag}.pdf`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Keep blob URL alive long enough for Safari to finish reading
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { filename, pageCount: canvases.length, byteLength: pdfBytes.length };
}
