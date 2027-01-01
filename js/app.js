import { DEFAULT_SONGS, DEFAULT_SETLIST_IDS } from './songs.js';
import {
  KEY_BUTTONS,
  getKeyIndex,
  getSemitoneDiff,
  getTransposedKeyName,
  normalizeKey
} from './transpose.js';
import { convertTwoLineToChordPro, parseChordProForRender } from './parser.js';
import { downloadSongAsPdf, downloadSetlistBundleAsPdf } from './pdf.js';
import { compareWorshipSongs, sortWorshipSongs } from './sort.js';
import { t } from './i18n.js';
import {
  lookupYouTubeSongWithVerification,
  formatKnownBilingualTitle,
  enrichChineseTitleWithEnglish
} from './youtube.js';
import {
  ADMIN_EMAIL,
  isAdminUser,
  loginWithGoogle,
  consumeRedirectLogin,
  logoutUser,
  subscribeAuth,
  subscribeSongs,
  subscribeSetlistConfig,
  subscribeMyEditorStatus,
  subscribeMyEditRequest,
  subscribeAllEditRequests,
  subscribeAllApprovedEditors,
  saveSongToCloud,
  softDeleteSongInCloud,
  adminRestoreSongFromTrash,
  adminPermanentlyDeleteSong,
  saveSetlistConfigToCloud,
  seedCloudSongsIfEmpty,
  submitEditPermissionRequest,
  sendAdminTestNotificationEmail,
  fetchEditRequestByUid,
  adminApproveEditor,
  adminRejectRequest,
  adminRevokeEditor,
  buildApprovalUrls,
  formatSectionLabel,
  fetchMyUserProfile,
  subscribeMyUserProfile,
  createUserProfile,
  updateMyUserProfile,
  recordReturningVisit,
  logPdfDownloadToCloud,
  subscribeAllUsers,
  subscribeAllPdfDownloads,
  adminKickUser,
  adminRestoreUser
} from './firebase.js';

const STORAGE_KEYS = {
  SONG_PREFS: 'wc_song_prefs_v1',
  UI_PREFS: 'wc_ui_prefs_v1',
  LANG_CHOSEN: 'wc_lang_chosen_v1'
};
const REVIEW_SESSION_KEY = 'wc_pending_gmail_review_v1';

// State
const state = {
  user: null,
  myProfile: null,
  editingOwnProfile: false,
  isAdmin: false,
  isApprovedEditor: false,
  myEditRequest: null,
  allEditRequests: [],
  allApprovedEditors: [],
  allUsers: [],
  allPdfDownloads: [],
  pendingReviewTarget: null,
  youtubeVerifySession: null,

  adminActiveTab: 'approvals', // 'approvals' | 'users' | 'pdfs' | 'trash'
  adminUserSearch: '',
  adminPdfSearch: '',

  songs: [],
  trashedSongs: [],
  setlist: [],
  setlistKeys: {}, // Cloud broadcast keys per songId: { [songId]: 'F' }
  setlistSortMode: 'custom', // 'custom' (worship flow) | 'alpha' (Chinese count -> Pinyin -> English A-Z)
  songPrefs: {}, // Per-device: { [songId]: { transpose: number | null, capo: number } }

  // Stage tools runtime
  wakeLockSentinel: null,
  wakeLockEnabled: false,
  autoScrollActive: false,
  autoScrollSpeed: 1, // 1..4
  autoScrollRaf: null,
  autoScrollAccum: 0,
  bpmTimer: null,
  bpmRunning: false,
  bpmBeat: 0,

  ui: {
    lang: 'zh', // 'zh' | 'en'
    currentSongId: null,
    activeTab: 'setlist', // 'setlist' | 'library'
    searchQuery: '',
    fontSize: 20,
    chordColor: 'yellow', // 'yellow' | 'cyan'
    themeMode: 'night', // 'night' | 'day'
    stageFocus: false,
    sidebarCollapsedDesktop: false
  }
};

let unsubscribers = [];
let sessionActive = false;

function canEditSongs() {
  return Boolean(state.isAdmin || state.isApprovedEditor);
}

// DOM Elements
const el = {
  authLoading: document.getElementById('auth-loading'),
  authGate: document.getElementById('auth-gate'),
  btnGoogleLogin: document.getElementById('btn-google-login'),
  authError: document.getElementById('auth-error'),

  langGate: document.getElementById('lang-gate'),
  btnChooseZh: document.getElementById('btn-choose-zh'),
  btnChooseEn: document.getElementById('btn-choose-en'),

  profileGate: document.getElementById('profile-gate'),
  profileGateTitle: document.getElementById('profile-gate-title'),
  profileGateSub: document.getElementById('profile-gate-sub'),
  labelProfileName: document.getElementById('label-profile-name'),
  labelProfileSection: document.getElementById('label-profile-section'),
  secOptChinese: document.getElementById('sec-opt-chinese'),
  secOptEnglish: document.getElementById('sec-opt-english'),
  secOptTamil: document.getElementById('sec-opt-tamil'),
  secOptOthers: document.getElementById('sec-opt-others'),
  labelOtherSection: document.getElementById('label-other-section'),
  profileForm: document.getElementById('profile-form'),
  inputProfileName: document.getElementById('input-profile-name'),
  otherSectionWrap: document.getElementById('other-section-wrap'),
  inputOtherSection: document.getElementById('input-other-section'),
  profileError: document.getElementById('profile-error'),
  btnSaveProfile: document.getElementById('btn-save-profile'),
  btnProfileCancel: document.getElementById('btn-profile-cancel'),
  btnProfileLogout: document.getElementById('btn-profile-logout'),

  kickedGate: document.getElementById('kicked-gate'),
  kickedTitle: document.getElementById('kicked-title'),
  kickedDesc: document.getElementById('kicked-desc'),
  btnKickedLogout: document.getElementById('btn-kicked-logout'),

  appShell: document.getElementById('app'),

  sidebar: document.getElementById('sidebar'),
  sidebarBackdrop: document.getElementById('sidebar-backdrop'),
  brandSub: document.getElementById('brand-sub'),
  btnOpenSidebar: document.getElementById('btn-open-sidebar'),
  btnCloseSidebar: document.getElementById('btn-close-sidebar'),
  tabSetlist: document.getElementById('tab-setlist'),
  tabLibrary: document.getElementById('tab-library'),
  tabSetlistLabel: document.getElementById('tab-setlist-label'),
  tabLibraryLabel: document.getElementById('tab-library-label'),
  setlistCount: document.getElementById('setlist-count'),
  libraryCount: document.getElementById('library-count'),
  searchWrap: document.getElementById('search-wrap'),
  songSearch: document.getElementById('song-search'),
  setlistTools: document.getElementById('setlist-tools'),
  btnSetlistSortMode: document.getElementById('btn-setlist-sort-mode'),
  btnBundlePdf: document.getElementById('btn-bundle-pdf'),
  btnNewSong: document.getElementById('btn-new-song'),
  sidebarList: document.getElementById('sidebar-list'),
  btnResetDefaults: document.getElementById('btn-reset-defaults'),

  userAvatar: document.getElementById('user-avatar'),
  userName: document.getElementById('user-name'),
  userRoleBadge: document.getElementById('user-role-badge'),
  btnEditProfile: document.getElementById('btn-edit-profile'),
  btnLogout: document.getElementById('btn-logout'),
  btnRequestEditSidebar: document.getElementById('btn-request-edit-sidebar'),
  btnOpenAdminSidebar: document.getElementById('btn-open-admin-sidebar'),
  adminManageLabel: document.getElementById('admin-manage-label'),
  adminPendingBadgeSidebar: document.getElementById('admin-pending-badge-sidebar'),

  songTitle: document.getElementById('song-title'),
  btnBpmFlash: document.getElementById('btn-bpm-flash'),
  bpmText: document.getElementById('bpm-text'),
  songMeta: document.getElementById('song-meta'),
  btnFontDown: document.getElementById('btn-font-down'),
  btnFontUp: document.getElementById('btn-font-up'),
  fontSizeLabel: document.getElementById('font-size-label'),
  btnWakeLock: document.getElementById('btn-wake-lock'),
  btnAutoScroll: document.getElementById('btn-auto-scroll'),
  btnScrollSpeed: document.getElementById('btn-scroll-speed'),
  btnThemeMode: document.getElementById('btn-theme-mode'),
  btnChordColor: document.getElementById('btn-chord-color'),
  btnDownloadPdf: document.getElementById('btn-download-pdf'),
  btnLangToggle: document.getElementById('btn-lang-toggle'),
  btnOpenAdmin: document.getElementById('btn-open-admin'),
  adminHeaderLabel: document.getElementById('admin-header-label'),
  adminPendingBadge: document.getElementById('admin-pending-badge'),
  btnEditCurrent: document.getElementById('btn-edit-current'),
  btnStageFocus: document.getElementById('btn-stage-focus'),
  btnExitFocus: document.getElementById('btn-exit-focus'),

  keyButtons: document.getElementById('key-buttons'),
  btnTransposeDown: document.getElementById('btn-transpose-down'),
  btnTransposeUp: document.getElementById('btn-transpose-up'),
  btnTransposeReset: document.getElementById('btn-transpose-reset'),
  btnBroadcastKey: document.getElementById('btn-broadcast-key'),
  labelCapo: document.getElementById('label-capo'),
  capoSelect: document.getElementById('capo-select'),
  keyStatusBadge: document.getElementById('key-status-badge'),

  chordSheet: document.getElementById('chord-sheet'),
  sheetAttribution: document.getElementById('sheet-attribution'),
  sheetViewport: document.getElementById('sheet-viewport'),
  btnPrevSong: document.getElementById('btn-prev-song'),
  btnNextSong: document.getElementById('btn-next-song'),
  navStatus: document.getElementById('nav-status'),

  songModal: document.getElementById('song-modal'),
  modalTitle: document.getElementById('modal-title'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  btnCancelModal: document.getElementById('btn-cancel-modal'),
  songForm: document.getElementById('song-form'),
  btnSaveSong: document.getElementById('btn-save-song'),
  editSongId: document.getElementById('edit-song-id'),
  inputYoutubeUrl: document.getElementById('input-youtube-url'),
  btnYoutubeImport: document.getElementById('btn-youtube-import'),
  youtubeImportStatus: document.getElementById('youtube-import-status'),
  youtubeVerifyBox: document.getElementById('youtube-verify-box'),
  ytVerifyTitle: document.getElementById('yt-verify-title'),
  ytVerifyTabs: document.getElementById('yt-verify-tabs'),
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
  pdfModalTitle: document.getElementById('pdf-modal-title'),
  btnClosePdfModal: document.getElementById('btn-close-pdf-modal'),
  pdfModalDesc: document.getElementById('pdf-modal-desc'),
  pdfOptKeyTitle: document.getElementById('pdf-opt-key-title'),
  pdfOptKeySub: document.getElementById('pdf-opt-key-sub'),
  pdfOptLyricsTitle: document.getElementById('pdf-opt-lyrics-title'),
  pdfOptLyricsSub: document.getElementById('pdf-opt-lyrics-sub'),
  btnPdfWithKey: document.getElementById('btn-pdf-with-key'),
  btnPdfLyricsOnly: document.getElementById('btn-pdf-lyrics-only'),
  pdfBundleSection: document.getElementById('pdf-bundle-section'),
  pdfBundleHint: document.getElementById('pdf-bundle-hint'),
  btnPdfBundleKey: document.getElementById('btn-pdf-bundle-key'),
  btnPdfBundleLyrics: document.getElementById('btn-pdf-bundle-lyrics'),

  reqEditModal: document.getElementById('request-edit-modal'),
  btnCloseReqModal: document.getElementById('btn-close-req-modal'),
  btnCancelReqModal: document.getElementById('btn-cancel-req-modal'),
  reqStatusBox: document.getElementById('req-status-box'),
  reqEditForm: document.getElementById('req-edit-form'),
  inputReqReason: document.getElementById('input-req-reason'),
  btnSubmitReq: document.getElementById('btn-submit-req'),
  reqPendingActions: document.getElementById('req-pending-actions'),
  linkMailtoAdmin: document.getElementById('link-mailto-admin'),

  adminModal: document.getElementById('admin-modal'),
  btnCloseAdminModal: document.getElementById('btn-close-admin-modal'),
  adminTabApprovals: document.getElementById('admin-tab-approvals'),
  adminTabUsers: document.getElementById('admin-tab-users'),
  adminTabPdfs: document.getElementById('admin-tab-pdfs'),
  adminTabTrash: document.getElementById('admin-tab-trash'),
  adminTabPendingCount: document.getElementById('admin-tab-pending-count'),
  adminTabUsersCount: document.getElementById('admin-tab-users-count'),
  adminTabPdfsCount: document.getElementById('admin-tab-pdfs-count'),
  adminTabTrashCount: document.getElementById('admin-tab-trash-count'),
  adminPanelApprovals: document.getElementById('admin-panel-approvals'),
  adminPanelUsers: document.getElementById('admin-panel-users'),
  adminPanelPdfs: document.getElementById('admin-panel-pdfs'),
  adminPanelTrash: document.getElementById('admin-panel-trash'),
  btnAdminTestEmail: document.getElementById('btn-admin-test-email'),
  adminPendingList: document.getElementById('admin-pending-list'),
  adminEditorsList: document.getElementById('admin-editors-list'),
  adminUserSearch: document.getElementById('admin-user-search'),
  btnExportUsersCsv: document.getElementById('btn-export-users-csv'),
  adminUsersSummary: document.getElementById('admin-users-summary'),
  adminUsersList: document.getElementById('admin-users-list'),
  adminPdfSearch: document.getElementById('admin-pdf-search'),
  btnExportPdfsCsv: document.getElementById('btn-export-pdfs-csv'),
  adminPdfsSummary: document.getElementById('admin-pdfs-summary'),
  adminPdfsList: document.getElementById('admin-pdfs-list'),
  adminTrashList: document.getElementById('admin-trash-list'),

  gmailReviewModal: document.getElementById('gmail-review-modal'),
  btnCloseGmailReview: document.getElementById('btn-close-gmail-review'),
  gmailReviewBody: document.getElementById('gmail-review-body'),
  gmailReviewActions: document.getElementById('gmail-review-actions'),
  btnGmailApprove: document.getElementById('btn-gmail-approve'),
  btnGmailReject: document.getElementById('btn-gmail-reject'),

  toast: document.getElementById('toast')
};

// Helpers
function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function safeGetStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function tr(key) {
  return t(state.ui.lang, key);
}

function getDisplaySongTitle(song) {
  return formatKnownBilingualTitle(song?.title || '');
}

function formatDateTime(ms) {
  if (!ms) return '—';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Capture Gmail ?review=...&uid=... BEFORE OAuth redirect can strip query params!
function capturePendingReviewParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const review = params.get('review');
    const uid = params.get('uid') || '';
    if (review) {
      sessionStorage.setItem(REVIEW_SESSION_KEY, JSON.stringify({ review, uid }));
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  } catch {}
}

function loadPersonalPrefs() {
  try {
    const savedPrefs = JSON.parse(safeGetStorage(STORAGE_KEYS.SONG_PREFS) || 'null');
    if (savedPrefs && typeof savedPrefs === 'object') {
      state.songPrefs = savedPrefs;
    }

    const savedUi = JSON.parse(safeGetStorage(STORAGE_KEYS.UI_PREFS) || 'null');
    if (savedUi && typeof savedUi === 'object') {
      state.ui.lang = savedUi.lang === 'en' ? 'en' : 'zh';
      state.ui.fontSize = savedUi.fontSize || 20;
      state.ui.chordColor = savedUi.chordColor === 'cyan' ? 'cyan' : 'yellow';
      state.ui.themeMode = savedUi.themeMode === 'day' ? 'day' : 'night';
      state.ui.activeTab = savedUi.activeTab === 'library' ? 'library' : 'setlist';
      state.ui.currentSongId = savedUi.currentSongId || null;
      state.ui.sidebarCollapsedDesktop = Boolean(savedUi.sidebarCollapsedDesktop);
    }
  } catch {}
}

function saveSongPrefs() {
  safeSetStorage(STORAGE_KEYS.SONG_PREFS, JSON.stringify(state.songPrefs));
}

function saveUiPrefs() {
  safeSetStorage(STORAGE_KEYS.UI_PREFS, JSON.stringify({
    lang: state.ui.lang,
    fontSize: state.ui.fontSize,
    chordColor: state.ui.chordColor,
    themeMode: state.ui.themeMode,
    activeTab: state.ui.activeTab,
    currentSongId: state.ui.currentSongId,
    sidebarCollapsedDesktop: state.ui.sidebarCollapsedDesktop
  }));
}

let toastTimer = null;
function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 3000);
}

function getCurrentSong() {
  return state.songs.find((s) => s.id === state.ui.currentSongId) || null;
}

function getSongPref(songId) {
  if (!state.songPrefs[songId]) {
    state.songPrefs[songId] = { transpose: null, capo: 0 };
  }
  return state.songPrefs[songId];
}

/**
 * Compute effective sounding key & semitone transpose for a song:
 * - If user explicitly transposed locally (`pref.transpose !== null`), honor personal transpose.
 * - Else if Worship Leader set a Weekly Sunday Broadcast Key (`state.setlistKeys[song.id]`), follow that!
 * - Else use the song's Original Key.
 */
function getEffectiveSongKeys(song) {
  const pref = getSongPref(song.id);
  const origKey = normalizeKey(song.originalKey);
  const broadcastKey = state.setlistKeys[song.id] ? normalizeKey(state.setlistKeys[song.id]) : null;

  let transposeSteps = 0;
  let usingBroadcast = false;

  if (typeof pref.transpose === 'number') {
    transposeSteps = pref.transpose;
  } else if (broadcastKey) {
    const diff = getSemitoneDiff(origKey, broadcastKey);
    transposeSteps = diff > 6 ? diff - 12 : diff;
    usingBroadcast = true;
  }

  const soundingKey = getTransposedKeyName(origKey, transposeSteps);
  const capo = pref.capo || 0;
  const displayShift = transposeSteps - capo;
  const playedKey = getTransposedKeyName(origKey, displayShift);

  return { origKey, broadcastKey, usingBroadcast, transposeSteps, soundingKey, capo, displayShift, playedKey };
}

function getOrderedSetlistSongs() {
  const list = state.setlist
    .map((songId) => state.songs.find((s) => s.id === songId))
    .filter(Boolean);
  if (state.setlistSortMode === 'alpha') {
    return list.sort(compareWorshipSongs);
  }
  return list; // 'custom' worship flow order!
}

function ensureCurrentSongSelected() {
  if (!getCurrentSong()) {
    const setlistSongs = getOrderedSetlistSongs();
    const sortedAll = sortWorshipSongs(state.songs);
    state.ui.currentSongId = setlistSongs[0]?.id || sortedAll[0]?.id || null;
  }
}

// --- Stage Tools: Wake Lock, Auto-Scroll, Silent Visual BPM ---

async function acquireWakeLock() {
  if (!('wakeLock' in navigator)) {
    showToast(state.ui.lang === 'en' ? 'Keep Awake is not supported on this browser' : '当前浏览器不支持防熄屏接口');
    return false;
  }
  try {
    state.wakeLockSentinel = await navigator.wakeLock.request('screen');
    state.wakeLockEnabled = true;
    state.wakeLockSentinel.addEventListener('release', () => {
      if (!document.hidden) {
        state.wakeLockSentinel = null;
      }
    });
    applyUiPreferences();
    return true;
  } catch {
    state.wakeLockEnabled = false;
    applyUiPreferences();
    return false;
  }
}

async function releaseWakeLock() {
  state.wakeLockEnabled = false;
  if (state.wakeLockSentinel) {
    try { await state.wakeLockSentinel.release(); } catch {}
    state.wakeLockSentinel = null;
  }
  applyUiPreferences();
}

function startAutoScroll() {
  state.autoScrollActive = true;
  state.autoScrollAccum = 0;
  let lastTs = performance.now();
  const pxPerSecMap = { 1: 18, 2: 34, 3: 54, 4: 80 };

  function step(ts) {
    if (!state.autoScrollActive) return;
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    const rate = pxPerSecMap[state.autoScrollSpeed] || 20;
    state.autoScrollAccum += rate * dt;
    if (state.autoScrollAccum >= 1) {
      const move = Math.floor(state.autoScrollAccum);
      state.autoScrollAccum -= move;
      el.sheetViewport.scrollTop += move;
      const atBottom = el.sheetViewport.scrollTop + el.sheetViewport.clientHeight >= el.sheetViewport.scrollHeight - 2;
      if (atBottom) {
        stopAutoScroll();
        return;
      }
    }
    state.autoScrollRaf = requestAnimationFrame(step);
  }
  state.autoScrollRaf = requestAnimationFrame(step);
  applyUiPreferences();
}

function stopAutoScroll() {
  state.autoScrollActive = false;
  if (state.autoScrollRaf) {
    cancelAnimationFrame(state.autoScrollRaf);
    state.autoScrollRaf = null;
  }
  applyUiPreferences();
}

function parseSongBpm(tempoStr) {
  const m = String(tempoStr || '').match(/(\d{2,3})/);
  if (!m) return null;
  const val = parseInt(m[1], 10);
  return val >= 35 && val <= 220 ? val : null;
}

function stopBpmFlash() {
  state.bpmRunning = false;
  if (state.bpmTimer) {
    clearInterval(state.bpmTimer);
    state.bpmTimer = null;
  }
  el.btnBpmFlash.classList.remove('running', 'pulse-beat', 'pulse-accent');
}

function toggleBpmFlash() {
  if (state.bpmRunning) {
    stopBpmFlash();
    return;
  }
  const song = getCurrentSong();
  const bpm = parseSongBpm(song?.tempo) || 72;
  state.bpmRunning = true;
  state.bpmBeat = 0;
  el.btnBpmFlash.classList.add('running');

  const intervalMs = Math.round(60000 / bpm);
  const pulse = () => {
    if (!state.bpmRunning) return;
    const isBeatOne = (state.bpmBeat % 4) === 0;
    state.bpmBeat++;
    el.btnBpmFlash.classList.remove('pulse-beat', 'pulse-accent');
    el.btnBpmFlash.classList.add(isBeatOne ? 'pulse-accent' : 'pulse-beat');
    setTimeout(() => {
      el.btnBpmFlash.classList.remove('pulse-beat', 'pulse-accent');
    }, Math.min(180, Math.floor(intervalMs * 0.42)));
  };
  pulse();
  state.bpmTimer = setInterval(pulse, intervalMs);
}

// --- Sidebar Toggle (Works on BOTH Desktop & Mobile!) ---
function openSidebar() {
  if (window.innerWidth > 900) {
    state.ui.sidebarCollapsedDesktop = !state.ui.sidebarCollapsedDesktop;
    saveUiPrefs();
    applyUiPreferences();
  } else {
    el.sidebar.classList.add('open');
    el.sidebarBackdrop.classList.add('open');
  }
}

function closeSidebar() {
  el.sidebar.classList.remove('open');
  el.sidebarBackdrop.classList.remove('open');
}

function clearCloudSubscriptions() {
  for (const unsub of unsubscribers) {
    try { unsub(); } catch {}
  }
  unsubscribers = [];
  sessionActive = false;
  stopAutoScroll();
  stopBpmFlash();
}

// --- Screen Gate Helpers ---
function showOnlyGate(gateName) {
  el.authLoading.hidden = gateName !== 'loading';
  el.authGate.hidden = gateName !== 'auth';
  el.langGate.hidden = gateName !== 'lang';
  el.profileGate.hidden = gateName !== 'profile';
  el.kickedGate.hidden = gateName !== 'kicked';
  el.appShell.hidden = gateName !== 'app';
}

function applySingleLanguageToGates() {
  const isEn = state.ui.lang === 'en';
  document.documentElement.lang = isEn ? 'en' : 'zh-CN';

  el.profileGateTitle.textContent = state.editingOwnProfile
    ? (isEn ? 'Edit Your Profile' : '修改个人资料')
    : (isEn ? 'Complete Your Profile' : '完善个人资料');
  el.profileGateSub.textContent = state.editingOwnProfile
    ? (isEn ? 'Update your display name or church section' : '更新您的名字或所属部门')
    : (isEn ? 'Please fill in your details to enter the songbook' : '首次登录请填写以下信息后即可进入歌库');

  el.labelProfileName.textContent = isEn ? 'Name *' : '名字 *';
  el.inputProfileName.placeholder = isEn ? 'Enter your name' : '请输入您的名字';
  el.labelProfileSection.textContent = isEn ? 'Section *' : '部门 *';
  el.secOptChinese.textContent = isEn ? 'Chinese' : '中文部';
  el.secOptEnglish.textContent = isEn ? 'English' : '英文部';
  el.secOptTamil.textContent = isEn ? 'Tamil' : '淡米尔部';
  el.secOptOthers.textContent = isEn ? 'Others' : '其他';
  el.labelOtherSection.textContent = isEn ? 'Please specify which church / group you are from *' : '请填写来自哪一个教会 / 部门 *';
  el.inputOtherSection.placeholder = isEn ? 'e.g., Guest / Youth / Church name' : '例如：XX 教会 / 青年团契';
  el.btnSaveProfile.textContent = state.editingOwnProfile
    ? (isEn ? 'Save Changes' : '保存修改')
    : (isEn ? 'Save & Continue' : '完成并进入歌库');
  el.btnProfileCancel.textContent = isEn ? 'Cancel' : '取消返回';
  el.btnProfileLogout.textContent = isEn ? 'Switch Google Account' : '切换 Google 账号';

  el.kickedTitle.textContent = isEn ? 'Account Removed' : '账号已被停用';
  el.kickedDesc.textContent = isEn
    ? 'Your account has been removed by the administrator. Please contact the church worship leader if this is a mistake.'
    : '您的账号已被管理员移出 KAOG中文部和弦谱，目前无法访问歌库。如有疑问请联系敬拜团管理员。';
  el.btnKickedLogout.textContent = isEn ? 'Sign Out' : '退出登录';
}

function openProfileGate(user, isEditMode = false) {
  state.editingOwnProfile = isEditMode;
  applySingleLanguageToGates();
  showOnlyGate('profile');
  el.profileError.hidden = true;
  el.btnProfileCancel.hidden = !isEditMode;
  el.btnProfileLogout.hidden = isEditMode;

  const existing = state.myProfile;
  el.inputProfileName.value = (isEditMode && existing?.name) ? existing.name : (user.displayName || '');
  const curSection = (isEditMode && existing?.section) ? existing.section : '';
  const curOther = (isEditMode && existing?.otherSection) ? existing.otherSection : '';

  document.querySelectorAll('input[name="profileSection"]').forEach((r) => {
    r.checked = r.value === curSection;
  });
  const isOthers = curSection === 'Others';
  el.otherSectionWrap.hidden = !isOthers;
  el.inputOtherSection.required = isOthers;
  el.inputOtherSection.value = isOthers ? curOther : '';
  el.inputProfileName.focus();
}

// Post-Login Flow: Language Choice (if not chosen yet) -> Kicked Check -> Profile Check -> Enter App!
async function handleSignedInUser(user) {
  clearCloudSubscriptions();
  state.user = user;
  state.isAdmin = isAdminUser(user);
  state.myProfile = null;
  state.isApprovedEditor = false;
  state.myEditRequest = null;

  // Step 1: Ask user to choose 中文 or English once right after login!
  if (!safeGetStorage(STORAGE_KEYS.LANG_CHOSEN)) {
    showOnlyGate('lang');
    return;
  }

  await continuePostLanguageSignIn(user);
}

async function continuePostLanguageSignIn(user) {
  applySingleLanguageToGates();
  showOnlyGate('loading');

  try {
    const profile = await fetchMyUserProfile(user.uid);
    if (profile && profile.kicked === true && !state.isAdmin) {
      state.myProfile = profile;
      showOnlyGate('kicked');
      return;
    }

    if (!profile || !profile.profileCompleted || !profile.name || !profile.section) {
      openProfileGate(user, false);
      return;
    }

    state.myProfile = profile;
    try {
      await recordReturningVisit(user, profile);
    } catch (err) {
      console.warn('Visit counter update skipped:', err);
    }

    await startAuthenticatedAppSession(user);
  } catch (err) {
    console.error('Profile check error:', err);
    openProfileGate(user, false);
  }
}

async function startAuthenticatedAppSession(user) {
  if (sessionActive) return;
  sessionActive = true;
  showOnlyGate('app');

  if (state.songs.length === 0) {
    state.songs = cloneData(DEFAULT_SONGS);
    state.setlist = [...DEFAULT_SETLIST_IDS];
    ensureCurrentSongSelected();
  }

  renderAll();

  // Live watch own profile for immediate Kick enforcement
  unsubscribers.push(
    subscribeMyUserProfile(user.uid, (prof) => {
      if (prof) {
        state.myProfile = prof;
        if (prof.kicked === true && !state.isAdmin) {
          clearCloudSubscriptions();
          applySingleLanguageToGates();
          showOnlyGate('kicked');
          return;
        }
        renderUserRoleUi();
      }
    })
  );

  if (state.isAdmin) {
    try {
      const seeded = await seedCloudSongsIfEmpty(DEFAULT_SONGS, DEFAULT_SETLIST_IDS, user.email);
      if (seeded) showToast(state.ui.lang === 'en' ? 'Synced default worship songs to cloud' : '已自动将默认敬拜歌库同步至云端');
    } catch (err) {
      console.warn('Seed check:', err);
    }
  }

  unsubscribers.push(
    subscribeSongs(
      ({ active, trashed }) => {
        state.songs = active.length > 0 ? active : cloneData(DEFAULT_SONGS);
        state.trashedSongs = trashed;
        ensureCurrentSongSelected();
        renderAll();
        if (!el.adminModal.hidden && state.adminActiveTab === 'trash') renderAdminModal();
      },
      (err) => {
        console.warn('Songs snapshot error:', err);
        showToast(state.ui.lang === 'en' ? 'Offline mode: showing cached songs' : '离线模式：已显示缓存曲目');
      }
    )
  );

  unsubscribers.push(
    subscribeSetlistConfig(
      (cfg) => {
        if (cfg) {
          state.setlist = cfg.songIds;
          state.setlistKeys = cfg.setlistKeys || {};
          state.setlistSortMode = cfg.sortMode === 'alpha' ? 'alpha' : 'custom';
        } else {
          state.setlist = [...DEFAULT_SETLIST_IDS];
          state.setlistKeys = {};
          state.setlistSortMode = 'custom';
        }
        ensureCurrentSongSelected();
        renderAll();
      },
      (err) => console.warn('Setlist snapshot error:', err)
    )
  );

  if (state.isAdmin) {
    unsubscribers.push(
      subscribeAllEditRequests((reqs) => {
        state.allEditRequests = reqs;
        renderUserRoleUi();
        if (!el.adminModal.hidden) renderAdminModal();
      })
    );
    unsubscribers.push(
      subscribeAllApprovedEditors((editors) => {
        state.allApprovedEditors = editors;
        if (!el.adminModal.hidden) renderAdminModal();
      })
    );
    unsubscribers.push(
      subscribeAllUsers((users) => {
        state.allUsers = users;
        if (!el.adminModal.hidden) renderAdminModal();
      })
    );
    unsubscribers.push(
      subscribeAllPdfDownloads((logs) => {
        state.allPdfDownloads = logs;
        if (!el.adminModal.hidden) renderAdminModal();
      })
    );
    await handlePendingGmailReview();
  } else {
    unsubscribers.push(
      subscribeMyEditorStatus(user.uid, (approved) => {
        const wasApproved = state.isApprovedEditor;
        state.isApprovedEditor = approved;
        if (!wasApproved && approved) {
          showToast(state.ui.lang === 'en' ? '🎉 Edit access approved by Admin!' : '🎉 管理员已批准您的编辑权限！');
        }
        renderUserRoleUi();
        renderSidebar();
        renderStage();
      })
    );
    unsubscribers.push(
      subscribeMyEditRequest(user.uid, (reqDoc) => {
        state.myEditRequest = reqDoc;
        renderUserRoleUi();
        if (!el.reqEditModal.hidden) renderRequestEditModal();
      })
    );
  }
}

function showSignedOutGate() {
  clearCloudSubscriptions();
  state.user = null;
  state.myProfile = null;
  state.isAdmin = false;
  state.isApprovedEditor = false;
  state.myEditRequest = null;
  state.allEditRequests = [];
  state.allApprovedEditors = [];
  state.allUsers = [];
  state.allPdfDownloads = [];
  state.trashedSongs = [];

  el.authError.hidden = true;
  showOnlyGate('auth');
}

// --- Rendering ---
function renderAll() {
  applyUiPreferences();
  renderUserRoleUi();
  renderSidebar();
  renderStage();
  renderNavigation();
}

function applyUiPreferences() {
  document.documentElement.style.setProperty('--sheet-font-size', `${state.ui.fontSize}px`);
  el.fontSizeLabel.textContent = String(state.ui.fontSize);

  const isDay = state.ui.themeMode === 'day';
  document.body.classList.toggle('day-mode', isDay);
  el.btnThemeMode.textContent = isDay ? tr('themeToNight') : tr('themeToDay');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute('content', isDay ? '#f8fafc' : '#0b0f17');

  document.body.classList.toggle('chord-cyan', state.ui.chordColor === 'cyan');
  document.body.classList.toggle('chord-yellow', state.ui.chordColor !== 'cyan');
  if (isDay) {
    el.btnChordColor.textContent = state.ui.chordColor === 'cyan' ? tr('chordBlueDay') : tr('chordAmberDay');
  } else {
    el.btnChordColor.textContent = state.ui.chordColor === 'cyan' ? tr('chordCyan') : tr('chordYellow');
  }

  document.body.classList.toggle('stage-focus', state.ui.stageFocus);
  document.body.classList.toggle('sidebar-collapsed', state.ui.sidebarCollapsedDesktop);
  el.btnExitFocus.hidden = !state.ui.stageFocus;

  // Stage tools state
  el.btnWakeLock.classList.toggle('tool-active', state.wakeLockEnabled);
  el.btnWakeLock.textContent = state.wakeLockEnabled ? tr('wakeOn') : tr('wakeOff');

  el.btnAutoScroll.classList.toggle('tool-active', state.autoScrollActive);
  el.btnAutoScroll.textContent = state.autoScrollActive ? tr('scrollStop') : tr('scrollStart');
  el.btnScrollSpeed.hidden = !state.autoScrollActive;
  el.btnScrollSpeed.textContent = `${state.autoScrollSpeed}x`;

  // Pure Single-Language UI Texts
  el.brandSub.textContent = tr('brandSub');
  el.tabSetlistLabel.textContent = tr('tabSetlist');
  el.tabLibraryLabel.textContent = tr('tabLibrary');
  el.songSearch.placeholder = tr('searchPlaceholder');
  el.btnSetlistSortMode.textContent = state.setlistSortMode === 'alpha' ? tr('setlistSortAlpha') : tr('setlistSortCustom');
  el.btnBundlePdf.textContent = tr('bundlePdfBtn');
  el.btnResetDefaults.textContent = tr('resetDefaults');
  el.btnLogout.textContent = tr('logoutBtn');
  el.adminManageLabel.textContent = tr('adminManageBtn');
  el.adminHeaderLabel.textContent = tr('adminHeaderBtn');
  el.btnDownloadPdf.textContent = tr('pdfBtn');
  el.btnLangToggle.textContent = tr('langSwitch');
  el.btnStageFocus.textContent = tr('focusBtn');
  el.btnExitFocus.textContent = tr('exitFocusBtn');
  el.btnTransposeDown.textContent = tr('transposeDown');
  el.btnTransposeUp.textContent = tr('transposeUp');
  el.btnTransposeReset.textContent = tr('transposeReset');
  el.btnBroadcastKey.textContent = tr('broadcastKeyBtn');
  el.labelCapo.textContent = tr('capoLabel');
  if (el.capoSelect.options[0]) el.capoSelect.options[0].textContent = tr('capoNone');
  el.btnPrevSong.textContent = tr('prevSong');
  el.btnNextSong.textContent = tr('nextSong');

  el.tabSetlist.classList.toggle('active', state.ui.activeTab === 'setlist');
  el.tabLibrary.classList.toggle('active', state.ui.activeTab === 'library');
  el.searchWrap.style.display = state.ui.activeTab === 'library' ? 'block' : 'none';
  el.setlistTools.style.display = state.ui.activeTab === 'setlist' ? 'flex' : 'none';
}

function renderUserRoleUi() {
  if (!state.user) return;
  const user = state.user;
  const prof = state.myProfile;

  const displayName = prof?.name || user.displayName || user.email || 'Member';
  const sectionShort = prof ? formatSectionLabel(prof.section, prof.otherSection, state.ui.lang) : '';
  el.userName.textContent = sectionShort ? `${displayName} · ${sectionShort}` : displayName;

  if (user.photoURL && /^https?:\/\//.test(user.photoURL)) {
    el.userAvatar.src = user.photoURL;
    el.userAvatar.hidden = false;
  } else {
    el.userAvatar.hidden = true;
  }

  const canEdit = canEditSongs();
  el.userRoleBadge.className = 'user-role-badge';

  if (state.isAdmin) {
    el.userRoleBadge.textContent = tr('roleAdmin');
    el.userRoleBadge.classList.add('role-admin');
  } else if (state.isApprovedEditor) {
    el.userRoleBadge.textContent = tr('roleEditor');
    el.userRoleBadge.classList.add('role-editor');
  } else if (state.myEditRequest?.status === 'pending') {
    el.userRoleBadge.textContent = tr('rolePending');
  } else {
    el.userRoleBadge.textContent = tr('roleViewer');
  }

  const pendingCount = state.allEditRequests.filter((r) => r.status === 'pending').length;
  el.btnOpenAdmin.hidden = !state.isAdmin;
  el.btnOpenAdminSidebar.hidden = !state.isAdmin;
  el.btnResetDefaults.hidden = !state.isAdmin;
  el.btnBroadcastKey.hidden = !canEdit;

  el.adminPendingBadge.textContent = String(pendingCount);
  el.adminPendingBadge.hidden = pendingCount === 0;
  el.adminPendingBadgeSidebar.textContent = String(pendingCount);
  el.adminPendingBadgeSidebar.hidden = pendingCount === 0;

  el.btnRequestEditSidebar.hidden = canEdit;
  if (!canEdit) {
    el.btnRequestEditSidebar.textContent =
      state.myEditRequest?.status === 'pending' ? tr('reqPendingBtn') : tr('reqEditBtn');
  }

  el.btnNewSong.textContent = canEdit ? tr('newSongEdit') : tr('newSongLocked');
  el.btnEditCurrent.textContent = canEdit ? tr('editBtn') : tr('editLockedBtn');
}

function renderSidebar() {
  const orderedSetlistSongs = getOrderedSetlistSongs();
  el.setlistCount.textContent = String(orderedSetlistSongs.length);
  el.libraryCount.textContent = String(state.songs.length);
  el.sidebarList.innerHTML = '';

  const setlistSet = new Set(state.setlist);

  if (state.ui.activeTab === 'setlist') {
    if (orderedSetlistSongs.length === 0) {
      el.sidebarList.innerHTML = `
        <div style="padding: 24px 12px; text-align: center; color: var(--text-secondary); font-size: 13px;">
          ${tr('emptySetlist')}
        </div>`;
      return;
    }

    orderedSetlistSongs.forEach((song, index) => {
      const item = createSongListItem(song, {
        isSetlistMode: true,
        index,
        total: orderedSetlistSongs.length,
        inSetlist: true
      });
      el.sidebarList.appendChild(item);
    });
  } else {
    const q = state.ui.searchQuery.trim().toLowerCase();
    const filtered = sortWorshipSongs(
      state.songs.filter((s) => {
        if (!q) return true;
        const disp = getDisplaySongTitle(s).toLowerCase();
        return (
          disp.includes(q) ||
          (s.title || '').toLowerCase().includes(q) ||
          (s.artist || '').toLowerCase().includes(q) ||
          (s.originalKey || '').toLowerCase().includes(q)
        );
      })
    );

    if (filtered.length === 0) {
      el.sidebarList.innerHTML = `
        <div style="padding: 24px 12px; text-align: center; color: var(--text-secondary); font-size: 13px;">
          ${tr('emptySearch')}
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

  const keys = getEffectiveSongKeys(song);
  const displayTitle = getDisplaySongTitle(song);
  const broadcastTag = keys.broadcastKey ? '📢' : '';

  const info = document.createElement('div');
  info.className = 'song-item-info';
  info.innerHTML = `
    <div class="song-item-title">${isSetlistMode ? `${index + 1}. ` : ''}${escapeHtml(displayTitle)}</div>
    <div class="song-item-sub">
      <span class="key-pill">${broadcastTag}${escapeHtml(keys.soundingKey)}</span>
      <span>${escapeHtml(song.artist || '')}</span>
    </div>
  `;

  div.addEventListener('click', () => {
    selectSong(song.id);
    if (window.innerWidth <= 900) closeSidebar();
  });

  const actions = document.createElement('div');
  actions.className = 'song-item-actions';

  if (canEditSongs()) {
    if (isSetlistMode) {
      if (state.setlistSortMode === 'custom') {
        const upBtn = makeMiniBtn('↑', 'Up', () => moveSetlistItem(index, -1));
        upBtn.disabled = index === 0;
        const downBtn = makeMiniBtn('↓', 'Down', () => moveSetlistItem(index, 1));
        downBtn.disabled = index === total - 1;
        actions.append(upBtn, downBtn);
      }
      const rmBtn = makeMiniBtn('✕', 'Remove', () => toggleSetlist(song.id), 'danger');
      actions.append(rmBtn);
    } else {
      const setBtn = makeMiniBtn(
        inSetlist ? tr('inSetlist') : tr('addSetlist'),
        inSetlist ? 'Remove from Setlist' : 'Add to Setlist',
        () => toggleSetlist(song.id),
        inSetlist ? 'in-setlist' : ''
      );
      const editBtn = makeMiniBtn('✎', 'Edit', () => openSongModal(song));
      const delBtn = makeMiniBtn('🗑', 'Move to Trash', () => deleteSong(song.id), 'danger');
      actions.append(setBtn, editBtn, delBtn);
    }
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
    el.songTitle.textContent = state.ui.lang === 'en' ? 'No Songs' : '暂无歌曲';
    el.songMeta.textContent = '';
    el.btnBpmFlash.hidden = true;
    el.chordSheet.innerHTML = '';
    el.sheetAttribution.hidden = true;
    el.keyButtons.innerHTML = '';
    el.keyStatusBadge.textContent = '';
    return;
  }

  const keys = getEffectiveSongKeys(song);
  const { origKey, broadcastKey, usingBroadcast, transposeSteps, soundingKey, capo, displayShift, playedKey } = keys;
  const isMinorSong = origKey.endsWith('m');
  const isEn = state.ui.lang === 'en';

  el.songTitle.textContent = getDisplaySongTitle(song);
  el.songMeta.textContent = [
    song.artist,
    `${isEn ? 'Orig Key' : '原调'} ${origKey}`,
    broadcastKey ? `${isEn ? 'Sunday Key' : '主日定调'} ${broadcastKey}` : '',
    song.tempo
  ].filter(Boolean).join(' · ');

  // Visual BPM Pill
  const bpmVal = parseSongBpm(song.tempo);
  el.btnBpmFlash.hidden = false;
  el.bpmText.textContent = `${bpmVal || 72} BPM`;

  // Render 12 key buttons (shows minor labels Cm..Bm if original key is minor!)
  el.keyButtons.innerHTML = '';
  const soundingBaseIdx = getKeyIndex(soundingKey);
  const origBaseIdx = getKeyIndex(origKey);

  KEY_BUTTONS.forEach((keyLabel) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'key-btn';
    btn.textContent = isMinorSong ? `${keyLabel}m` : keyLabel;
    const keyIdx = getKeyIndex(keyLabel);
    if (keyIdx === soundingBaseIdx) btn.classList.add('active');
    if (keyIdx === origBaseIdx) btn.classList.add('is-original');

    btn.addEventListener('click', () => {
      const pref = getSongPref(song.id);
      const diff = getSemitoneDiff(origKey, keyLabel);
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
  const shiftLabel = transposeSteps === 0 ? '' : ` (${transposeSteps > 0 ? '+' : ''}${transposeSteps})`;
  const bcastPrefix = usingBroadcast ? (isEn ? '📢 Sunday ' : '📢 主日定调 ') : '';
  if (capo > 0) {
    el.keyStatusBadge.textContent = isEn
      ? `${bcastPrefix}Key ${soundingKey}${shiftLabel} | Capo ${capo} → Play ${playedKey}`
      : `${bcastPrefix}音高: ${soundingKey}${shiftLabel} | Capo ${capo} → 弹 ${playedKey} 调`;
  } else if (transposeSteps !== 0) {
    el.keyStatusBadge.textContent = isEn
      ? `${bcastPrefix}${origKey} → ${soundingKey}${shiftLabel}`
      : `${bcastPrefix}原调 ${origKey} → 当前 ${soundingKey}${shiftLabel}`;
  } else {
    el.keyStatusBadge.textContent = isEn
      ? `${bcastPrefix}Original Key ${origKey}`
      : `${bcastPrefix}原调 ${origKey}（未转调）`;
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

  // Last-edited attribution footer
  if (song.updatedBy || song.updatedAt) {
    el.sheetAttribution.hidden = false;
    el.sheetAttribution.textContent = isEn
      ? `Last edited by ${song.updatedBy || 'Admin'} · ${formatDateTime(song.updatedAt)}`
      : `最后编辑：${song.updatedBy || '管理员'} · ${formatDateTime(song.updatedAt)}`;
  } else {
    el.sheetAttribution.hidden = true;
  }
}

function getActiveNavList() {
  const orderedSetlistIds = getOrderedSetlistSongs().map((s) => s.id);
  if (orderedSetlistIds.length > 0 && orderedSetlistIds.includes(state.ui.currentSongId)) {
    return { list: orderedSetlistIds, label: tr('navSetlist') };
  }
  if (orderedSetlistIds.length > 0 && state.ui.activeTab === 'setlist') {
    return { list: orderedSetlistIds, label: tr('navSetlist') };
  }
  return { list: sortWorshipSongs(state.songs).map((s) => s.id), label: tr('navLibrary') };
}

function renderNavigation() {
  const { list, label } = getActiveNavList();
  const idx = list.indexOf(state.ui.currentSongId);

  el.btnPrevSong.disabled = idx <= 0;
  el.btnNextSong.disabled = idx === -1 || idx >= list.length - 1;

  if (idx >= 0) {
    el.navStatus.textContent = `${idx + 1} / ${list.length} · ${label}`;
  } else {
    el.navStatus.textContent = `${list.length} · ${label}`;
  }
}

// Actions
function selectSong(songId) {
  stopAutoScroll();
  stopBpmFlash();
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

async function toggleSetlist(songId) {
  if (!requireEditPermission()) return;
  const nextSetlist = [...state.setlist];
  const nextKeys = { ...state.setlistKeys };
  const idx = nextSetlist.indexOf(songId);
  if (idx >= 0) {
    nextSetlist.splice(idx, 1);
    delete nextKeys[songId];
  } else {
    nextSetlist.push(songId);
  }
  try {
    await saveSetlistConfigToCloud(
      { songIds: nextSetlist, setlistKeys: nextKeys, sortMode: state.setlistSortMode },
      state.user.email
    );
    showToast(
      idx >= 0
        ? (state.ui.lang === 'en' ? 'Removed from weekly setlist' : '已从本周歌单移除（全团同步）')
        : (state.ui.lang === 'en' ? 'Added to weekly setlist' : '已加入本周歌单（全团同步）')
    );
  } catch (err) {
    console.error(err);
    showToast('更新本周歌单失败，请检查权限');
  }
}

async function moveSetlistItem(index, delta) {
  if (!requireEditPermission()) return;
  // Reorder actual valid song IDs in setlist
  const validIds = getOrderedSetlistSongs().map((s) => s.id);
  const target = index + delta;
  if (target < 0 || target >= validIds.length) return;
  const tmp = validIds[index];
  validIds[index] = validIds[target];
  validIds[target] = tmp;
  try {
    await saveSetlistConfigToCloud(
      { songIds: validIds, setlistKeys: state.setlistKeys, sortMode: 'custom' },
      state.user.email
    );
  } catch (err) {
    console.error(err);
    showToast('调整顺序失败');
  }
}

async function deleteSong(songId) {
  if (!requireEditPermission()) return;
  const song = state.songs.find((s) => s.id === songId);
  if (!song) return;
  const msg = state.ui.lang === 'en'
    ? `Move "${song.title}" to Trash? (Admin can restore it anytime)`
    : `确定将《${song.title}》移入回收站吗？（管理员可在后台随时恢复）`;
  if (!confirm(msg)) return;

  try {
    const editorLabel = state.myProfile?.name ? `${state.myProfile.name} (${state.user.email})` : state.user.email;
    await softDeleteSongInCloud(song, editorLabel);
    const nextSetlist = state.setlist.filter((id) => id !== songId);
    if (nextSetlist.length !== state.setlist.length) {
      const nextKeys = { ...state.setlistKeys };
      delete nextKeys[songId];
      await saveSetlistConfigToCloud(
        { songIds: nextSetlist, setlistKeys: nextKeys, sortMode: state.setlistSortMode },
        state.user.email
      );
    }
    showToast(state.ui.lang === 'en' ? `Moved "${song.title}" to Trash` : `已将《${song.title}》移入回收站`);
  } catch (err) {
    console.error(err);
    showToast('删除失败，请检查权限');
  }
}

function requireEditPermission() {
  if (canEditSongs()) return true;
  openRequestEditModal();
  return false;
}

// Modal: Add / Edit Song
function openSongModal(song = null) {
  if (!requireEditPermission()) return;
  el.songModal.hidden = false;
  el.inputYoutubeUrl.value = '';
  el.youtubeImportStatus.hidden = true;
  el.youtubeImportStatus.innerHTML = '';
  el.youtubeVerifyBox.hidden = true;
  state.youtubeVerifySession = null;

  if (song) {
    el.modalTitle.textContent = state.ui.lang === 'en' ? `Edit Song: ${song.title}` : `编辑歌曲：${song.title}`;
    el.editSongId.value = song.id;
    el.inputTitle.value = song.title;
    el.inputArtist.value = song.artist || '';
    el.inputKey.value = normalizeKey(song.originalKey);
    el.inputTempo.value = song.tempo || '';
    el.inputContent.value = song.content || '';
    el.smartImportPanel.classList.add('collapsed');
  } else {
    el.modalTitle.textContent = state.ui.lang === 'en' ? 'Add Song / YouTube Import' : '新增歌曲 / YouTube 智能导入';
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

// Modal: Single Song PDF & Full Weekly Setlist Bundle PDF
function openPdfModal() {
  const song = getCurrentSong();
  if (!song) return;
  const keys = getEffectiveSongKeys(song);
  const isEn = state.ui.lang === 'en';
  const displayTitle = getDisplaySongTitle(song);

  el.pdfModalTitle.textContent = tr('pdfModalTitle');
  el.pdfModalDesc.textContent = isEn
    ? `"${displayTitle}" — Single-page A4 with KAOG watermark:`
    : `《${displayTitle}》— 选择导出版本（单页 A4 靠左大字 · 底部含 KAOG 加影神召会水印）：`;
  el.pdfOptKeyTitle.textContent = tr('pdfWithKeyTitle');
  el.pdfOptKeySub.textContent = keys.capo > 0
    ? (isEn ? `Key ${keys.soundingKey} · Capo ${keys.capo} (Play ${keys.playedKey}) · 1 A4 Page` : `当前音高 ${keys.soundingKey} · Capo ${keys.capo} 弹 ${keys.playedKey} 调 · 单页 A4`)
    : (isEn ? `Key ${keys.soundingKey} (All chords & sections) · 1 A4 Page` : `当前调性 ${keys.soundingKey} 调（含全部和弦与段落）· 单页 A4`);
  el.pdfOptLyricsTitle.textContent = tr('pdfLyricsOnlyTitle');
  el.pdfOptLyricsSub.textContent = tr('pdfLyricsOnlySub');

  const setlistSongs = getOrderedSetlistSongs();
  el.pdfBundleSection.hidden = setlistSongs.length === 0;
  el.pdfBundleHint.textContent = tr('pdfBundleHint');
  el.btnPdfBundleKey.textContent = tr('pdfBundleWithKey');
  el.btnPdfBundleLyrics.textContent = tr('pdfBundleLyricsOnly');

  el.pdfModal.hidden = false;
}

function closePdfModal() {
  el.pdfModal.hidden = true;
}

async function triggerPdfDownload(includeChords) {
  const song = getCurrentSong();
  if (!song) return;
  try {
    const keys = getEffectiveSongKeys(song);
    const enrichedSong = { ...song, title: getDisplaySongTitle(song) };
    const info = await downloadSongAsPdf({
      song: enrichedSong,
      origKey: keys.origKey,
      soundingKey: keys.soundingKey,
      playedKey: keys.playedKey,
      capo: keys.capo,
      transposeSteps: keys.transposeSteps,
      displayShift: keys.displayShift,
      includeChords
    });
    closePdfModal();
    if (!info.cancelled) {
      showToast(
        info.sharedViaIos
          ? (state.ui.lang === 'en' ? `Shared PDF: ${info.filename}` : `已调起系统分享/保存 PDF：${info.filename}`)
          : (state.ui.lang === 'en' ? `Downloaded PDF: ${info.filename}` : `已下载单页 PDF：${info.filename}`)
      );
      const keyLabel = includeChords
        ? (keys.capo > 0 ? `${keys.soundingKey} (Capo ${keys.capo}→${keys.playedKey})` : `${keys.soundingKey} 调`)
        : '纯歌词版';
      logPdfDownloadToCloud({
        user: state.user,
        profile: state.myProfile,
        song: enrichedSong,
        includeChords,
        keyLabel
      }).catch((err) => console.warn('PDF log skipped:', err));
    }
  } catch (err) {
    console.error('PDF export failed:', err);
    showToast(state.ui.lang === 'en' ? 'PDF generation failed' : 'PDF 生成失败，请重试');
  }
}

async function triggerSetlistBundlePdf(includeChords) {
  const setlistSongs = getOrderedSetlistSongs();
  if (setlistSongs.length === 0) {
    showToast(state.ui.lang === 'en' ? 'Setlist is empty' : '本周歌单为空');
    return;
  }
  try {
    const configs = setlistSongs.map((s) => {
      const keys = getEffectiveSongKeys(s);
      return {
        song: { ...s, title: getDisplaySongTitle(s) },
        origKey: keys.origKey,
        soundingKey: keys.soundingKey,
        playedKey: keys.playedKey,
        capo: keys.capo,
        transposeSteps: keys.transposeSteps,
        displayShift: keys.displayShift
      };
    });
    const info = await downloadSetlistBundleAsPdf(configs, includeChords);
    closePdfModal();
    if (!info.cancelled) {
      showToast(
        state.ui.lang === 'en'
          ? `Exported ${info.pageCount}-page Setlist PDF: ${info.filename}`
          : `已打包导出本周歌单（共 ${info.pageCount} 页）：${info.filename}`
      );
      logPdfDownloadToCloud({
        user: state.user,
        profile: state.myProfile,
        song: { id: 'setlist-bundle', title: `本周歌单合集 (${info.pageCount}首)` },
        includeChords,
        keyLabel: includeChords ? '歌单含和弦' : '歌单纯歌词'
      }).catch(() => {});
    }
  } catch (err) {
    console.error('Bundle PDF failed:', err);
    showToast(state.ui.lang === 'en' ? 'Setlist PDF export failed' : '歌单打包 PDF 失败');
  }
}

// --- CSV / Excel Export Helper (with UTF-8 BOM for clean Chinese Excel opening!) ---
function exportRowsToCsv(filename, headers, rows) {
  const escapeCell = (val) => {
    const s = String(val ?? '').replace(/"/g, '""');
    return `"${s}"`;
  };
  const csvLines = [headers.map(escapeCell).join(',')];
  for (const row of rows) {
    csvLines.push(row.map(escapeCell).join(','));
  }
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// Modal: Request Edit Permission
function openRequestEditModal() {
  renderRequestEditModal();
  el.reqEditModal.hidden = false;
}

function closeRequestEditModal() {
  el.reqEditModal.hidden = true;
}

function renderRequestEditModal() {
  const req = state.myEditRequest;
  const user = state.user;
  if (!user) return;

  const displayName = state.myProfile?.name || user.displayName || user.email;
  const { approveUrl } = buildApprovalUrls(user.uid);
  const mailSubject = encodeURIComponent(`[KAOG中文部和弦谱] 申请编辑权限：${displayName}`);
  const mailBody = encodeURIComponent(
    `管理员您好，\n\n我是 ${displayName} (${user.email})，申请 KAOG中文部敬拜团和弦谱的编辑权限。\n\n请在 Gmail 中点击下方链接一键批准：\n${approveUrl}\n`
  );
  el.linkMailtoAdmin.href = `mailto:${ADMIN_EMAIL}?subject=${mailSubject}&body=${mailBody}`;

  if (req && req.status === 'pending') {
    el.reqStatusBox.innerHTML =
      `⏳ <strong>您的编辑权限申请正在审核中</strong>。<br/>` +
      `系统已向管理员 <code>${ADMIN_EMAIL}</code> 发送审批邮件，管理员在 Gmail 中点击确认后，您的页面将自动解锁编辑权限。`;
    el.reqEditForm.hidden = true;
    el.reqPendingActions.hidden = false;
  } else if (req && req.status === 'rejected') {
    el.reqStatusBox.innerHTML =
      `⚠️ 您之前的编辑申请暂未通过。如服事需要，可补充说明后重新提交申请。`;
    el.reqEditForm.hidden = false;
    el.reqPendingActions.hidden = true;
    el.inputReqReason.value = req.reason || '';
  } else {
    el.reqStatusBox.innerHTML =
      `您目前为 <strong>浏览成员</strong>（可自由看谱、转调、选 Capo 和下载单页 PDF）。<br/>` +
      `如需新增、编辑或删除教会歌曲，请提交申请，管理员 <code>${ADMIN_EMAIL}</code> 在 <strong>Gmail</strong> 中点确定后即可开启编辑。`;
    el.reqEditForm.hidden = false;
    el.reqPendingActions.hidden = true;
  }
}

// Modal: Admin Center (4 Tabs)
function openAdminModal(initialTab = null) {
  if (!state.isAdmin) return;
  if (initialTab) state.adminActiveTab = initialTab;
  renderAdminModal();
  el.adminModal.hidden = false;
}

function closeAdminModal() {
  el.adminModal.hidden = true;
}

function setAdminTab(tab) {
  state.adminActiveTab = tab;
  renderAdminModal();
}

function renderAdminModal() {
  const pending = state.allEditRequests.filter((r) => r.status === 'pending');
  el.adminTabPendingCount.textContent = String(pending.length);
  el.adminTabUsersCount.textContent = String(state.allUsers.length);
  el.adminTabPdfsCount.textContent = String(state.allPdfDownloads.length);
  el.adminTabTrashCount.textContent = String(state.trashedSongs.length);

  el.adminTabApprovals.classList.toggle('active', state.adminActiveTab === 'approvals');
  el.adminTabUsers.classList.toggle('active', state.adminActiveTab === 'users');
  el.adminTabPdfs.classList.toggle('active', state.adminActiveTab === 'pdfs');
  el.adminTabTrash.classList.toggle('active', state.adminActiveTab === 'trash');

  el.adminPanelApprovals.hidden = state.adminActiveTab !== 'approvals';
  el.adminPanelUsers.hidden = state.adminActiveTab !== 'users';
  el.adminPanelPdfs.hidden = state.adminActiveTab !== 'pdfs';
  el.adminPanelTrash.hidden = state.adminActiveTab !== 'trash';

  if (state.adminActiveTab === 'approvals') renderAdminApprovalsTab(pending);
  else if (state.adminActiveTab === 'users') renderAdminUsersTab();
  else if (state.adminActiveTab === 'pdfs') renderAdminPdfsTab();
  else if (state.adminActiveTab === 'trash') renderAdminTrashTab();
}

function renderAdminApprovalsTab(pending) {
  el.adminPendingList.innerHTML = '';
  if (pending.length === 0) {
    el.adminPendingList.innerHTML = `<div style="font-size:13px;color:var(--text-secondary);padding:8px 2px;">暂无待审批的编辑申请。</div>`;
  } else {
    for (const req of pending) {
      const card = document.createElement('div');
      card.className = 'admin-item';
      card.innerHTML = `
        <div class="admin-item-info">
          <div class="admin-item-name">${escapeHtml(req.displayName || '未命名用户')}</div>
          <div class="admin-item-sub">${escapeHtml(req.email)}</div>
          ${req.reason ? `<div class="admin-item-reason">备注：${escapeHtml(req.reason)}</div>` : ''}
        </div>
        <div class="admin-item-actions"></div>
      `;
      const actions = card.querySelector('.admin-item-actions');

      const btnOk = document.createElement('button');
      btnOk.type = 'button';
      btnOk.className = 'btn btn-primary';
      btnOk.textContent = '✅ 批准';
      btnOk.addEventListener('click', async () => {
        btnOk.disabled = true;
        try {
          await adminApproveEditor(req);
          showToast(`已批准 ${req.displayName || req.email} 的编辑权限`);
        } catch (err) {
          console.error(err);
          showToast('批准失败，请重试');
          btnOk.disabled = false;
        }
      });

      const btnNo = document.createElement('button');
      btnNo.type = 'button';
      btnNo.className = 'btn btn-danger';
      btnNo.textContent = '拒绝';
      btnNo.addEventListener('click', async () => {
        btnNo.disabled = true;
        try {
          await adminRejectRequest(req.uid);
          showToast(`已拒绝 ${req.displayName || req.email} 的申请`);
        } catch (err) {
          console.error(err);
          showToast('操作失败，请重试');
          btnNo.disabled = false;
        }
      });

      actions.append(btnOk, btnNo);
      el.adminPendingList.appendChild(card);
    }
  }

  const editors = state.allApprovedEditors.filter((e) => e.approved);
  el.adminEditorsList.innerHTML = '';
  if (editors.length === 0) {
    el.adminEditorsList.innerHTML = `<div style="font-size:13px;color:var(--text-secondary);padding:8px 2px;">目前仅管理员本人（${ADMIN_EMAIL}）拥有编辑权限。</div>`;
  } else {
    for (const ed of editors) {
      const card = document.createElement('div');
      card.className = 'admin-item';
      card.innerHTML = `
        <div class="admin-item-info">
          <div class="admin-item-name">${escapeHtml(ed.displayName || ed.email)}</div>
          <div class="admin-item-sub">${escapeHtml(ed.email)}</div>
        </div>
        <div class="admin-item-actions"></div>
      `;
      const actions = card.querySelector('.admin-item-actions');
      const btnRevoke = document.createElement('button');
      btnRevoke.type = 'button';
      btnRevoke.className = 'btn btn-danger';
      btnRevoke.textContent = '撤销权限';
      btnRevoke.addEventListener('click', async () => {
        if (!confirm(`确定要撤销 ${ed.displayName || ed.email} 的编辑权限吗？`)) return;
        try {
          await adminRevokeEditor(ed.uid);
          showToast(`已撤销 ${ed.email} 的编辑权限`);
        } catch (err) {
          console.error(err);
          showToast('撤销失败，请重试');
        }
      });
      actions.append(btnRevoke);
      el.adminEditorsList.appendChild(card);
    }
  }
}

function renderAdminUsersTab() {
  const q = state.adminUserSearch.trim().toLowerCase();
  const totalUsers = state.allUsers.length;
  const kickedCount = state.allUsers.filter((u) => u.kicked).length;
  const totalVisits = state.allUsers.reduce((acc, u) => acc + (Number(u.visitCount) || 1), 0);

  const filtered = state.allUsers.filter((u) => {
    if (!q) return true;
    const secLabel = formatSectionLabel(u.section, u.otherSection, 'zh').toLowerCase();
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.displayName || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      secLabel.includes(q) ||
      (u.section || '').toLowerCase().includes(q) ||
      (u.otherSection || '').toLowerCase().includes(q)
    );
  });

  el.adminUsersSummary.textContent =
    `共 ${totalUsers} 位不重复成员（已停用 ${kickedCount} 位）· 累计到访 ${totalVisits} 次` +
    (q ? ` · 搜索匹配 ${filtered.length} 位` : '');

  el.adminUsersList.innerHTML = '';
  if (filtered.length === 0) {
    el.adminUsersList.innerHTML = `<div style="font-size:13px;color:var(--text-secondary);padding:12px 2px;">未找到匹配的成员记录。</div>`;
    return;
  }

  for (const u of filtered) {
    const isSelfAdmin = (u.email || '').toLowerCase() === ADMIN_EMAIL;
    const secLabel = formatSectionLabel(u.section, u.otherSection, 'zh');
    const card = document.createElement('div');
    card.className = 'admin-item';
    card.innerHTML = `
      <div class="admin-item-info">
        <div class="admin-item-name">
          ${escapeHtml(u.name || u.displayName || '未命名')}
          <span class="section-tag">${escapeHtml(secLabel)}</span>
          ${isSelfAdmin ? '<span class="section-tag" style="color:var(--chord-color);">👑 管理员</span>' : ''}
          ${u.kicked ? '<span class="status-kicked-tag">已踢出 (Kicked)</span>' : ''}
        </div>
        <div class="admin-item-sub">${escapeHtml(u.email || '')}</div>
        <div class="visit-meta">
          <span>📊 到访 <strong>${Number(u.visitCount) || 1}</strong> 次</span>
          <span>🕒 最近登录：${escapeHtml(formatDateTime(u.lastLoginAt))}</span>
        </div>
      </div>
      <div class="admin-item-actions"></div>
    `;

    const actions = card.querySelector('.admin-item-actions');
    if (!isSelfAdmin) {
      if (u.kicked) {
        const btnRestore = document.createElement('button');
        btnRestore.type = 'button';
        btnRestore.className = 'btn btn-primary';
        btnRestore.textContent = '♻️ 恢复账号';
        btnRestore.addEventListener('click', async () => {
          btnRestore.disabled = true;
          try {
            await adminRestoreUser(u.uid);
            showToast(`已恢复 ${u.name || u.email} 的访问权限`);
          } catch (err) {
            console.error(err);
            showToast('恢复失败，请重试');
            btnRestore.disabled = false;
          }
        });
        actions.append(btnRestore);
      } else {
        const btnKick = document.createElement('button');
        btnKick.type = 'button';
        btnKick.className = 'btn btn-danger';
        btnKick.textContent = '🚫 踢出 (Kick)';
        btnKick.addEventListener('click', async () => {
          if (!confirm(`确定要踢出账号「${u.name || u.email}」吗？踢出后对方将立即无法进入歌库，且编辑权限会被移除。`)) return;
          btnKick.disabled = true;
          try {
            await adminKickUser(u.uid);
            showToast(`已踢出 ${u.name || u.email}`);
          } catch (err) {
            console.error(err);
            showToast('操作失败，请重试');
            btnKick.disabled = false;
          }
        });
        actions.append(btnKick);
      }
    }
    el.adminUsersList.appendChild(card);
  }
}

function renderAdminPdfsTab() {
  const q = state.adminPdfSearch.trim().toLowerCase();
  const filtered = state.allPdfDownloads.filter((item) => {
    if (!q) return true;
    return (
      (item.userName || '').toLowerCase().includes(q) ||
      (item.email || '').toLowerCase().includes(q) ||
      (item.section || '').toLowerCase().includes(q) ||
      (item.songTitle || '').toLowerCase().includes(q)
    );
  });

  el.adminPdfsSummary.textContent =
    `最近 ${state.allPdfDownloads.length} 条 PDF 下载记录（上限显示最新 100 条）` +
    (q ? ` · 当前筛选 ${filtered.length} 条` : '');

  el.adminPdfsList.innerHTML = '';
  if (filtered.length === 0) {
    el.adminPdfsList.innerHTML = `<div style="font-size:13px;color:var(--text-secondary);padding:12px 2px;">暂无匹配的 PDF 下载记录。</div>`;
    return;
  }

  for (const log of filtered) {
    const modeLabel = log.mode === 'lyrics-only' ? '🎤 纯歌词版' : `🎸 含和弦 · ${log.keyLabel || ''}`;
    const card = document.createElement('div');
    card.className = 'admin-item';
    card.innerHTML = `
      <div class="admin-item-info">
        <div class="admin-item-name">
          《${escapeHtml(log.songTitle || '未命名')}》
          <span class="pdf-mode-pill">${escapeHtml(modeLabel)}</span>
        </div>
        <div class="admin-item-sub">
          👤 <strong>${escapeHtml(log.userName || '')}</strong>
          <span class="section-tag">${escapeHtml(log.section || '')}</span>
          · ${escapeHtml(log.email || '')}
        </div>
        <div class="visit-meta">
          <span>🕒 下载时间：${escapeHtml(formatDateTime(log.downloadedAt))}</span>
        </div>
      </div>
    `;
    el.adminPdfsList.appendChild(card);
  }
}

function renderAdminTrashTab() {
  el.adminTrashList.innerHTML = '';
  if (state.trashedSongs.length === 0) {
    el.adminTrashList.innerHTML = `<div style="font-size:13px;color:var(--text-secondary);padding:12px 2px;">回收站为空，没有已删除的歌曲。</div>`;
    return;
  }

  for (const song of state.trashedSongs) {
    const card = document.createElement('div');
    card.className = 'admin-item';
    card.innerHTML = `
      <div class="admin-item-info">
        <div class="admin-item-name">《${escapeHtml(song.title)}》 <span class="key-pill">${escapeHtml(song.originalKey)}</span></div>
        <div class="admin-item-sub">${escapeHtml(song.artist || '')}</div>
        <div class="visit-meta">
          <span>🗑 删除人：${escapeHtml(song.deletedBy || '未知')}</span>
          <span>🕒 时间：${escapeHtml(formatDateTime(song.deletedAt))}</span>
        </div>
      </div>
      <div class="admin-item-actions"></div>
    `;
    const actions = card.querySelector('.admin-item-actions');

    const btnRestore = document.createElement('button');
    btnRestore.type = 'button';
    btnRestore.className = 'btn btn-primary';
    btnRestore.textContent = '♻️ 恢复';
    btnRestore.addEventListener('click', async () => {
      btnRestore.disabled = true;
      try {
        await adminRestoreSongFromTrash(song.id, state.user.email);
        showToast(`已从回收站恢复《${song.title}》`);
      } catch (err) {
        console.error(err);
        showToast('恢复失败');
        btnRestore.disabled = false;
      }
    });

    const btnPerm = document.createElement('button');
    btnPerm.type = 'button';
    btnPerm.className = 'btn btn-danger';
    btnPerm.textContent = '彻底删除';
    btnPerm.addEventListener('click', async () => {
      if (!confirm(`确定要彻底永久删除《${song.title}》吗？此操作无法撤销！`)) return;
      btnPerm.disabled = true;
      try {
        await adminPermanentlyDeleteSong(song.id);
        showToast(`已永久删除《${song.title}》`);
      } catch (err) {
        console.error(err);
        showToast('永久删除失败');
        btnPerm.disabled = false;
      }
    });

    actions.append(btnRestore, btnPerm);
    el.adminTrashList.appendChild(card);
  }
}

// Consume saved Gmail deep-link review params (survives OAuth redirect!)
async function handlePendingGmailReview() {
  let saved = null;
  try {
    const raw = sessionStorage.getItem(REVIEW_SESSION_KEY);
    if (raw) {
      saved = JSON.parse(raw);
      sessionStorage.removeItem(REVIEW_SESSION_KEY);
    }
  } catch {}
  if (!saved || !saved.review) return;

  if (saved.review === 'panel') {
    openAdminModal('approvals');
    return;
  }

  if ((saved.review === 'approve' || saved.review === 'reject') && saved.uid) {
    el.gmailReviewModal.hidden = false;
    el.gmailReviewBody.textContent = '正在加载申请详情...';
    el.gmailReviewActions.hidden = true;

    try {
      const reqDoc = await fetchEditRequestByUid(saved.uid);
      if (!reqDoc) {
        el.gmailReviewBody.textContent = '未找到该条申请记录（可能已被删除或链接已过期）。';
        return;
      }
      state.pendingReviewTarget = reqDoc;
      const statusText =
        reqDoc.status === 'approved' ? '✅ 已批准' :
        reqDoc.status === 'rejected' ? '❌ 已拒绝' : '⏳ 待审批';

      el.gmailReviewBody.innerHTML = `
        <div><strong>申请人：</strong>${escapeHtml(reqDoc.displayName || '未命名')}</div>
        <div><strong>Google 邮箱：</strong>${escapeHtml(reqDoc.email)}</div>
        <div><strong>服事说明：</strong>${escapeHtml(reqDoc.reason || '无')}</div>
        <div><strong>当前状态：</strong>${statusText}</div>
        <div style="margin-top:8px;font-size:12px;color:var(--text-secondary);">
          您是通过 Gmail 审批链接打开的，请点击下方按钮确认操作：
        </div>
      `;
      el.gmailReviewActions.hidden = false;
    } catch (err) {
      console.error(err);
      el.gmailReviewBody.textContent = '读取申请记录失败，请打开「后台」查看。';
    }
  }
}

function closeGmailReviewModal() {
  el.gmailReviewModal.hidden = true;
  state.pendingReviewTarget = null;
}

// --- Event Listeners ---
function bindEvents() {
  // Google Sign-In
  el.btnGoogleLogin.addEventListener('click', async () => {
    el.btnGoogleLogin.disabled = true;
    el.authError.hidden = true;
    try {
      await loginWithGoogle();
    } catch (err) {
      console.error('Google Sign-In error:', err);
      let friendly = 'Google 登录失败，请重试 / Google Sign-In failed.';
      if (err?.code === 'auth/popup-closed-by-user') {
        friendly = '登录窗口已关闭，请重新点击 / Sign-in window closed.';
      } else if (err?.code === 'auth/unauthorized-domain') {
        friendly = '请使用官方链接 https://kaog-cn-worship.web.app 访问。';
      } else if (err?.message) {
        friendly = `登录失败：${err.message}`;
      }
      el.authError.textContent = friendly;
      el.authError.hidden = false;
    } finally {
      el.btnGoogleLogin.disabled = false;
    }
  });

  // Post-Login Language Choice Buttons
  async function selectInitialLanguage(lang) {
    state.ui.lang = lang;
    safeSetStorage(STORAGE_KEYS.LANG_CHOSEN, '1');
    saveUiPrefs();
    applySingleLanguageToGates();
    if (state.user) {
      await continuePostLanguageSignIn(state.user);
    }
  }
  el.btnChooseZh.addEventListener('click', () => selectInitialLanguage('zh'));
  el.btnChooseEn.addEventListener('click', () => selectInitialLanguage('en'));

  // Header Single-Language Switcher
  el.btnLangToggle.addEventListener('click', () => {
    state.ui.lang = state.ui.lang === 'en' ? 'zh' : 'en';
    safeSetStorage(STORAGE_KEYS.LANG_CHOSEN, '1');
    saveUiPrefs();
    applySingleLanguageToGates();
    renderAll();
    showToast(state.ui.lang === 'en' ? 'Switched to English' : '已切换为简体中文');
  });

  // Profile Onboarding / Self-Edit Form
  document.querySelectorAll('input[name="profileSection"]').forEach((radio) => {
    radio.addEventListener('change', (e) => {
      const isOthers = e.target.value === 'Others';
      el.otherSectionWrap.hidden = !isOthers;
      el.inputOtherSection.required = isOthers;
      if (isOthers) el.inputOtherSection.focus();
    });
  });

  el.profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.user) return;
    el.profileError.hidden = true;
    const isEn = state.ui.lang === 'en';

    const name = el.inputProfileName.value.trim();
    const selectedRadio = document.querySelector('input[name="profileSection"]:checked');
    const section = selectedRadio ? selectedRadio.value : '';
    const otherSection = el.inputOtherSection.value.trim();

    if (!name) {
      el.profileError.textContent = isEn ? 'Please enter your name.' : '请填写您的名字。';
      el.profileError.hidden = false;
      return;
    }
    if (!section) {
      el.profileError.textContent = isEn ? 'Please select your section.' : '请选择您的部门。';
      el.profileError.hidden = false;
      return;
    }
    if (section === 'Others' && !otherSection) {
      el.profileError.textContent = isEn ? 'Please specify where you are from.' : '选择「其他」时请填写您来自哪一个教会或部门。';
      el.profileError.hidden = false;
      el.inputOtherSection.focus();
      return;
    }

    el.btnSaveProfile.disabled = true;
    el.btnSaveProfile.textContent = isEn ? 'Saving...' : '正在保存...';
    try {
      if (state.editingOwnProfile && state.myProfile) {
        state.myProfile = await updateMyUserProfile(state.user, state.myProfile, { name, section, otherSection });
        state.editingOwnProfile = false;
        showOnlyGate('app');
        renderUserRoleUi();
        showToast(isEn ? 'Profile updated!' : '个人资料已更新！');
      } else {
        const profile = await createUserProfile(state.user, { name, section, otherSection });
        state.myProfile = profile;
        await startAuthenticatedAppSession(state.user);
        showToast(isEn ? `Welcome, ${name}!` : `欢迎 ${name}！资料已保存`);
      }
    } catch (err) {
      console.error('Save profile error:', err);
      el.profileError.textContent = isEn ? 'Failed to save profile. Please retry.' : '保存失败，请检查网络后重试。';
      el.profileError.hidden = false;
    } finally {
      el.btnSaveProfile.disabled = false;
      applySingleLanguageToGates();
    }
  });

  el.btnProfileCancel.addEventListener('click', () => {
    state.editingOwnProfile = false;
    showOnlyGate('app');
  });
  el.btnProfileLogout.addEventListener('click', () => logoutUser());
  el.btnKickedLogout.addEventListener('click', () => logoutUser());

  el.btnEditProfile.addEventListener('click', () => {
    if (!state.user) return;
    openProfileGate(state.user, true);
  });

  el.btnLogout.addEventListener('click', async () => {
    const msg = state.ui.lang === 'en' ? 'Sign out of your Google account?' : '确定退出当前 Google 账号吗？';
    if (!confirm(msg)) return;
    await logoutUser();
    showToast(state.ui.lang === 'en' ? 'Signed out' : '已退出登录');
  });

  // Sidebar & Tabs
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

  // Setlist Sort Mode Toggle (Custom Worship Flow vs Auto Chinese/Pinyin/EN)
  el.btnSetlistSortMode.addEventListener('click', async () => {
    const nextMode = state.setlistSortMode === 'alpha' ? 'custom' : 'alpha';
    state.setlistSortMode = nextMode;
    applyUiPreferences();
    renderSidebar();
    renderNavigation();
    if (canEditSongs()) {
      try {
        await saveSetlistConfigToCloud(
          { songIds: state.setlist, setlistKeys: state.setlistKeys, sortMode: nextMode },
          state.user.email
        );
      } catch {}
    }
    showToast(
      nextMode === 'alpha'
        ? (state.ui.lang === 'en' ? 'Setlist: Auto Sort' : '本周歌单：已切换为字数拼音排序')
        : (state.ui.lang === 'en' ? 'Setlist: Custom Worship Flow Order' : '本周歌单：已切换为崇拜流程顺序（可上下调整）')
    );
  });

  el.btnBundlePdf.addEventListener('click', () => {
    openPdfModal();
  });

  // Broadcast Weekly Sunday Key for Current Song
  el.btnBroadcastKey.addEventListener('click', async () => {
    if (!requireEditPermission()) return;
    const song = getCurrentSong();
    if (!song) return;
    const keys = getEffectiveSongKeys(song);
    const nextKeys = { ...state.setlistKeys, [song.id]: keys.soundingKey };
    const nextSetlist = state.setlist.includes(song.id) ? state.setlist : [...state.setlist, song.id];
    try {
      await saveSetlistConfigToCloud(
        { songIds: nextSetlist, setlistKeys: nextKeys, sortMode: state.setlistSortMode },
        state.user.email
      );
      // Clear local override so this user also sees broadcast sync badge
      getSongPref(song.id).transpose = null;
      saveSongPrefs();
      showToast(
        state.ui.lang === 'en'
          ? `📢 Broadcast Sunday Key: ${keys.soundingKey} for "${song.title}"`
          : `📢 已广播本周主日定调：《${getDisplaySongTitle(song)}》→ ${keys.soundingKey} 调！`
      );
    } catch (err) {
      console.error(err);
      showToast('设置主日定调失败');
    }
  });

  // Stage Tools: Wake Lock, Auto-Scroll, Silent Visual BPM
  el.btnWakeLock.addEventListener('click', () => {
    if (state.wakeLockEnabled) releaseWakeLock();
    else acquireWakeLock();
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.wakeLockEnabled && !state.wakeLockSentinel) {
      acquireWakeLock();
    }
  });

  el.btnAutoScroll.addEventListener('click', () => {
    if (state.autoScrollActive) stopAutoScroll();
    else startAutoScroll();
  });

  el.btnScrollSpeed.addEventListener('click', () => {
    state.autoScrollSpeed = (state.autoScrollSpeed % 4) + 1;
    applyUiPreferences();
  });

  el.btnBpmFlash.addEventListener('click', toggleBpmFlash);

  // Add/Edit Song + YouTube Smart Importer
  el.btnNewSong.addEventListener('click', () => openSongModal(null));
  el.btnEditCurrent.addEventListener('click', () => {
    const song = getCurrentSong();
    if (song) openSongModal(song);
  });

  function applyYoutubeCandidateToForm(chosen, chordSearchUrl) {
    if (!chosen) return;
    el.inputTitle.value = chosen.title || '';
    el.inputArtist.value = chosen.artist || '';
    el.inputKey.value = chosen.originalKey || 'G';
    el.inputTempo.value = chosen.tempo || '';
    el.inputContent.value = chosen.content || '';
    const searchLinkHtml = `<a href="${escapeHtml(chordSearchUrl)}" target="_blank" rel="noopener noreferrer">🔍 查看网上原版歌词与和弦</a>`;
    el.youtubeImportStatus.innerHTML =
      `✅ 已自动识别并导入 <strong>《${escapeHtml(chosen.title)}》</strong>（${escapeHtml(chosen.artist || '未知歌手')} · 原调 ${escapeHtml(chosen.originalKey)} · ${escapeHtml(chosen.badge)}），保存后 12 个调均可一键转调！ ${searchLinkHtml}`;
  }

  function renderYoutubeVersionSwitcher() {
    const sess = state.youtubeVerifySession;
    if (!sess || !sess.candidates || sess.candidates.length <= 1) {
      el.youtubeVerifyBox.hidden = true;
      return;
    }
    el.youtubeVerifyBox.hidden = false;
    el.ytVerifyTitle.textContent = `已自动导入第 1 个最佳匹配版本，如需切换其他版本（共 ${sess.candidates.length} 个）可直接点击：`;

    el.ytVerifyTabs.innerHTML = '';
    sess.candidates.forEach((cand, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `yt-cand-btn${idx === sess.selectedIndex ? ' active' : ''}`;
      b.textContent = `${idx + 1}. ${cand.id === 'curated-exact' ? '🎸 精准和弦版' : cand.title}${cand.artist ? ' · ' + cand.artist : ''}`;
      b.addEventListener('click', () => {
        sess.selectedIndex = idx;
        applyYoutubeCandidateToForm(cand, sess.chordSearchUrl);
        renderYoutubeVersionSwitcher();
        showToast(`已切换为版本 ${idx + 1}：${cand.title}`);
      });
      el.ytVerifyTabs.appendChild(b);
    });
  }

  el.btnYoutubeImport.addEventListener('click', async () => {
    const url = el.inputYoutubeUrl.value.trim();
    if (!url) {
      showToast('请先粘贴 YouTube 歌曲链接');
      el.inputYoutubeUrl.focus();
      return;
    }
    el.btnYoutubeImport.disabled = true;
    el.btnYoutubeImport.textContent = '正在识曲并联网导入...';
    el.youtubeImportStatus.hidden = false;
    el.youtubeVerifyBox.hidden = true;
    state.youtubeVerifySession = null;
    el.youtubeImportStatus.textContent = '⏳ 正在识别 YouTube 歌名、上网查找准确歌词与英文歌名并配好和弦...';

    try {
      const preferredKey = el.inputKey.value || 'G';
      const result = await lookupYouTubeSongWithVerification(url, preferredKey);

      if (result.found && result.primary) {
        state.youtubeVerifySession = {
          chordSearchUrl: result.chordSearchUrl,
          candidates: result.candidates,
          selectedIndex: 0
        };
        applyYoutubeCandidateToForm(result.primary, result.chordSearchUrl);
        renderYoutubeVersionSwitcher();
        showToast(`已自动识别并导入《${result.primary.title}》！`);
      } else {
        const p = result.primary;
        if (p.title) el.inputTitle.value = p.title;
        if (p.artist) el.inputArtist.value = p.artist;
        if (p.originalKey) el.inputKey.value = p.originalKey;
        if (p.content && !el.inputContent.value.trim()) {
          el.inputContent.value = p.content;
        }
        const searchLinkHtml = `<a href="${escapeHtml(result.chordSearchUrl)}" target="_blank" rel="noopener noreferrer">🔍 查看网上歌词与和弦谱</a>`;
        el.youtubeImportStatus.innerHTML =
          `ℹ️ 网上公共歌词库暂未找到 <strong>《${escapeHtml(p.title)}》</strong>，已为您自动填入歌名、歌手与模板；可点 ${searchLinkHtml} 复制粘贴到下方智能转换！`;
        showToast(`已自动识别歌名《${p.title}》`);
      }
    } catch (err) {
      el.youtubeImportStatus.textContent = `⚠️ ${err?.message || '识别失败，请检查 YouTube 链接是否正确'}`;
      showToast(err?.message || 'YouTube 识别失败');
    } finally {
      el.btnYoutubeImport.disabled = false;
      el.btnYoutubeImport.textContent = '✨ 自动识别并导入';
    }
  });

  // Admin Center Controls, Test Email & CSV Exports
  el.btnRequestEditSidebar.addEventListener('click', openRequestEditModal);
  el.btnOpenAdmin.addEventListener('click', () => openAdminModal());
  el.btnOpenAdminSidebar.addEventListener('click', () => openAdminModal());
  el.btnCloseAdminModal.addEventListener('click', closeAdminModal);
  el.adminModal.addEventListener('click', (e) => {
    if (e.target === el.adminModal) closeAdminModal();
  });

  el.adminTabApprovals.addEventListener('click', () => setAdminTab('approvals'));
  el.adminTabUsers.addEventListener('click', () => setAdminTab('users'));
  el.adminTabPdfs.addEventListener('click', () => setAdminTab('pdfs'));
  el.adminTabTrash.addEventListener('click', () => setAdminTab('trash'));

  el.btnAdminTestEmail.addEventListener('click', async () => {
    el.btnAdminTestEmail.disabled = true;
    try {
      const ok = await sendAdminTestNotificationEmail();
      showToast(ok ? `已发送测试邮件至 ${ADMIN_EMAIL}，请在收件箱/垃圾箱点击 Activate 激活！` : '测试发信失败，请检查网络');
    } catch {
      showToast('测试发信失败');
    } finally {
      el.btnAdminTestEmail.disabled = false;
    }
  });

  el.adminUserSearch.addEventListener('input', (e) => {
    state.adminUserSearch = e.target.value;
    renderAdminUsersTab();
  });

  el.adminPdfSearch.addEventListener('input', (e) => {
    state.adminPdfSearch = e.target.value;
    renderAdminPdfsTab();
  });

  el.btnExportUsersCsv.addEventListener('click', () => {
    const rows = state.allUsers.map((u) => [
      u.name || u.displayName || '',
      u.email || '',
      formatSectionLabel(u.section, u.otherSection, 'zh'),
      Number(u.visitCount) || 1,
      formatDateTime(u.firstLoginAt),
      formatDateTime(u.lastLoginAt),
      u.kicked ? '已踢出' : '正常'
    ]);
    exportRowsToCsv(
      `KAOG成员列表-${new Date().toISOString().slice(0, 10)}.csv`,
      ['名字', 'Google邮箱', '部门', '到访次数', '首次登录', '最近登录', '状态'],
      rows
    );
    showToast('已导出成员列表 Excel (CSV)！');
  });

  el.btnExportPdfsCsv.addEventListener('click', () => {
    const rows = state.allPdfDownloads.map((log) => [
      formatDateTime(log.downloadedAt),
      log.userName || '',
      log.section || '',
      log.email || '',
      log.songTitle || '',
      log.mode === 'lyrics-only' ? '纯歌词版' : '含和弦版',
      log.keyLabel || ''
    ]);
    exportRowsToCsv(
      `KAOG-PDF下载记录-${new Date().toISOString().slice(0, 10)}.csv`,
      ['下载时间', '下载者名字', '部门', 'Google邮箱', '歌名', '版本', '调性'],
      rows
    );
    showToast('已导出 PDF 下载记录 Excel (CSV)！');
  });

  // Request edit modal events
  el.btnCloseReqModal.addEventListener('click', closeRequestEditModal);
  el.btnCancelReqModal.addEventListener('click', closeRequestEditModal);
  el.reqEditModal.addEventListener('click', (e) => {
    if (e.target === el.reqEditModal) closeRequestEditModal();
  });

  el.reqEditForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.user) return;
    el.btnSubmitReq.disabled = true;
    el.btnSubmitReq.textContent = '正在提交并发送邮件...';
    try {
      const reason = el.inputReqReason.value.trim();
      const userWithName = {
        ...state.user,
        displayName: state.myProfile?.name || state.user.displayName || state.user.email
      };
      const res = await submitEditPermissionRequest(userWithName, reason, state.myEditRequest);
      renderRequestEditModal();
      showToast(
        res.emailSent
          ? '申请已提交！审批邮件已发送至管理员 Gmail'
          : '申请已记录！请点击下方按钮发送邮件提醒管理员'
      );
    } catch (err) {
      console.error(err);
      showToast('提交申请失败，请稍后重试');
    } finally {
      el.btnSubmitReq.disabled = false;
      el.btnSubmitReq.textContent = '📧 提交申请并通知管理员 Gmail';
    }
  });

  // Gmail quick review modal actions
  el.btnCloseGmailReview.addEventListener('click', closeGmailReviewModal);
  el.gmailReviewModal.addEventListener('click', (e) => {
    if (e.target === el.gmailReviewModal) closeGmailReviewModal();
  });
  el.btnGmailApprove.addEventListener('click', async () => {
    if (!state.pendingReviewTarget) return;
    el.btnGmailApprove.disabled = true;
    try {
      await adminApproveEditor(state.pendingReviewTarget);
      showToast(`✅ 已批准 ${state.pendingReviewTarget.displayName || state.pendingReviewTarget.email} 的编辑权限！`);
      closeGmailReviewModal();
    } catch (err) {
      console.error(err);
      showToast('批准失败，请重试');
    } finally {
      el.btnGmailApprove.disabled = false;
    }
  });
  el.btnGmailReject.addEventListener('click', async () => {
    if (!state.pendingReviewTarget) return;
    el.btnGmailReject.disabled = true;
    try {
      await adminRejectRequest(state.pendingReviewTarget.uid);
      showToast('已拒绝该申请');
      closeGmailReviewModal();
    } catch (err) {
      console.error(err);
      showToast('操作失败，请重试');
    } finally {
      el.btnGmailReject.disabled = false;
    }
  });

  el.btnResetDefaults.addEventListener('click', async () => {
    if (!state.isAdmin) return;
    if (!confirm(`确定将内置的 ${DEFAULT_SONGS.length} 首示例歌曲同步恢复到云端吗？（自建歌曲将保留）`)) return;
    try {
      for (const def of DEFAULT_SONGS) {
        await saveSongToCloud(def, state.user.email);
      }
      const mergedSetlist = [...new Set([...state.setlist, ...DEFAULT_SETLIST_IDS])];
      await saveSetlistConfigToCloud(
        { songIds: mergedSetlist, setlistKeys: state.setlistKeys, sortMode: state.setlistSortMode },
        state.user.email
      );
      showToast(`已恢复默认 ${DEFAULT_SONGS.length} 首示例歌曲至云端`);
    } catch (err) {
      console.error(err);
      showToast('恢复失败，请重试');
    }
  });

  // Transpose -1 / +1 / Reset / Capo
  el.btnTransposeDown.addEventListener('click', () => {
    const song = getCurrentSong();
    if (!song) return;
    const keys = getEffectiveSongKeys(song);
    const pref = getSongPref(song.id);
    let next = ((keys.transposeSteps - 1 + 12) % 12);
    if (next > 6) next -= 12;
    pref.transpose = next;
    saveSongPrefs();
    renderStage();
    renderSidebar();
  });

  el.btnTransposeUp.addEventListener('click', () => {
    const song = getCurrentSong();
    if (!song) return;
    const keys = getEffectiveSongKeys(song);
    const pref = getSongPref(song.id);
    let next = ((keys.transposeSteps + 1 + 12) % 12);
    if (next > 6) next -= 12;
    pref.transpose = next;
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
    showToast(state.ui.lang === 'en' ? 'Reset to Original Key' : '已恢复原调');
  });

  el.capoSelect.addEventListener('change', (e) => {
    const song = getCurrentSong();
    if (!song) return;
    const pref = getSongPref(song.id);
    pref.capo = parseInt(e.target.value, 10) || 0;
    saveSongPrefs();
    renderStage();
  });

  // Font, Theme, PDF, Focus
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
    showToast(
      state.ui.themeMode === 'day'
        ? (state.ui.lang === 'en' ? 'Switched to Day Mode' : '已切换至日间模式')
        : (state.ui.lang === 'en' ? 'Switched to Night Stage Mode' : '已切换至夜间舞台模式')
    );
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
  el.btnPdfBundleKey.addEventListener('click', () => triggerSetlistBundlePdf(true));
  el.btnPdfBundleLyrics.addEventListener('click', () => triggerSetlistBundlePdf(false));

  el.btnStageFocus.addEventListener('click', () => {
    state.ui.stageFocus = true;
    applyUiPreferences();
  });

  el.btnExitFocus.addEventListener('click', () => {
    state.ui.stageFocus = false;
    applyUiPreferences();
  });

  el.btnPrevSong.addEventListener('click', () => navigateSong(-1));
  el.btnNextSong.addEventListener('click', () => navigateSong(1));

  // Song Add/Edit Modal Events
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

  el.songForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!requireEditPermission()) return;

    const id = el.editSongId.value || `song-${Date.now()}`;
    let title = el.inputTitle.value.trim();
    const artist = el.inputArtist.value.trim();
    const originalKey = el.inputKey.value;
    const tempo = el.inputTempo.value.trim();
    const content = el.inputContent.value.trim();

    if (!title || !content) return;

    el.btnSaveSong.disabled = true;
    el.btnSaveSong.textContent = state.ui.lang === 'en' ? 'Saving...' : '正在匹配英文歌名并保存...';
    try {
      // Automatically find official English title in parentheses for Chinese songs!
      if (/[\u4e00-\u9fff]/.test(title)) {
        title = await enrichChineseTitleWithEnglish(title, artist);
      }
      const editorLabel = state.myProfile?.name ? `${state.myProfile.name} (${state.user.email})` : state.user.email;
      await saveSongToCloud({ id, title, artist, originalKey, tempo, content }, editorLabel);
      state.ui.currentSongId = id;
      saveUiPrefs();
      closeSongModal();
      showToast(
        el.editSongId.value
          ? (state.ui.lang === 'en' ? `Updated "${title}"` : `已更新《${title}》（全教会云端已同步）`)
          : (state.ui.lang === 'en' ? `Added "${title}"` : `已新增《${title}》（全教会云端已同步）`)
      );
    } catch (err) {
      console.error(err);
      showToast('保存至云端失败，请检查权限');
    } finally {
      el.btnSaveSong.disabled = false;
      el.btnSaveSong.textContent = state.ui.lang === 'en' ? 'Save Song' : '保存歌曲';
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (!state.user || el.appShell.hidden) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.key === 'Escape') {
      if (!el.gmailReviewModal.hidden) closeGmailReviewModal();
      else if (!el.adminModal.hidden) closeAdminModal();
      else if (!el.reqEditModal.hidden) closeRequestEditModal();
      else if (!el.pdfModal.hidden) closePdfModal();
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

function registerSW() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

async function init() {
  capturePendingReviewParams();
  loadPersonalPrefs();
  applySingleLanguageToGates();
  applyUiPreferences();
  bindEvents();
  registerSW();

  await consumeRedirectLogin();

  subscribeAuth((user) => {
    if (user) {
      handleSignedInUser(user);
    } else {
      showSignedOutGate();
    }
  });
}

init();
