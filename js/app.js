import { DEFAULT_SONGS, DEFAULT_SETLIST_IDS } from './songs.js';
import {
  KEY_BUTTONS,
  getKeyIndex,
  getSemitoneDiff,
  getTransposedKeyName,
  normalizeKey
} from './transpose.js';
import { convertTwoLineToChordPro, parseChordProForRender } from './parser.js';
import { downloadSongAsPdf } from './pdf.js';

const STORAGE_KEYS = {
  SONGS: 'wc_songs_v1',
  SETLIST: 'wc_setlist_v1',
  SONG_PREFS: 'wc_song_prefs_v1',
  UI_PREFS: 'wc_ui_prefs_v1',
  SEEDED_IDS: 'wc_seeded_ids_v1'
};

// State
const state = {
  songs: [],
  setlist: [],
  songPrefs: {}, // { [songId]: { transpose: number, capo: number } }
  ui: {
    currentSongId: null,
    activeTab: 'setlist', // 'setlist' | 'library'
    searchQuery: '',
    fontSize: 20,
    chordColor: 'yellow', // 'yellow' | 'cyan'
    themeMode: 'night', // 'night' | 'day'
    stageFocus: false
  }
};

// DOM Elements
const el = {
  sidebar: document.getElementById('sidebar'),
  sidebarBackdrop: document.getElementById('sidebar-backdrop'),
  btnOpenSidebar: document.getElementById('btn-open-sidebar'),
  btnCloseSidebar: document.getElementById('btn-close-sidebar'),
  tabSetlist: document.getElementById('tab-setlist'),
  tabLibrary: document.getElementById('tab-library'),
  setlistCount: document.getElementById('setlist-count'),
  libraryCount: document.getElementById('library-count'),
  searchWrap: document.getElementById('search-wrap'),
  songSearch: document.getElementById('song-search'),
  btnNewSong: document.getElementById('btn-new-song'),
  sidebarList: document.getElementById('sidebar-list'),
  btnResetDefaults: document.getElementById('btn-reset-defaults'),

  songTitle: document.getElementById('song-title'),
  songMeta: document.getElementById('song-meta'),
  btnFontDown: document.getElementById('btn-font-down'),
  btnFontUp: document.getElementById('btn-font-up'),
  fontSizeLabel: document.getElementById('font-size-label'),
  btnThemeMode: document.getElementById('btn-theme-mode'),
  btnChordColor: document.getElementById('btn-chord-color'),
  btnDownloadPdf: document.getElementById('btn-download-pdf'),
  btnEditCurrent: document.getElementById('btn-edit-current'),
  btnStageFocus: document.getElementById('btn-stage-focus'),
  btnExitFocus: document.getElementById('btn-exit-focus'),

  keyButtons: document.getElementById('key-buttons'),
  btnTransposeDown: document.getElementById('btn-transpose-down'),
  btnTransposeUp: document.getElementById('btn-transpose-up'),
  btnTransposeReset: document.getElementById('btn-transpose-reset'),
  capoSelect: document.getElementById('capo-select'),
  keyStatusBadge: document.getElementById('key-status-badge'),

  chordSheet: document.getElementById('chord-sheet'),
  sheetViewport: document.getElementById('sheet-viewport'),
  btnPrevSong: document.getElementById('btn-prev-song'),
  btnNextSong: document.getElementById('btn-next-song'),
  navStatus: document.getElementById('nav-status'),

  songModal: document.getElementById('song-modal'),
  modalTitle: document.getElementById('modal-title'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  btnCancelModal: document.getElementById('btn-cancel-modal'),
  songForm: document.getElementById('song-form'),
  editSongId: document.getElementById('edit-song-id'),
  inputTitle: document.getElementById('input-title'),
  inputArtist: document.getElementById('input-artist'),
  inputKey: document.getElementById('input-key'),
  inputTempo: document.getElementById('input-tempo'),
  btnToggleSmart: document.getElementById('btn-toggle-smart'),
  smartImportPanel: document.getElementById('smart-import-panel'),
  inputTwoline: document.getElementById('input-twoline'),
  btnConvertTwoline: document.getElementById('btn-convert-twoline'),
  inputContent: document.getElementById('input-content'),

  pdfModal: document.getElementById('pdf-modal'),
  btnClosePdfModal: document.getElementById('btn-close-pdf-modal'),
  pdfModalDesc: document.getElementById('pdf-modal-desc'),
  pdfOptKeySub: document.getElementById('pdf-opt-key-sub'),
  btnPdfWithKey: document.getElementById('btn-pdf-with-key'),
  btnPdfLyricsOnly: document.getElementById('btn-pdf-lyrics-only'),

  toast: document.getElementById('toast')
};

// Safari-compatible deep clone & safe localStorage wrappers
function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or Safari Private Browsing restrictions
  }
}

// Persistence helpers
function loadState() {
  try {
    const savedSongs = JSON.parse(localStorage.getItem(STORAGE_KEYS.SONGS) || 'null');
    state.songs = Array.isArray(savedSongs) && savedSongs.length > 0
      ? savedSongs
      : cloneData(DEFAULT_SONGS);

    const savedSetlist = JSON.parse(localStorage.getItem(STORAGE_KEYS.SETLIST) || 'null');
    if (Array.isArray(savedSetlist)) {
      const validIds = new Set(state.songs.map((s) => s.id));
      state.setlist = savedSetlist.filter((id) => validIds.has(id));
    } else {
      state.setlist = [...DEFAULT_SETLIST_IDS];
    }

    // Automatically merge any newly added built-in songs not yet seeded
    const seededIdsRaw = JSON.parse(localStorage.getItem(STORAGE_KEYS.SEEDED_IDS) || 'null');
    const seededIds = new Set(
      Array.isArray(seededIdsRaw)
        ? seededIdsRaw
        : state.songs.map((s) => s.id)
    );
    const existingIds = new Set(state.songs.map((s) => s.id));
    let mergedNew = false;

    for (const defSong of DEFAULT_SONGS) {
      if (!seededIds.has(defSong.id)) {
        seededIds.add(defSong.id);
        if (!existingIds.has(defSong.id)) {
          state.songs.push(cloneData(defSong));
          existingIds.add(defSong.id);
          if (DEFAULT_SETLIST_IDS.includes(defSong.id) && !state.setlist.includes(defSong.id)) {
            state.setlist.push(defSong.id);
          }
          mergedNew = true;
        }
      }
    }
    safeSetStorage(STORAGE_KEYS.SEEDED_IDS, JSON.stringify([...seededIds]));
    if (mergedNew) {
      saveSongs();
      saveSetlist();
    }

    const savedPrefs = JSON.parse(localStorage.getItem(STORAGE_KEYS.SONG_PREFS) || 'null');
    if (savedPrefs && typeof savedPrefs === 'object') {
      state.songPrefs = savedPrefs;
    }

    const savedUi = JSON.parse(localStorage.getItem(STORAGE_KEYS.UI_PREFS) || 'null');
    if (savedUi && typeof savedUi === 'object') {
      state.ui.fontSize = savedUi.fontSize || 20;
      state.ui.chordColor = savedUi.chordColor === 'cyan' ? 'cyan' : 'yellow';
      state.ui.themeMode = savedUi.themeMode === 'day' ? 'day' : 'night';
      state.ui.activeTab = savedUi.activeTab === 'library' ? 'library' : 'setlist';
      state.ui.currentSongId = savedUi.currentSongId || null;
    }
  } catch {
    state.songs = cloneData(DEFAULT_SONGS);
    state.setlist = [...DEFAULT_SETLIST_IDS];
  }

  // Ensure a valid current song is selected
  if (!getCurrentSong()) {
    state.ui.currentSongId = state.setlist[0] || state.songs[0]?.id || null;
  }
}

function saveSongs() {
  safeSetStorage(STORAGE_KEYS.SONGS, JSON.stringify(state.songs));
}

function saveSetlist() {
  safeSetStorage(STORAGE_KEYS.SETLIST, JSON.stringify(state.setlist));
}

function saveSongPrefs() {
  safeSetStorage(STORAGE_KEYS.SONG_PREFS, JSON.stringify(state.songPrefs));
}

function saveUiPrefs() {
  safeSetStorage(STORAGE_KEYS.UI_PREFS, JSON.stringify({
    fontSize: state.ui.fontSize,
    chordColor: state.ui.chordColor,
    themeMode: state.ui.themeMode,
    activeTab: state.ui.activeTab,
    currentSongId: state.ui.currentSongId
  }));
}

let toastTimer = null;
function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2400);
}

function getCurrentSong() {
  return state.songs.find((s) => s.id === state.ui.currentSongId) || null;
}

function getSongPref(songId) {
  if (!state.songPrefs[songId]) {
    state.songPrefs[songId] = { transpose: 0, capo: 0 };
  }
  return state.songPrefs[songId];
}

// Sidebar open/close for mobile & tablet
function openSidebar() {
  el.sidebar.classList.add('open');
  el.sidebarBackdrop.classList.add('open');
}

function closeSidebar() {
  el.sidebar.classList.remove('open');
  el.sidebarBackdrop.classList.remove('open');
}

// Rendering
function renderAll() {
  applyUiPreferences();
  renderSidebar();
  renderStage();
  renderNavigation();
}

function applyUiPreferences() {
  document.documentElement.style.setProperty('--sheet-font-size', `${state.ui.fontSize}px`);
  el.fontSizeLabel.textContent = String(state.ui.fontSize);

  const isDay = state.ui.themeMode === 'day';
  document.body.classList.toggle('day-mode', isDay);
  el.btnThemeMode.textContent = isDay ? '🌙 夜间' : '☀ 日间';
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute('content', isDay ? '#f8fafc' : '#0b0f17');

  document.body.classList.toggle('chord-cyan', state.ui.chordColor === 'cyan');
  document.body.classList.toggle('chord-yellow', state.ui.chordColor !== 'cyan');
  if (isDay) {
    el.btnChordColor.textContent = state.ui.chordColor === 'cyan' ? '蓝字和弦' : '琥珀和弦';
  } else {
    el.btnChordColor.textContent = state.ui.chordColor === 'cyan' ? '亮青和弦' : '亮黄和弦';
  }

  document.body.classList.toggle('stage-focus', state.ui.stageFocus);
  el.btnExitFocus.hidden = !state.ui.stageFocus;

  el.tabSetlist.classList.toggle('active', state.ui.activeTab === 'setlist');
  el.tabLibrary.classList.toggle('active', state.ui.activeTab === 'library');
  el.searchWrap.style.display = state.ui.activeTab === 'library' ? 'block' : 'none';
}

function renderSidebar() {
  el.setlistCount.textContent = String(state.setlist.length);
  el.libraryCount.textContent = String(state.songs.length);
  el.sidebarList.innerHTML = '';

  const setlistSet = new Set(state.setlist);

  if (state.ui.activeTab === 'setlist') {
    if (state.setlist.length === 0) {
      el.sidebarList.innerHTML = `
        <div style="padding: 24px 12px; text-align: center; color: var(--text-secondary); font-size: 13px;">
          本周歌单还是空的。<br/>切换到「全部歌库」点击 <b>+ 歌单</b> 添加歌曲。
        </div>`;
      return;
    }

    state.setlist.forEach((songId, index) => {
      const song = state.songs.find((s) => s.id === songId);
      if (!song) return;

      const item = createSongListItem(song, {
        isSetlistMode: true,
        index,
        total: state.setlist.length,
        inSetlist: true
      });
      el.sidebarList.appendChild(item);
    });
  } else {
    const q = state.ui.searchQuery.trim().toLowerCase();
    const filtered = state.songs.filter((s) => {
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        (s.artist || '').toLowerCase().includes(q) ||
        (s.originalKey || '').toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      el.sidebarList.innerHTML = `
        <div style="padding: 24px 12px; text-align: center; color: var(--text-secondary); font-size: 13px;">
          没有找到匹配的歌曲。
        </div>`;
      return;
    }

    filtered.forEach((song) => {
      const item = createSongListItem(song, {
        isSetlistMode: false,
        inSetlist: setlistSet.has(song.id)
      });
      el.sidebarList.appendChild(item);
    });
  }
}

function createSongListItem(song, { isSetlistMode, index, total, inSetlist }) {
  const div = document.createElement('div');
  div.className = `song-item${song.id === state.ui.currentSongId ? ' active' : ''}`;

  const pref = getSongPref(song.id);
  const currentKey = getTransposedKeyName(song.originalKey, pref.transpose);

  const info = document.createElement('div');
  info.className = 'song-item-info';
  info.innerHTML = `
    <div class="song-item-title">${isSetlistMode ? `${index + 1}. ` : ''}${escapeHtml(song.title)}</div>
    <div class="song-item-sub">
      <span class="key-pill">${escapeHtml(currentKey)}</span>
      <span>${escapeHtml(song.artist || '未知作者')}</span>
    </div>
  `;

  div.addEventListener('click', () => {
    selectSong(song.id);
    if (window.innerWidth <= 900) closeSidebar();
  });

  const actions = document.createElement('div');
  actions.className = 'song-item-actions';

  if (isSetlistMode) {
    const upBtn = makeMiniBtn('↑', '上移', () => moveSetlistItem(index, -1));
    upBtn.disabled = index === 0;
    const downBtn = makeMiniBtn('↓', '下移', () => moveSetlistItem(index, 1));
    downBtn.disabled = index === total - 1;
    const rmBtn = makeMiniBtn('✕', '从本周歌单移除', () => toggleSetlist(song.id), 'danger');
    actions.append(upBtn, downBtn, rmBtn);
  } else {
    const setBtn = makeMiniBtn(
      inSetlist ? '✓ 歌单' : '+ 歌单',
      inSetlist ? '从本周歌单移除' : '加入本周歌单',
      () => toggleSetlist(song.id),
      inSetlist ? 'in-setlist' : ''
    );
    const editBtn = makeMiniBtn('✎', '编辑歌曲', () => openSongModal(song));
    const delBtn = makeMiniBtn('🗑', '删除歌曲', () => deleteSong(song.id), 'danger');
    actions.append(setBtn, editBtn, delBtn);
  }

  div.append(info, actions);
  return div;
}

function makeMiniBtn(text, title, onClick, extraClass = '') {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `mini-btn ${extraClass}`.trim();
  btn.textContent = text;
  btn.title = title;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return btn;
}

function renderStage() {
  const song = getCurrentSong();
  if (!song) {
    el.songTitle.textContent = '暂无歌曲';
    el.songMeta.textContent = '请点击左侧「+ 新增歌曲」添加第一首歌';
    el.chordSheet.innerHTML = '';
    el.keyButtons.innerHTML = '';
    el.keyStatusBadge.textContent = '';
    return;
  }

  const pref = getSongPref(song.id);
  const origKey = normalizeKey(song.originalKey);
  const soundingKey = getTransposedKeyName(origKey, pref.transpose);
  const capo = pref.capo || 0;
  const displayShift = pref.transpose - capo;
  const playedKey = getTransposedKeyName(origKey, displayShift);

  el.songTitle.textContent = song.title;
  el.songMeta.textContent = [
    song.artist,
    `原调 ${origKey}`,
    song.tempo
  ].filter(Boolean).join(' · ');

  // Render 12 key buttons
  el.keyButtons.innerHTML = '';
  const soundingBaseIdx = getKeyIndex(soundingKey);
  const origBaseIdx = getKeyIndex(origKey);

  KEY_BUTTONS.forEach((keyLabel) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'key-btn';
    btn.textContent = keyLabel;
    const keyIdx = getKeyIndex(keyLabel);
    if (keyIdx === soundingBaseIdx) btn.classList.add('active');
    if (keyIdx === origBaseIdx) btn.classList.add('is-original');

    btn.addEventListener('click', () => {
      const diff = getSemitoneDiff(origKey, keyLabel);
      // Normalize diff to -5..+6 for cleaner step display
      const signedDiff = diff > 6 ? diff - 12 : diff;
      pref.transpose = signedDiff;
      saveSongPrefs();
      renderStage();
      renderSidebar();
    });
    el.keyButtons.appendChild(btn);
  });

  // Capo & Status Badge
  el.capoSelect.value = String(capo);
  const shiftLabel = pref.transpose === 0 ? '' : ` (${pref.transpose > 0 ? '+' : ''}${pref.transpose})`;
  if (capo > 0) {
    el.keyStatusBadge.textContent = `音高: ${soundingKey}${shiftLabel} | Capo ${capo} → 弹 ${playedKey} 调指法`;
  } else if (pref.transpose !== 0) {
    el.keyStatusBadge.textContent = `原调 ${origKey} → 当前 ${soundingKey}${shiftLabel}`;
  } else {
    el.keyStatusBadge.textContent = `原调 ${origKey}（未转调）`;
  }

  // Render Chord Sheet
  const parsedLines = parseChordProForRender(song.content, displayShift, playedKey);
  el.chordSheet.innerHTML = '';

  for (const item of parsedLines) {
    if (item.type === 'blank') {
      const blank = document.createElement('div');
      blank.className = 'sheet-blank';
      el.chordSheet.appendChild(blank);
    } else if (item.type === 'section') {
      const sec = document.createElement('div');
      sec.className = 'sheet-section';
      sec.textContent = item.label;
      el.chordSheet.appendChild(sec);
    } else if (item.type === 'line') {
      const lineDiv = document.createElement('div');
      lineDiv.className = `sheet-line${item.hasAnyChord ? '' : ' no-chords'}`;

      for (const seg of item.segments) {
        const segSpan = document.createElement('span');
        segSpan.className = 'chord-seg';

        const chordSpan = document.createElement('span');
        chordSpan.className = 'chord-tok';
        chordSpan.textContent = seg.chord || '\u00A0';

        const lyricSpan = document.createElement('span');
        lyricSpan.className = 'lyric-tok';
        lyricSpan.textContent = seg.lyric || (seg.chord ? '\u00A0' : '');

        segSpan.append(chordSpan, lyricSpan);
        lineDiv.appendChild(segSpan);
      }
      el.chordSheet.appendChild(lineDiv);
    }
  }
}

function getActiveNavList() {
  if (state.setlist.length > 0 && state.setlist.includes(state.ui.currentSongId)) {
    return { list: state.setlist, label: '本周歌单' };
  }
  if (state.setlist.length > 0 && state.ui.activeTab === 'setlist') {
    return { list: state.setlist, label: '本周歌单' };
  }
  return { list: state.songs.map((s) => s.id), label: '全部歌库' };
}

function renderNavigation() {
  const { list, label } = getActiveNavList();
  const idx = list.indexOf(state.ui.currentSongId);

  el.btnPrevSong.disabled = idx <= 0;
  el.btnNextSong.disabled = idx === -1 || idx >= list.length - 1;

  if (idx >= 0) {
    el.navStatus.textContent = `${idx + 1} / ${list.length} · ${label}`;
  } else {
    el.navStatus.textContent = `${list.length} 首 · ${label}`;
  }
}

// Actions
function selectSong(songId) {
  state.ui.currentSongId = songId;
  saveUiPrefs();
  el.sheetViewport.scrollTop = 0;
  renderSidebar();
  renderStage();
  renderNavigation();
}

function navigateSong(delta) {
  const { list } = getActiveNavList();
  if (list.length === 0) return;
  const idx = list.indexOf(state.ui.currentSongId);
  const nextIdx = idx === -1 ? 0 : idx + delta;
  if (nextIdx >= 0 && nextIdx < list.length) {
    selectSong(list[nextIdx]);
  }
}

function toggleSetlist(songId) {
  const idx = state.setlist.indexOf(songId);
  if (idx >= 0) {
    state.setlist.splice(idx, 1);
    showToast('已从本周歌单移除');
  } else {
    state.setlist.push(songId);
    showToast('已加入本周歌单');
  }
  saveSetlist();
  renderSidebar();
  renderNavigation();
}

function moveSetlistItem(index, delta) {
  const target = index + delta;
  if (target < 0 || target >= state.setlist.length) return;
  const temp = state.setlist[index];
  state.setlist[index] = state.setlist[target];
  state.setlist[target] = temp;
  saveSetlist();
  renderSidebar();
  renderNavigation();
}

function deleteSong(songId) {
  const song = state.songs.find((s) => s.id === songId);
  if (!song) return;
  if (!confirm(`确定要删除《${song.title}》吗？`)) return;

  state.songs = state.songs.filter((s) => s.id !== songId);
  state.setlist = state.setlist.filter((id) => id !== songId);
  delete state.songPrefs[songId];

  if (state.ui.currentSongId === songId) {
    state.ui.currentSongId = state.setlist[0] || state.songs[0]?.id || null;
  }

  saveSongs();
  saveSetlist();
  saveSongPrefs();
  saveUiPrefs();
  renderAll();
  showToast(`已删除《${song.title}》`);
}

// Modal: Add / Edit Song
function openSongModal(song = null) {
  el.songModal.hidden = false;
  if (song) {
    el.modalTitle.textContent = `编辑歌曲：${song.title}`;
    el.editSongId.value = song.id;
    el.inputTitle.value = song.title;
    el.inputArtist.value = song.artist || '';
    el.inputKey.value = normalizeKey(song.originalKey);
    el.inputTempo.value = song.tempo || '';
    el.inputContent.value = song.content || '';
    el.smartImportPanel.classList.add('collapsed');
  } else {
    el.modalTitle.textContent = '新增歌曲 / 智能导入';
    el.editSongId.value = '';
    el.inputTitle.value = '';
    el.inputArtist.value = '';
    el.inputKey.value = 'G';
    el.inputTempo.value = '';
    el.inputContent.value = '';
    el.inputTwoline.value = '';
    el.smartImportPanel.classList.remove('collapsed');
  }
  el.inputTitle.focus();
}

function closeSongModal() {
  el.songModal.hidden = true;
}

function openPdfModal() {
  const song = getCurrentSong();
  if (!song) return;
  const pref = getSongPref(song.id);
  const origKey = normalizeKey(song.originalKey);
  const soundingKey = getTransposedKeyName(origKey, pref.transpose);
  const capo = pref.capo || 0;
  const playedKey = getTransposedKeyName(origKey, pref.transpose - capo);

  el.pdfModalDesc.textContent = `《${song.title}》— 选择要导出的版本（自动排版在单页 A4 内）：`;
  el.pdfOptKeySub.textContent = capo > 0
    ? `当前音高 ${soundingKey} · Capo ${capo} 弹 ${playedKey} 调指法 · 单页 A4`
    : `当前调性 ${soundingKey} 调（含全部和弦与段落）· 单页 A4`;
  el.pdfModal.hidden = false;
}

function closePdfModal() {
  el.pdfModal.hidden = true;
}

function triggerPdfDownload(includeChords) {
  const song = getCurrentSong();
  if (!song) return;
  try {
    const pref = getSongPref(song.id);
    const origKey = normalizeKey(song.originalKey);
    const soundingKey = getTransposedKeyName(origKey, pref.transpose);
    const capo = pref.capo || 0;
    const displayShift = pref.transpose - capo;
    const playedKey = getTransposedKeyName(origKey, displayShift);
    const info = downloadSongAsPdf({
      song,
      origKey,
      soundingKey,
      playedKey,
      capo,
      transposeSteps: pref.transpose,
      displayShift,
      includeChords
    });
    closePdfModal();
    showToast(`已下载单页 PDF：${info.filename}`);
  } catch (err) {
    console.error('PDF export failed:', err);
    showToast('PDF 生成失败，请重试');
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Event Listeners
function bindEvents() {
  el.btnOpenSidebar.addEventListener('click', openSidebar);
  el.btnCloseSidebar.addEventListener('click', closeSidebar);
  el.sidebarBackdrop.addEventListener('click', closeSidebar);

  el.tabSetlist.addEventListener('click', () => {
    state.ui.activeTab = 'setlist';
    saveUiPrefs();
    applyUiPreferences();
    renderSidebar();
  });

  el.tabLibrary.addEventListener('click', () => {
    state.ui.activeTab = 'library';
    saveUiPrefs();
    applyUiPreferences();
    renderSidebar();
  });

  el.songSearch.addEventListener('input', (e) => {
    state.ui.searchQuery = e.target.value;
    renderSidebar();
  });

  el.btnNewSong.addEventListener('click', () => openSongModal(null));
  el.btnEditCurrent.addEventListener('click', () => {
    const song = getCurrentSong();
    if (song) openSongModal(song);
  });

  el.btnResetDefaults.addEventListener('click', () => {
    if (!confirm(`确定恢复内置的 ${DEFAULT_SONGS.length} 首示例歌曲和默认歌单吗？（你自建的歌曲将保留）`)) return;
    const existingIds = new Set(state.songs.map((s) => s.id));
    for (const def of DEFAULT_SONGS) {
      if (!existingIds.has(def.id)) {
        state.songs.push(cloneData(def));
      } else {
        const idx = state.songs.findIndex((s) => s.id === def.id);
        state.songs[idx] = cloneData(def);
      }
    }
    for (const id of DEFAULT_SETLIST_IDS) {
      if (!state.setlist.includes(id)) state.setlist.push(id);
    }
    saveSongs();
    saveSetlist();
    renderAll();
    showToast(`已恢复默认 ${DEFAULT_SONGS.length} 首示例歌曲`);
  });

  // Transpose -1 / +1 / Reset / Capo
  el.btnTransposeDown.addEventListener('click', () => {
    const song = getCurrentSong();
    if (!song) return;
    const pref = getSongPref(song.id);
    pref.transpose = ((pref.transpose - 1 + 12) % 12);
    if (pref.transpose > 6) pref.transpose -= 12;
    saveSongPrefs();
    renderStage();
    renderSidebar();
  });

  el.btnTransposeUp.addEventListener('click', () => {
    const song = getCurrentSong();
    if (!song) return;
    const pref = getSongPref(song.id);
    pref.transpose = ((pref.transpose + 1 + 12) % 12);
    if (pref.transpose > 6) pref.transpose -= 12;
    saveSongPrefs();
    renderStage();
    renderSidebar();
  });

  el.btnTransposeReset.addEventListener('click', () => {
    const song = getCurrentSong();
    if (!song) return;
    const pref = getSongPref(song.id);
    pref.transpose = 0;
    pref.capo = 0;
    saveSongPrefs();
    renderStage();
    renderSidebar();
    showToast('已恢复原调');
  });

  el.capoSelect.addEventListener('change', (e) => {
    const song = getCurrentSong();
    if (!song) return;
    const pref = getSongPref(song.id);
    pref.capo = parseInt(e.target.value, 10) || 0;
    saveSongPrefs();
    renderStage();
  });

  // Font & Stage Controls
  el.btnFontDown.addEventListener('click', () => {
    state.ui.fontSize = Math.max(14, state.ui.fontSize - 2);
    saveUiPrefs();
    applyUiPreferences();
  });

  el.btnFontUp.addEventListener('click', () => {
    state.ui.fontSize = Math.min(36, state.ui.fontSize + 2);
    saveUiPrefs();
    applyUiPreferences();
  });

  el.btnThemeMode.addEventListener('click', () => {
    state.ui.themeMode = state.ui.themeMode === 'day' ? 'night' : 'day';
    saveUiPrefs();
    applyUiPreferences();
    showToast(state.ui.themeMode === 'day' ? '已切换至日间模式 (Day Mode)' : '已切换至夜间舞台模式 (Night Mode)');
  });

  el.btnChordColor.addEventListener('click', () => {
    state.ui.chordColor = state.ui.chordColor === 'yellow' ? 'cyan' : 'yellow';
    saveUiPrefs();
    applyUiPreferences();
  });

  el.btnDownloadPdf.addEventListener('click', openPdfModal);
  el.btnClosePdfModal.addEventListener('click', closePdfModal);
  el.pdfModal.addEventListener('click', (e) => {
    if (e.target === el.pdfModal) closePdfModal();
  });
  el.btnPdfWithKey.addEventListener('click', () => triggerPdfDownload(true));
  el.btnPdfLyricsOnly.addEventListener('click', () => triggerPdfDownload(false));

  el.btnStageFocus.addEventListener('click', () => {
    state.ui.stageFocus = true;
    applyUiPreferences();
  });

  el.btnExitFocus.addEventListener('click', () => {
    state.ui.stageFocus = false;
    applyUiPreferences();
  });

  // Setlist Navigation
  el.btnPrevSong.addEventListener('click', () => navigateSong(-1));
  el.btnNextSong.addEventListener('click', () => navigateSong(1));

  // Modal Events
  el.btnCloseModal.addEventListener('click', closeSongModal);
  el.btnCancelModal.addEventListener('click', closeSongModal);
  el.songModal.addEventListener('click', (e) => {
    if (e.target === el.songModal) closeSongModal();
  });

  el.btnToggleSmart.addEventListener('click', () => {
    el.smartImportPanel.classList.toggle('collapsed');
  });

  el.btnConvertTwoline.addEventListener('click', () => {
    const raw = el.inputTwoline.value;
    if (!raw.trim()) {
      showToast('请先粘贴两行式和弦谱');
      return;
    }
    const converted = convertTwoLineToChordPro(raw);
    el.inputContent.value = converted;
    showToast('转换成功！已填入下方和弦谱正文');
  });

  el.songForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = el.editSongId.value;
    const title = el.inputTitle.value.trim();
    const artist = el.inputArtist.value.trim();
    const originalKey = el.inputKey.value;
    const tempo = el.inputTempo.value.trim();
    const content = el.inputContent.value.trim();

    if (!title || !content) return;

    if (id) {
      const idx = state.songs.findIndex((s) => s.id === id);
      if (idx >= 0) {
        state.songs[idx] = { ...state.songs[idx], title, artist, originalKey, tempo, content };
        showToast(`已更新《${title}》`);
      }
    } else {
      const newId = `song-${Date.now()}`;
      state.songs.unshift({ id: newId, title, artist, originalKey, tempo, content });
      state.ui.currentSongId = newId;
      showToast(`已新增《${title}》`);
    }

    saveSongs();
    saveUiPrefs();
    closeSongModal();
    renderAll();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.key === 'Escape') {
      if (!el.pdfModal.hidden) closePdfModal();
      else if (!el.songModal.hidden) closeSongModal();
      else if (state.ui.stageFocus) {
        state.ui.stageFocus = false;
        applyUiPreferences();
      }
    } else if (e.key === 'ArrowLeft') {
      navigateSong(-1);
    } else if (e.key === 'ArrowRight') {
      navigateSong(1);
    }
  });
}

// Register Service Worker for PWA
function registerSW() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

// Init
loadState();
bindEvents();
renderAll();
registerSW();
