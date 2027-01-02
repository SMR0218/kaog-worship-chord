// Pure-JS Single-Page & Multi-Page Setlist Bundle A4 PDF Generator
// Big, bold, left-aligned full-page layout with KAOG 加影神召会 bottom watermark.
// Supports iOS Safari native Share Sheet (Save to Files / WhatsApp / AirDrop / Print) + direct download.

import { parseChordProForRender } from './parser.js';

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;
const PAGE_W = 1654;
const PAGE_H = 2339;
const MARGIN_X = 76;
const MARGIN_TOP = 72;
const MARGIN_BOTTOM = 84;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const COL_GAP = 56;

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

function prepareItems(parsed, includeChords) {
  if (includeChords) {
    const out = [];
    for (const item of parsed) {
      if (item.type === 'blank' && (out.length === 0 || out[out.length - 1].type === 'blank')) continue;
      out.push(item);
    }
    while (out.length > 0 && out[out.length - 1].type === 'blank') out.pop();
    return out;
  }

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
      if (!pureText) continue;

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

function wrapPlainText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return [text];
  const rows = [];
  let line = '';
  for (const ch of text) {
    const test = line + ch;
    if (line && ctx.measureText(test).width > maxWidth) {
      rows.push(line.trim());
      line = ch;
    } else {
      line = test;
    }
  }
  if (line.trim()) rows.push(line.trim());
  return rows;
}

function buildLayoutBlocks(ctx, items, includeChords, scale, colWidth) {
  const chordFontSize = Math.max(11, Math.round(28 * scale));
  const lyricFontSize = Math.max(12, Math.round((includeChords ? 34 : 40) * scale));
  const chordHeight = Math.round(chordFontSize * 1.24);
  const lyricHeight = Math.round(lyricFontSize * 1.30);
  const lineGap = Math.max(4, Math.round(16 * scale));
  const blankHeight = Math.max(6, Math.round(20 * scale));
  const secFontSize = Math.max(11, Math.round(22 * scale));
  const secPillH = Math.round(secFontSize * 1.62);

  const blocks = [];
  let wrappedCount = 0;

  for (const item of items) {
    if (item.type === 'blank') {
      blocks.push({ type: 'blank', height: blankHeight });
      continue;
    }

    if (item.type === 'section') {
      const topPad = blocks.length === 0 ? 0 : Math.round(12 * scale);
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
        ctx.font = `700 ${lyricFontSize}px ${FONT_LYRIC}`;
        const wrapped = wrapPlainText(ctx, text, colWidth);
        if (wrapped.length > 1) wrappedCount += (wrapped.length - 1);
        for (const wLine of wrapped) {
          const lineW = ctx.measureText(wLine).width;
          blocks.push({
            type: 'lyric-row',
            text: wLine,
            width: lineW,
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

        ctx.font = `800 ${chordFontSize}px ${FONT_CHORD}`;
        const chordW = chordText ? ctx.measureText(chordText).width + Math.round(16 * scale) : 0;

        ctx.font = `700 ${lyricFontSize}px ${FONT_LYRIC}`;
        const lyricW = lyricText ? ctx.measureText(lyricText).width : 0;

        const segW = Math.max(chordW, lyricW, chordText ? Math.round(36 * scale) : 0);

        if (row.length > 0 && rowW + segW > colWidth) {
          visualRows.push({ segments: row, width: rowW });
          row = [];
          rowW = 0;
        }
        row.push({ chord: chordText, lyric: lyricText, width: segW });
        rowW += segW;
      }
      if (row.length > 0) visualRows.push({ segments: row, width: rowW });
      if (visualRows.length > 1) wrappedCount += (visualRows.length - 1);

      for (const vRow of visualRows) {
        blocks.push({
          type: 'chord-row',
          segments: vRow.segments,
          width: vRow.width,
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

  return { blocks, wrappedCount };
}

function totalBlocksHeight(blocks) {
  let h = 0;
  for (const b of blocks) h += b.height;
  return h;
}

function expandVerticalSpacing(blocks, availH) {
  const used = totalBlocksHeight(blocks);
  if (used >= availH * 0.90 || blocks.length <= 2) return blocks;
  const targetH = Math.min(availH * 0.92, used * 1.38);
  const extraTotal = Math.max(0, targetH - used);
  const expandable = blocks.filter((b) => b.type === 'lyric-row' || b.type === 'chord-row' || b.type === 'blank');
  if (expandable.length === 0) return blocks;
  const extraPerBlock = extraTotal / expandable.length;
  for (const b of expandable) {
    b.height += extraPerBlock;
  }
  return blocks;
}

function splitIntoTwoColumns(blocks) {
  if (blocks.length <= 1) {
    return { col1: blocks, col2: [], maxHeight: totalBlocksHeight(blocks) };
  }
  const prefix = [0];
  for (let i = 0; i < blocks.length; i++) {
    prefix.push(prefix[i] + blocks[i].height);
  }
  const totalH = prefix[blocks.length];

  let bestSplit = Math.floor(blocks.length / 2);
  let bestMaxH = Infinity;

  for (let i = 1; i < blocks.length; i++) {
    if (blocks[i - 1].type === 'section') continue;
    const h1 = prefix[i];
    let col2Start = i;
    while (col2Start < blocks.length && blocks[col2Start].type === 'blank') col2Start++;
    const h2 = totalH - prefix[col2Start];
    const maxH = Math.max(h1, h2);
    if (maxH < bestMaxH) {
      bestMaxH = maxH;
      bestSplit = i;
    }
  }

  const col1 = blocks.slice(0, bestSplit);
  while (col1.length > 0 && col1[col1.length - 1].type === 'blank') col1.pop();
  const col2 = blocks.slice(bestSplit);
  while (col2.length > 0 && col2[0].type === 'blank') col2.shift();

  return { col1, col2, maxHeight: Math.max(totalBlocksHeight(col1), totalBlocksHeight(col2)) };
}

function drawLeftAlignedBlocks(ctx, blocks, colStartX, startY) {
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
      const padX = Math.round(b.secFontSize * 0.85);
      const pillW = textW + padX * 2;
      const pillH = b.secPillH;

      drawRoundedRect(ctx, colStartX, y, pillW, pillH, pillH / 2);
      ctx.fillStyle = '#e0f2fe';
      ctx.fill();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#0369a1';
      ctx.fillText(b.label, colStartX + padX, y + Math.round((pillH - b.secFontSize) / 2) - 1);
      y += pillH + b.bottomPad;
      continue;
    }

    if (b.type === 'lyric-row') {
      ctx.font = `700 ${b.lyricFontSize}px ${FONT_LYRIC}`;
      ctx.fillStyle = '#0f172a';
      ctx.fillText(b.text, colStartX, y);
      y += b.height;
      continue;
    }

    if (b.type === 'chord-row') {
      let x = colStartX;
      for (const seg of b.segments) {
        if (b.hasChords && seg.chord) {
          ctx.font = `800 ${b.chordFontSize}px ${FONT_CHORD}`;
          ctx.fillStyle = '#1d4ed8';
          ctx.fillText(seg.chord, x, y);
        }
        if (b.hasLyrics && seg.lyric) {
          ctx.font = `700 ${b.lyricFontSize}px ${FONT_LYRIC}`;
          ctx.fillStyle = '#0f172a';
          ctx.fillText(seg.lyric, x, y + (b.hasChords ? b.chordHeight : 0));
        }
        x += seg.width;
      }
      y += b.height;
    }
  }
}

function renderSongToSinglePageCanvas({
  song,
  origKey,
  soundingKey,
  playedKey,
  capo,
  transposeSteps,
  displayShift,
  includeChords,
  pageNumber = 1,
  totalPages = 1,
  orderPrefix = '',
  headerLabel = '',
  cueNote = ''
}) {
  const parsed = parseChordProForRender(song.content, displayShift, playedKey);
  const items = prepareItems(parsed, includeChords);

  const { canvas, ctx } = createBlankPageCanvas();
  let y = MARGIN_TOP;

  // --- Left-Aligned Header ---
  ctx.textBaseline = 'top';
  const churchLabel = headerLabel || (includeChords ? 'KAOG中文部 · 敬拜团和弦谱' : 'KAOG中文部 · 敬拜歌词谱');
  ctx.fillStyle = '#64748b';
  ctx.font = `700 24px ${FONT_LYRIC}`;
  ctx.fillText(churchLabel, MARGIN_X, y);
  y += 38;

  // Right-Side Badge first so Title NEVER overlaps it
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
  const badgeH = 48;
  const badgeX = PAGE_W - MARGIN_X - badgeW;
  const badgeY = y + 4;

  // Auto-fit Title font size
  const rawTitleText = `${orderPrefix}${song.title || '未命名歌曲'}`;
  const maxTitleW = Math.max(420, badgeX - MARGIN_X - 28);
  let titleFontSize = 56;
  ctx.font = `800 ${titleFontSize}px ${FONT_LYRIC}`;
  while (titleFontSize > 30 && ctx.measureText(rawTitleText).width > maxTitleW) {
    titleFontSize -= 2;
    ctx.font = `800 ${titleFontSize}px ${FONT_LYRIC}`;
  }
  let titleText = rawTitleText;
  if (ctx.measureText(titleText).width > maxTitleW) {
    while (titleText.length > 1 && ctx.measureText(`${titleText}…`).width > maxTitleW) {
      titleText = titleText.slice(0, -1);
    }
    titleText = `${titleText}…`;
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = `800 ${titleFontSize}px ${FONT_LYRIC}`;
  ctx.fillText(titleText, MARGIN_X, y + Math.round((56 - titleFontSize) / 2));

  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 12);
  ctx.fillStyle = includeChords ? '#eff6ff' : '#f1f5f9';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = includeChords ? '#2563eb' : '#64748b';
  ctx.stroke();

  ctx.font = `700 26px ${FONT_LYRIC}`;
  ctx.fillStyle = includeChords ? '#1d4ed8' : '#334155';
  ctx.fillText(badgeText, badgeX + badgePadX, badgeY + 10);

  y += 70;

  const metaText = includeChords
    ? [song.artist, `原调 ${origKey}`, song.tempo].filter(Boolean).join(' · ')
    : [song.artist].filter(Boolean).join(' · ');

  if (metaText) {
    ctx.font = `600 25px ${FONT_LYRIC}`;
    ctx.fillStyle = '#475569';
    ctx.fillText(metaText, MARGIN_X, y);
    y += 40;
  }

  if (cueNote && cueNote.trim()) {
    ctx.font = `700 23px ${FONT_LYRIC}`;
    const cueStr = `提示: ${cueNote.trim()}`.slice(0, 120);
    drawRoundedRect(ctx, MARGIN_X, y, CONTENT_W, 40, 10);
    ctx.fillStyle = '#fefce8';
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#854d0e';
    ctx.fillText(cueStr, MARGIN_X + 14, y + 8);
    y += 50;
  }

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y);
  ctx.lineTo(PAGE_W - MARGIN_X, y);
  ctx.stroke();
  y += 26;

  // --- Full-Page Auto-Fit Body Layout ---
  const footerTop = PAGE_H - MARGIN_BOTTOM - 16;
  const availH = footerTop - y;

  let chosenMode = 'single';
  let chosenBlocks = null;
  let chosenTwoCol = null;

  for (let scale = 2.20; scale >= 0.72; scale -= 0.02) {
    const res = buildLayoutBlocks(ctx, items, includeChords, scale, CONTENT_W);
    if (res.wrappedCount === 0 && totalBlocksHeight(res.blocks) <= availH) {
      chosenMode = 'single';
      chosenBlocks = res.blocks;
      break;
    }
  }

  if (!chosenBlocks) {
    for (let scale = 1.60; scale >= 0.68; scale -= 0.02) {
      const res = buildLayoutBlocks(ctx, items, includeChords, scale, CONTENT_W);
      if (totalBlocksHeight(res.blocks) <= availH) {
        chosenMode = 'single';
        chosenBlocks = res.blocks;
        break;
      }
    }
  }

  if (!chosenBlocks) {
    const colW = Math.floor((CONTENT_W - COL_GAP) / 2);
    for (let scale = 1.00; scale >= 0.24; scale -= 0.02) {
      const res = buildLayoutBlocks(ctx, items, includeChords, scale, colW);
      const split = splitIntoTwoColumns(res.blocks);
      if (split.maxHeight <= availH) {
        chosenMode = 'two-col';
        chosenTwoCol = { ...split, colW };
        break;
      }
    }
    if (!chosenTwoCol) {
      const res = buildLayoutBlocks(ctx, items, includeChords, 0.22, colW);
      chosenMode = 'two-col';
      chosenTwoCol = { ...splitIntoTwoColumns(res.blocks), colW };
    }
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y - 4, PAGE_W, availH + 6);
  ctx.clip();

  if (chosenMode === 'single') {
    expandVerticalSpacing(chosenBlocks, availH);
    drawLeftAlignedBlocks(ctx, chosenBlocks, MARGIN_X, y);
  } else {
    drawLeftAlignedBlocks(ctx, chosenTwoCol.col1, MARGIN_X, y);
    const divX = MARGIN_X + chosenTwoCol.colW + Math.floor(COL_GAP / 2);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(divX, y);
    ctx.lineTo(divX, Math.min(footerTop, y + chosenTwoCol.maxHeight));
    ctx.stroke();
    drawLeftAlignedBlocks(ctx, chosenTwoCol.col2, MARGIN_X + chosenTwoCol.colW + COL_GAP, y);
  }
  ctx.restore();

  // --- Bottom Watermark Line: KAOG 加影神召会 ---
  const footerY = PAGE_H - 64;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, footerY - 16);
  ctx.lineTo(PAGE_W - MARGIN_X, footerY - 16);
  ctx.stroke();

  ctx.textBaseline = 'top';
  const watermarkText = 'KAOG 加影神召会';
  ctx.fillStyle = 'rgba(100, 116, 139, 0.55)';
  ctx.font = `700 26px ${FONT_LYRIC}`;
  const wmW = ctx.measureText(watermarkText).width;
  ctx.fillText(watermarkText, (PAGE_W - wmW) / 2, footerY);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
  ctx.font = `500 20px ${FONT_LYRIC}`;
  const pageStr = `第 ${pageNumber} / ${totalPages} 页`;
  const pageStrW = ctx.measureText(pageStr).width;
  ctx.fillText(pageStr, PAGE_W - MARGIN_X - pageStrW, footerY + 4);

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
 * Package 1 or more JPEG A4 pages into a standard PDF 1.4 binary.
 */
function buildMultiPagePdf(jpegPages, imgWidth, imgHeight) {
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

  const pageCount = jpegPages.length;
  const pageObjIds = [];
  for (let i = 0; i < pageCount; i++) {
    pageObjIds.push(3 + i * 3);
  }

  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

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

    startObj(pageObjId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] ` +
      `/Resources << /XObject << /Im0 ${imageObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>`
    );
    endObj();

    startObj(imageObjId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
    );
    pushBytes(jpegBytes);
    pushStr('\nendstream');
    endObj();

    const drawCmd = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`;
    const drawBytes = encoder.encode(drawCmd);
    startObj(contentObjId);
    pushStr(`<< /Length ${drawBytes.length} >>\nstream\n`);
    pushBytes(drawBytes);
    pushStr('endstream');
    endObj();
  }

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

function isIosTouchDevice() {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/**
 * Deliver PDF cleanly:
 * - On iPhone/iPad Safari & PWA standalone mode: uses native iOS Share Sheet (Save to Files / WhatsApp / AirDrop / Print)
 *   when supported, with automatic fallback to blob download!
 * - On Desktop & Android: triggers instant direct `.pdf` file download.
 */
export async function deliverPdfBytes(pdfBytes, filename) {
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });

  if (isIosTouchDevice() && typeof navigator.share === 'function' && typeof File === 'function') {
    try {
      const file = new File([blob], filename, { type: 'application/pdf' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: filename
        });
        return { sharedViaIos: true };
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { cancelled: true };
      }
      // Fall through to standard anchor download
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { sharedViaIos: false };
}

export function triggerDirectBlobDownload(pdfBytes, filename) {
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/**
 * Pre-build a multi-page A4 setlist PDF into raw bytes + filename (so mobile Safari button tap delivers in 0ms).
 */
export function buildSetlistBundlePdfBytes(songConfigs, includeChords = true, bundleLabel = 'KAOG本周歌单') {
  if (!Array.isArray(songConfigs) || songConfigs.length === 0) {
    throw new Error('歌单为空');
  }
  const totalPages = songConfigs.length;
  const jpegPages = songConfigs.map((cfg, idx) => {
    const canvas = renderSongToSinglePageCanvas({
      ...cfg,
      includeChords,
      pageNumber: idx + 1,
      totalPages,
      orderPrefix: `${idx + 1}. `
    });
    return dataUrlToUint8Array(canvas.toDataURL('image/jpeg', 0.90));
  });

  const pdfBytes = buildMultiPagePdf(jpegPages, PAGE_W, PAGE_H);
  const now = new Date();
  const dateTag = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const safeLabel = String(bundleLabel || 'KAOG歌单').replace(/[\\/:*?"<>|]/g, '_');
  const filename = `${safeLabel}-${dateTag}-${includeChords ? '含和弦' : '纯歌词'}.pdf`;

  return { pdfBytes, filename, pageCount: totalPages, byteLength: pdfBytes.length };
}

/**
 * Generate and download a guaranteed single-page A4 PDF for ONE song.
 */
export async function downloadSongAsPdf({
  song,
  origKey,
  soundingKey,
  playedKey,
  capo,
  transposeSteps,
  displayShift,
  includeChords = true,
  headerLabel = '',
  cueNote = ''
}) {
  const canvas = renderSongToSinglePageCanvas({
    song,
    origKey,
    soundingKey,
    playedKey,
    capo,
    transposeSteps,
    displayShift,
    includeChords,
    headerLabel,
    cueNote,
    pageNumber: 1,
    totalPages: 1
  });

  const jpegBytes = dataUrlToUint8Array(canvas.toDataURL('image/jpeg', 0.92));
  const pdfBytes = buildMultiPagePdf([jpegBytes], PAGE_W, PAGE_H);

  const safeTitle = (song.title || 'song').replace(/[\\/:*?"<>|]/g, '_');
  const suffix = includeChords
    ? (capo > 0 ? `${soundingKey}调-Capo${capo}弹${playedKey}` : `${soundingKey}调`)
    : '纯歌词';
  const filename = `${safeTitle}-${suffix}.pdf`;

  const delivery = await deliverPdfBytes(pdfBytes, filename);
  return { filename, pageCount: 1, byteLength: pdfBytes.length, ...delivery };
}

/**
 * Bundle an entire Sunday Setlist into ONE multi-page A4 PDF (1 song per full A4 page,
 * each with KAOG 加影神召会 bottom watermark + page X / N).
 */
export async function downloadSetlistBundleAsPdf(songConfigs, includeChords = true, bundleLabel = 'KAOG本周歌单') {
  const { pdfBytes, filename, pageCount, byteLength } = buildSetlistBundlePdfBytes(songConfigs, includeChords, bundleLabel);
  const delivery = await deliverPdfBytes(pdfBytes, filename);
  return { filename, pageCount, byteLength, ...delivery };
}
