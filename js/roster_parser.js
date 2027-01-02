// Smart WhatsApp Sunday Worship Roster Parser for KAOG
// Parses pasted WhatsApp service notices (date, theme, leader, vocals, emoji-tagged musicians, media/pastor notes)
// into structured { dateIso, serviceTheme, servingRoles, rosterNames, leaderNames, serviceNotes }.

const CANONICAL_ROLE_ORDER = ['leader', 'vocals', 'drums', 'piano1', 'piano2', 'guitar', 'bass'];

function cleanNameToken(str) {
  return String(str || '')
    .replace(/^[\s,，、;；:：\-–—•·*]+|[\s,，、;；:：\-–—•·*]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitNames(raw) {
  return String(raw || '')
    .split(/[,，、/&+]+/)
    .map(cleanNameToken)
    .filter(Boolean);
}

/**
 * Normalize leader names into lowercase tokens for Firestore leaderNames authorization.
 */
export function extractNormalizedLeaderNames(leaderStr) {
  const parts = splitNames(leaderStr);
  const out = [];
  const seen = new Set();
  for (const p of parts) {
    const cleaned = p
      .replace(/[\(（][^\)）]*[\)）]/g, '')
      .replace(/(?:牧师|牧師|传道|傳道|弟兄|姐妹|姊妹|领诗|領詩|主领|主領|助)$/u, '')
      .trim()
      .toLowerCase();
    if (cleaned.length >= 2 && cleaned.length <= 60 && !seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
    }
    if (out.length >= 5) break;
  }
  return out;
}

/**
 * Resolve a month/day (e.g. 01月03号) into the closest sensible YYYY-MM-DD date.
 */
function resolveSmartDateIso(month, day, explicitYear = null, refDate = new Date()) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  const pad = (n) => String(n).padStart(2, '0');
  if (explicitYear) {
    return `${explicitYear}-${pad(month)}-${pad(day)}`;
  }
  const refMid = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  let y = refMid.getFullYear();
  let candidate = new Date(y, month - 1, day);
  const diffDays = (candidate - refMid) / 86400000;
  if (diffDays < -120) {
    y += 1;
  } else if (diffDays > 245) {
    y -= 1;
  }
  return `${y}-${pad(month)}-${pad(day)}`;
}

/**
 * Parse a musician value string like:
 *   "WEI KANG🥁，ANN,依静🎹，NICHOLAS🎸"
 *   "WEI KANG 🥁, ANN 🎹, JOEL Bass🎸"
 */
function parseMusiciansBlock(rawValue, rolesSet, rosterNames) {
  const val = String(rawValue || '').replace(/\r?\n+/g, '，').trim();
  if (!val) return;

  const addRoleName = (role, name) => {
    const clean = cleanNameToken(name);
    if (!clean) return;
    rolesSet.add(role);
    if (!rosterNames[role]) {
      rosterNames[role] = clean;
    } else if (!rosterNames[role].toLowerCase().includes(clean.toLowerCase())) {
      rosterNames[role] = `${rosterNames[role]}, ${clean}`;
    }
  };

  const assignPianists = (namesList) => {
    const list = namesList.filter(Boolean);
    if (list.length === 0) return;
    if (list.length === 1) {
      if (!rosterNames.piano1) addRoleName('piano1', list[0]);
      else addRoleName('piano2', list[0]);
    } else {
      addRoleName('piano1', list[0]);
      addRoleName('piano2', list.slice(1).join(', '));
    }
  };

  // Strategy 1: Emoji-delimited musician groups (e.g. "WEI KANG🥁，ANN,依静🎹，NICHOLAS🎸")
  const emojiRegex = /([^🥁🎹🎸🎻🪘]+)([🥁🎹🎸🎻🪘](?:\s*[\(（][^\)）]*[\)）])?)/gu;
  const emojiMatches = [...val.matchAll(emojiRegex)];

  if (emojiMatches.length > 0) {
    let consumedUpTo = 0;
    for (const m of emojiMatches) {
      consumedUpTo = (m.index || 0) + m[0].length;
      const chunkRaw = cleanNameToken(m[1]);
      const marker = m[2] || '';
      const emoji = marker.slice(0, 2); // surrogate pair safe with includes below

      if (!chunkRaw) continue;
      const people = splitNames(chunkRaw);
      const remainingPeople = [];

      // First peel off any person explicitly tagged with an instrument keyword e.g. "JOEL(Bass)"
      for (const person of people) {
        if (/\b(?:bass|贝斯|貝斯|低音)\b/i.test(person) || /(?:贝斯|貝斯|低音)/.test(person)) {
          addRoleName('bass', person.replace(/[\(（]?\s*(?:bass|贝斯|貝斯|低音吉他|低音)\s*[\)）]?/gi, ''));
        } else {
          remainingPeople.push(person);
        }
      }

      if (remainingPeople.length === 0) continue;

      if (marker.includes('🥁') || marker.includes('🪘')) {
        addRoleName('drums', remainingPeople.join(', '));
      } else if (marker.includes('🎹')) {
        assignPianists(remainingPeople);
      } else if (marker.includes('🎻') || /bass|贝斯|貝斯|低音/i.test(marker)) {
        addRoleName('bass', remainingPeople.join(', '));
      } else if (marker.includes('🎸')) {
        addRoleName('guitar', remainingPeople.join(', '));
      }
    }

    // Handle any trailing text after the last emoji (e.g. "，JOEL(Bass)")
    const tail = cleanNameToken(val.slice(consumedUpTo));
    if (tail) {
      parseKeywordMusicianSegments(tail, addRoleName, assignPianists);
    }
    return;
  }

  // Strategy 2: No emojis — parse by instrument keywords
  parseKeywordMusicianSegments(val, addRoleName, assignPianists);
}

function parseKeywordMusicianSegments(text, addRoleName, assignPianists) {
  const segs = splitNames(text);
  for (const seg of segs) {
    if (/(?:bass|bes|贝斯|貝斯|低音)/i.test(seg)) {
      addRoleName('bass', seg.replace(/[\(（]?\s*(?:bass|bes|贝斯|貝斯|低音吉他|低音)\s*[\)）]?/gi, ''));
    } else if (/(?:鼓手|鼓|drums?|dram)/i.test(seg)) {
      addRoleName('drums', seg.replace(/[\(（]?\s*(?:鼓手|鼓|drums?|dram)\s*[\)）]?/gi, ''));
    } else if (/(?:piano\s*2|p2|钢琴\s*2|司琴\s*2|副琴|键盘|synth|pad)/i.test(seg)) {
      addRoleName('piano2', seg.replace(/[\(（]?\s*(?:piano\s*2|p2|钢琴\s*2|司琴\s*2|副琴|键盘|synth|pad)\s*[\)）]?/gi, ''));
    } else if (/(?:piano\s*1?|p1|钢琴|司琴|keys?|kb|papankekunci|kibod)/i.test(seg)) {
      assignPianists([seg.replace(/[\(（]?\s*(?:piano\s*1?|p1|钢琴\s*1?|司琴\s*1?|keys?|kb|papan\s*kekunci|kibod)\s*[\)）]?/gi, '')]);
    } else if (/(?:电吉他|木吉他|吉他|guitar|gitar|e\.?g\.?|a\.?g\.?)/i.test(seg)) {
      addRoleName('guitar', seg.replace(/[\(（]?\s*(?:电吉他|木吉他|吉他|guitar|gitar|e\.?g\.?|a\.?g\.?)\s*[\)）]?/gi, ''));
    }
  }
}

/**
 * Main WhatsApp Worship Roster Parser
 */
export function parseWhatsAppRoster(rawText, refDate = new Date()) {
  const text = String(rawText || '').replace(/\r\n?/g, '\n');
  const lines = text.split('\n').map((l) => l.trim());

  let dateIso = '';
  let serviceTheme = '';
  const entries = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    if (!rawLine) continue;

    // Strip leading WhatsApp formatting markers
    const stripped = rawLine.replace(/^[*_~`]+|[*_~`]+$/g, '').trim();

    // 1. Check for Date header line (usually top lines)
    if (!dateIso) {
      let m = stripped.match(/(?:(\d{4})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*[号號日]?(.*)$/);
      if (m) {
        const y = m[1] ? parseInt(m[1], 10) : null;
        const mo = parseInt(m[2], 10);
        const da = parseInt(m[3], 10);
        dateIso = resolveSmartDateIso(mo, da, y, refDate);
        serviceTheme = cleanNameToken((m[4] || '').replace(/[*_~`]/g, '')).slice(0, 80);
        continue;
      }
      m = stripped.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(.*)$/);
      if (m) {
        dateIso = resolveSmartDateIso(parseInt(m[2], 10), parseInt(m[3], 10), parseInt(m[1], 10), refDate);
        serviceTheme = cleanNameToken((m[4] || '').replace(/[*_~`]/g, '')).slice(0, 80);
        continue;
      }
      m = stripped.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(.*)$/);
      if (m) {
        dateIso = resolveSmartDateIso(parseInt(m[2], 10), parseInt(m[1], 10), parseInt(m[3], 10), refDate);
        serviceTheme = cleanNameToken((m[4] || '').replace(/[*_~`]/g, '')).slice(0, 80);
        continue;
      }
    }

    // 2. Check for Key: Value line (with optional leading arrow/bullet like ➡️, ➡, 👉, •, -)
    const withoutBullet = stripped.replace(/^(?:➡️|➡|👉|▸|▶|•|·|[-–—*]+)\s*/u, '');
    const kv = withoutBullet.match(/^([A-Za-z0-9.\u4e00-\u9fff\s,，/&+]{1,24}?)\s*[:：]\s*(.*)$/);
    if (kv && !/[🥁🎹🎸🎻]/.test(kv[1])) {
      entries.push({
        key: kv[1].trim(),
        value: kv[2].trim()
      });
    } else if (entries.length > 0) {
      // Multi-line continuation of previous entry (e.g. second line of 乐手!)
      const prev = entries[entries.length - 1];
      prev.value = prev.value ? `${prev.value}\n${withoutBullet}` : withoutBullet;
    }
  }

  const rolesSet = new Set();
  const rosterNames = {};
  const serviceNotesLines = [];

  for (const entry of entries) {
    const k = entry.key.toLowerCase().replace(/\s+/g, '');
    const v = entry.value.trim();
    if (!v) continue;

    if (/^(?:领诗|領詩|领唱|領唱|主领|主領|带敬拜|帶敬拜|worshipleader|leader|wl|pemimpinpujian|ketuapujian)$/.test(k)) {
      rolesSet.add('leader');
      rosterNames.leader = splitNames(v).join(', ');
    } else if (/^(?:伴唱|和声|和聲|合声|合聲|backingvocals?|vocals?|bv|singers?|penyanyilatar|vokal|backup)$/.test(k)) {
      rolesSet.add('vocals');
      rosterNames.vocals = splitNames(v).join(', ');
    } else if (/^(?:乐手|樂手|乐队|樂隊|配乐|band|musicians?|pemuzik|muzik)$/.test(k)) {
      parseMusiciansBlock(v, rolesSet, rosterNames);
    } else if (/^(?:鼓手|鼓|drums?|drummer|dram|pemaindram)$/.test(k)) {
      rolesSet.add('drums');
      rosterNames.drums = splitNames(v).join(', ');
    } else if (/^(?:piano1|p1|钢琴1|鋼琴1|司琴1|主琴)$/.test(k)) {
      rolesSet.add('piano1');
      rosterNames.piano1 = splitNames(v).join(', ');
    } else if (/^(?:piano2|p2|钢琴2|鋼琴2|司琴2|副琴|键盘|鍵盤|synth|pad)$/.test(k)) {
      rolesSet.add('piano2');
      rosterNames.piano2 = splitNames(v).join(', ');
    } else if (/^(?:司琴|钢琴|鋼琴|piano|keys?|keyboard|papankekunci|kibod)$/.test(k)) {
      const pList = splitNames(v);
      if (pList.length >= 1) {
        rolesSet.add('piano1');
        rosterNames.piano1 = pList[0];
      }
      if (pList.length >= 2) {
        rolesSet.add('piano2');
        rosterNames.piano2 = pList.slice(1).join(', ');
      }
    } else if (/^(?:电吉他|電吉他|木吉他|吉他|electricguitar|guitar|gitar|gitarelektrik|eg|ag)$/.test(k)) {
      rolesSet.add('guitar');
      rosterNames.guitar = splitNames(v).join(', ');
    } else if (/^(?:bass|bassguitar|bes|gitarbes|贝斯|貝斯|低音吉他)$/.test(k)) {
      rolesSet.add('bass');
      rosterNames.bass = splitNames(v).join(', ');
    } else {
      // Keep non-band church rundown lines (讲员, 欢迎/奉献/诵经, 总监, OBS, Cam, P.A., Pro)
      const singleLineVal = v.replace(/\s*\n\s*/g, '，');
      serviceNotesLines.push(`${entry.key}: ${singleLineVal}`);
    }
  }

  const servingRoles = CANONICAL_ROLE_ORDER.filter((r) => rolesSet.has(r));
  const leaderNames = extractNormalizedLeaderNames(rosterNames.leader || '');
  const serviceNotes = serviceNotesLines.join('\n').slice(0, 1500);

  return {
    dateIso,
    serviceTheme,
    servingRoles,
    rosterNames,
    leaderNames,
    serviceNotes,
    matchedCount: servingRoles.length
  };
}

/**
 * Match parsed leaderNames (e.g. ["yvonne"]) against registered member directory (for Admin auto-binding UIDs).
 */
export function matchLeaderUsersFromDirectory(leaderNames, allUsers = []) {
  if (!Array.isArray(leaderNames) || leaderNames.length === 0 || !Array.isArray(allUsers)) return [];
  const targets = new Set(leaderNames.map((n) => String(n || '').trim().toLowerCase()).filter((n) => n.length >= 2));
  if (targets.size === 0) return [];

  const matched = [];
  const seenUids = new Set();

  for (const u of allUsers) {
    if (!u || !u.uid || u.kicked || seenUids.has(u.uid)) continue;
    const nameL = String(u.name || '').trim().toLowerCase();
    const dispL = String(u.displayName || '').trim().toLowerCase();
    const emailPrefix = String(u.email || '').split('@')[0].toLowerCase();
    const nameFirst = nameL.split(/\s+/)[0] || '';
    const dispFirst = dispL.split(/\s+/)[0] || '';

    let hit = false;
    for (const t of targets) {
      if (
        nameL === t ||
        dispL === t ||
        nameFirst === t ||
        dispFirst === t ||
        emailPrefix === t ||
        (t.length >= 3 && (nameL.includes(t) || dispL.includes(t)))
      ) {
        hit = true;
        break;
      }
    }
    if (hit) {
      seenUids.add(u.uid);
      matched.push({
        uid: u.uid,
        name: u.name || u.displayName || u.email,
        email: u.email || '',
        section: u.section || ''
      });
      if (matched.length >= 5) break;
    }
  }
  return matched;
}
