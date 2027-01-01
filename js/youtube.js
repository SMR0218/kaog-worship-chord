// YouTube Link Smart Song Recognition + Online Lyrics Lookup (LRCLIB) + Worship Chord Auto-Importer
// Zero API keys, 100% browser CORS-compatible (noembed.com + lrclib.net).

import { transposeChord, normalizeKey, getSemitoneDiff } from './transpose.js';

// Common Traditional -> Simplified character mapping for worship song matching
const TRAD_TO_SIMP = {
  '讚': '赞', '點': '点', '腳': '脚', '愛': '爱', '祢': '你', '禰': '你', '開': '开',
  '滿': '满', '園': '园', '願': '愿', '這': '这', '國': '国', '來': '来', '們': '们',
  '裡': '里', '為': '为', '讓': '让', '會': '会', '與': '与', '從': '从', '無': '无',
  '當': '当', '經': '经', '過': '过', '對': '对', '樣': '样', '見': '见', '聽': '听',
  '說': '说', '誰': '谁', '請': '请', '謝': '谢', '榮': '荣', '耀': '耀', '靈': '灵',
  '聖': '圣', '應': '应', '許': '许', '離': '离', '棄': '弃', '傷': '伤', '淚': '泪',
  '擁': '拥', '飛': '飞', '躍': '跃', '興': '兴', '響': '响', '聲': '声', '禱': '祷',
  '彎': '弯', '頭': '头', '華': '华', '實': '实', '現': '现', '變': '变', '萬': '万',
  '寶': '宝', '貴': '贵', '歡': '欢', '樂': '乐', '歌': '歌', '頌': '颂', '穌': '稣',
  '亞': '亚', '團': '团', '會': '会', '詩': '诗', '獻': '献', '祭': '祭', '壇': '坛',
  '潔': '洁', '淨': '净', '釋': '释', '醫': '医', '溫': '温', '軟': '软', '權': '权',
  '審': '审', '惡': '恶', '貼': '贴', '陰': '阴', '靜': '静', '點': '点', '燃': '燃',
  '曠': '旷', '淹': '淹', '沒': '没', '尋': '寻', '牽': '牵', '處': '处', '傾': '倾',
  '燼': '烬', '燒': '烧', '煉': '炼', '顯': '显', '彰': '彰', '風': '风', '體': '体',
  '雙': '双', '遠': '远', '義': '义', '獨': '独', '認': '认', '識': '识', '緊': '紧',
  '抓': '抓', '帶': '带', '著': '着', '顧': '顾', '離': '离', '嗎': '吗', '麼': '么'
};

export function toSimplified(str) {
  if (!str) return '';
  let out = '';
  for (const ch of str) {
    out += TRAD_TO_SIMP[ch] || ch;
  }
  return out;
}

function normalizeMatchKey(str) {
  return toSimplified(String(str || ''))
    .toLowerCase()
    .replace(/[\s\-_.,!?'":;()[\]{}《》【】「」『』·、，。！？]/g, '');
}

/**
 * Curated Worship Chord Bank for instant accurate recognition when a popular
 * Chinese or English worship YouTube video link is pasted.
 */
const WORSHIP_CHORD_BANK = [
  {
    aliases: ['满有能力', 'iamfree', 'mygodispowerful'],
    title: '满有能力',
    artist: '赞美之泉',
    originalKey: 'G',
    tempo: '124 BPM',
    content: `[Verse]
[G]我的盼望，就在[D/F#]耶稣基督[Em]里
在你[C]里面满有[D]平安
[G]生命泉源，就在[D/F#]耶稣基督[Em]里
有主[C]在我里面[D]活着

[Pre-Chorus]
[C]我宣告在[D]我里面的，[Bm]比世上一切[Em]更有能力
[Am7]我不属这[D]世界，我[C]高举耶稣的[D]名

[Chorus]
[G]我宣告在我[D/F#]里面有，[Em]活水涌流满有[Bm]能力
[C]有耶稣在[G/B]我里面活[Am7]着，我勇敢面[D]对每一天
[G]我宣告在我[D/F#]里面有，[Em]圣灵恩膏满有[Bm]能力
[C]有耶稣在[G/B]我里面活[Am7]着，我[D]宣告我满有[G]能力`
  },
  {
    aliases: ['将天敞开', 'openheaven'],
    title: '将天敞开',
    artist: '赞美之泉',
    originalKey: 'G',
    tempo: '74 BPM',
    content: `[Verse]
[G]将天敞开，[D/F#]你的荣耀降下[Em]来
将天敞开，[C]你的同在降下[D]来
[G]将天敞开，[D/F#]你的荣耀降下[Em]来
万国赞美[C]你，你是[D]荣耀君[G]王

[Chorus]
[G]天上地下，[D/F#]合一敬拜
[Em]欢呼耶稣基[Bm]督，圣洁羔[C]羊
荣耀归于[G/B]你，天上地下，[Am7]在永恒里敬[D]拜
[G]哈利路亚，[D/F#]哈利路亚
[Em]神就在这[Bm]里，我们欢迎[C]你
让一切焦[G/B]点转向你，[Am7]因你配得[D]所有赞[G]美`
  },
  {
    aliases: ['天父的花园', 'fathersgarden'],
    title: '天父的花园',
    artist: '赞美之泉',
    originalKey: 'C',
    tempo: '72 BPM',
    content: `[Verse]
[C]亲爱天父，[G/B]我感谢你，[Am]赐我生命[Em]的气息
[F]每天清晨[C/E]唤醒我，[Dm7]让我听见[G]你声音
[C]亲爱天父，[G/B]我敬拜你，[Am]你的恩典[Em]何等大
[F]引领我走[C/E]每一步，[Dm7]在我生命[G]中作[C]主

[Chorus]
[F]在天父的[G/F]花园里，[Em]有平安有[Am]喜乐
[Dm7]阳光照耀[G]我心田，[C]微风轻轻[C7]吹过
[F]在天父的[G/F]怀抱里，[Em]我安息不[Am]惧怕
[Dm7]天父的爱[G]永远陪伴[C]我`
  },
  {
    aliases: ['这一生最美的祝福', 'themostbeautifulblessing'],
    title: '这一生最美的祝福',
    artist: '赞美之泉',
    originalKey: 'G',
    tempo: '68 BPM',
    content: `[Verse]
[G]在无数的黑夜[D/F#]里，我用[Em]星星画出[Bm]你
[C]你的恩典[G/B]如晨星，[Am7]让我真实的[D]见到你
[G]在我的歌声[D/F#]里，我用[Em]音符赞美[Bm]你
[C]你的美好[G/B]是我今生，[Am7]颂扬[D]的[G]

[Chorus]
[C]这一生最美的[D/C]祝福，[Bm]就是能认识[Em]主耶稣
[Am7]这一生最美的[D]祝福，[G]就是能信靠[G7]主耶稣
[C]走在高山深[D/C]谷，他会[Bm]伴我同行[Em]
[Am7]我知道，这是[D]最美的祝[G]福`
  },
  {
    aliases: ['爱我愿意', '爱，我愿意'],
    title: '爱，我愿意',
    artist: '赞美之泉',
    originalKey: 'D',
    tempo: '70 BPM',
    content: `[Verse]
[D]十字架上的[A/C#]光芒，温柔[Bm]又慈祥
[G]带著主爱[D/F#]的力量，向著[Em7]我照[A]亮
[D]我的心不再[A/C#]隐藏，完全[Bm]的摆上
[G]愿主爱来[D/F#]浇灌我，在爱[Em7]中得自[A]由释放

[Chorus]
[D]我愿意降[A/C#]服，我愿意[Bm]降服
在你[G]爱的怀抱[D/F#]中，我愿意[Em7]降服[A]
[D]你是我的[A/C#]主，你是我的[Bm]主
永远[G]在你怀抱[D/F#]中，[Em7]你是我，[A]你是我的[D]主`
  },
  {
    aliases: ['waymaker', '开辟道路者'],
    title: 'Way Maker',
    artist: 'Sinach / Leeland',
    originalKey: 'E',
    tempo: '68 BPM',
    content: `[Verse 1]
[A]You are here, [E]moving in our midst
[B]I worship You, [C#m]I worship You
[A]You are here, [E]working in this place
[B]I worship You, [C#m]I worship You

[Chorus]
[A]Way maker, miracle worker, [E]promise keeper
[B]Light in the darkness, my [C#m]God, that is who You are
[A]Way maker, miracle worker, [E]promise keeper
[B]Light in the darkness, my [C#m]God, that is who You are

[Bridge]
[A]Even when I don't see it, You're working
[E]Even when I don't feel it, You're working
[B]You never stop, You never stop working
[C#m]You never stop, You never stop working`
  },
  {
    aliases: ['goodnessofgod', '神的良善'],
    title: 'Goodness of God',
    artist: 'Bethel Music',
    originalKey: 'A',
    tempo: '63 BPM',
    content: `[Verse 1]
[A]I love You, Lord, oh Your [D]mercy never [A]fails me
[E/G#]All my [F#m]days, I've been [D]held in Your [E]hands
From the moment that I [F#m]wake up, un[D]til I lay my [A]head
[E/G#]Oh, I will [F#m]sing of the [E]goodness of [A]God

[Chorus]
[D]All my life You have been [A]faithful
[D]All my life You have been [A]so, so [E]good
[D]With every breath that I am [A]able
[E/G#]Oh, I will [F#m]sing of the [E]goodness of [A]God

[Bridge]
[A/C#]Your goodness is running after, it's [D]running after [E]me
[A/C#]Your goodness is running after, it's [D]running after [E]me
With my [A/C#]life laid down, I'm sur[D]rendered now, I [E]give You everything[F#m]
[A/C#]Your goodness is running after, it's [D]running after [E]me`
  },
  {
    aliases: ['10000reasons', 'blessthelord', '一万个理由'],
    title: '10,000 Reasons (Bless the Lord)',
    artist: 'Matt Redman',
    originalKey: 'G',
    tempo: '73 BPM',
    content: `[Chorus]
Bless the [C]Lord, O my [G]soul, [D/F#]O my [Em]soul
[C]Worship His [G]holy [Dsus4]name[D]
Sing like [C]never be[Em]fore, [C]O my [D]soul[Em]
I'll [C]worship Your [D]holy [G]name

[Verse 1]
The [C]sun comes [G]up, it's a [D]new day [Em]dawning
[C]It's time to [G]sing Your [D]song a[Em]gain
[C]Whatever may [G]pass and what[D]ever lies be[Em]fore me
[C]Let me be [G]singing when the [D]evening [G]comes`
  },
  {
    aliases: ['whatabeautifulname', '何等荣美的名'],
    title: 'What a Beautiful Name',
    artist: 'Hillsong Worship',
    originalKey: 'D',
    tempo: '68 BPM',
    content: `[Verse 1]
[D]You were the Word at the beginning
One with [G]God the [Bm]Lord Most [A]High
[Bm]Your hidden glory [A/C#]in cre[D]ation
Now re[G]vealed in [Bm]You our [A]Christ

[Chorus]
What a beautiful [D]Name it is, what a beautiful [A]Name it is
The Name of [Bm]Jesus [A]Christ my [G]King
What a beautiful [D/F#]Name it is, nothing com[A]pares to this
What a beautiful [Bm]Name it is, the [A]Name of [G]Jesus`
  }
];

/**
 * Extract 11-char YouTube Video ID from any YouTube URL.
 */
export function extractYouTubeVideoId(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:music\.youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m) return m[1];
  }
  return null;
}

/**
 * Clean a raw YouTube video title + channel name into clean { title, artist }.
 */
export function parseYouTubeMetadata(rawTitle, authorName = '') {
  let clean = String(rawTitle || '').trim();
  let artist = String(authorName || '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/Official\s*(Channel|Music|Account)?/gi, '')
    .trim();

  // Remove common MV / HD / Lyric noise brackets
  clean = clean
    .replace(/[\[(（【]\s*(official|lyric|lyrics|mv|music video|live|hd|4k|audio|acoustic|worship|cover|官方|歌词|歌詞|完整版|敬拜|赞美|讚美|纯享|字幕|现场|現場)[^\]）)】]*[\])）】]/gi, ' ')
    .replace(/\b(official\s+(music\s+)?video|lyric\s+video|lyrics|live\s+worship|4k|hd|mv)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let title = clean;

  // Pattern 1: Chinese guillemets or brackets 《歌名》 / 【歌名】 / 「歌名」
  const bracketMatch = clean.match(/[《【「]([^》】」]{1,40})[》】」]/);
  if (bracketMatch) {
    title = bracketMatch[1].trim();
    const remainder = clean.replace(bracketMatch[0], '').replace(/[-|｜\/]/g, ' ').trim();
    if (remainder && (!artist || remainder.length < 28)) {
      artist = remainder;
    }
  } else if (/\s+[-|｜]\s+/.test(clean)) {
    // Pattern 2: "Artist - Title" or "Title - Artist"
    const parts = clean.split(/\s+[-|｜]\s+/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const p0Norm = normalizeMatchKey(parts[0]);
      const p1Norm = normalizeMatchKey(parts[1]);
      const authNorm = normalizeMatchKey(artist);
      if (authNorm && (p0Norm.includes(authNorm) || authNorm.includes(p0Norm))) {
        artist = parts[0];
        title = parts[1];
      } else if (authNorm && (p1Norm.includes(authNorm) || authNorm.includes(p1Norm))) {
        title = parts[0];
        artist = parts[1];
      } else {
        // Default: if first part looks like a band (contains 乐团/教会/之泉/Worship/Music), treat part 0 as artist
        if (/(赞美之泉|讚美之泉|约书亚|約書亞|行道会|行道會|敬拜|乐团|樂團|worship|music|hillsong|bethel|elevation)/i.test(parts[0])) {
          artist = parts[0];
          title = parts[1];
        } else {
          title = parts[0];
          if (!artist) artist = parts[1];
        }
      }
    }
  }

  // If title has both Chinese and English subtitle (e.g. "恩典之路 The Path of Grace"), keep concise Chinese title
  const zhAndEn = title.match(/^([\u4e00-\u9fff\u3000-\u303f，、！？]+)\s+[A-Za-z].+$/);
  if (zhAndEn && zhAndEn[1].length >= 2) {
    title = zhAndEn[1].trim();
  }

  // Keep rawParsedTitle (preserves Traditional Chinese for Taiwanese worship LRCLIB hits)
  const rawTitleClean = title.trim();
  title = toSimplified(rawTitleClean).trim();
  artist = toSimplified(artist).trim();
  return { title, rawTitle: rawTitleClean, artist };
}

/**
 * Strip LRC timestamps like [01:23.45] from synced lyrics.
 */
function stripLrcTimestamps(lrc) {
  return String(lrc || '')
    .replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

/**
 * Automatically structure plain fetched lyrics into [Verse] / [Chorus] sections
 * and place a clean, editable worship chord progression in the selected key
 * so all 12-key Auto Transpose buttons work immediately.
 */
export function buildChordSheetFromPlainLyrics(rawLyrics, targetKey = 'G', autoPlaceStarterChords = true) {
  const clean = toSimplified(String(rawLyrics || '').replace(/\r\n/g, '\n')).trim();
  if (!clean) return '';

  const normLineKey = (s) =>
    s.toLowerCase().replace(/[\s，,。\.！!？?、；;：:'"“”‘’()（）\[\]【】《》\-—~·]/g, '');

  const rawParagraphs = clean
    .split(/\n\s*\n+/)
    .map((p) => p.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length > 0);

  // Deduplicate repeated paragraphs & consecutive duplicate line-blocks right on import
  const seenParaSigs = new Set();
  const paragraphs = [];
  for (const rawLines of rawParagraphs) {
    // Strip pure section header lines before comparing
    const lyricLines = rawLines.filter(
      (line) => !/^\[?(verse|chorus|bridge|pre-chorus|intro|outro|interlude|主歌|副歌|桥段|前奏|间奏|尾奏)\s*\d*\]?[:：]?$/i.test(line)
    );
    if (lyricLines.length === 0) continue;

    // Collapse repeated consecutive 1..4 line blocks inside the paragraph
    const dedupedLines = [...lyricLines];
    let changed = true;
    while (changed) {
      changed = false;
      const keys = dedupedLines.map(normLineKey);
      const maxB = Math.min(4, Math.floor(dedupedLines.length / 2));
      for (let b = maxB; b >= 1; b--) {
        for (let i = 0; i <= dedupedLines.length - b * 2; i++) {
          let match = true;
          for (let k = 0; k < b; k++) {
            if (!keys[i + k] || keys[i + k] !== keys[i + b + k]) {
              match = false;
              break;
            }
          }
          if (match) {
            dedupedLines.splice(i + b, b);
            changed = true;
            break;
          }
        }
        if (changed) break;
      }
    }

    const paraSig = dedupedLines.map(normLineKey).filter(Boolean).join('\n');
    if (paraSig && seenParaSigs.has(paraSig)) continue;
    if (paraSig) seenParaSigs.add(paraSig);
    paragraphs.push(dedupedLines);
  }

  if (paragraphs.length === 0) return '';

  // Base diatonic worship progression templates in Key of G (transposed automatically to targetKey)
  const keyNorm = normalizeKey(targetKey);
  const shift = getSemitoneDiff('G', keyNorm);
  const tr = (c) => transposeChord(c, shift, keyNorm);

  const verseProg = [
    [tr('G'), tr('D/F#'), tr('Em'), tr('Bm')],
    [tr('C'), tr('G/B'), tr('Am7'), tr('D')]
  ];
  const chorusProg = [
    [tr('G'), tr('D/F#'), tr('Em'), tr('Bm')],
    [tr('C'), tr('G/B'), tr('Am7'), tr('D')]
  ];
  const bridgeProg = [
    [tr('C'), tr('D'), tr('Bm'), tr('Em')],
    [tr('Am7'), tr('D'), tr('G'), tr('D')]
  ];

  // Helper: place 2 chords cleanly onto a single lyric line (start + mid phrase)
  function decorateLine(line, c1, c2) {
    if (!autoPlaceStarterChords) return line;
    // If line already contains inline chords, preserve as-is
    if (/\[[A-G][#b]?[^\]]*\]/.test(line)) return line;

    // Prefer splitting at Chinese/English comma or space near middle
    const punctIdx = line.search(/[，,、；;]/);
    if (punctIdx >= 2 && punctIdx < line.length - 2) {
      return `[${c1}]${line.slice(0, punctIdx + 1)}[${c2}]${line.slice(punctIdx + 1).trimStart()}`;
    }
    const mid = Math.max(2, Math.floor(line.length / 2));
    // For English lyrics, snap to nearest word boundary
    if (!/[\u4e00-\u9fff]/.test(line)) {
      const spaceAfter = line.indexOf(' ', mid);
      const splitAt = spaceAfter > 0 ? spaceAfter + 1 : mid;
      return `[${c1}]${line.slice(0, splitAt)}[${c2}]${line.slice(splitAt)}`;
    }
    return `[${c1}]${line.slice(0, mid)}[${c2}]${line.slice(mid)}`;
  }

  const out = [];
  paragraphs.forEach((lines, pIdx) => {
    let secLabel = 'Verse';
    let prog = verseProg;
    if (pIdx === 0) {
      secLabel = paragraphs.length > 2 ? 'Verse 1' : 'Verse';
      prog = verseProg;
    } else if (pIdx === 1) {
      secLabel = 'Chorus';
      prog = chorusProg;
    } else if (pIdx === 2) {
      secLabel = paragraphs.length > 3 ? 'Verse 2' : 'Bridge';
      prog = paragraphs.length > 3 ? verseProg : bridgeProg;
    } else if (pIdx === paragraphs.length - 1) {
      secLabel = 'Bridge';
      prog = bridgeProg;
    } else {
      secLabel = `Chorus`;
      prog = chorusProg;
    }

    out.push(`[${secLabel}]`);
    lines.forEach((line, lIdx) => {
      // Skip existing section markers like "Verse 1:" returned in lyrics
      if (/^\[?(verse|chorus|bridge|pre-chorus|intro|outro|主歌|副歌|桥段)\s*\d*\]?[:：]?$/i.test(line)) {
        return;
      }
      const pair = prog[lIdx % prog.length];
      const c1 = pair[(lIdx * 2) % pair.length];
      const c2 = pair[(lIdx * 2 + 1) % pair.length];
      out.push(decorateLine(line, c1, c2));
    });
    out.push('');
  });

  return out.join('\n').trim();
}

/**
 * Strict title relevance checker so unrelated songs by the same artist are never mis-imported.
 */
function isRelevantTrackMatch(candidateTrack, targetTitle) {
  const cNorm = normalizeMatchKey(candidateTrack);
  const tNorm = normalizeMatchKey(targetTitle);
  if (!cNorm || !tNorm) return false;
  if (cNorm === tNorm) return true;
  if (tNorm.length >= 2 && (cNorm.includes(tNorm) || tNorm.includes(cNorm))) return true;

  // Character overlap check for slight wording differences
  const tChars = [...tNorm];
  let matched = 0;
  for (const ch of tChars) {
    if (cNorm.includes(ch)) matched++;
  }
  return tChars.length >= 3 && (matched / tChars.length) >= 0.75;
}

/**
 * Search LRCLIB public lyrics API using BOTH Traditional (raw) and Simplified titles,
 * returning strictly verified candidate matches with deduplicated lyrics previews.
 */
async function searchOnlineLyricsCandidates(rawTitle, simpTitle, artist) {
  const querySet = new Set();
  if (rawTitle) querySet.add(rawTitle);
  if (simpTitle) querySet.add(simpTitle);
  if (rawTitle && artist) querySet.add(`${rawTitle} ${artist}`);

  const seenLyricsSigs = new Set();
  const candidates = [];

  for (const q of querySet) {
    try {
      const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`);
      if (!res.ok) continue;
      const list = await res.json();
      if (!Array.isArray(list)) continue;

      for (const item of list) {
        const rawLyrics = item.plainLyrics?.trim()
          ? item.plainLyrics.trim()
          : stripLrcTimestamps(item.syncedLyrics);
        if (!rawLyrics || rawLyrics.length < 35) continue;

        // Strictly verify the track name actually matches our YouTube song title!
        if (!isRelevantTrackMatch(item.trackName, simpTitle || rawTitle)) continue;

        const simpLyrics = toSimplified(rawLyrics);
        const sig = normalizeMatchKey(simpLyrics).slice(0, 140);
        if (seenLyricsSigs.has(sig)) continue;
        seenLyricsSigs.add(sig);

        candidates.push({
          trackName: toSimplified(item.trackName || simpTitle || rawTitle),
          rawTrackName: item.trackName || '',
          artistName: toSimplified(item.artistName || artist || ''),
          lyrics: simpLyrics
        });
        if (candidates.length >= 4) break;
      }
      if (candidates.length >= 4) break;
    } catch (err) {
      console.warn('LRCLIB query failed:', err);
    }
  }

  return candidates;
}

/**
 * YouTube smart recognition & online lyrics verification pipeline:
 * 1. Extract Video ID & fetch real title/channel from noembed.com
 * 2. Search online (LRCLIB, both Traditional & Simplified) for verified lyrics matches FIRST
 * 3. If verified online lyrics are found -> return candidates for user preview & confirmation BEFORE importing
 * 4. If NOT found online -> allow automatic fallback import (curated chord bank or editable template)
 */
export async function lookupYouTubeSongWithVerification(youtubeUrl, preferredKey = 'G') {
  const videoId = extractYouTubeVideoId(youtubeUrl);
  if (!videoId) {
    throw new Error('请输入有效的 YouTube 链接（支持 youtube.com / youtu.be / shorts）');
  }

  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const metaRes = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(canonicalUrl)}`);
  if (!metaRes.ok) {
    throw new Error('无法读取该 YouTube 视频信息，请检查链接是否公开可访问');
  }
  const meta = await metaRes.json();
  if (meta.error || !meta.title) {
    throw new Error('未能识别该 YouTube 视频，请确认视频为公开状态');
  }

  const { title, rawTitle, artist } = parseYouTubeMetadata(meta.title, meta.author_name || '');
  const titleNorm = normalizeMatchKey(title);
  const rawNorm = normalizeMatchKey(meta.title);
  const chosenKey = normalizeKey(preferredKey || 'G');
  const chordSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(`${title || rawTitle} ${artist} 歌词 和弦谱 chords`)}`;

  const bankMatch = WORSHIP_CHORD_BANK.find((item) =>
    item.aliases.some((alias) => {
      const aNorm = normalizeMatchKey(alias);
      return titleNorm.includes(aNorm) || aNorm.includes(titleNorm) || rawNorm.includes(aNorm);
    })
  );

  // Step 2: ALWAYS search online first to find & verify real song lyrics
  const onlineMatches = await searchOnlineLyricsCandidates(rawTitle, title, artist);

  // Build confirmation candidate list if online matches exist
  if (onlineMatches.length > 0) {
    const candidates = [];

    // If curated church chord bank also matches, put it as #1 verified option (with exact chords!)
    if (bankMatch) {
      candidates.push({
        id: 'curated-exact',
        badge: '🎸 已联网核对 + 内置精准敬拜和弦谱',
        title: bankMatch.title,
        artist: bankMatch.artist,
        originalKey: bankMatch.originalKey,
        tempo: bankMatch.tempo,
        previewText: bankMatch.content.replace(/\[[A-G][#b]?[^\]]*\]/g, ''),
        content: bankMatch.content
      });
    }

    onlineMatches.forEach((m, idx) => {
      const dedupChordSheet = buildChordSheetFromPlainLyrics(m.lyrics, chosenKey, true);
      const cleanPreview = dedupChordSheet.replace(/\[[A-G][#b]?[^\]]*\]/g, '');
      candidates.push({
        id: `online-${idx}`,
        badge: '🌐 联网搜到的原曲歌词（自动配可转调和弦）',
        title: m.trackName || title,
        artist: m.artistName || artist,
        originalKey: chosenKey,
        tempo: '',
        previewText: cleanPreview,
        content: dedupChordSheet
      });
    });

    return {
      needsConfirmation: true,
      title: bankMatch?.title || title,
      artist: bankMatch?.artist || artist,
      youtubeTitle: meta.title,
      chordSearchUrl,
      candidates
    };
  }

  // Step 3: Online search found NO exact match -> Auto-import fallback!
  if (bankMatch) {
    return {
      needsConfirmation: false,
      source: 'auto-bank',
      title: bankMatch.title,
      artist: bankMatch.artist,
      originalKey: bankMatch.originalKey,
      tempo: bankMatch.tempo,
      content: bankMatch.content,
      youtubeTitle: meta.title,
      chordSearchUrl
    };
  }

  // Auto-import metadata + clean editable template when online search has no match
  const starterTemplate = `[Verse]\n[${chosenKey}]（请在此粘贴或输入主歌歌词）\n\n[Chorus]\n[${chosenKey}]（请在此粘贴或输入副歌歌词）`;
  return {
    needsConfirmation: false,
    source: 'auto-metadata',
    title,
    artist,
    originalKey: chosenKey,
    tempo: '',
    content: starterTemplate,
    youtubeTitle: meta.title,
    chordSearchUrl
  };
}
