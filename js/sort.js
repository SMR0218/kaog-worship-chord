// Song sorting engine for KAOG中文部:
// 1. Chinese songs first: sorted by Chinese character count (ascending),
//    then by first character's Pinyin letter A-Z (full Pinyin collation).
// 2. English-only songs after all Chinese songs: sorted alphabetically A-Z.

const CJK_REGEX = /[\u4e00-\u9fff]/;
const CJK_GLOBAL = /[\u4e00-\u9fff]/g;
const PINYIN_COLLATOR = new Intl.Collator('zh-Hans-CN-u-co-pinyin', { sensitivity: 'base' });

export function hasChinese(title) {
  return CJK_REGEX.test(title || '');
}

export function getChineseCharCount(title) {
  const matches = (title || '').match(CJK_GLOBAL);
  return matches ? matches.length : 0;
}

export function getFirstChineseChar(title) {
  const match = (title || '').match(CJK_REGEX);
  return match ? match[0] : '';
}

export function compareWorshipSongs(a, b) {
  const titleA = (a?.title || '').trim();
  const titleB = (b?.title || '').trim();
  const isZhA = hasChinese(titleA);
  const isZhB = hasChinese(titleB);

  // Chinese songs ALWAYS come before English-only songs
  if (isZhA && !isZhB) return -1;
  if (!isZhA && isZhB) return 1;

  if (isZhA && isZhB) {
    // 1) Sort by Chinese character count ascending (字数由少到多)
    const countDiff = getChineseCharCount(titleA) - getChineseCharCount(titleB);
    if (countDiff !== 0) return countDiff;

    // 2) Sort by first Chinese character's Pinyin A-Z
    const firstDiff = PINYIN_COLLATOR.compare(
      getFirstChineseChar(titleA),
      getFirstChineseChar(titleB)
    );
    if (firstDiff !== 0) return firstDiff;

    // 3) Full title Pinyin tie-breaker
    return PINYIN_COLLATOR.compare(titleA, titleB);
  }

  // English-only songs: A-Z alphabetical order
  return titleA.localeCompare(titleB, 'en', { sensitivity: 'base' });
}

export function sortWorshipSongs(songs) {
  return [...songs].sort(compareWorshipSongs);
}
