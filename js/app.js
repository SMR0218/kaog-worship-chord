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
import { compareWorshipSongs, sortWorshipSongs } from './sort.js';
import { lookupYouTubeSongWithVerification } from './youtube.js';
import {
  ADMIN_EMAIL,
  isAdminUser,
  loginWithGoogle,
  consumeRedirectLogin,
  logoutUser,
  subscribeAuth,
  subscribeSongs,
  subscribeSetlist,
  subscribeMyEditorStatus,
  subscribeMyEditRequest,
  subscribeAllEditRequests,
  subscribeAllApprovedEditors,
  saveSongToCloud,
  deleteSongFromCloud,
  saveSetlistToCloud,
  seedCloudSongsIfEmpty,
  submitEditPermissionRequest,
  fetchEditRequestByUid,
  adminApproveEditor,
  adminRejectRequest,
  adminRevokeEditor,
  buildApprovalUrls,
  formatSectionLabel,
  fetchMyUserProfile,
  subscribeMyUserProfile,
  createUserProfile,
  recordReturningVisit,
  logPdfDownloadToCloud,
  subscribeAllUsers,
  subscribeAllPdfDownloads,
  adminKickUser,
  adminRestoreUser
} from './firebase.js';

const STORAGE_KEYS = {
  SONG_PREFS: 'wc_song_prefs_v1',
  UI_PREFS: 'wc_ui_prefs_v1'
};

// State
const state = {
  user: null,
  myProfile: null,
  isAdmin: false,
  isApprovedEditor: false,
  myEditRequest: null,
  allEditRequests: [],
  allApprovedEditors: [],
  allUsers: [],
  allPdfDownloads: [],
  pendingReviewTarget: null,
  youtubeVerifySession: null, // { chordSearchUrl, candidates, selectedIndex }

  adminActiveTab: 'approvals', // 'approvals' | 'users' | 'pdfs'
  adminUserSearch: '',
  adminPdfSearch: '',

  songs: [],
  setlist: [],
  songPrefs: {}, // Per-device personal transpose & capo prefs: { [songId]: { transpose, capo } }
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

  profileGate: document.getElementById('profile-gate'),
  profileForm: document.getElementById('profile-form'),
  inputProfileName: document.getElementById('input-profile-name'),
  otherSectionWrap: document.getElementById('other-section-wrap'),
  inputOtherSection: document.getElementById('input-other-section'),
  profileError: document.getElementById('profile-error'),
  btnSaveProfile: document.getElementById('btn-save-profile'),
  btnProfileLogout: document.getElementById('btn-profile-logout'),

  kickedGate: document.getElementById('kicked-gate'),
  btnKickedLogout: document.getElementById('btn-kicked-logout'),

  appShell: document.getElementById('app'),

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

  userAvatar: document.getElementById('user-avatar'),
  userName: document.getElementById('user-name'),
  userRoleBadge: document.getElementById('user-role-badge'),
  btnLogout: document.getElementById('btn-logout'),
  btnRequestEditSidebar: document.getElementById('btn-request-edit-sidebar'),
  btnOpenAdminSidebar: document.getElementById('btn-open-admin-sidebar'),
  adminPendingBadgeSidebar: document.getElementById('admin-pending-badge-sidebar'),

  songTitle: document.getElementById('song-title'),
  songMeta: document.getElementById('song-meta'),
  btnFontDown: document.getElementById('btn-font-down'),
  btnFontUp: document.getElementById('btn-font-up'),
  fontSizeLabel: document.getElementById('font-size-label'),
  btnThemeMode: document.getElementById('btn-theme-mode'),
  btnChordColor: document.getElementById('btn-chord-color'),
  btnDownloadPdf: document.getElementById('btn-download-pdf'),
  btnOpenAdmin: document.getElementById('btn-open-admin'),
  adminPendingBadge: document.getElementById('admin-pending-badge'),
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
  inputYoutubeUrl: document.getElementById('input-youtube-url'),
  btnYoutubeImport: document.getElementById('btn-youtube-import'),
  youtubeImportStatus: document.getElementById('youtube-import-status'),
  youtubeVerifyBox: document.getElementById('youtube-verify-box'),
  ytVerifyTitle: document.getElementById('yt-verify-title'),
  ytVerifyTabs: document.getElementById('yt-verify-tabs'),
  ytVerifyPreview: document.getElementById('yt-verify-preview'),
  btnYtCancelVerify: document.getElementById('btn-yt-cancel-verify'),
  btnYtConfirmImport: document.getElementById('btn-yt-confirm-import'),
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
  adminTabPendingCount: document.getElementById('admin-tab-pending-count'),
  adminTabUsersCount: document.getElementById('admin-tab-users-count'),
  adminTabPdfsCount: document.getElementById('admin-tab-pdfs-count'),
  adminPanelApprovals: document.getElementById('admin-panel-approvals'),
  adminPanelUsers: document.getElementById('admin-panel-users'),
  adminPanelPdfs: document.getElementById('admin-panel-pdfs'),
  adminPendingList: document.getElementById('admin-pending-list'),
  adminEditorsList: document.getElementById('admin-editors-list'),
  adminUserSearch: document.getElementById('admin-user-search'),
  adminUsersSummary: document.getElementById('admin-users-summary'),
  adminUsersList: document.getElementById('admin-users-list'),
  adminPdfSearch: document.getElementById('admin-pdf-search'),
  adminPdfsSummary: document.getElementById('admin-pdfs-summary'),
  adminPdfsList: document.getElementById('admin-pdfs-list'),

  gmailReviewModal: document.getElementById('gmail-review-modal'),
  btnCloseGmailReview: document.getElementById('btn-close-gmail-review'),
  gmailReviewBody: document.getElementById('gmail-review-body'),
  gmailReviewActions: document.getElementById('gmail-review-actions'),
  btnGmailApprove: document.getElementById('btn-gmail-approve'),
  btnGmailReject: document.getElementById('btn-gmail-reject'),

  toast: document.getElementById('toast')
};

// Safari-compatible helpers
function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore Safari Private Mode restrictions
  }
}

function formatDateTime(ms) {
  if (!ms) return '—';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function loadPersonalPrefs() {
  try {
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
  } catch {}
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
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 3000);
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

function ensureCurrentSongSelected() {
  if (!getCurrentSong()) {
    const sortedSetlist = getSortedSetlistSongs();
    const sortedAll = sortWorshipSongs(state.songs);
    state.ui.currentSongId = sortedSetlist[0]?.id || sortedAll[0]?.id || null;
  }
}

function getSortedSetlistSongs() {
  return state.setlist
    .map((songId) => state.songs.find((s) => s.id === songId))
    .filter(Boolean)
    .sort(compareWorshipSongs);
}

function openSidebar() {
  el.sidebar.classList.add('open');
  el.sidebarBackdrop.classList.add('open');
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
}

// --- Screen Gate Helpers ---
function showOnlyGate(gateName) {
  el.authLoading.hidden = gateName !== 'loading';
  el.authGate.hidden = gateName !== 'auth';
  el.profileGate.hidden = gateName !== 'profile';
  el.kickedGate.hidden = gateName !== 'kicked';
  el.appShell.hidden = gateName !== 'app';
}

function openProfileOnboardingGate(user) {
  showOnlyGate('profile');
  el.profileError.hidden = true;
  el.inputProfileName.value = user.displayName || '';
  el.inputOtherSection.value = '';
  el.otherSectionWrap.hidden = true;
  el.inputOtherSection.required = false;
  document.querySelectorAll('input[name="profileSection"]').forEach((r) => {
    r.checked = false;
  });
  el.inputProfileName.focus();
}

// Step after Google Login: check Kicked status -> check Profile Completion -> Enter App!
async function handleSignedInUser(user) {
  clearCloudSubscriptions();
  state.user = user;
  state.isAdmin = isAdminUser(user);
  state.myProfile = null;
  state.isApprovedEditor = false;
  state.myEditRequest = null;

  showOnlyGate('loading');

  try {
    const profile = await fetchMyUserProfile(user.uid);
    if (profile && profile.kicked === true && !state.isAdmin) {
      state.myProfile = profile;
      showOnlyGate('kicked');
      return;
    }

    if (!profile || !profile.profileCompleted || !profile.name || !profile.section) {
      openProfileOnboardingGate(user);
      return;
    }

    state.myProfile = profile;
    // Update existing member's visitCount + lastLoginAt (one unique record per user)
    try {
      await recordReturningVisit(user, profile);
    } catch (err) {
      console.warn('Visit counter update skipped:', err);
    }

    await startAuthenticatedAppSession(user);
  } catch (err) {
    console.error('Profile check error:', err);
    openProfileOnboardingGate(user);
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

  // Live watch own profile so if Admin kicks a spam account, they are locked out immediately!
  unsubscribers.push(
    subscribeMyUserProfile(user.uid, (prof) => {
      if (prof) {
        state.myProfile = prof;
        if (prof.kicked === true && !state.isAdmin) {
          clearCloudSubscriptions();
          showOnlyGate('kicked');
          return;
        }
        renderUserRoleUi();
      }
    })
  );

  // If Admin signs in and cloud song library is empty, auto-seed built-in songs
  if (state.isAdmin) {
    try {
      const seeded = await seedCloudSongsIfEmpty(DEFAULT_SONGS, DEFAULT_SETLIST_IDS, user.email);
      if (seeded) showToast('已自动将默认敬拜歌库同步至云端');
    } catch (err) {
      console.warn('Seed check:', err);
    }
  }

  // Subscribe to cloud songs
  unsubscribers.push(
    subscribeSongs(
      (cloudSongs) => {
        state.songs = cloudSongs.length > 0 ? cloudSongs : cloneData(DEFAULT_SONGS);
        ensureCurrentSongSelected();
        renderAll();
      },
      (err) => {
        console.warn('Songs snapshot error:', err);
        showToast('云端歌库同步暂不可用，已显示离线曲目');
      }
    )
  );

  // Subscribe to cloud weekly setlist
  unsubscribers.push(
    subscribeSetlist(
      (songIds) => {
        state.setlist = Array.isArray(songIds) ? songIds : [...DEFAULT_SETLIST_IDS];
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
    await handleGmailReviewUrlParams();
  } else {
    unsubscribers.push(
      subscribeMyEditorStatus(user.uid, (approved) => {
        const wasApproved = state.isApprovedEditor;
        state.isApprovedEditor = approved;
        if (!wasApproved && approved) {
          showToast('🎉 管理员已批准您的编辑权限！');
        }
        renderUserRoleUi();
        renderSidebar();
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

  el.authError.hidden = true;
  showOnlyGate('auth');
}

// Rendering
function renderAll() {
  applyUiPreferences();
  renderUserRoleUi();
  renderSidebar();
  renderStage();
  renderNavigation();
}

function renderUserRoleUi() {
  if (!state.user) return;
  const user = state.user;
  const prof = state.myProfile;

  const displayName = prof?.name || user.displayName || user.email || '教会成员';
  const sectionShort = prof ? formatSectionLabel(prof.section, prof.otherSection) : '';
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
    el.userRoleBadge.textContent = '👑 最高管理员';
    el.userRoleBadge.classList.add('role-admin');
  } else if (state.isApprovedEditor) {
    el.userRoleBadge.textContent = '✎ 已获批编辑';
    el.userRoleBadge.classList.add('role-editor');
  } else if (state.myEditRequest?.status === 'pending') {
    el.userRoleBadge.textContent = '⏳ 编辑申请审核中';
  } else {
    el.userRoleBadge.textContent = '👁 浏览成员（可转调/PDF）';
  }

  // Admin controls
  const pendingCount = state.allEditRequests.filter((r) => r.status === 'pending').length;
  el.btnOpenAdmin.hidden = !state.isAdmin;
  el.btnOpenAdminSidebar.hidden = !state.isAdmin;
  el.btnResetDefaults.hidden = !state.isAdmin;

  el.adminPendingBadge.textContent = String(pendingCount);
  el.adminPendingBadge.hidden = pendingCount === 0;
  el.adminPendingBadgeSidebar.textContent = String(pendingCount);
  el.adminPendingBadgeSidebar.hidden = pendingCount === 0;

  // Viewer request edit button
  el.btnRequestEditSidebar.hidden = canEdit;
  if (!canEdit) {
    el.btnRequestEditSidebar.textContent =
      state.myEditRequest?.status === 'pending' ? '⏳ 编辑申请审核中（查看）' : '🔑 申请编辑权限';
  }

  el.btnNewSong.textContent = canEdit ? '+ 新增歌曲 / YouTube导入' : '🔒 申请编辑后新增歌曲';
  el.btnEditCurrent.textContent = canEdit ? '编辑' : '🔒 申请编辑';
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
  const validSetlistSongs = getSortedSetlistSongs();
  el.setlistCount.textContent = String(validSetlistSongs.length);
  el.libraryCount.textContent = String(state.songs.length);
  el.sidebarList.innerHTML = '';

  const setlistSet = new Set(state.setlist);

  if (state.ui.activeTab === 'setlist') {
    if (validSetlistSongs.length === 0) {
      el.sidebarList.innerHTML = `
        <div style="padding: 24px 12px; text-align: center; color: var(--text-secondary); font-size: 13px;">
          本周歌单还是空的。<br/>切换到「全部歌库」点击 <b>+ 歌单</b> 添加歌曲。
        </div>`;
      return;
    }

    validSetlistSongs.forEach((song, index) => {
      const item = createSongListItem(song, {
        isSetlistMode: true,
        index,
        inSetlist: true
      });
      el.sidebarList.appendChild(item);
    });
  } else {
    const q = state.ui.searchQuery.trim().toLowerCase();
    const filtered = sortWorshipSongs(
      state.songs.filter((s) => {
        if (!q) return true;
        return (
          s.title.toLowerCase().includes(q) ||
          (s.artist || '').toLowerCase().includes(q) ||
          (s.originalKey || '').toLowerCase().includes(q)
        );
      })
    );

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

function createSongListItem(song, { isSetlistMode, index, inSetlist }) {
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

  if (canEditSongs()) {
    if (isSetlistMode) {
      const rmBtn = makeMiniBtn('✕', '从本周歌单移除', () => toggleSetlist(song.id), 'danger');
      actions.append(rmBtn);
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
    el.songMeta.textContent = '请等待管理员添加歌曲或点击左侧新增';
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
      const signedDiff = diff > 6 ? diff - 12 : diff;
      pref.transpose = signedDiff;
      saveSongPrefs();
      renderStage();
      renderSidebar();
    });
    el.keyButtons.appendChild(btn);
  });

  el.capoSelect.value = String(capo);
  const shiftLabel = pref.transpose === 0 ? '' : ` (${pref.transpose > 0 ? '+' : ''}${pref.transpose})`;
  if (capo > 0) {
    el.keyStatusBadge.textContent = `音高: ${soundingKey}${shiftLabel} | Capo ${capo} → 弹 ${playedKey} 调指法`;
  } else if (pref.transpose !== 0) {
    el.keyStatusBadge.textContent = `原调 ${origKey} → 当前 ${soundingKey}${shiftLabel}`;
  } else {
    el.keyStatusBadge.textContent = `原调 ${origKey}（未转调）`;
  }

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
  const sortedSetlistIds = getSortedSetlistSongs().map((s) => s.id);
  if (sortedSetlistIds.length > 0 && sortedSetlistIds.includes(state.ui.currentSongId)) {
    return { list: sortedSetlistIds, label: '本周歌单' };
  }
  if (sortedSetlistIds.length > 0 && state.ui.activeTab === 'setlist') {
    return { list: sortedSetlistIds, label: '本周歌单' };
  }
  return { list: sortWorshipSongs(state.songs).map((s) => s.id), label: '全部歌库' };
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

async function toggleSetlist(songId) {
  if (!requireEditPermission()) return;
  const nextSetlist = [...state.setlist];
  const idx = nextSetlist.indexOf(songId);
  if (idx >= 0) {
    nextSetlist.splice(idx, 1);
  } else {
    nextSetlist.push(songId);
  }
  try {
    await saveSetlistToCloud(nextSetlist, state.user.email);
    showToast(idx >= 0 ? '已从本周歌单移除（云端已同步）' : '已加入本周歌单（云端已同步）');
  } catch (err) {
    console.error(err);
    showToast('更新本周歌单失败，请检查权限');
  }
}

async function deleteSong(songId) {
  if (!requireEditPermission()) return;
  const song = state.songs.find((s) => s.id === songId);
  if (!song) return;
  if (!confirm(`确定要从全教会云端歌库中删除《${song.title}》吗？`)) return;

  try {
    await deleteSongFromCloud(songId);
    const nextSetlist = state.setlist.filter((id) => id !== songId);
    if (nextSetlist.length !== state.setlist.length) {
      await saveSetlistToCloud(nextSetlist, state.user.email);
    }
    showToast(`已删除《${song.title}》`);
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

// Modal: Add / Edit Song (with YouTube Auto-Import + 2-Line Smart Converter)
function openSongModal(song = null) {
  if (!requireEditPermission()) return;
  el.songModal.hidden = false;
  el.inputYoutubeUrl.value = '';
  el.youtubeImportStatus.hidden = true;
  el.youtubeImportStatus.innerHTML = '';
  el.youtubeVerifyBox.hidden = true;
  state.youtubeVerifySession = null;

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
    el.modalTitle.textContent = '新增歌曲 / YouTube 智能导入';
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

// Modal: PDF Choice + Cloud Audit Logging
function openPdfModal() {
  const song = getCurrentSong();
  if (!song) return;
  const pref = getSongPref(song.id);
  const origKey = normalizeKey(song.originalKey);
  const soundingKey = getTransposedKeyName(origKey, pref.transpose);
  const capo = pref.capo || 0;
  const playedKey = getTransposedKeyName(origKey, pref.transpose - capo);

  el.pdfModalDesc.textContent = `《${song.title}》— 选择导出版本（单页 A4 靠左大字排版 · 底部含 KAOG 加影神召会水印）：`;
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

    // Log PDF download event to Firestore for Admin audit
    const keyLabel = includeChords
      ? (capo > 0 ? `${soundingKey} (Capo ${capo}→${playedKey})` : `${soundingKey} 调`)
      : '纯歌词版';
    logPdfDownloadToCloud({
      user: state.user,
      profile: state.myProfile,
      song,
      includeChords,
      keyLabel
    }).catch((err) => console.warn('PDF log skipped:', err));
  } catch (err) {
    console.error('PDF export failed:', err);
    showToast('PDF 生成失败，请重试');
  }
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

// Modal: Admin Center (3 Tabs: Approvals / Members + Search + Kick / PDF Audit Log)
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

  el.adminTabApprovals.classList.toggle('active', state.adminActiveTab === 'approvals');
  el.adminTabUsers.classList.toggle('active', state.adminActiveTab === 'users');
  el.adminTabPdfs.classList.toggle('active', state.adminActiveTab === 'pdfs');

  el.adminPanelApprovals.hidden = state.adminActiveTab !== 'approvals';
  el.adminPanelUsers.hidden = state.adminActiveTab !== 'users';
  el.adminPanelPdfs.hidden = state.adminActiveTab !== 'pdfs';

  if (state.adminActiveTab === 'approvals') {
    renderAdminApprovalsTab(pending);
  } else if (state.adminActiveTab === 'users') {
    renderAdminUsersTab();
  } else if (state.adminActiveTab === 'pdfs') {
    renderAdminPdfsTab();
  }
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
    const secLabel = formatSectionLabel(u.section, u.otherSection).toLowerCase();
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.displayName || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      secLabel.includes(q) ||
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
    const secLabel = formatSectionLabel(u.section, u.otherSection);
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
    `累计下载 PDF ${state.allPdfDownloads.length} 次` +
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

// Handle deep links opened from Admin's Gmail
async function handleGmailReviewUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const reviewAction = params.get('review');
  const targetUid = params.get('uid');
  if (!reviewAction) return;

  const cleanUrl = `${window.location.origin}${window.location.pathname}`;
  window.history.replaceState({}, document.title, cleanUrl);

  if (reviewAction === 'panel') {
    openAdminModal('approvals');
    return;
  }

  if ((reviewAction === 'approve' || reviewAction === 'reject') && targetUid) {
    el.gmailReviewModal.hidden = false;
    el.gmailReviewBody.textContent = '正在加载申请详情...';
    el.gmailReviewActions.hidden = true;

    try {
      const reqDoc = await fetchEditRequestByUid(targetUid);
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
      el.gmailReviewBody.textContent = '读取申请记录失败，请打开「审批管理」查看。';
    }
  }
}

function closeGmailReviewModal() {
  el.gmailReviewModal.hidden = true;
  state.pendingReviewTarget = null;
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
        friendly = '登录窗口已关闭，请重新点击完成登录 / Sign-in window was closed.';
      } else if (err?.code === 'auth/unauthorized-domain') {
        friendly = '请使用官方链接 https://kaog-cn-worship.web.app 登录访问。';
      } else if (err?.message) {
        friendly = `登录失败：${err.message}`;
      }
      el.authError.textContent = friendly;
      el.authError.hidden = false;
    } finally {
      el.btnGoogleLogin.disabled = false;
    }
  });

  // Bilingual Onboarding Profile Form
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

    const name = el.inputProfileName.value.trim();
    const selectedRadio = document.querySelector('input[name="profileSection"]:checked');
    const section = selectedRadio ? selectedRadio.value : '';
    const otherSection = el.inputOtherSection.value.trim();

    if (!name) {
      el.profileError.textContent = '请填写您的名字 / Please enter your name.';
      el.profileError.hidden = false;
      return;
    }
    if (!section) {
      el.profileError.textContent = '请选择您的部门 / Please select your section.';
      el.profileError.hidden = false;
      return;
    }
    if (section === 'Others' && !otherSection) {
      el.profileError.textContent = '选择「其他 (Others)」时，请填写您来自哪一个教会或部门 / Please specify where you are from.';
      el.profileError.hidden = false;
      el.inputOtherSection.focus();
      return;
    }

    el.btnSaveProfile.disabled = true;
    el.btnSaveProfile.textContent = '正在保存 / Saving...';
    try {
      const profile = await createUserProfile(state.user, { name, section, otherSection });
      state.myProfile = profile;
      await startAuthenticatedAppSession(state.user);
      showToast(`欢迎 ${name}！资料已保存`);
    } catch (err) {
      console.error('Save profile error:', err);
      el.profileError.textContent = '保存失败，请检查网络后重试 / Failed to save profile.';
      el.profileError.hidden = false;
    } finally {
      el.btnSaveProfile.disabled = false;
      el.btnSaveProfile.textContent = '完成并进入歌库 / Save & Continue';
    }
  });

  el.btnProfileLogout.addEventListener('click', () => logoutUser());
  el.btnKickedLogout.addEventListener('click', () => logoutUser());

  el.btnLogout.addEventListener('click', async () => {
    if (!confirm('确定退出当前 Google 账号吗？')) return;
    await logoutUser();
    showToast('已退出登录');
  });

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

  function renderYoutubeVerifyBox() {
    const sess = state.youtubeVerifySession;
    if (!sess || !sess.candidates || sess.candidates.length === 0) {
      el.youtubeVerifyBox.hidden = true;
      return;
    }
    el.youtubeVerifyBox.hidden = false;
    const active = sess.candidates[sess.selectedIndex] || sess.candidates[0];
    el.ytVerifyTitle.textContent = `找到 ${sess.candidates.length} 个联网匹配版本，请核对歌词无误后再确认导入（${active.badge}）：`;

    el.ytVerifyTabs.innerHTML = '';
    sess.candidates.forEach((cand, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `yt-cand-btn${idx === sess.selectedIndex ? ' active' : ''}`;
      b.textContent = `${idx + 1}. ${cand.title}${cand.artist ? ' · ' + cand.artist : ''}`;
      b.addEventListener('click', () => {
        sess.selectedIndex = idx;
        renderYoutubeVerifyBox();
      });
      el.ytVerifyTabs.appendChild(b);
    });

    el.ytVerifyPreview.textContent =
      `【歌名】${active.title}   【歌手】${active.artist || '未知'}   【调性】${active.originalKey}\n` +
      `────────────────────────\n` +
      `${active.previewText}`;
  }

  // YouTube Smart Recognition: Search online & verify lyrics BEFORE importing; auto-import only if not found online
  el.btnYoutubeImport.addEventListener('click', async () => {
    const url = el.inputYoutubeUrl.value.trim();
    if (!url) {
      showToast('请先粘贴 YouTube 歌曲链接');
      el.inputYoutubeUrl.focus();
      return;
    }
    el.btnYoutubeImport.disabled = true;
    el.btnYoutubeImport.textContent = '正在识曲并联网核对歌词...';
    el.youtubeImportStatus.hidden = false;
    el.youtubeVerifyBox.hidden = true;
    state.youtubeVerifySession = null;
    el.youtubeImportStatus.textContent = '⏳ 正在识别 YouTube 歌名，并先上网检索相关歌词以供核对...';

    try {
      const preferredKey = el.inputKey.value || 'G';
      const result = await lookupYouTubeSongWithVerification(url, preferredKey);
      const searchLinkHtml = `<a href="${escapeHtml(result.chordSearchUrl)}" target="_blank" rel="noopener noreferrer">🔍 查看网上原版歌词与和弦</a>`;

      if (result.needsConfirmation && result.candidates.length > 0) {
        // Found verified online lyrics -> preview first and require user confirmation BEFORE importing!
        state.youtubeVerifySession = {
          chordSearchUrl: result.chordSearchUrl,
          candidates: result.candidates,
          selectedIndex: 0
        };
        el.youtubeImportStatus.innerHTML =
          `🔎 已识别歌名 <strong>《${escapeHtml(result.title)}》</strong> 并在网上找到匹配歌词！请先在下方预览核对，确定无误后再点「确认导入」。 ${searchLinkHtml}`;
        renderYoutubeVerifyBox();
        showToast('已在网上找到歌词，请核对后点击确认导入');
      } else if (result.source === 'auto-bank') {
        // Not found in online public DB -> auto-import from curated worship chord bank
        el.inputTitle.value = result.title;
        el.inputArtist.value = result.artist || '';
        el.inputKey.value = result.originalKey || preferredKey;
        el.inputTempo.value = result.tempo || '';
        el.inputContent.value = result.content || '';
        el.youtubeImportStatus.innerHTML =
          `✅ 公共歌词库暂未收录，已自动从内置敬拜曲库导入 <strong>《${escapeHtml(result.title)}》</strong>（原调 ${escapeHtml(result.originalKey)}，支持全 12 调一键转调）。 ${searchLinkHtml}`;
        showToast(`网上未找到记录，已自动导入《${result.title}》！`);
      } else {
        // Not found online -> auto-import title, artist & clean editable template
        if (result.title) el.inputTitle.value = result.title;
        if (result.artist) el.inputArtist.value = result.artist;
        if (result.originalKey) el.inputKey.value = result.originalKey;
        if (result.content && !el.inputContent.value.trim()) {
          el.inputContent.value = result.content;
        }
        el.youtubeImportStatus.innerHTML =
          `ℹ️ 网上公共歌词库暂未搜到 <strong>《${escapeHtml(result.title)}》</strong>，已为您自动填入歌名、歌手与基础模板；也可点 ${searchLinkHtml} 复制歌词/两行式和弦谱，粘贴到下方一键转换！`;
        showToast(`网上未搜到歌词，已自动填入《${result.title}》基础信息`);
      }
    } catch (err) {
      el.youtubeImportStatus.textContent = `⚠️ ${err?.message || '识别失败，请检查 YouTube 链接是否正确'}`;
      showToast(err?.message || 'YouTube 识别失败');
    } finally {
      el.btnYoutubeImport.disabled = false;
      el.btnYoutubeImport.textContent = '🔍 识曲并联网核对歌词';
    }
  });

  el.btnYtCancelVerify.addEventListener('click', () => {
    state.youtubeVerifySession = null;
    el.youtubeVerifyBox.hidden = true;
    showToast('已取消导入，可重新核对或手动粘贴歌词');
  });

  el.btnYtConfirmImport.addEventListener('click', () => {
    const sess = state.youtubeVerifySession;
    if (!sess || !sess.candidates.length) return;
    const chosen = sess.candidates[sess.selectedIndex] || sess.candidates[0];
    el.inputTitle.value = chosen.title || '';
    el.inputArtist.value = chosen.artist || '';
    el.inputKey.value = chosen.originalKey || 'G';
    el.inputTempo.value = chosen.tempo || '';
    el.inputContent.value = chosen.content || '';
    el.youtubeVerifyBox.hidden = true;
    state.youtubeVerifySession = null;
    const searchLinkHtml = `<a href="${escapeHtml(sess.chordSearchUrl)}" target="_blank" rel="noopener noreferrer">🔍 网上核对原版和弦</a>`;
    el.youtubeImportStatus.innerHTML =
      `✅ 已确认并导入 <strong>《${escapeHtml(chosen.title)}》</strong>（${escapeHtml(chosen.originalKey)} 调，保存后 12 个调均可一键转调）！ ${searchLinkHtml}`;
    showToast(`已确认导入《${chosen.title}》！`);
  });

  // Admin Center Controls & Search Bars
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

  el.adminUserSearch.addEventListener('input', (e) => {
    state.adminUserSearch = e.target.value;
    renderAdminUsersTab();
  });

  el.adminPdfSearch.addEventListener('input', (e) => {
    state.adminPdfSearch = e.target.value;
    renderAdminPdfsTab();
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
          ? `申请已提交！审批邮件已发送至管理员 Gmail`
          : `申请已记录！请点击下方按钮发送邮件提醒管理员`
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
      showToast(`已拒绝该申请`);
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
      await saveSetlistToCloud(mergedSetlist, state.user.email);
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
    const title = el.inputTitle.value.trim();
    const artist = el.inputArtist.value.trim();
    const originalKey = el.inputKey.value;
    const tempo = el.inputTempo.value.trim();
    const content = el.inputContent.value.trim();

    if (!title || !content) return;

    try {
      await saveSongToCloud({ id, title, artist, originalKey, tempo, content }, state.user.email);
      state.ui.currentSongId = id;
      saveUiPrefs();
      closeSongModal();
      showToast(el.editSongId.value ? `已更新《${title}》（全教会云端已同步）` : `已新增《${title}》（全教会云端已同步）`);
    } catch (err) {
      console.error(err);
      showToast('保存至云端失败，请检查权限');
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
  loadPersonalPrefs();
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
