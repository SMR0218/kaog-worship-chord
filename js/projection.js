// Projection Lyrics Exporter for ProPresenter (.txt) & PowerPoint (.pptx)
// Pure zero-dependency client-side generator — works 100% offline in Chrome, Safari & iPadOS!

import { parseChordProForRender } from './parser.js';

/**
 * Extract clean slide blocks (2 lines per slide, grouped by section, chords stripped)
 * from a single song object.
 */
function buildSlidesForSong(song) {
  const parsed = parseChordProForRender(song.content || '', 0, song.originalKey || 'G');
  const slides = [];
  let currentSection = '';
  let buf = [];

  const flushBuf = () => {
    while (buf.length > 0) {
      // Clean 2-line slides (if 3 lines remain, keep 3 on 1 slide or split 2+1? Split 2+1 -> or 3 if <= 14 chars each)
      if (buf.length === 3 && buf.every((l) => l.length <= 16)) {
        slides.push({ section: currentSection, lines: buf.splice(0, 3) });
      } else {
        slides.push({ section: currentSection, lines: buf.splice(0, 2) });
      }
    }
  };

  for (const item of parsed) {
    if (item.type === 'section') {
      flushBuf();
      currentSection = item.label || '';
    } else if (item.type === 'line') {
      const lyric = item.segments.map((s) => s.lyric || '').join('').replace(/\s+/g, ' ').trim();
      if (lyric) buf.push(lyric);
    } else if (item.type === 'blank') {
      flushBuf();
    }
  }
  flushBuf();
  return slides;
}

/**
 * Export 1 or more songs as a ProPresenter-ready plain text file (.txt).
 * ProPresenter 7 imports blank-line-separated paragraphs directly as individual slides!
 */
export function exportProPresenterTxt(songs, filenameBase = 'KAOG-Projection') {
  const list = Array.isArray(songs) ? songs : [songs];
  const chunks = [];

  for (const song of list) {
    if (!song) continue;
    const slides = buildSlidesForSong(song);
    chunks.push(`Title: ${song.title || 'Untitled'}`);
    if (song.artist) chunks.push(`Artist: ${song.artist}`);
    chunks.push('');

    let lastSec = '';
    for (const sl of slides) {
      if (sl.section && sl.section !== lastSec) {
        chunks.push(sl.section);
        lastSec = sl.section;
      }
      chunks.push(...sl.lines);
      chunks.push('');
    }
    chunks.push('');
  }

  const content = chunks.join('\n').trim() + '\n';
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, `${sanitizeFilename(filenameBase)}-ProPresenter.txt`);
}

// --- Minimal Pure-JS OpenXML PowerPoint (.pptx) Writer (Uncompressed ZIP STORE + CRC32) ---

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipStore(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = typeof file.content === 'string' ? encoder.encode(file.content) : file.content;
    const crc = crc32(dataBytes);

    const local = new Uint8Array(30 + nameBytes.length + dataBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    local.set(dataBytes, 30 + nameBytes.length);
    localParts.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  });
}

function xmlEsc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildSlideXml(slideData) {
  const isTitleSlide = slideData.isTitle === true;
  const paras = isTitleSlide
    ? `<a:p><a:pPr algn="ctr"/><a:r><a:rPr lang="zh-CN" sz="5200" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Microsoft YaHei"/><a:ea typeface="Microsoft YaHei"/></a:rPr><a:t>${xmlEsc(slideData.title)}</a:t></a:r></a:p>` +
      (slideData.subtitle ? `<a:p><a:pPr algn="ctr" spcBef="20000"/><a:r><a:rPr lang="zh-CN" sz="2400"><a:solidFill><a:srgbClr val="FBBF24"/></a:solidFill><a:latin typeface="Microsoft YaHei"/><a:ea typeface="Microsoft YaHei"/></a:rPr><a:t>${xmlEsc(slideData.subtitle)}</a:t></a:r></a:p>` : '')
    : slideData.lines.map((line) =>
        `<a:p><a:pPr algn="ctr" spcAft="16000"/><a:r><a:rPr lang="zh-CN" sz="4400" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Microsoft YaHei"/><a:ea typeface="Microsoft YaHei"/></a:rPr><a:t>${xmlEsc(line)}</a:t></a:r></a:p>`
      ).join('');

  const topTag = !isTitleSlide && slideData.section
    ? `<p:sp><p:nvSpPr><p:cNvPr id="3" name="SectionTag"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="457200" y="304800"/><a:ext cx="6000000" cy="457200"/></a:xfrm><a:prstGeom pr="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN" sz="1600" b="1"><a:solidFill><a:srgbClr val="94A3B8"/></a:solidFill></a:rPr><a:t>${xmlEsc(slideData.songTitle)} · ${xmlEsc(slideData.section)}</a:t></a:r></a:p></p:txBody></p:sp>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="090D16"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="LyricsBox"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="609600" y="1371600"/><a:ext cx="10972800" cy="4114800"/></a:xfrm><a:prstGeom pr="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr anchor="ctr" wrap="square"/><a:lstStyle/>${paras}</p:txBody>
      </p:sp>
      ${topTag}
      <p:sp>
        <p:nvSpPr><p:cNvPr id="4" name="Watermark"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="457200" y="6250000"/><a:ext cx="11277600" cy="360000"/></a:xfrm><a:prstGeom pr="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:pPr algn="r"/><a:r><a:rPr lang="zh-CN" sz="1300"><a:solidFill><a:srgbClr val="64748B"/></a:solidFill></a:rPr><a:t>KAOG 加影神召会</a:t></a:r></a:p></p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
}

/**
 * Export 1 or more songs as a widescreen (16:9) PowerPoint (.pptx) deck ready for sanctuary projection!
 */
export function exportProjectionPptx(songs, filenameBase = 'KAOG-Projection') {
  const list = Array.isArray(songs) ? songs : [songs];
  const allSlides = [];

  for (const song of list) {
    if (!song) continue;
    allSlides.push({
      isTitle: true,
      title: song.title || 'Untitled',
      subtitle: song.artist || 'KAOG Worship'
    });
    const lyricSlides = buildSlidesForSong(song);
    for (const sl of lyricSlides) {
      allSlides.push({
        isTitle: false,
        songTitle: song.title || '',
        section: sl.section || '',
        lines: sl.lines
      });
    }
  }
  if (allSlides.length === 0) return;

  const files = [];

  // [Content_Types].xml
  const slideOverrides = allSlides.map((_, idx) =>
    `<Override PartName="/ppt/slides/slide${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
  ).join('');
  files.push({
    name: '[Content_Types].xml',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  ${slideOverrides}
</Types>`
  });

  files.push({
    name: '_rels/.rels',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  });

  const sldIdLst = allSlides.map((_, idx) => `<p:sldId id="${256 + idx}" r:id="rId${idx + 2}"/>`).join('');
  files.push({
    name: 'ppt/presentation.xml',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIdLst}</p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  });

  const presRels = allSlides.map((_, idx) =>
    `<Relationship Id="rId${idx + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${idx + 1}.xml"/>`
  ).join('');
  files.push({
    name: 'ppt/_rels/presentation.xml.rels',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${presRels}
</Relationships>`
  });

  files.push({
    name: 'ppt/slideMasters/slideMaster1.xml',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`
  });

  files.push({
    name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`
  });

  files.push({
    name: 'ppt/slideLayouts/slideLayout1.xml',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`
  });

  files.push({
    name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`
  });

  const slideRelXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`;

  allSlides.forEach((sl, idx) => {
    files.push({ name: `ppt/slides/slide${idx + 1}.xml`, content: buildSlideXml(sl) });
    files.push({ name: `ppt/slides/_rels/slide${idx + 1}.xml.rels`, content: slideRelXml });
  });

  const blob = buildZipStore(files);
  triggerBlobDownload(blob, `${sanitizeFilename(filenameBase)}-Slides.pptx`);
}

function sanitizeFilename(name) {
  return String(name || 'KAOG-Projection')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '_')
    .slice(0, 60) || 'KAOG-Projection';
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 500);
}
