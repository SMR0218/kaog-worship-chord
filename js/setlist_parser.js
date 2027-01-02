// Smart WhatsApp Sunday Setlist Parser & Fuzzy Songbook Matcher for KAOG
// Parses pasted WhatsApp song lists like:
//   *03/01 主日诗歌*
//   *1.新酒*
//   > https://youtu.be/...
//   *4.我的生命献给祢* `CHORUS`
//   > https://youtu.be/...
//   *5.敬拜耶稣* `圣餐歌`
//   > https://youtu.be/...

import { normalizeKey } from './transpose.js';

// Common Traditional -> Simplified worship character map for 100% accurate matching
const TRAD_TO_SIMP = {
  '祢': '你', '禰': '你', '妳': '你', '來': '来', '歡': '欢', '遠': '远', '獻': '献', '給': '给',
  '穌': '稣', '讚': '赞', '聖': '圣', '靈': '灵', '榮': '荣', '愛': '爱', '禱': '祷', '願': '愿',
  '國': '国', '進': '进', '開': '开', '聽': '听', '飛': '飞', '點': '点', '這': '这', '們': '们',
  '與': '与', '為': '为', '對': '对', '從': '从', '應': '应', '許': '许', '經': '经', '見': '见',
  '關': '关', '動': '动', '無': '无', '盡': '尽', '萬': '万', '寶': '宝', '潔': '洁', '淨': '净',
  '賜': '赐', '聲': '声', '滿': '满', '腳': '脚', '凱': '凯', '勝': '胜', '醫': '医', '釋': '释',
  '揀': '拣', '選': '选', '歷': '历', '豐': '丰', '屬': '属', '當': '当', '還': '还', '讓': '让',
  '變': '变', '話': '话', '語': '语', '稱': '称', '頌': '颂', '揚': '扬', '尋': '寻', '喚': '唤',
  '歸': '归', '擁': '拥', '圍': '围', '繞': '绕', '帶': '带', '領': '领', '軟': '软', '強': '强',
  '戰': '战', '懼': '惧', '淚': '泪', '創': '创', '雲': '云', '風': '风', '陽': '阳', '熱': '热',
  '燒': '烧', '燈': '灯', '橋': '桥', '門': '门', '齊': '齐', '裡': '里', '裏': '里', '詩': '诗',
  '號': '号', '會': '会', '義': '义', '實': '实', '現': '现', '場': '场', '響': '响', '樂': '乐',
  '唱': '唱', '歌': '歌', '禱': '祷', '告': '告', '謝': '谢', '恩': '恩', '典': '典', '救': '救',
  '贖': '赎', '潔': '洁', '飛': '飞', '翔': '翔', '鷹': '鹰', '緊': '紧', '靠': '靠', '近': '近',
  '永遠': '永远', '榮耀': '荣耀', '禱告': '祷告', '讚美': '赞美', '敬拜': '敬拜'
};

export function toSimplifiedWorshipText(str) {
  let out = '';
  for (const ch of String(str || '')) {
    out += TRAD_TO_SIMP[ch] || ch;
  }
  return out;
}

export function normalizeMatchKey(str) {
  return toSimplifiedWorshipText(str)
    .toLowerCase()
    .replace(/[\s\u3000·•.,，。!！?？'’"“”\-–—_~`()（）\[\]【】《》<>\/\\:;：；]/g, '');
}

function splitBaseAndParenTitles(fullTitle) {
  const raw = String(fullTitle || '').trim();
  const parens = [];
  const base = raw.replace(/[\(（\[【]([^\)）\]】]+)[\)）\]】]/g, (_, inner) => {
    parens.push(inner.trim());
    return ' ';
  }).trim();
  return {
    baseNorm: normalizeMatchKey(base),
    fullNorm: normalizeMatchKey(raw),
    parenNorms: parens.flatMap((p) => p.split(/[\/|,，]/).map((x) => normalizeMatchKey(x)).filter(Boolean))
  };
}

function resolveSmartDateIso(month, day, explicitYear = null, refDate = new Date()) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  const pad = (n) => String(n).padStart(2, '0');
  if (explicitYear) {
    return `${explicitYear}-${pad(month)}-${pad(day)}`;
  }
  const refMid = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  let y = refMid.getFullYear();
  const candidate = new Date(y, month - 1, day);
  const diffDays = (candidate - refMid) / 86400000;
  if (diffDays < -120) {
    y += 1;
  } else if (diffDays > 245) {
    y -= 1;
  }
  return `${y}-${pad(month)}-${pad(day)}`;
}

function parseHeaderDate(line, refDate = new Date()) {
  const stripped = String(line || '').replace(/^[*_~`>\s]+|[*_~`\s]+$/g, '').trim();
  if (!stripped) return null;

  // 1. YYYY-MM-DD
  let m = stripped.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(.*)$/);
  if (m) {
    const iso = resolveSmartDateIso(parseInt(m[2], 10), parseInt(m[3], 10), parseInt(m[1], 10), refDate);
    if (iso) return { dateIso: iso, label: (m[4] || '').replace(/[*_~`]/g, '').trim() };
  }

  // 2. MM月DD号 / YYYY年MM月DD日
  m = stripped.match(/^(?:(\d{4})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*[号號日]?(.*)$/);
  if (m) {
    const y = m[1] ? parseInt(m[1], 10) : null;
    const iso = resolveSmartDateIso(parseInt(m[2], 10), parseInt(m[3], 10), y, refDate);
    if (iso) return { dateIso: iso, label: (m[4] || '').replace(/[*_~`]/g, '').trim() };
  }

  // 3. DD/MM/YYYY or DD/MM (Malaysia / KAOG default: 03/01 = Jan 3rd!)
  m = stripped.match(/^(\d{1,2})\s*[/.\-]\s*(\d{1,2})(?:\s*[/.\-]\s*(\d{2,4}))?(?:\s+(.*)|([^\d/.\-].*))?$/);
  if (m) {
    let first = parseInt(m[1], 10);
    let second = parseInt(m[2], 10);
    let year = m[3] ? parseInt(m[3], 10) : null;
    if (year !== null && year < 100) year += 2000;

    // Default DD/MM (e.g. 03/01 -> Day 3, Month 1); gracefully swap if second > 12 (e.g. 01/15 -> Month 1, Day 15)
    let day = first;
    let month = second;
    if (second > 12 && first <= 12) {
      month = first;
      day = second;
    }
    const iso = resolveSmartDateIso(month, day, year, refDate);
    if (iso) {
      const rest = (m[4] || m[5] || '').replace(/[*_~`]/g, '').trim();
      return { dateIso: iso, label: rest };
    }
  }
  return null;
}

function extractUrlFromLine(line) {
  const m = String(line || '').match(/(https?:\/\/[^\s<>)\]]+)/i);
  if (!m) return '';
  return m[1].replace(/[.,;!?]+$/, '').slice(0, 300);
}

function extractInlineKeyAndCues(rawLine) {
  let text = String(rawLine || '').trim();
  const cues = [];
  let keyOverride = '';

  // 1. Extract WhatsApp inline code backtick notes: e.g. `CHORUS`, `圣餐歌`, `Key: G`
  text = text.replace(/`([^`]+)`/g, (_, inner) => {
    const clean = inner.trim();
    if (!clean) return '';
    const km = clean.match(/^(?:key\s*[:：]?\s*)?([A-G][#b]?m?)(?:\s*调)?$/i);
    if (km && clean.length <= 10 && !/^(?:chorus|bridge|verse|intro|outro|tag|a|b)$/i.test(clean)) {
      keyOverride = normalizeKey(km[1]);
    } else {
      cues.push(clean);
    }
    return ' ';
  });

  // 2. Strip WhatsApp bold/italic markers
  text = text.replace(/[*_~]/g, ' ').replace(/\s+/g, ' ').trim();

  // 3. Extract optional trailing bracketed cue/key e.g. 【圣餐歌】 or (G调) or (回应歌)
  text = text.replace(/[\[【]([^\]】]{1,30})[\]】]\s*$/g, (_, inner) => {
    const clean = inner.trim();
    const km = clean.match(/^(?:key\s*[:：]?\s*)?([A-G][#b]?m?)(?:\s*调)?$/i);
    if (km) keyOverride = normalizeKey(km[1]);
    else if (clean) cues.push(clean);
    return '';
  }).trim();

  text = text.replace(/[\(（]([^\)）]{1,24})[\)）]\s*$/g, (full, inner) => {
    const clean = inner.trim();
    const km = clean.match(/^(?:key\s*[:：]?\s*)?([A-G][#b]?m?)\s*调$/i);
    if (km) {
      keyOverride = normalizeKey(km[1]);
      return '';
    }
    if (/^(?:回应|圣餐|奉献|开场|结束|副歌|chorus|korus|bridge|verse|慢|快|升调|接下首|perjamuan|persembahan|pembukaan|penutup|respon)/i.test(clean)) {
      cues.push(clean);
      return '';
    }
    // Keep English bilingual title parentheses intact!
    return full;
  }).trim();

  return {
    title: text.replace(/^[\s\-–—•·:：]+|[\s\-–—•·:：]+$/g, '').trim(),
    cueNote: cues.join(' · ').slice(0, 500),
    keyOverride
  };
}

/**
 * Parse a pasted WhatsApp Sunday Setlist message into:
 * { dateIso, headerLabel, items: [{ index, rawTitle, cueNote, keyOverride, youtubeUrl }] }
 */
export function parseWhatsAppSetlist(rawText, refDate = new Date()) {
  const lines = String(rawText || '').replace(/\r\n?/g, '\n').split('\n');
  let dateIso = '';
  let headerLabel = '';
  const items = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;

    // 1. Check if line is a URL (with or without WhatsApp quote ">")
    const urlInLine = extractUrlFromLine(raw);
    const nonUrlPart = raw
      .replace(/^>+\s*/, '')
      .replace(/https?:\/\/[^\s<>)\]]+/gi, '')
      .replace(/[*_~`\-–—•·:：]+/g, '')
      .trim();

    if (urlInLine && !nonUrlPart) {
      if (items.length > 0 && !items[items.length - 1].youtubeUrl) {
        items[items.length - 1].youtubeUrl = urlInLine;
      }
      continue;
    }

    // 2. Check header date before any songs (or on first few lines)
    if (!dateIso && items.length === 0) {
      const hdr = parseHeaderDate(raw, refDate);
      if (hdr) {
        dateIso = hdr.dateIso;
        headerLabel = hdr.label;
        continue;
      }
    }

    // 3. Check numbered song line (e.g. "*1.新酒*", "2. 来欢呼", "4.我的生命献给祢 `CHORUS`")
    const cleanedLead = raw.replace(/^>+\s*/, '').trim();
    const numMatch = cleanedLead.match(/^[*_~]*\s*(?:(\d{1,2})\s*[.、)\]:：\-]|\(?(\d{1,2})\)|[①②③④⑤⑥⑦⑧⑨⑩])\s*(.+)$/);
    if (numMatch) {
      let body = numMatch[3].trim();
      let inlineUrl = '';
      if (urlInLine) {
        inlineUrl = urlInLine;
        body = body.replace(urlInLine, '').trim();
      }
      const { title, cueNote, keyOverride } = extractInlineKeyAndCues(body);
      if (title) {
        items.push({
          index: items.length + 1,
          rawTitle: title,
          cueNote,
          keyOverride,
          youtubeUrl: inlineUrl
        });
      }
      continue;
    }

    // 4. Unnumbered fallback: ignore purely decorative dividers or pure headers like "主日诗歌"
    const strippedPlain = cleanedLead.replace(/[*_~`]/g, '').trim();
    if (/^(?:主日诗歌|主日歌单|本周歌单|诗歌|歌单|敬拜诗歌|sunday\s*setlist|worship\s*songs?|lagu\s*ibadah|lagu\s*pujian|senarai\s*lagu)$/i.test(strippedPlain)) {
      if (!headerLabel) headerLabel = strippedPlain;
      continue;
    }

    // If a non-URL line appears after a song and looks like a standalone note (e.g. "> 只唱副歌")
    if (raw.startsWith('>') && items.length > 0) {
      const noteText = strippedPlain.replace(/^>+\s*/, '').trim();
      if (noteText) {
        const prev = items[items.length - 1];
        prev.cueNote = prev.cueNote ? `${prev.cueNote} · ${noteText}` : noteText;
      }
      continue;
    }

    // Otherwise treat as an unnumbered song title line!
    let body = cleanedLead;
    let inlineUrl = '';
    if (urlInLine) {
      inlineUrl = urlInLine;
      body = body.replace(urlInLine, '').trim();
    }
    const { title, cueNote, keyOverride } = extractInlineKeyAndCues(body);
    if (title && title.length >= 2) {
      items.push({
        index: items.length + 1,
        rawTitle: title,
        cueNote,
        keyOverride,
        youtubeUrl: inlineUrl
      });
    }
  }

  return {
    dateIso,
    headerLabel,
    items
  };
}

/**
 * Score and match each parsed setlist song against the active songbook catalog.
 * Handles Simplified/Traditional Chinese + 祢/你 + bilingual parenthetical titles!
 */
export function matchParsedSetlistToSongs(parsedItems, catalogSongs = []) {
  const indexed = catalogSongs.map((s) => ({
    song: s,
    ...splitBaseAndParenTitles(s.title),
    isExactCatalog: String(s.id || '').startsWith('cn-exact-')
  }));

  return parsedItems.map((item) => {
    const qBase = splitBaseAndParenTitles(item.rawTitle);
    const qNorm = qBase.baseNorm || qBase.fullNorm;
    if (!qNorm) {
      return { ...item, matchedSong: null, candidates: [], matchScore: 0 };
    }

    const scored = [];
    for (const entry of indexed) {
      let score = 0;

      if (entry.baseNorm === qNorm || entry.fullNorm === qNorm) {
        score = 1000;
      } else if (entry.parenNorms.includes(qNorm)) {
        score = 920;
      } else if (entry.baseNorm && qNorm.length >= 2) {
        if (entry.baseNorm.startsWith(qNorm)) {
          score = 760 - Math.min(200, (entry.baseNorm.length - qNorm.length) * 28);
        } else if (qNorm.startsWith(entry.baseNorm) && entry.baseNorm.length >= 2) {
          score = 720 - Math.min(200, (qNorm.length - entry.baseNorm.length) * 28);
        } else if (entry.baseNorm.includes(qNorm)) {
          score = 620 - Math.min(180, (entry.baseNorm.length - qNorm.length) * 20);
        } else if (qNorm.includes(entry.baseNorm) && entry.baseNorm.length >= 2) {
          score = 560 - Math.min(180, (qNorm.length - entry.baseNorm.length) * 20);
        } else if (entry.parenNorms.some((p) => p.includes(qNorm) || (p.length >= 3 && qNorm.includes(p)))) {
          score = 500;
        }
      }

      if (score > 0) {
        if (entry.isExactCatalog) score += 20;
        scored.push({ song: entry.song, score });
      }
    }

    scored.sort((a, b) => b.score - a.score || (a.song.title || '').length - (b.song.title || '').length);
    const best = scored[0] || null;
    return {
      ...item,
      matchedSong: best && best.score >= 500 ? best.song : null,
      matchScore: best ? best.score : 0,
      candidates: scored.slice(0, 6).map((x) => x.song)
    };
  });
}
