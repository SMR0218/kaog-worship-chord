import { DEFAULT_SONGS, DEFAULT_SETLIST_IDS } from './songs.js?v=21';
import { CHINESE_WORSHIP_CATALOG } from './chinese_catalog.js?v=27';
import { ENGLISH_WORSHIP_CATALOG } from './english_catalog.js?v=28';
import { MALAY_WORSHIP_CATALOG } from './malay_catalog.js?v=37';
import { TAMIL_WORSHIP_CATALOG } from './tamil_catalog.js?v=28';
import {
  extractBassNote,
  renderGuitarDiagramSvg,
  renderPianoDiagramSvg
} from './chord_diagrams.js?v=28';
import {
  exportProPresenterTxt,
  exportProjectionPptx
} from './projection.js?v=28';
import {
  parseWhatsAppRoster,
  extractNormalizedLeaderNames,
  matchLeaderUsersFromDirectory
} from './roster_parser.js?v=37';
import {
  parseWhatsAppSetlist,
  matchParsedSetlistToSongs
} from './setlist_parser.js?v=37';
import {
  KEY_BUTTONS,
  getKeyIndex,
  getSemitoneDiff,
  getTransposedKeyName,
  normalizeKey
} from './transpose.js';
import { convertTwoLineToChordPro, parseChordProForRender } from './parser.js';
import {
  downloadSongAsPdf,
  downloadSetlistBundleAsPdf,
  buildSetlistBundlePdfBytes,
  deliverPdfBytes,
  triggerDirectBlobDownload
} from './pdf.js?v=40';
import { compareWorshipSongs, sortWorshipSongs } from './sort.js';
import { t } from './i18n.js?v=40';
import {
  lookupYouTubeSongWithVerification,
  formatKnownBilingualTitle,
  enrichChineseTitleWithEnglish
} from './youtube.js?v=26';
import {
  ADMIN_EMAIL,
  PUBLIC_APP_URL,
  sanitizeSafeHttpUrl,
  isAdminUser,
  loginWithGoogle,
  consumeRedirectLogin,
  logoutUser,
  subscribeAuth,
  subscribeSongs,
  subscribeSetlistConfig,
  subscribeSundaySetlists,
  saveSundaySetlistForDateToCloud,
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
  subscribeJointEvents,
  saveJointEventToCloud,
  archiveJointEventAsBackup,
  restoreArchivedJointEvent,
  dismissArchivedJointEventPrompt,
  submitEditPermissionRequest,
  sendAdminTestNotificationEmail,
  fetchEditRequestByUid,
  adminApproveEditor,
  adminSetEditorRole,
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
  adminRestoreUser,
  buildGuestShareId,
  publishGuestSetlistSnapshot,
  fetchGuestSetlistSnapshot
} from './firebase.js?v=40';

const STORAGE_KEYS = {
  SONG_PREFS: 'wc_song_prefs_v1',
  UI_PREFS: 'wc_ui_prefs_v1',
  LANG_CHOSEN: 'wc_lang_chosen_v1',
  SERVING_ROLE: 'wc_serving_role_v1',
  OFFLINE_SNAPSHOT: 'wc_offline_snapshot_v1'
};
const REVIEW_SESSION_KEY = 'wc_pending_gmail_review_v1';
const JOINT_EVENT_SESSION_KEY = 'wc_pending_joint_event_v1';
const SUNDAY_TARGET_SESSION_KEY = 'wc_pending_sunday_target_v1';
const LOGIN_ANIM_SESSION_PREFIX = 'wc_login_welcome_seen_v30_';

const WORSHIP_COVER_POOLS_BY_LANG = {
  zh: [
    './covers/cover-01.jpg', // 赞美之泉 · 恩典之路 / 不要放弃
    './covers/cover-02.jpg', // 赞美之泉 · 全新的你
    './covers/cover-03.jpg', // 赞美之泉 · 沙漠中的赞美
    './covers/cover-04.jpg', // 赞美之泉 · 新的事将要成就
    './covers/cover-05.jpg', // 约书亚乐团 · 荣美辉煌
    './covers/cover-06.jpg', // 盛晓玫 · 脚步
    './covers/zh-08.jpg',    // 生命河灵粮堂 · 耶稣，万国的盼望
    './covers/zh-09.jpg'     // 约书亚乐团 · 爱赢了
  ],
  en: [
    './covers/cover-07.jpg', // Elevation Worship · Praise
    './covers/cover-08.jpg', // Bethel Music · Goodness of God
    './covers/cover-09.jpg', // Hillsong Worship · What a Beautiful Name
    './covers/cover-10.jpg', // Maverick City Music · Gratitude
    './covers/cover-11.jpg', // Phil Wickham · Living Hope
    './covers/en-06.jpg',    // Matt Redman · 10,000 Reasons
    './covers/en-07.jpg',    // Sinach · Way Maker
    './covers/en-08.jpg'     // Elevation Worship · Graves into Gardens
  ],
  ms: [
    './covers/ms-01.jpg',    // JPCC Worship · Yesus Mulia
    './covers/ms-02.jpg',    // JPCC Worship · Following Jesus (Live)
    './covers/ms-03.jpg',    // True Worshippers · Presence
    './covers/ms-04.jpg',    // Sari Simorangkir · Forever Grateful
    './covers/ms-05.jpg',    // Maria Shandi · Sentuh Hatiku
    './covers/ms-06.jpg',    // Franky Sihombing · Healing Worship (Bapa Yang Kekal)
    './covers/ms-07.jpg',    // JPCC Worship · Presence Collection Vol. 1
    './covers/ms-08.jpg'     // Nikita · Bapa Engkau Sungguh Baik
  ],
  ta: [
    './covers/ta-01.jpg',    // Fr. S.J. Berchmans · Jebathotta Jeyageethangal
    './covers/ta-02.jpg',    // Gersson Edinbaro · Nirappidunga
    './covers/ta-03.jpg',    // Ps. John Jebaraj · Levi 3
    './covers/ta-04.jpg',    // Benny Joshua · Parisutharae
    './covers/ta-05.jpg',    // Ps. Alwin Thomas · Nandri 6
    './covers/ta-06.jpg',    // Jollee Abraham · Stothiram
    './covers/ta-07.jpg',    // Joel Thomasraj · Yellame (Live)
    './covers/ta-08.jpg'     // Pastor David & Stephen J. Renswick · Uthamiyae
  ]
};

// KAOG Standard Worship Serving Roles
const ALL_SERVING_ROLES = ['leader', 'vocals', 'drums', 'piano1', 'piano2', 'guitar', 'bass'];
const SERVING_ROLE_META = {
  leader: { icon: '🎙', titleKey: 'roleLeaderTitle', hintKey: 'roleLeaderHint', bannerKey: 'leaderModeBanner' },
  vocals: { icon: '🎤', titleKey: 'roleVocalsTitle', hintKey: 'roleVocalsHint', bannerKey: 'vocalsModeBanner' },
  drums:  { icon: '🥁', titleKey: 'roleDrumsTitle',  hintKey: 'roleDrumsHint',  bannerKey: 'drumsModeBanner' },
  piano1: { icon: '🎹', titleKey: 'rolePiano1Title', hintKey: 'rolePiano1Hint', bannerKey: 'pianoModeBanner' },
  piano2: { icon: '🎹', titleKey: 'rolePiano2Title', hintKey: 'rolePiano2Hint', bannerKey: 'pianoModeBanner' },
  guitar: { icon: '🎸', titleKey: 'roleGuitarTitle', hintKey: 'roleGuitarHint', bannerKey: 'guitarModeBanner' },
  bass:   { icon: '🎸', titleKey: 'roleBassTitle',   hintKey: 'roleBassHint',   bannerKey: 'bassModeBanner' }
};

// --- Date Helpers (ISO YYYY-MM-DD for storage, DD/MM/YYYY for display) ---
function toIsoDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getUpcomingSundayIso(base = new Date()) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const day = d.getDay(); // 0 = Sunday
  if (day !== 0) {
    d.setDate(d.getDate() + (7 - day));
  }
  return toIsoDate(d);
}

function formatDmyDate(isoStr) {
  const m = String(isoStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoStr || '';
  return `${m[3]}/${m[2]}/${m[1]}`;
}

// State
const state = {
  user: null,
  myProfile: null,
  editingOwnProfile: false,
  isAdmin: false,
  isApprovedEditor: false,
  editorRole: 'viewer', // 'viewer' | 'editor' | 'section_leader' | 'joint_director'
  leaderSection: '', // '' | 'Chinese' | 'English' | 'Malay' | 'Tamil'
  myEditRequest: null,
  allEditRequests: [],
  allApprovedEditors: [],
  allUsers: [],
  userSectionCache: {},
  allPdfDownloads: [],
  pendingReviewTarget: null,
  youtubeVerifySession: null,

  adminActiveTab: 'approvals',
  adminUserSearch: '',
  adminPdfSearch: '',

  // Department Isolation & Dedicated Joint Worship Hub Mode
  mode: 'normal', // 'normal' | 'joint'
  activeSection: 'Chinese', // 'Chinese' | 'English' | 'Malay' | 'Tamil'
  selectedSundayDate: getUpcomingSundayIso(),
  sundaySetlistsBySection: { Chinese: {}, English: {}, Malay: {}, Tamil: {} },
  pendingSundayTarget: null, // { section, date } from Normal Sunday QR code!

  jointEvents: [], // Includes both active (!archived) and backed-up (archived) events
  activeJointEventId: null,
  pendingJointEventId: null,
  pendingRestoreEvent: null,
  jointDeptFilter: 'ALL',
  jointLangSectionFilter: 'ALL',

  // Interactive Calendar Modal state
  calendarContext: 'normal', // 'normal' | 'joint'
  shareModalKind: 'normal', // 'normal' | 'joint'
  calendarViewYear: new Date().getFullYear(),
  calendarViewMonth: new Date().getMonth(),

  songs: [],
  trashedSongs: [],
  sidebarLibraryLimit: 120,
  lastFilteredLibraryCount: 0,
  legacySetlist: [],
  legacySetlistKeys: {},
  legacySetlistSortMode: 'custom',
  legacyCueNotes: {},
  legacyYoutubeLinks: {},
  legacyServingRoles: null,
  legacyRosterNames: {},
  legacyServiceTheme: '',
  legacyServiceNotes: '',
  legacyLeaderNames: [],
  legacyLeaderUids: [],
  jumpLeaderTargetDate: '',
  pasteSetlistParsed: null,
  selectedDownloadOption: '',
  songPrefs: {},

  // Boot Intro Lifecycle (Runs immediately during app load — NO separate loading page!)
  bootIntroState: 'idle', // 'idle' | 'playing' | 'revealed' | 'dismissed'
  bootDestination: 'pending', // 'pending' | 'app' | 'auth' | 'lang' | 'profile' | 'kicked'
  bootWaitingToEnter: false,
  bootPostEnterAction: null,

  // Super Admin Sandbox Inspect Mode (Zero Cloud/Local Writes; Full Restore on Exit!)
  inspectMode: {
    active: false,
    section: 'English',
    role: 'viewer', // 'viewer' | 'sunday_leader' | 'editor' | 'section_leader' | 'admin'
    langMode: 'auto'
  },
  inspectSnapshot: null,
  inspectCloudBuffer: {},

  // Serving Role & Adaptive Stage View
  servingRole: '', // '' | 'leader' | 'vocals' | 'drums' | 'piano1' | 'piano2' | 'guitar' | 'bass'
  bassShowFullChords: false,
  stageLyricsOnly: false,
  pendingQrRolePrompt: false,
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,

  // Stage tools runtime
  wakeLockSentinel: null,
  wakeLockEnabled: false,
  autoScrollActive: false,
  autoScrollSpeed: 1,
  autoScrollRaf: null,
  autoScrollAccum: 0,
  bpmTimer: null,
  bpmRunning: false,
  bpmBeat: 0,
  bpmOverride: null,
  bpmSoundEnabled: false,
  audioCtx: null,

  ui: {
    lang: 'zh', // 'zh' | 'en' | 'ms' | 'ta'
    currentSongId: null,
    activeTab: 'setlist',
    searchQuery: '',
    fontSize: 20,
    chordColor: 'yellow',
    themeMode: 'night',
    stageFocus: false,
    sidebarCollapsedDesktop: false,
    transposeExpanded: false,
    sidebarToolsExpanded: false
  }
};

let unsubscribers = [];
let leaderUnsubscribers = [];
let setlistUnsub = null;
let sessionActive = false;
let introTimers = [];
let welcomeTimers = [];
let welcomeCounterRaf = null;
let welcomeOnEnterCallback = null;
let welcomeReadyToEnter = false;
let focusExitHideTimer = null;
let focusLastScrollTop = 0;
let focusTouchStartY = null;

function isRealAdmin() {
  return Boolean(state.isAdmin);
}

function isEffectiveAdmin() {
  if (state.inspectMode.active) {
    return state.inspectMode.role === 'admin';
  }
  return Boolean(state.isAdmin);
}

function isSectionLeader() {
  if (state.inspectMode.active) {
    return state.inspectMode.role === 'section_leader';
  }
  return Boolean(
    !state.isAdmin &&
    state.isApprovedEditor &&
    state.editorRole === 'section_leader' &&
    ['Chinese', 'English', 'Malay', 'Tamil'].includes(state.leaderSection)
  );
}

function getEffectiveLeaderSection() {
  if (state.inspectMode.active && state.inspectMode.role === 'section_leader') {
    return state.inspectMode.section;
  }
  return state.leaderSection;
}

function isJointDirector() {
  if (state.inspectMode.active) {
    return false;
  }
  return Boolean(
    !state.isAdmin &&
    state.isApprovedEditor &&
    state.editorRole === 'joint_director'
  );
}

function canEditSongs() {
  if (state.inspectMode.active) {
    return ['editor', 'section_leader', 'admin'].includes(state.inspectMode.role);
  }
  return Boolean(state.isAdmin || state.isApprovedEditor);
}

/**
 * Checks whether the current active user is auto-authorized as the Worship Leader (领诗)
 * for a specific Sunday setlist or Joint Event document (mirrors firestore.rules exactly).
 */
function isDesignatedLeaderForDoc(docObj) {
  if (state.inspectMode.active) {
    return state.inspectMode.role === 'sunday_leader';
  }
  if (!docObj || !state.user || !state.myProfile || state.myProfile.kicked) return false;
  const uids = Array.isArray(docObj.leaderUids) ? docObj.leaderUids : [];
  if (uids.length > 0) {
    return uids.includes(state.user.uid);
  }
  const names = Array.isArray(docObj.leaderNames) ? docObj.leaderNames : [];
  if (names.length === 0) return false;
  const myName = String(state.myProfile.name || '').trim().toLowerCase();
  const myDisp = String(state.myProfile.displayName || state.user.displayName || '').trim().toLowerCase();
  const myNameFirst = myName ? myName.split(/\s+/)[0] : '';
  const myDispFirst = myDisp ? myDisp.split(/\s+/)[0] : '';
  return (
    (myName && names.includes(myName)) ||
    (myDisp && names.includes(myDisp)) ||
    (myNameFirst && names.includes(myNameFirst)) ||
    (myDispFirst && names.includes(myDispFirst))
  );
}

function isDesignatedCurrentSetlistLeader() {
  if (state.inspectMode.active) {
    return state.inspectMode.role === 'sunday_leader';
  }
  if (state.mode === 'joint') {
    const evt = getActiveJointEvent();
    return Boolean(evt && !evt.archived && isDesignatedLeaderForDoc(evt));
  }
  const cfg = getActiveNormalSetlistConfig();
  return Boolean(cfg && isDesignatedLeaderForDoc(cfg));
}

function canManageCurrentSetlist() {
  return Boolean(canEditSongs() || isDesignatedCurrentSetlistLeader());
}

/**
 * Finds the earliest upcoming Sunday (on or after today) where the signed-in member
 * is assigned as the Worship Leader (领诗) in their active section.
 */
function findMyUpcomingLeaderDuty() {
  if (state.inspectMode.active) return null;
  if (!state.user || !state.myProfile || state.mode !== 'normal') return null;
  const todayIso = toIsoDate(new Date());
  const secMap = state.sundaySetlistsBySection[state.activeSection] || {};
  const candidates = Object.values(secMap)
    .filter((docObj) => docObj && docObj.date >= todayIso && isDesignatedLeaderForDoc(docObj))
    .sort((a, b) => a.date.localeCompare(b.date));
  return candidates[0] || null;
}

function canOpenAdminPanel() {
  return Boolean(isEffectiveAdmin() || isSectionLeader());
}

/**
 * Only Super Admin OR appointed Joint Worship Director (联合敬拜负责人)
 * can confirm deleting (archiving with cloud backup) a Joint Event on Exit,
 * and restore a backed-up Joint Event on Re-Entry!
 */
function canArchiveJointEvents() {
  return Boolean(isEffectiveAdmin() || isJointDirector());
}

function sectionFromProfile(profile) {
  if (profile?.section === 'English') return 'English';
  if (profile?.section === 'Malay') return 'Malay';
  if (profile?.section === 'Tamil') return 'Tamil';
  return 'Chinese';
}

function sectionFromLang(lang) {
  if (lang === 'en') return 'English';
  if (lang === 'ms') return 'Malay';
  if (lang === 'ta') return 'Tamil';
  return 'Chinese';
}

function hasExplicitUrlLangOrSection() {
  try {
    const params = new URLSearchParams(window.location.search);
    const qpLang = params.get('lang');
    if (qpLang === 'zh' || qpLang === 'en' || qpLang === 'ms' || qpLang === 'ta') return true;
    const qpSec = params.get('section');
    if (['Chinese', 'English', 'Malay', 'Tamil'].includes(qpSec)) return true;
  } catch {}
  if (state.pendingSundayTarget?.section && ['Chinese', 'English', 'Malay', 'Tamil'].includes(state.pendingSundayTarget.section)) {
    return true;
  }
  return false;
}

function needsFirstVisitLanguageGate() {
  return !safeGetStorage(STORAGE_KEYS.LANG_CHOSEN) && !hasExplicitUrlLangOrSection();
}

// DOM Elements
const el = {
  loginWelcomeOverlay: document.getElementById('login-welcome-overlay'),
  welcomeEyebrow: document.getElementById('welcome-eyebrow'),
  welcomeTitle: document.getElementById('welcome-title'),
  welcomeMember: document.getElementById('welcome-member'),
  welcomeSub: document.getElementById('welcome-sub'),
  welcomeMarquee1: document.getElementById('welcome-marquee-1'),
  welcomeMarquee2: document.getElementById('welcome-marquee-2'),
  welcomeMarquee3: document.getElementById('welcome-marquee-3'),
  welcomeMarquee4: document.getElementById('welcome-marquee-4'),
  riStackBox: document.getElementById('ri-stack-box'),
  riCoversLayer: document.getElementById('ri-covers-layer'),
  riCounterNum: document.getElementById('ri-counter-num'),
  btnWelcomeEnter: document.getElementById('btn-welcome-enter'),
  welcomeEnterLabel: document.getElementById('welcome-enter-label'),
  welcomeFooterCopy: document.getElementById('welcome-footer-copy'),

  jointIntroOverlay: document.getElementById('joint-intro-overlay'),
  jointIntroText: document.getElementById('joint-intro-text'),

  authLoading: document.getElementById('auth-loading'),
  authGate: document.getElementById('auth-gate'),
  authGateTitle: document.getElementById('auth-gate-title'),
  authGateSub: document.getElementById('auth-gate-sub'),
  authGateDesc: document.getElementById('auth-gate-desc'),
  btnGoogleLogin: document.getElementById('btn-google-login'),
  btnGoogleLoginLabel: document.getElementById('btn-google-login-label'),
  btnAuthChangeLang: document.getElementById('btn-auth-change-lang'),
  authError: document.getElementById('auth-error'),

  langGate: document.getElementById('lang-gate'),
  btnChooseZh: document.getElementById('btn-choose-zh'),
  btnChooseEn: document.getElementById('btn-choose-en'),
  btnChooseMs: document.getElementById('btn-choose-ms'),
  btnChooseTa: document.getElementById('btn-choose-ta'),

  profileGate: document.getElementById('profile-gate'),
  profileGateTitle: document.getElementById('profile-gate-title'),
  profileGateSub: document.getElementById('profile-gate-sub'),
  labelProfileName: document.getElementById('label-profile-name'),
  labelProfileSection: document.getElementById('label-profile-section'),
  secOptChinese: document.getElementById('sec-opt-chinese'),
  secOptEnglish: document.getElementById('sec-opt-english'),
  secOptMalay: document.getElementById('sec-opt-malay'),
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

  guestPdfGate: document.getElementById('guest-pdf-gate'),
  guestPdfTitle: document.getElementById('guest-pdf-title'),
  guestPdfSub: document.getElementById('guest-pdf-sub'),
  guestPdfStatus: document.getElementById('guest-pdf-status'),
  guestSongPreview: document.getElementById('guest-song-preview'),
  btnGuestDownloadPdf: document.getElementById('btn-guest-download-pdf'),
  btnGuestReadInline: document.getElementById('btn-guest-read-inline'),
  guestInlineLyrics: document.getElementById('guest-inline-lyrics'),
  btnGuestGoMusician: document.getElementById('btn-guest-go-musician'),

  appShell: document.getElementById('app'),

  sidebar: document.getElementById('sidebar'),
  sidebarBackdrop: document.getElementById('sidebar-backdrop'),
  brandTitle: document.getElementById('brand-title'),
  brandSub: document.getElementById('brand-sub'),
  btnOpenSidebar: document.getElementById('btn-open-sidebar'),
  btnCloseSidebar: document.getElementById('btn-close-sidebar'),

  sidebarToolsDrawer: document.getElementById('sidebar-tools-drawer'),
  btnToggleSidebarTools: document.getElementById('btn-toggle-sidebar-tools'),
  sidebarToolsLabel: document.getElementById('sidebar-tools-label'),
  sidebarToolsSummary: document.getElementById('sidebar-tools-summary'),
  sidebarToolsStateText: document.getElementById('sidebar-tools-state-text'),
  sidebarLibraryControls: document.getElementById('sidebar-library-controls'),

  btnToggleJointMode: document.getElementById('btn-toggle-joint-mode'),

  normalCalendarBar: document.getElementById('normal-calendar-bar'),
  btnOpenNormalCalendar: document.getElementById('btn-open-normal-calendar'),
  normalDateLabel: document.getElementById('normal-date-label'),
  btnOpenSundayRoster: document.getElementById('btn-open-sunday-roster'),
  btnShareNormalQr: document.getElementById('btn-share-normal-qr'),

  jointEventControls: document.getElementById('joint-event-controls'),
  jointEventSelect: document.getElementById('joint-event-select'),
  btnOpenJointCalendar: document.getElementById('btn-open-joint-calendar'),
  btnNewJointEvent: document.getElementById('btn-new-joint-event'),
  btnEditJointEvent: document.getElementById('btn-edit-joint-event'),
  btnShareJointEvent: document.getElementById('btn-share-joint-event'),

  tabSetlist: document.getElementById('tab-setlist'),
  tabLibrary: document.getElementById('tab-library'),
  tabSetlistLabel: document.getElementById('tab-setlist-label'),
  tabLibraryLabel: document.getElementById('tab-library-label'),
  setlistCount: document.getElementById('setlist-count'),
  libraryCount: document.getElementById('library-count'),

  jointDeptFilter: document.getElementById('joint-dept-filter'),
  deptPillAll: document.getElementById('dept-pill-all'),
  deptPillZh: document.getElementById('dept-pill-zh'),
  deptPillEn: document.getElementById('dept-pill-en'),
  deptPillMs: document.getElementById('dept-pill-ms'),
  deptPillTa: document.getElementById('dept-pill-ta'),

  searchWrap: document.getElementById('search-wrap'),
  songSearch: document.getElementById('song-search'),
  setlistTools: document.getElementById('setlist-tools'),
  btnPasteSetlist: document.getElementById('btn-paste-setlist'),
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
  btnOpenInspectSidebar: document.getElementById('btn-open-inspect-sidebar'),
  adminManageLabel: document.getElementById('admin-manage-label'),
  adminPendingBadgeSidebar: document.getElementById('admin-pending-badge-sidebar'),

  inspectModeBanner: document.getElementById('inspect-mode-banner'),
  inspectBannerDesc: document.getElementById('inspect-banner-desc'),
  inspectQuickSection: document.getElementById('inspect-quick-section'),
  inspectQuickRole: document.getElementById('inspect-quick-role'),
  btnExitInspect: document.getElementById('btn-exit-inspect'),

  jointModeBanner: document.getElementById('joint-mode-banner'),
  jointBannerInfo: document.getElementById('joint-banner-info'),
  btnExitJointBanner: document.getElementById('btn-exit-joint-banner'),

  songTitle: document.getElementById('song-title'),
  btnBpmFlash: document.getElementById('btn-bpm-flash'),
  bpmText: document.getElementById('bpm-text'),
  metronomeStrip: document.getElementById('metronome-strip'),
  btnBpmMinus: document.getElementById('btn-bpm-minus'),
  btnBpmPlus: document.getElementById('btn-bpm-plus'),
  btnBpmSound: document.getElementById('btn-bpm-sound'),
  offlineStatusBadge: document.getElementById('offline-status-badge'),
  songMeta: document.getElementById('song-meta'),
  btnServingRole: document.getElementById('btn-serving-role'),
  btnStageLyricsOnly: document.getElementById('btn-stage-lyrics-only'),
  btnFontDown: document.getElementById('btn-font-down'),
  btnFontUp: document.getElementById('btn-font-up'),
  fontSizeLabel: document.getElementById('font-size-label'),
  btnWakeLock: document.getElementById('btn-wake-lock'),
  btnAutoScroll: document.getElementById('btn-auto-scroll'),
  btnScrollSpeed: document.getElementById('btn-scroll-speed'),
  btnThemeMode: document.getElementById('btn-theme-mode'),
  btnChordColor: document.getElementById('btn-chord-color'),
  btnDownloadPdf: document.getElementById('btn-download-pdf'),
  langSwitcherPanel: document.getElementById('lang-switcher-panel'),
  btnLangToggle: document.getElementById('btn-lang-toggle'),
  langToggleLabel: document.getElementById('lang-toggle-label'),
  langDropdownMenu: document.getElementById('lang-dropdown-menu'),
  btnOpenInspect: document.getElementById('btn-open-inspect'),
  btnOpenAdmin: document.getElementById('btn-open-admin'),
  adminHeaderLabel: document.getElementById('admin-header-label'),
  adminPendingBadge: document.getElementById('admin-pending-badge'),
  btnEditCurrent: document.getElementById('btn-edit-current'),
  btnStageFocus: document.getElementById('btn-stage-focus'),
  btnExitFocus: document.getElementById('btn-exit-focus'),

  transposeToolbar: document.getElementById('transpose-toolbar'),
  btnToggleTranspose: document.getElementById('btn-toggle-transpose'),
  transposeToggleLabel: document.getElementById('transpose-toggle-label'),
  transposeSummaryKey: document.getElementById('transpose-summary-key'),
  transposeStateText: document.getElementById('transpose-state-text'),

  keyButtons: document.getElementById('key-buttons'),
  btnTransposeDown: document.getElementById('btn-transpose-down'),
  btnTransposeUp: document.getElementById('btn-transpose-up'),
  btnTransposeReset: document.getElementById('btn-transpose-reset'),
  btnBroadcastKey: document.getElementById('btn-broadcast-key'),
  labelCapo: document.getElementById('label-capo'),
  capoSelect: document.getElementById('capo-select'),
  keyStatusBadge: document.getElementById('key-status-badge'),

  leaderDutyBanner: document.getElementById('leader-duty-banner'),
  leaderDutyText: document.getElementById('leader-duty-text'),
  btnJumpLeaderSunday: document.getElementById('btn-jump-leader-sunday'),

  roleModeBar: document.getElementById('role-mode-bar'),
  roleModeText: document.getElementById('role-mode-text'),
  btnRoleModeAction: document.getElementById('btn-role-mode-action'),
  btnRoleModeSwitch: document.getElementById('btn-role-mode-switch'),

  normalRosterDetails: document.getElementById('normal-roster-details'),
  normalRosterSummary: document.getElementById('normal-roster-summary'),
  normalRosterChips: document.getElementById('normal-roster-chips'),
  normalServiceNotes: document.getElementById('normal-service-notes'),

  songCueBar: document.getElementById('song-cue-bar'),
  songCueLabel: document.getElementById('song-cue-label'),
  songCueText: document.getElementById('song-cue-text'),
  linkSongYt: document.getElementById('link-song-yt'),
  btnEditSongYt: document.getElementById('btn-edit-song-yt'),
  btnEditSongCue: document.getElementById('btn-edit-song-cue'),

  jointStageExtras: document.getElementById('joint-stage-extras'),
  jointRosterDetails: document.getElementById('joint-roster-details'),
  jointRosterSummary: document.getElementById('joint-roster-summary'),
  jointRosterText: document.getElementById('joint-roster-text'),
  jointLangFilter: document.getElementById('joint-lang-filter'),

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
  songSectionField: document.getElementById('song-section-field'),
  inputSongSection: document.getElementById('input-song-section'),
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
  projSectionTitle: document.getElementById('proj-section-title'),
  projSetlistRow: document.getElementById('proj-setlist-row'),
  btnProjSingleTxt: document.getElementById('btn-proj-single-txt'),
  btnProjSinglePptx: document.getElementById('btn-proj-single-pptx'),
  btnProjSetlistTxt: document.getElementById('btn-proj-setlist-txt'),
  btnProjSetlistPptx: document.getElementById('btn-proj-setlist-pptx'),
  btnCancelPdfModal: document.getElementById('btn-cancel-pdf-modal'),
  btnConfirmDownload: document.getElementById('btn-confirm-download'),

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
  adminModalTitle: document.getElementById('admin-modal-title'),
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

  jointEventModal: document.getElementById('joint-event-modal'),
  jointEventModalTitle: document.getElementById('joint-event-modal-title'),
  btnCloseJointModal: document.getElementById('btn-close-joint-modal'),
  btnCancelJointModal: document.getElementById('btn-cancel-joint-modal'),
  jointEventForm: document.getElementById('joint-event-form'),
  editJointEventId: document.getElementById('edit-joint-event-id'),
  inputEventTitle: document.getElementById('input-event-title'),
  inputEventDate: document.getElementById('input-event-date'),
  inputEventRoster: document.getElementById('input-event-roster'),

  calendarModal: document.getElementById('calendar-modal'),
  calendarModalTitle: document.getElementById('calendar-modal-title'),
  btnCloseCalendarModal: document.getElementById('btn-close-calendar-modal'),
  btnCalPrevMonth: document.getElementById('btn-cal-prev-month'),
  calMonthLabel: document.getElementById('cal-month-label'),
  btnCalNextMonth: document.getElementById('btn-cal-next-month'),
  btnCalThisSunday: document.getElementById('btn-cal-this-sunday'),
  calWeekdays: document.getElementById('cal-weekdays'),
  calDaysGrid: document.getElementById('cal-days-grid'),
  calDaySummary: document.getElementById('cal-day-summary'),

  jointExitModal: document.getElementById('joint-exit-modal'),
  btnCloseJointExit: document.getElementById('btn-close-joint-exit'),
  jointExitDesc: document.getElementById('joint-exit-desc'),
  btnExitKeepEvent: document.getElementById('btn-exit-keep-event'),
  btnExitArchiveEvent: document.getElementById('btn-exit-archive-event'),

  jointRestoreModal: document.getElementById('joint-restore-modal'),
  btnCloseJointRestore: document.getElementById('btn-close-joint-restore'),
  jointRestoreDesc: document.getElementById('joint-restore-desc'),
  btnDismissRestoreEvent: document.getElementById('btn-dismiss-restore-event'),
  btnConfirmRestoreEvent: document.getElementById('btn-confirm-restore-event'),

  shareTypeModal: document.getElementById('share-type-modal'),
  shareTypeTitle: document.getElementById('share-type-title'),
  btnCloseShareType: document.getElementById('btn-close-share-type'),
  shareTypeDesc: document.getElementById('share-type-desc'),
  btnSharePickMusician: document.getElementById('btn-share-pick-musician'),
  shareTypeMusicianTitle: document.getElementById('share-type-musician-title'),
  shareTypeMusicianSub: document.getElementById('share-type-musician-sub'),
  btnSharePickGuest: document.getElementById('btn-share-pick-guest'),
  shareTypeGuestTitle: document.getElementById('share-type-guest-title'),
  shareTypeGuestSub: document.getElementById('share-type-guest-sub'),

  eventShareModal: document.getElementById('event-share-modal'),
  eventShareTitle: document.getElementById('event-share-title'),
  btnCloseShareModal: document.getElementById('btn-close-share-modal'),
  eventShareDesc: document.getElementById('event-share-desc'),
  shareRolesPreview: document.getElementById('share-roles-preview'),
  btnShareEditRoster: document.getElementById('btn-share-edit-roster'),
  eventQrImg: document.getElementById('event-qr-img'),
  eventShareUrl: document.getElementById('event-share-url'),
  btnCopyEventUrl: document.getElementById('btn-copy-event-url'),

  servingRoleModal: document.getElementById('serving-role-modal'),
  roleModalTitle: document.getElementById('role-modal-title'),
  roleModalSub: document.getElementById('role-modal-sub'),
  rolePickerGrid: document.getElementById('role-picker-grid'),
  btnRoleClear: document.getElementById('btn-role-clear'),
  btnCloseRoleModal: document.getElementById('btn-close-role-modal'),

  sundayRosterModal: document.getElementById('sunday-roster-modal'),
  sundayRosterTitle: document.getElementById('sunday-roster-title'),
  sundayRosterHint: document.getElementById('sunday-roster-hint'),
  sundayRosterForm: document.getElementById('sunday-roster-form'),
  rosterPasteBox: document.getElementById('roster-paste-box'),
  inputRosterPaste: document.getElementById('input-roster-paste'),
  btnParseRoster: document.getElementById('btn-parse-roster'),
  rosterParseStatus: document.getElementById('roster-parse-status'),
  rosterDetectedMeta: document.getElementById('roster-detected-meta'),
  inputRosterDate: document.getElementById('input-roster-date'),
  inputRosterTheme: document.getElementById('input-roster-theme'),
  sundayRosterList: document.getElementById('sunday-roster-list'),
  rosterLeaderGrantBox: document.getElementById('roster-leader-grant-box'),
  rosterLeaderGrantStatus: document.getElementById('roster-leader-grant-status'),
  rosterLeaderUidWrap: document.getElementById('roster-leader-uid-wrap'),
  selectRosterLeaderUid: document.getElementById('select-roster-leader-uid'),
  rosterServiceNotesWrap: document.getElementById('roster-service-notes-wrap'),
  inputRosterServiceNotes: document.getElementById('input-roster-service-notes'),
  btnSaveSundayRoster: document.getElementById('btn-save-sunday-roster'),
  btnCloseSundayRoster: document.getElementById('btn-close-sunday-roster'),
  btnCancelSundayRoster: document.getElementById('btn-cancel-sunday-roster'),

  pasteSetlistModal: document.getElementById('paste-setlist-modal'),
  pasteSetlistTitle: document.getElementById('paste-setlist-title'),
  btnClosePasteSetlist: document.getElementById('btn-close-paste-setlist'),
  btnCancelPasteSetlist: document.getElementById('btn-cancel-paste-setlist'),
  inputSetlistPaste: document.getElementById('input-setlist-paste'),
  btnParseSetlist: document.getElementById('btn-parse-setlist'),
  setlistParseStatus: document.getElementById('setlist-parse-status'),
  setlistImportConfig: document.getElementById('setlist-import-config'),
  setlistImportDateWrap: document.getElementById('setlist-import-date-wrap'),
  inputSetlistImportDate: document.getElementById('input-setlist-import-date'),
  selectSetlistImportMode: document.getElementById('select-setlist-import-mode'),
  setlistImportPreview: document.getElementById('setlist-import-preview'),
  btnConfirmImportSetlist: document.getElementById('btn-confirm-import-setlist'),

  inspectModeModal: document.getElementById('inspect-mode-modal'),
  btnCloseInspectModal: document.getElementById('btn-close-inspect-modal'),
  btnCancelInspectModal: document.getElementById('btn-cancel-inspect-modal'),
  inspectModeForm: document.getElementById('inspect-mode-form'),
  selectInspectSection: document.getElementById('select-inspect-section'),
  selectInspectRole: document.getElementById('select-inspect-role'),
  selectInspectLang: document.getElementById('select-inspect-lang'),

  chordDiagramModal: document.getElementById('chord-diagram-modal'),
  chordDiagramTitle: document.getElementById('chord-diagram-title'),
  chordDiagramSubtitle: document.getElementById('chord-diagram-subtitle'),
  chordDiagramBody: document.getElementById('chord-diagram-body'),
  btnCloseChordDiagram: document.getElementById('btn-close-chord-diagram'),

  toast: document.getElementById('toast')
};

// Helpers
function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function safeSetStorage(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

function safeGetStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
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

function normalizeZhTitleDedupeKey(title) {
  return String(title || '')
    .replace(/[\(（\[【][^\)）\]】]*[\)）\]】]/g, '')
    .replace(/[祢禰]/g, '你')
    .replace(/[^\u4e00-\u9fff]/g, '');
}

/**
 * Hybrid Catalog Merge:
 * Combines built-in Chinese worship catalog (DEFAULT_SONGS + CHINESE_WORSHIP_CATALOG)
 * with live Cloud Firestore overrides/custom songs, while honoring cloud soft-deletes (Trash).
 * Zero extra Firestore reads, instant offline availability, 100% editable & trash-recoverable!
 */
function mergeCatalogWithCloudSongs(cloudActive = [], cloudTrashed = []) {
  const trashedIds = new Set((cloudTrashed || []).map((s) => s.id));
  const byId = new Map();
  const cnKeyToId = new Map();

  for (const s of [
    ...DEFAULT_SONGS,
    ...CHINESE_WORSHIP_CATALOG,
    ...ENGLISH_WORSHIP_CATALOG,
    ...MALAY_WORSHIP_CATALOG,
    ...TAMIL_WORSHIP_CATALOG
  ]) {
    if (trashedIds.has(s.id)) continue;
    const item = { ...s, section: s.section || 'Chinese' };
    byId.set(item.id, item);
    if (item.section === 'Chinese') {
      const k = normalizeZhTitleDedupeKey(item.title);
      if (k && !cnKeyToId.has(k)) cnKeyToId.set(k, item.id);
    }
  }

  for (const s of cloudActive || []) {
    if (trashedIds.has(s.id)) continue;
    const sec = s.section || 'Chinese';
    // If cloud has a custom/edited Chinese song matching a built-in title under a different ID, replace built-in to avoid duplicates
    if (sec === 'Chinese' && !byId.has(s.id)) {
      const k = normalizeZhTitleDedupeKey(s.title);
      const existingBuiltInId = k ? cnKeyToId.get(k) : null;
      if (existingBuiltInId && existingBuiltInId.startsWith('cn-')) {
        byId.delete(existingBuiltInId);
      }
    }
    byId.set(s.id, { ...s, section: sec });
  }

  return [...byId.values()];
}

function getShortDeptTag(section) {
  const lang = state.ui.lang;
  if (section === 'English') return lang === 'zh' ? '英文部' : lang === 'ms' ? 'EN' : 'EN';
  if (section === 'Malay') return lang === 'zh' ? '马来文' : lang === 'ta' ? 'மலாய்' : 'BM';
  if (section === 'Tamil') return lang === 'zh' ? '淡米尔' : lang === 'ta' ? 'தமிழ்' : 'Tamil';
  if (section === 'Joint') return lang === 'zh' ? '联合' : lang === 'ms' ? 'Gabung' : lang === 'ta' ? 'இணைந்த' : 'Joint';
  return lang === 'zh' ? '中文部' : lang === 'ms' ? 'Cina' : lang === 'ta' ? 'சீன' : 'CN';
}

// Capture ?review=..., ?jointEvent=..., AND ?section=...&date=... BEFORE OAuth strips URL query params!
function capturePendingUrlParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const review = params.get('review');
    const uid = params.get('uid') || '';
    const jointEvent = params.get('jointEvent');
    const sectionParam = params.get('section');
    const dateParam = params.get('date');
    let dirty = false;

    if (review) {
      sessionStorage.setItem(REVIEW_SESSION_KEY, JSON.stringify({ review, uid }));
      dirty = true;
    }
    if (jointEvent) {
      sessionStorage.setItem(JOINT_EVENT_SESSION_KEY, jointEvent);
      state.pendingJointEventId = jointEvent;
      dirty = true;
    } else {
      const existingJoint = sessionStorage.getItem(JOINT_EVENT_SESSION_KEY);
      if (existingJoint) state.pendingJointEventId = existingJoint;
    }

    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      const validSec = ['Chinese', 'English', 'Malay', 'Tamil'].includes(sectionParam) ? sectionParam : '';
      const payload = { section: validSec, date: dateParam };
      sessionStorage.setItem(SUNDAY_TARGET_SESSION_KEY, JSON.stringify(payload));
      state.pendingSundayTarget = payload;
      dirty = true;
    } else {
      const existingSunday = sessionStorage.getItem(SUNDAY_TARGET_SESSION_KEY);
      if (existingSunday) {
        try { state.pendingSundayTarget = JSON.parse(existingSunday); } catch {}
      }
    }

    if (dirty || params.has('_refresh')) {
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  } catch {}
}

function loadPersonalPrefs() {
  try {
    const savedPrefs = JSON.parse(safeGetStorage(STORAGE_KEYS.SONG_PREFS) || 'null');
    if (savedPrefs && typeof savedPrefs === 'object') state.songPrefs = savedPrefs;

    const savedUi = JSON.parse(safeGetStorage(STORAGE_KEYS.UI_PREFS) || 'null');
    if (savedUi && typeof savedUi === 'object') {
      state.ui.lang = ['zh', 'en', 'ms', 'ta'].includes(savedUi.lang) ? savedUi.lang : 'zh';
      state.ui.fontSize = savedUi.fontSize || 20;
      state.ui.chordColor = savedUi.chordColor === 'cyan' ? 'cyan' : 'yellow';
      state.ui.themeMode = 'night'; // Always enter in Night Stage Mode by default
      state.ui.activeTab = savedUi.activeTab === 'library' ? 'library' : 'setlist';
      state.ui.currentSongId = savedUi.currentSongId || null;
      state.ui.sidebarCollapsedDesktop = Boolean(savedUi.sidebarCollapsedDesktop);
      state.ui.transposeExpanded = Boolean(savedUi.transposeExpanded);
      state.ui.sidebarToolsExpanded = Boolean(savedUi.sidebarToolsExpanded);
    }
    const savedRole = safeGetStorage(STORAGE_KEYS.SERVING_ROLE);
    if (savedRole && ALL_SERVING_ROLES.includes(savedRole)) {
      state.servingRole = savedRole;
      if (savedRole === 'vocals') state.stageLyricsOnly = true;
    }

    // Hydrate last known offline setlist/events snapshot for instant offline hall readiness
    const snap = JSON.parse(safeGetStorage(STORAGE_KEYS.OFFLINE_SNAPSHOT) || 'null');
    if (snap && typeof snap === 'object') {
      if (snap.sundaySetlistsBySection) {
        state.sundaySetlistsBySection = { Chinese: {}, English: {}, Malay: {}, Tamil: {}, ...snap.sundaySetlistsBySection };
      }
      if (Array.isArray(snap.legacySetlist)) state.legacySetlist = snap.legacySetlist;
      if (snap.legacySetlistKeys) state.legacySetlistKeys = snap.legacySetlistKeys;
      if (snap.legacyCueNotes) state.legacyCueNotes = snap.legacyCueNotes;
      if (snap.legacyYoutubeLinks) state.legacyYoutubeLinks = snap.legacyYoutubeLinks;
      if (Array.isArray(snap.legacyServingRoles)) state.legacyServingRoles = snap.legacyServingRoles;
      if (snap.legacyRosterNames) state.legacyRosterNames = snap.legacyRosterNames;
      if (Array.isArray(snap.jointEvents)) state.jointEvents = snap.jointEvents;
    }
  } catch {}
}

function saveOfflineSnapshot() {
  if (state.inspectMode.active) return;
  safeSetStorage(STORAGE_KEYS.OFFLINE_SNAPSHOT, JSON.stringify({
    sundaySetlistsBySection: state.sundaySetlistsBySection,
    legacySetlist: state.legacySetlist,
    legacySetlistKeys: state.legacySetlistKeys,
    legacyCueNotes: state.legacyCueNotes,
    legacyYoutubeLinks: state.legacyYoutubeLinks,
    legacyServingRoles: state.legacyServingRoles,
    legacyRosterNames: state.legacyRosterNames,
    jointEvents: state.jointEvents
  }));
}

function saveSongPrefs() {
  if (state.inspectMode.active) return;
  safeSetStorage(STORAGE_KEYS.SONG_PREFS, JSON.stringify(state.songPrefs));
}

function saveUiPrefs() {
  if (state.inspectMode.active) return;
  safeSetStorage(STORAGE_KEYS.UI_PREFS, JSON.stringify({
    lang: state.ui.lang,
    fontSize: state.ui.fontSize,
    chordColor: state.ui.chordColor,
    activeTab: state.ui.activeTab,
    currentSongId: state.ui.currentSongId,
    sidebarCollapsedDesktop: state.ui.sidebarCollapsedDesktop,
    transposeExpanded: state.ui.transposeExpanded,
    sidebarToolsExpanded: state.ui.sidebarToolsExpanded
  }));
}

// --- Super Admin Inspect Mode (Pure In-Memory Sandbox: Zero Cloud Writes, Full Restore on Exit!) ---
function resolveInspectLang(section, langMode) {
  if (langMode === 'zh' || langMode === 'en' || langMode === 'ms' || langMode === 'ta') return langMode;
  if (section === 'English') return 'en';
  if (section === 'Malay') return 'ms';
  if (section === 'Tamil') return 'ta';
  return 'zh';
}

function openInspectModeModal() {
  if (!isRealAdmin()) return;
  if (state.inspectMode.active) {
    el.selectInspectSection.value = state.inspectMode.section;
    el.selectInspectRole.value = state.inspectMode.role;
    el.selectInspectLang.value = state.inspectMode.langMode || 'auto';
  } else {
    el.selectInspectSection.value = state.activeSection === 'Chinese' ? 'English' : 'Chinese';
    el.selectInspectRole.value = 'viewer';
    el.selectInspectLang.value = 'auto';
  }
  el.inspectModeModal.hidden = false;
}

function closeInspectModeModal() {
  el.inspectModeModal.hidden = true;
}

function enterInspectMode({ section, role, langMode = 'auto' }) {
  if (!isRealAdmin()) return;
  const targetSec = ['Chinese', 'English', 'Malay', 'Tamil'].includes(section) ? section : 'Malay';
  const targetRole = ['viewer', 'sunday_leader', 'editor', 'section_leader', 'admin'].includes(role) ? role : 'viewer';

  // Take a complete deep snapshot ONLY on first entry (preserve original baseline when switching mid-inspect!)
  if (!state.inspectMode.active) {
    state.inspectCloudBuffer = {};
    state.inspectSnapshot = cloneData({
      mode: state.mode,
      activeSection: state.activeSection,
      selectedSundayDate: state.selectedSundayDate,
      servingRole: state.servingRole,
      bassShowFullChords: state.bassShowFullChords,
      stageLyricsOnly: state.stageLyricsOnly,
      jointDeptFilter: state.jointDeptFilter,
      jointLangSectionFilter: state.jointLangSectionFilter,
      activeJointEventId: state.activeJointEventId,
      myEditRequest: state.myEditRequest,
      ui: state.ui,
      songPrefs: state.songPrefs,
      songs: state.songs,
      trashedSongs: state.trashedSongs,
      sundaySetlistsBySection: state.sundaySetlistsBySection,
      legacySetlist: state.legacySetlist,
      legacySetlistKeys: state.legacySetlistKeys,
      legacySetlistSortMode: state.legacySetlistSortMode,
      legacyCueNotes: state.legacyCueNotes,
      legacyYoutubeLinks: state.legacyYoutubeLinks,
      legacyServingRoles: state.legacyServingRoles,
      legacyRosterNames: state.legacyRosterNames,
      legacyServiceTheme: state.legacyServiceTheme,
      legacyServiceNotes: state.legacyServiceNotes,
      legacyLeaderNames: state.legacyLeaderNames,
      legacyLeaderUids: state.legacyLeaderUids,
      jointEvents: state.jointEvents
    });
  }

  state.inspectMode = {
    active: true,
    section: targetSec,
    role: targetRole,
    langMode
  };

  state.mode = 'normal';
  state.activeSection = targetSec;
  state.ui.lang = resolveInspectLang(targetSec, langMode);
  state.ui.activeTab = 'library';
  state.ui.searchQuery = '';
  state.ui.currentSongId = null;
  state.servingRole = '';
  state.stageLyricsOnly = false;
  state.bassShowFullChords = false;
  state.myEditRequest = null;

  // Populate clean sandbox legacy setlist for inspected department
  const secDated = state.sundaySetlistsBySection[targetSec]?.[state.selectedSundayDate];
  state.legacySetlist = secDated ? [...(secDated.songIds || [])] : [];
  state.legacySetlistKeys = secDated ? { ...(secDated.setlistKeys || {}) } : {};
  state.legacySetlistSortMode = secDated?.sortMode || 'custom';
  state.legacyCueNotes = secDated ? { ...(secDated.cueNotes || {}) } : {};
  state.legacyYoutubeLinks = secDated ? { ...(secDated.youtubeLinks || {}) } : {};
  state.legacyServingRoles = secDated?.servingRoles ? [...secDated.servingRoles] : null;
  state.legacyRosterNames = secDated ? { ...(secDated.rosterNames || {}) } : {};
  state.legacyServiceTheme = secDated?.serviceTheme || '';
  state.legacyServiceNotes = secDated?.serviceNotes || '';

  applySingleLanguageToGates();
  ensureCurrentSongSelected();
  renderAll();
  showToast(`🧪 已进入「${formatSectionLabel(targetSec, '', 'zh')}」无痕巡检模式（操作不记录云端，退出恢复原状）`);
}

function exitInspectMode() {
  if (!state.inspectMode.active) return;
  const snap = state.inspectSnapshot;
  const buf = state.inspectCloudBuffer || {};

  state.inspectMode.active = false;
  state.inspectSnapshot = null;
  state.inspectCloudBuffer = {};

  if (snap) {
    state.mode = snap.mode;
    state.activeSection = snap.activeSection;
    state.selectedSundayDate = snap.selectedSundayDate;
    state.servingRole = snap.servingRole;
    state.bassShowFullChords = snap.bassShowFullChords;
    state.stageLyricsOnly = snap.stageLyricsOnly;
    state.jointDeptFilter = snap.jointDeptFilter;
    state.jointLangSectionFilter = snap.jointLangSectionFilter;
    state.activeJointEventId = snap.activeJointEventId;
    state.myEditRequest = snap.myEditRequest;
    state.ui = snap.ui;
    state.songPrefs = snap.songPrefs;
    state.songs = buf.songs ? mergeCatalogWithCloudSongs(buf.songs.active, buf.songs.trashed) : snap.songs;
    state.trashedSongs = buf.songs ? buf.songs.trashed : snap.trashedSongs;
    state.sundaySetlistsBySection = buf.sundaySetlists || snap.sundaySetlistsBySection;
    state.legacySetlist = snap.legacySetlist;
    state.legacySetlistKeys = snap.legacySetlistKeys;
    state.legacySetlistSortMode = snap.legacySetlistSortMode;
    state.legacyCueNotes = snap.legacyCueNotes;
    state.legacyYoutubeLinks = snap.legacyYoutubeLinks;
    state.legacyServingRoles = snap.legacyServingRoles;
    state.legacyRosterNames = snap.legacyRosterNames;
    state.legacyServiceTheme = snap.legacyServiceTheme;
    state.legacyServiceNotes = snap.legacyServiceNotes;
    state.legacyLeaderNames = snap.legacyLeaderNames;
    state.legacyLeaderUids = snap.legacyLeaderUids;
    state.jointEvents = buf.jointEvents || snap.jointEvents;
  }

  subscribeToActiveSectionSetlist();
  applySingleLanguageToGates();
  ensureCurrentSongSelected();
  renderAll();
  showToast('✅ 已退出巡检模式，所有部门歌库、歌单与设置均已恢复原状（未产生任何云端记录）！');
}

// --- Sandbox-Aware Cloud Persistence Wrappers (NEVER touch Firestore during Inspect Mode!) ---
async function persistSong(songObj, editorLabel) {
  if (state.inspectMode.active) {
    const clean = {
      ...songObj,
      section: songObj.section || state.activeSection,
      updatedAt: Date.now(),
      updatedBy: `${editorLabel} [巡检沙盒]`,
      deleted: false
    };
    const idx = state.songs.findIndex((s) => s.id === clean.id);
    if (idx >= 0) state.songs[idx] = clean;
    else state.songs.unshift(clean);
    renderAll();
    return;
  }
  await saveSongToCloud(songObj, editorLabel);
}

async function persistSoftDeleteSong(song, editorLabel) {
  if (state.inspectMode.active) {
    state.songs = state.songs.filter((s) => s.id !== song.id);
    state.trashedSongs.unshift({
      ...song,
      deleted: true,
      deletedAt: Date.now(),
      deletedBy: `${editorLabel} [巡检沙盒]`
    });
    ensureCurrentSongSelected();
    renderAll();
    return;
  }
  await softDeleteSongInCloud(song, editorLabel);
}

async function persistJointEvent(evt, userLabel, opts = {}) {
  if (state.inspectMode.active) {
    const updated = { ...evt, updatedAt: Date.now(), updatedBy: `${userLabel} [巡检沙盒]` };
    const idx = state.jointEvents.findIndex((e) => e.id === updated.id);
    if (idx >= 0) state.jointEvents[idx] = updated;
    else state.jointEvents.unshift(updated);
    renderAll();
    return;
  }
  await saveJointEventToCloud(evt, userLabel, opts);
}

async function persistArchiveJointEvent(evt, actor) {
  if (state.inspectMode.active) {
    const idx = state.jointEvents.findIndex((e) => e.id === evt.id);
    if (idx >= 0) {
      state.jointEvents[idx] = {
        ...state.jointEvents[idx],
        archived: true,
        archivedAt: Date.now(),
        archivedBy: `${actor} [巡检沙盒]`,
        restoreDismissed: false
      };
    }
    return;
  }
  await archiveJointEventAsBackup(evt, actor);
}

async function persistRestoreJointEvent(evt, actor) {
  if (state.inspectMode.active) {
    const idx = state.jointEvents.findIndex((e) => e.id === evt.id);
    if (idx >= 0) {
      state.jointEvents[idx] = { ...state.jointEvents[idx], archived: false };
    }
    renderAll();
    return;
  }
  await restoreArchivedJointEvent(evt, actor);
}

let toastTimer = null;
function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 3200);
}

// --- Normal Sunday Setlist State Resolution (Per-Date Calendar + Legacy Fallback) ---

function getActiveNormalSetlistConfig() {
  const secMap = state.sundaySetlistsBySection[state.activeSection] || {};
  const datedDoc = secMap[state.selectedSundayDate];
  if (datedDoc) {
    return {
      songIds: datedDoc.songIds || [],
      setlistKeys: datedDoc.setlistKeys || {},
      sortMode: datedDoc.sortMode === 'alpha' ? 'alpha' : 'custom',
      cueNotes: datedDoc.cueNotes || {},
      youtubeLinks: datedDoc.youtubeLinks || {},
      servingRoles: Array.isArray(datedDoc.servingRoles) ? datedDoc.servingRoles : null,
      rosterNames: datedDoc.rosterNames || {},
      serviceTheme: datedDoc.serviceTheme || '',
      serviceNotes: datedDoc.serviceNotes || '',
      leaderNames: Array.isArray(datedDoc.leaderNames) ? datedDoc.leaderNames : [],
      leaderUids: Array.isArray(datedDoc.leaderUids) ? datedDoc.leaderUids : [],
      isDatedDoc: true
    };
  }
  if (state.selectedSundayDate === getUpcomingSundayIso()) {
    return {
      songIds: state.legacySetlist || [],
      setlistKeys: state.legacySetlistKeys || {},
      sortMode: state.legacySetlistSortMode === 'alpha' ? 'alpha' : 'custom',
      cueNotes: state.legacyCueNotes || {},
      youtubeLinks: state.legacyYoutubeLinks || {},
      servingRoles: Array.isArray(state.legacyServingRoles) ? state.legacyServingRoles : null,
      rosterNames: state.legacyRosterNames || {},
      serviceTheme: state.legacyServiceTheme || '',
      serviceNotes: state.legacyServiceNotes || '',
      leaderNames: Array.isArray(state.legacyLeaderNames) ? state.legacyLeaderNames : [],
      leaderUids: Array.isArray(state.legacyLeaderUids) ? state.legacyLeaderUids : [],
      isDatedDoc: false
    };
  }
  return {
    songIds: [],
    setlistKeys: {},
    sortMode: 'custom',
    cueNotes: {},
    youtubeLinks: {},
    servingRoles: null,
    rosterNames: {},
    serviceTheme: '',
    serviceNotes: '',
    leaderNames: [],
    leaderUids: [],
    isDatedDoc: false
  };
}

async function saveCurrentNormalSetlist(overrides = {}, targetDateOverride = '') {
  const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(targetDateOverride)
    ? targetDateOverride
    : state.selectedSundayDate;
  const secMap = state.sundaySetlistsBySection[state.activeSection] || {};
  const existingTarget = secMap[targetDate];
  const cur = existingTarget
    ? {
      songIds: existingTarget.songIds || [],
      setlistKeys: existingTarget.setlistKeys || {},
      sortMode: existingTarget.sortMode === 'alpha' ? 'alpha' : 'custom',
      cueNotes: existingTarget.cueNotes || {},
      youtubeLinks: existingTarget.youtubeLinks || {},
      servingRoles: Array.isArray(existingTarget.servingRoles) ? existingTarget.servingRoles : null,
      rosterNames: existingTarget.rosterNames || {},
      serviceTheme: existingTarget.serviceTheme || '',
      serviceNotes: existingTarget.serviceNotes || '',
      leaderNames: Array.isArray(existingTarget.leaderNames) ? existingTarget.leaderNames : [],
      leaderUids: Array.isArray(existingTarget.leaderUids) ? existingTarget.leaderUids : []
    }
    : (targetDate === state.selectedSundayDate
      ? getActiveNormalSetlistConfig()
      : {
        songIds: [],
        setlistKeys: {},
        sortMode: 'custom',
        cueNotes: {},
        youtubeLinks: {},
        servingRoles: null,
        rosterNames: {},
        serviceTheme: '',
        serviceNotes: '',
        leaderNames: [],
        leaderUids: []
      });

  const isLeaderOnly = !canEditSongs();
  const merged = {
    songIds: overrides.songIds !== undefined ? overrides.songIds : cur.songIds,
    setlistKeys: overrides.setlistKeys !== undefined ? overrides.setlistKeys : cur.setlistKeys,
    sortMode: overrides.sortMode !== undefined ? overrides.sortMode : cur.sortMode,
    cueNotes: overrides.cueNotes !== undefined ? overrides.cueNotes : cur.cueNotes,
    youtubeLinks: overrides.youtubeLinks !== undefined ? overrides.youtubeLinks : cur.youtubeLinks,
    servingRoles: overrides.servingRoles !== undefined ? overrides.servingRoles : cur.servingRoles,
    rosterNames: overrides.rosterNames !== undefined ? overrides.rosterNames : cur.rosterNames,
    serviceTheme: overrides.serviceTheme !== undefined ? overrides.serviceTheme : cur.serviceTheme,
    serviceNotes: overrides.serviceNotes !== undefined ? overrides.serviceNotes : cur.serviceNotes,
    leaderNames: overrides.leaderNames !== undefined ? overrides.leaderNames : cur.leaderNames,
    leaderUids: overrides.leaderUids !== undefined ? overrides.leaderUids : cur.leaderUids,
    isDesignatedLeaderOnly: isLeaderOnly
  };
  const userEmail = state.user?.email || 'editor';
  if (state.inspectMode.active) {
    if (!state.sundaySetlistsBySection[state.activeSection]) {
      state.sundaySetlistsBySection[state.activeSection] = {};
    }
    state.sundaySetlistsBySection[state.activeSection][targetDate] = {
      id: `${state.activeSection}_${targetDate}`,
      section: state.activeSection,
      date: targetDate,
      ...merged,
      updatedAt: Date.now(),
      updatedBy: `${userEmail} [巡检沙盒]`
    };
    if (targetDate === getUpcomingSundayIso()) {
      state.legacySetlist = [...merged.songIds];
      state.legacySetlistKeys = { ...merged.setlistKeys };
      state.legacySetlistSortMode = merged.sortMode;
      state.legacyCueNotes = { ...merged.cueNotes };
      state.legacyYoutubeLinks = { ...merged.youtubeLinks };
      state.legacyServingRoles = merged.servingRoles ? [...merged.servingRoles] : null;
      state.legacyRosterNames = { ...merged.rosterNames };
      state.legacyServiceTheme = merged.serviceTheme || '';
      state.legacyServiceNotes = merged.serviceNotes || '';
    }
    renderAll();
    return;
  }
  await saveSundaySetlistForDateToCloud(
    state.activeSection,
    targetDate,
    merged,
    userEmail
  );
  if (targetDate === getUpcomingSundayIso()) {
    try {
      await saveSetlistConfigToCloud(
        state.activeSection,
        merged,
        userEmail
      );
    } catch (err) {
      // If a designated Sunday leader only has permission on sundaySetlists/{docId} and config/setlist hasn't synced leaderNames yet, don't block the Sunday save
      if (!isLeaderOnly) throw err;
      console.warn('Legacy setlist mirror skipped for designated leader:', err);
    }
  }
}

// --- Serving Role & Roster Helpers ---
function getRoleLabel(roleKey) {
  const meta = SERVING_ROLE_META[roleKey];
  if (!meta) return roleKey;
  return tr(meta.titleKey);
}

function getActiveServiceRosterData() {
  if (state.mode === 'joint') {
    const evt = getActiveJointEvent();
    const roles = Array.isArray(evt?.servingRoles) && evt.servingRoles.length > 0
      ? evt.servingRoles.filter((r) => ALL_SERVING_ROLES.includes(r))
      : [...ALL_SERVING_ROLES];
    return {
      roles: roles.length > 0 ? roles : [...ALL_SERVING_ROLES],
      rosterNames: evt?.rosterNames || {},
      isCustom: Array.isArray(evt?.servingRoles) && evt.servingRoles.length > 0
    };
  }
  const cfg = getActiveNormalSetlistConfig();
  const roles = Array.isArray(cfg.servingRoles) && cfg.servingRoles.length > 0
    ? cfg.servingRoles.filter((r) => ALL_SERVING_ROLES.includes(r))
    : [...ALL_SERVING_ROLES];
  return {
    roles: roles.length > 0 ? roles : [...ALL_SERVING_ROLES],
    rosterNames: cfg.rosterNames || {},
    isCustom: Array.isArray(cfg.servingRoles) && cfg.servingRoles.length > 0
  };
}

function applyServingRole(roleKey, { silent = false } = {}) {
  const clean = ALL_SERVING_ROLES.includes(roleKey) ? roleKey : '';
  const prevRole = state.servingRole;
  state.servingRole = clean;
  if (!state.inspectMode.active) {
    safeSetStorage(STORAGE_KEYS.SERVING_ROLE, clean);
  }

  if (clean === 'vocals') {
    state.stageLyricsOnly = true;
  } else if (prevRole === 'vocals' && clean && clean !== 'vocals') {
    state.stageLyricsOnly = false;
  }
  if (clean === 'bass') {
    state.bassShowFullChords = false;
    state.stageLyricsOnly = false;
  }

  applyUiPreferences();
  renderStage();

  if (!silent) {
    if (!clean) {
      showToast(state.ui.lang === 'en' ? 'Switched to General View' : '已切回普通浏览视图');
    } else {
      const meta = SERVING_ROLE_META[clean];
      showToast(`${meta.icon} ${getRoleLabel(clean)} · ${tr(meta.hintKey)}`);
    }
  }
}

function openServingRoleModal() {
  const { roles, rosterNames } = getActiveServiceRosterData();
  el.roleModalTitle.textContent = tr('roleModalTitle');
  el.roleModalSub.textContent = tr('roleModalSub');
  el.btnRoleClear.textContent = tr('roleClearBtn');
  el.rolePickerGrid.innerHTML = '';

  for (const roleKey of roles) {
    const meta = SERVING_ROLE_META[roleKey];
    if (!meta) continue;
    const assignedName = (rosterNames[roleKey] || '').trim();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `role-card-btn${state.servingRole === roleKey ? ' selected' : ''}`;
    btn.innerHTML = `
      <div class="role-card-top">
        <span class="role-card-title">${meta.icon} ${escapeHtml(tr(meta.titleKey))}</span>
        ${assignedName ? `<span class="role-card-member">${escapeHtml(assignedName)}</span>` : ''}
      </div>
      <div class="role-card-hint">${escapeHtml(tr(meta.hintKey))}</div>
    `;
    btn.addEventListener('click', () => {
      applyServingRole(roleKey);
      closeServingRoleModal();
    });
    el.rolePickerGrid.appendChild(btn);
  }
  el.servingRoleModal.hidden = false;
}

function closeServingRoleModal() {
  el.servingRoleModal.hidden = true;
}

function updateRosterLeaderGrantPreview() {
  const leaderInput = el.sundayRosterList.querySelector('input[data-roster-name="leader"]');
  const leaderText = (leaderInput?.value || '').trim();
  const leaderNames = extractNormalizedLeaderNames(leaderText);
  const canEdit = canEditSongs();

  if (!canEdit) {
    el.rosterLeaderGrantBox.hidden = true;
    return;
  }
  el.rosterLeaderGrantBox.hidden = false;

  if (leaderNames.length === 0) {
    el.rosterLeaderGrantStatus.textContent = state.ui.lang === 'en'
      ? 'Enter a Worship Leader name above to automatically grant them song-selection & key-broadcast access for this Sunday.'
      : '填写上方「领诗」姓名后，保存时将自动赋予该领诗本主日的选歌、排歌单、广播定调与写提示权限。';
    el.rosterLeaderUidWrap.hidden = !state.isAdmin;
    return;
  }

  const matchedUsers = state.isAdmin ? matchLeaderUsersFromDirectory(leaderNames, state.allUsers) : [];
  if (state.isAdmin && el.selectRosterLeaderUid) {
    el.rosterLeaderUidWrap.hidden = false;
    // Auto-select best matched member if dropdown is still on auto
    if (matchedUsers.length > 0 && !el.selectRosterLeaderUid.dataset.userTouched) {
      el.selectRosterLeaderUid.value = matchedUsers[0].uid;
    }
    const chosenUid = el.selectRosterLeaderUid.value;
    const chosenUser = chosenUid ? state.allUsers.find((u) => u.uid === chosenUid) : null;
    if (chosenUser) {
      el.rosterLeaderGrantStatus.innerHTML =
        `✅ 已匹配账号 <strong>${escapeHtml(chosenUser.name || chosenUser.displayName)}</strong> (${escapeHtml(chosenUser.email)}) — 保存后将自动解锁本主日<strong>选歌、排歌单与设主日定调</strong>权限！`;
      return;
    }
  } else {
    el.rosterLeaderUidWrap.hidden = true;
  }

  el.rosterLeaderGrantStatus.innerHTML =
    `✅ 已按领诗姓名 <strong>${escapeHtml(leaderText)}</strong> 自动预设权限 — 对方使用含此名字的账号登录后，将自动解锁本主日<strong>选歌、排歌单与定调</strong>权限！`;
}

function populateRosterLeaderUidDropdown(existingUids = []) {
  if (!el.selectRosterLeaderUid) return;
  el.selectRosterLeaderUid.innerHTML = '';
  delete el.selectRosterLeaderUid.dataset.userTouched;

  const autoOpt = document.createElement('option');
  autoOpt.value = '';
  autoOpt.textContent = '✨ 按领诗姓名自动匹配（未注册也能提前授权）';
  el.selectRosterLeaderUid.appendChild(autoOpt);

  if (!state.isAdmin || !Array.isArray(state.allUsers)) return;
  const activeUsers = state.allUsers.filter((u) => u && !u.kicked);
  for (const u of activeUsers) {
    const opt = document.createElement('option');
    opt.value = u.uid;
    const sec = formatSectionLabel(u.section, u.otherSection, 'zh');
    opt.textContent = `${u.name || u.displayName || u.email} · ${sec} (${u.email})`;
    if (existingUids.includes(u.uid)) opt.selected = true;
    el.selectRosterLeaderUid.appendChild(opt);
  }
}

function openSundayRosterModal() {
  if (state.mode === 'joint') {
    const evt = getActiveJointEvent();
    if (evt) openJointEventModal(evt);
    return;
  }
  const canManage = canManageCurrentSetlist();
  const fullEditor = canEditSongs();
  const cfg = getActiveNormalSetlistConfig();
  const dmy = formatDmyDate(state.selectedSundayDate);
  const { roles, rosterNames } = getActiveServiceRosterData();
  const activeSet = new Set(roles);

  el.sundayRosterTitle.textContent = `${tr('sundayRosterTitle')} (${dmy}${cfg.serviceTheme ? ' · ' + cfg.serviceTheme : ''})`;
  el.sundayRosterHint.textContent = canManage
    ? tr('sundayRosterHint')
    : (state.ui.lang === 'en' ? `Active serving roster for ${dmy} (arranged by worship leader):` : `${dmy} 本主日服侍安排（由领诗设定）：`);

  el.rosterPasteBox.hidden = !canManage;
  el.inputRosterPaste.value = '';
  el.rosterParseStatus.textContent = '粘贴 WhatsApp 服侍表后点右侧按钮自动填表，下方仍可自由微调';
  el.rosterParseStatus.classList.remove('ok');

  el.rosterDetectedMeta.hidden = !canManage;
  el.inputRosterDate.value = state.selectedSundayDate;
  el.inputRosterDate.disabled = !fullEditor;
  el.inputRosterTheme.value = cfg.serviceTheme || '';
  el.inputRosterTheme.disabled = !canManage;

  el.inputRosterServiceNotes.value = cfg.serviceNotes || '';
  el.inputRosterServiceNotes.disabled = !canManage;
  el.rosterServiceNotesWrap.hidden = !(canManage || (cfg.serviceNotes || '').trim());

  el.btnSaveSundayRoster.textContent = tr('sundayRosterSave');
  el.btnSaveSundayRoster.hidden = !canManage;
  el.sundayRosterList.innerHTML = '';

  for (const roleKey of ALL_SERVING_ROLES) {
    const meta = SERVING_ROLE_META[roleKey];
    const row = document.createElement('div');
    row.className = 'roster-row';
    row.innerHTML = `
      <label class="roster-row-check">
        <input type="checkbox" name="sundayRosterRole" value="${roleKey}"${activeSet.has(roleKey) ? ' checked' : ''}${canManage ? '' : ' disabled'} />
        <span>${meta.icon} ${escapeHtml(tr(meta.titleKey))}</span>
      </label>
      <input type="text" class="roster-row-input" data-roster-name="${roleKey}" maxlength="80"
        placeholder="${state.ui.lang === 'en' ? 'Member name (optional)' : '服侍同工姓名（选填）'}"
        value="${escapeHtml(rosterNames[roleKey] || '')}"${canManage ? '' : ' disabled'} />
    `;
    const nameInput = row.querySelector('input[data-roster-name]');
    const checkBox = row.querySelector('input[name="sundayRosterRole"]');
    if (nameInput && checkBox) {
      nameInput.addEventListener('input', () => {
        if (nameInput.value.trim()) checkBox.checked = true;
        if (roleKey === 'leader') updateRosterLeaderGrantPreview();
      });
    }
    el.sundayRosterList.appendChild(row);
  }

  populateRosterLeaderUidDropdown(cfg.leaderUids || []);
  updateRosterLeaderGrantPreview();
  el.sundayRosterModal.hidden = false;
}

function closeSundayRosterModal() {
  el.sundayRosterModal.hidden = true;
}

// --- Smart WhatsApp Setlist Paste & Auto-Import Modal ---
function openPasteSetlistModal() {
  if (!requireSetlistManagePermission()) return;
  const isJoint = state.mode === 'joint';
  if (isJoint && !getActiveJointEvent()) {
    showToast('请先新建一场联合敬拜活动');
    openJointEventModal(null);
    return;
  }
  state.pasteSetlistParsed = null;
  el.pasteSetlistTitle.textContent = isJoint
    ? '📋 智能粘贴导入联合敬拜歌单'
    : (state.ui.lang === 'en' ? '📋 Smart Paste WhatsApp Setlist' : '📋 智能粘贴 WhatsApp 主日诗歌导入');
  el.inputSetlistPaste.value = '';
  el.setlistParseStatus.textContent = '粘贴后点右侧按钮，自动识别日期与全部歌曲';
  el.setlistParseStatus.classList.remove('ok');
  el.setlistImportConfig.hidden = true;
  el.setlistImportDateWrap.hidden = isJoint;
  el.inputSetlistImportDate.value = state.selectedSundayDate;
  el.inputSetlistImportDate.disabled = !canEditSongs();
  el.selectSetlistImportMode.value = 'replace';
  el.setlistImportPreview.innerHTML = '';
  el.setlistImportPreview.hidden = true;
  el.btnConfirmImportSetlist.disabled = true;
  el.btnConfirmImportSetlist.textContent = '✅ 确认导入该周歌单';
  el.pasteSetlistModal.hidden = false;
  el.inputSetlistPaste.focus();
}

function closePasteSetlistModal() {
  el.pasteSetlistModal.hidden = true;
}

function updatePasteSetlistConfirmButton() {
  const rows = [...el.setlistImportPreview.querySelectorAll('.setlist-preview-row')];
  let validCount = 0;
  for (const row of rows) {
    const sel = row.querySelector('.setlist-preview-select');
    if (sel && sel.value && sel.value !== '__SKIP__') validCount++;
  }
  el.btnConfirmImportSetlist.disabled = validCount === 0;
  if (state.mode === 'joint') {
    const evt = getActiveJointEvent();
    el.btnConfirmImportSetlist.textContent = `✅ 确认导入 ${validCount} 首歌至「${evt?.title || '当前活动'}」`;
  } else {
    const dateVal = el.inputSetlistImportDate.value || state.selectedSundayDate;
    el.btnConfirmImportSetlist.textContent = `✅ 确认导入 ${validCount} 首歌至 ${formatDmyDate(dateVal)} 主日歌单`;
  }
}

function renderPasteSetlistPreview(matchedRows) {
  const canCreateNew = canEditSongs();
  el.setlistImportPreview.innerHTML = '';
  el.setlistImportPreview.hidden = matchedRows.length === 0;

  matchedRows.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = `setlist-preview-row${item.matchedSong ? '' : ' unmatched'}`;
    row.dataset.rowIdx = String(idx);

    const ytBadge = item.youtubeUrl ? '<span class="section-tag" style="background:rgba(239,68,68,0.16);color:#fca5a5;">▶ YouTube</span>' : '';
    const keyBadge = item.keyOverride ? `<span class="key-pill">${escapeHtml(item.keyOverride)}</span>` : '';
    const statusBadge = item.matchedSong
      ? '<span class="section-tag" style="background:rgba(52,211,153,0.16);color:#34d399;">✓ 已匹配歌库</span>'
      : '<span class="section-tag" style="background:rgba(251,191,36,0.18);color:#fbbf24;">🆕 歌库暂无</span>';

    row.innerHTML = `
      <div class="setlist-preview-top">
        <span class="setlist-preview-title">${idx + 1}. ${escapeHtml(item.rawTitle)}</span>
        <div class="setlist-preview-badges">${statusBadge}${keyBadge}${ytBadge}</div>
      </div>
      <select class="setlist-preview-select" aria-label="选择匹配歌曲"></select>
      <div class="setlist-preview-cue-row">
        <span>🎬 提示：</span>
        <input type="text" class="setlist-preview-cue-input" maxlength="200" placeholder="选填（如 CHORUS / 圣餐歌）" value="${escapeHtml(item.cueNote || '')}" />
      </div>
    `;

    const sel = row.querySelector('.setlist-preview-select');
    if (item.candidates && item.candidates.length > 0) {
      item.candidates.forEach((cand, cIdx) => {
        const opt = document.createElement('option');
        opt.value = cand.id;
        opt.textContent = `${cIdx === 0 && item.matchedSong ? '✅ ' : ''}${getDisplaySongTitle(cand)} (${cand.originalKey}${cand.artist ? ' · ' + cand.artist : ''})`;
        if (item.matchedSong && cand.id === item.matchedSong.id) opt.selected = true;
        sel.appendChild(opt);
      });
    }
    if (item.youtubeUrl && canCreateNew) {
      const ytOpt = document.createElement('option');
      ytOpt.value = '__YT_AUTO_IMPORT__';
      ytOpt.textContent = `✨ 自动通过 YouTube 联网识别并新增《${item.rawTitle}》`;
      if (!item.matchedSong) ytOpt.selected = true;
      sel.appendChild(ytOpt);
    }
    const skipOpt = document.createElement('option');
    skipOpt.value = '__SKIP__';
    skipOpt.textContent = '— 跳过此首（不加入歌单）—';
    if (!item.matchedSong && !(item.youtubeUrl && canCreateNew)) skipOpt.selected = true;
    sel.appendChild(skipOpt);

    sel.addEventListener('change', () => {
      row.classList.toggle('unmatched', sel.value === '__SKIP__');
      updatePasteSetlistConfirmButton();
    });
    el.setlistImportPreview.appendChild(row);
  });

  updatePasteSetlistConfirmButton();
}

function openChordDiagramModal(chordStr, { isBassMode = false, capo = 0 } = {}) {
  const clean = String(chordStr || '').trim();
  if (!clean) return;
  const bassNote = extractBassNote(clean);
  const isEn = state.ui.lang === 'en';
  el.chordDiagramTitle.textContent = clean;

  const subParts = [];
  if (isBassMode && clean.includes('/')) {
    subParts.push(isEn ? `Bass plays: ${bassNote} (from ${clean})` : `Bass 弹根音：${bassNote}（原和弦 ${clean}）`);
  } else if (clean.includes('/')) {
    subParts.push(isEn ? `Slash chord · Bass note: ${bassNote}` : `斜杠和弦 · 低音/Bass 弹 ${bassNote}`);
  }
  if (capo > 0 && !isBassMode) {
    subParts.push(`Capo ${capo}`);
  }
  el.chordDiagramSubtitle.textContent = subParts.join(' · ') || tr('chordDiagramHint');

  const pianoSvg = renderPianoDiagramSvg(clean);
  const guitarSvg = renderGuitarDiagramSvg(clean);
  const pianoFirst = ['piano1', 'piano2', 'leader'].includes(state.servingRole);

  const pianoCard = `
    <div class="diagram-card${pianoFirst ? ' primary-instrument' : ''}">
      <div class="diagram-card-label">🎹 Piano Keyboard</div>
      ${pianoSvg}
    </div>`;
  const guitarCard = `
    <div class="diagram-card${!pianoFirst ? ' primary-instrument' : ''}">
      <div class="diagram-card-label">🎸 Guitar Fretboard</div>
      ${guitarSvg}
    </div>`;

  el.chordDiagramBody.innerHTML = pianoFirst ? (pianoCard + guitarCard) : (guitarCard + pianoCard);
  el.chordDiagramModal.hidden = false;
}

function closeChordDiagramModal() {
  el.chordDiagramModal.hidden = true;
}

// --- Department Isolation & Joint Mode Selectors ---

function getActiveJointEvents() {
  return state.jointEvents.filter((e) => !e.archived);
}

function getLatestRestorableBackupEvent() {
  const backups = state.jointEvents
    .filter((e) => e.archived === true && e.restoreDismissed !== true)
    .sort((a, b) => (b.archivedAt || b.updatedAt || 0) - (a.archivedAt || a.updatedAt || 0));
  return backups[0] || null;
}

function getActiveJointEvent() {
  const activeList = getActiveJointEvents();
  if (activeList.length === 0) return null;
  if (state.activeJointEventId) {
    const found = activeList.find((e) => e.id === state.activeJointEventId);
    if (found) return found;
  }
  return activeList[0];
}

function getVisibleSongs() {
  if (state.mode === 'joint') return state.songs;
  return state.songs.filter((s) => (s.section || 'Chinese') === state.activeSection);
}

function getCurrentSong() {
  const pool = getVisibleSongs();
  return pool.find((s) => s.id === state.ui.currentSongId) || null;
}

function getSongPref(songId) {
  if (!state.songPrefs[songId]) {
    state.songPrefs[songId] = { transpose: null, capo: 0, baseBroadcastKey: '' };
  }
  return state.songPrefs[songId];
}

/**
 * Real-Time Worship Leader Broadcast Key Reconciler:
 * Whenever the Worship Leader updates setlistKeys / eventKeys in cloud, automatically clear any
 * older local musician transpose overrides so EVERY musician's sheet snaps instantly to the leader's key
 * (while keeping each guitarist's personal Capo intact!).
 */
function reconcileBroadcastKeys(prevKeysMap, nextKeysMap, { announce = false } = {}) {
  const prev = prevKeysMap && typeof prevKeysMap === 'object' ? prevKeysMap : {};
  const next = nextKeysMap && typeof nextKeysMap === 'object' ? nextKeysMap : {};
  let prefsDirty = false;
  const liveChanged = [];

  for (const [songId, rawKey] of Object.entries(next)) {
    const bKey = rawKey ? normalizeKey(rawKey) : '';
    if (!bKey) continue;
    const prevKey = prev[songId] ? normalizeKey(prev[songId]) : '';
    const pref = state.songPrefs[songId];
    const keyChangedInCloud = prevKey !== bKey;

    if (pref) {
      if (keyChangedInCloud || pref.baseBroadcastKey !== bKey) {
        if (typeof pref.transpose === 'number' || pref.baseBroadcastKey !== bKey) {
          pref.transpose = null;
          pref.baseBroadcastKey = bKey;
          prefsDirty = true;
        }
      }
    } else if (keyChangedInCloud) {
      state.songPrefs[songId] = { transpose: null, capo: 0, baseBroadcastKey: bKey };
      prefsDirty = true;
    }

    if (announce && keyChangedInCloud) {
      liveChanged.push({ songId, key: bKey });
    }
  }

  for (const [songId, rawPrev] of Object.entries(prev)) {
    if (rawPrev && !next[songId]) {
      const pref = state.songPrefs[songId];
      if (pref && pref.baseBroadcastKey) {
        pref.baseBroadcastKey = '';
        prefsDirty = true;
      }
    }
  }

  if (prefsDirty) saveSongPrefs();

  if (announce && liveChanged.length > 0 && state.user) {
    const currentHit = liveChanged.find((c) => c.songId === state.ui.currentSongId) || liveChanged[0];
    const hitSong = state.songs.find((s) => s.id === currentHit.songId);
    const titleStr = hitSong ? getDisplaySongTitle(hitSong) : '';
    if (titleStr) {
      showToast(`${tr('keySyncedToastPrefix')}${titleStr} → ${currentHit.key}${tr('keySyncedToastSuffix')}`);
    }
  }
}

function getEffectiveSongKeys(song) {
  const pref = getSongPref(song.id);
  const origKey = normalizeKey(song.originalKey);
  const activeEvt = state.mode === 'joint' ? getActiveJointEvent() : null;
  const normalCfg = state.mode === 'normal' ? getActiveNormalSetlistConfig() : null;
  const rawBroadcast = state.mode === 'joint'
    ? activeEvt?.eventKeys?.[song.id]
    : normalCfg?.setlistKeys?.[song.id];
  const broadcastKey = rawBroadcast ? normalizeKey(rawBroadcast) : null;

  let transposeSteps = 0;
  let usingBroadcast = false;

  // If the Worship Leader has broadcast a key and this musician has NOT explicitly overridden THAT exact broadcast key,
  // ALWAYS follow the Worship Leader's broadcast key automatically!
  if (broadcastKey && pref.baseBroadcastKey !== broadcastKey) {
    const diff = getSemitoneDiff(origKey, broadcastKey);
    transposeSteps = diff > 6 ? diff - 12 : diff;
    usingBroadcast = true;
  } else if (typeof pref.transpose === 'number') {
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
  if (state.mode === 'joint') {
    const evt = getActiveJointEvent();
    if (!evt) return [];
    return (evt.songIds || [])
      .map((songId) => state.songs.find((s) => s.id === songId))
      .filter(Boolean);
  }
  const normalCfg = getActiveNormalSetlistConfig();
  const sectionSongs = getVisibleSongs();
  const byId = new Map(sectionSongs.map((s) => [s.id, s]));
  const list = normalCfg.songIds.map((songId) => byId.get(songId)).filter(Boolean);
  if (normalCfg.sortMode === 'alpha') {
    return list.sort(compareWorshipSongs);
  }
  return list;
}

function ensureCurrentSongSelected() {
  if (!getCurrentSong()) {
    const setlistSongs = getOrderedSetlistSongs();
    const sortedPool = sortWorshipSongs(getVisibleSongs());
    state.ui.currentSongId = setlistSongs[0]?.id || sortedPool[0]?.id || null;
  }
}

// --- Codegrid / Realevate-Inspired Boot Intro (Replaces Separate Loading Screen; Waits for Click "Enter") ---
function clearWelcomeTimers() {
  for (const id of welcomeTimers) clearTimeout(id);
  welcomeTimers = [];
  if (welcomeCounterRaf) {
    cancelAnimationFrame(welcomeCounterRaf);
    welcomeCounterRaf = null;
  }
}

function resolveBootIntroLang() {
  try {
    const qp = new URLSearchParams(window.location.search).get('lang');
    if (qp === 'zh' || qp === 'en' || qp === 'ms' || qp === 'ta') return qp;
  } catch {}
  // Respect explicit saved user language choice first; if scanning a department QR without saved lang, match that department!
  if (safeGetStorage(STORAGE_KEYS.LANG_CHOSEN) && ['zh', 'en', 'ms', 'ta'].includes(state.ui.lang)) {
    return state.ui.lang;
  }
  const qrSec = state.pendingSundayTarget?.section || state.myProfile?.section || '';
  if (qrSec === 'English') return 'en';
  if (qrSec === 'Malay') return 'ms';
  if (qrSec === 'Tamil') return 'ta';
  return ['zh', 'en', 'ms', 'ta'].includes(state.ui.lang) ? state.ui.lang : 'zh';
}

function pickRandomWorshipCovers(lang = 'zh', count = 4) {
  const srcPool = WORSHIP_COVER_POOLS_BY_LANG[lang] || WORSHIP_COVER_POOLS_BY_LANG.zh;
  const pool = [...srcPool];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function syncBootIntroText() {
  if (!el.loginWelcomeOverlay) return;
  const lang = resolveBootIntroLang();
  const memberName = (state.myProfile?.name || state.user?.displayName || '').trim();
  const isEn = lang === 'en';
  const isMs = lang === 'ms';
  const isTa = lang === 'ta';
  el.welcomeEyebrow.textContent = t(lang, 'loginWelcomeTop');
  el.welcomeTitle.textContent = t(lang, 'loginWelcomeMain');
  el.welcomeSub.textContent = t(lang, 'loginWelcomeSub');
  if (el.welcomeFooterCopy) {
    el.welcomeFooterCopy.textContent = t(lang, 'loginFooterCopy');
  }
  el.welcomeMember.textContent = memberName
    ? (isEn ? `Hello, ${memberName}` : isMs ? `Selamat datang, ${memberName}` : isTa ? `வணக்கம், ${memberName}` : `你好，${memberName}`)
    : (state.bootDestination === 'auth' ? t(lang, 'loginWelcomeMain') : getBrandTitleForCurrentContext());

  if (state.bootWaitingToEnter) {
    el.welcomeEnterLabel.textContent = isEn ? 'Connecting...' : isMs ? 'Menyambung...' : isTa ? 'இணைக்கிறது...' : '正在进入...';
  } else if (state.bootDestination === 'auth') {
    el.welcomeEnterLabel.textContent = isEn ? 'Sign In & Enter' : isMs ? 'Log Masuk & Masuk' : isTa ? 'உள்நுழைந்து நுழைய' : '登录并进入';
  } else {
    el.welcomeEnterLabel.textContent = t(lang, 'loginEnterBtn');
  }

  const marqueeStr = t(lang, 'loginMarqueeText');
  el.welcomeMarquee1.textContent = marqueeStr;
  el.welcomeMarquee2.textContent = marqueeStr;
  el.welcomeMarquee3.textContent = marqueeStr;
  el.welcomeMarquee4.textContent = marqueeStr;
}

function setBootDestination(dest, postEnterAction = null) {
  state.bootDestination = dest;
  if (postEnterAction !== null) {
    state.bootPostEnterAction = postEnterAction;
  }

  // First-time visitor is choosing language BEFORE the intro plays: keep #lang-gate cleanly in front!
  if (state.bootIntroState === 'awaiting-lang') {
    return;
  }

  if (state.bootIntroState === 'dismissed') {
    // Boot intro is already gone — reveal destination gate immediately
    showOnlyGate(dest === 'pending' ? 'loading' : dest);
    if (dest === 'app' && typeof state.bootPostEnterAction === 'function') {
      const fn = state.bootPostEnterAction;
      state.bootPostEnterAction = null;
      fn();
    }
    return;
  }

  // While boot intro is covering the screen, silently prepare the real gate underneath (NEVER flash #auth-loading!)
  if (dest !== 'pending') {
    showOnlyGate(dest);
  }
  syncBootIntroText();

  // If the user already clicked "进入" while auth was still connecting, complete portal immediately!
  if (state.bootWaitingToEnter && dest !== 'pending') {
    state.bootWaitingToEnter = false;
    triggerWelcomeEnterPortal();
  }
}

function triggerWelcomeEnterPortal() {
  if (!el.loginWelcomeOverlay || el.loginWelcomeOverlay.hidden) return;
  if (el.loginWelcomeOverlay.classList.contains('zoom-through')) return;

  // If Firebase Auth is still resolving on very slow network, wait cleanly and enter the instant it finishes
  if (state.bootDestination === 'pending') {
    state.bootWaitingToEnter = true;
    syncBootIntroText();
    return;
  }

  clearWelcomeTimers();

  // Ensure the final KAOG Logo is visible
  const logoSlide = el.riCoversLayer?.querySelector('.ri-cover-slide.is-logo');
  if (logoSlide) logoSlide.classList.add('reveal');

  showOnlyGate(state.bootDestination);
  el.loginWelcomeOverlay.classList.add('zoom-through');
  if (state.bootDestination === 'app') {
    el.appShell.classList.remove('app-entering');
    el.appShell.classList.add('app-entered');
  }

  const cb = state.bootPostEnterAction;
  state.bootPostEnterAction = null;
  welcomeReadyToEnter = false;

  const tDone = setTimeout(() => {
    state.bootIntroState = 'dismissed';
    el.loginWelcomeOverlay.hidden = true;
    el.loginWelcomeOverlay.classList.remove('revealed', 'ri-ready', 'zoom-through');
    el.appShell.classList.remove('app-entering', 'app-entered');
    if (state.bootDestination === 'profile' && el.inputProfileName) {
      el.inputProfileName.focus();
    }
    if (typeof cb === 'function') cb();
  }, 940);
  welcomeTimers.push(tDone);
}

function startBootIntroAnimation() {
  if (!el.loginWelcomeOverlay || !el.riCoversLayer) {
    state.bootIntroState = 'dismissed';
    return;
  }
  clearWelcomeTimers();
  state.bootIntroState = 'playing';
  state.bootWaitingToEnter = false;
  welcomeReadyToEnter = false;

  syncBootIntroText();

  // Reset overlay classes to dark navy preloader state (already visible on initial HTML paint!)
  el.loginWelcomeOverlay.classList.remove('revealed', 'ri-ready', 'zoom-through');
  el.appShell.classList.remove('app-entered');
  el.appShell.classList.add('app-entering');
  el.riCounterNum.textContent = '00';
  el.authLoading.hidden = true;
  el.loginWelcomeOverlay.hidden = false;

  // Build 5-card center square stack: 4 RANDOM language-specific famous worship covers + 5th FINAL KAOG Logo!
  const introLang = resolveBootIntroLang();
  const chosenCovers = pickRandomWorshipCovers(introLang, 4);
  const stackItems = [
    ...chosenCovers.map((src) => ({ src, isLogo: false })),
    { src: './logo.png?v=23', isLogo: true }
  ];

  el.riCoversLayer.innerHTML = '';
  const slideNodes = stackItems.map((item) => {
    const div = document.createElement('div');
    div.className = `ri-cover-slide${item.isLogo ? ' is-logo' : ''}`;
    const img = document.createElement('img');
    img.src = item.src;
    img.alt = item.isLogo ? 'KAOG Logo' : 'Worship Album Cover';
    img.decoding = 'sync';
    div.appendChild(img);
    el.riCoversLayer.appendChild(div);
    return div;
  });

  // Smooth rolling counter 00 -> 100 synchronized with the 5 unhurried square reveals (~3.55s)
  const totalCountDuration = 3550;
  const startTs = performance.now();
  const tickCounter = (now) => {
    const progress = Math.min(1, (now - startTs) / totalCountDuration);
    const eased = progress < 0.5
      ? 2 * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 2) / 2;
    const val = Math.min(100, Math.round(eased * 100));
    el.riCounterNum.textContent = val < 10 ? `0${val}` : String(val);
    if (progress < 1) {
      welcomeCounterRaf = requestAnimationFrame(tickCounter);
    } else {
      el.riCounterNum.textContent = '100';
      welcomeCounterRaf = null;
    }
  };
  welcomeCounterRaf = requestAnimationFrame(tickCounter);

  // Unhurried, deliberate center-outward square cover reveals:
  const revealDelays = [200, 900, 1600, 2300, 3000];
  slideNodes.forEach((node, idx) => {
    const tid = setTimeout(() => {
      node.classList.add('reveal');
    }, revealDelays[idx]);
    welcomeTimers.push(tid);
  });

  // Phase 2 (3.75s): Upward white curtain wipe + giant marquee + masked text + "进入" CTA!
  // PAUSES here until the user clicks "进入"!
  const tReveal = setTimeout(() => {
    state.bootIntroState = 'revealed';
    syncBootIntroText();
    el.loginWelcomeOverlay.classList.add('revealed');
    welcomeReadyToEnter = true;
    const tReady = setTimeout(() => {
      el.loginWelcomeOverlay.classList.add('ri-ready');
    }, 1150);
    welcomeTimers.push(tReady);
  }, 3750);
  welcomeTimers.push(tReveal);
}

// --- Minimalist Logo Illumination Intro Animation (Entering Joint Worship) ---
function clearIntroTimers() {
  for (const id of introTimers) clearTimeout(id);
  introTimers = [];
}

function getJointIntroGreeting() {
  // Respect the user's language/department cleanly: Chinese / English / Bahasa Malaysia / Tamil
  if (state.ui.lang === 'en') return t('en', 'jointIntroLine');
  if (state.ui.lang === 'ms') return t('ms', 'jointIntroLine');
  if (state.ui.lang === 'ta') return t('ta', 'jointIntroLine');
  if (state.ui.lang === 'zh') return t('zh', 'jointIntroLine');
  if (state.myProfile?.section === 'English') return t('en', 'jointIntroLine');
  if (state.myProfile?.section === 'Malay') return t('ms', 'jointIntroLine');
  if (state.myProfile?.section === 'Tamil') return t('ta', 'jointIntroLine');
  return t('zh', 'jointIntroLine');
}

function finishIntroOverlay(onDone) {
  clearIntroTimers();
  el.jointIntroOverlay.classList.add('fade-out');
  const tHide = setTimeout(() => {
    el.jointIntroOverlay.hidden = true;
    el.jointIntroOverlay.classList.remove('fade-out');
    if (typeof onDone === 'function') onDone();
  }, 380);
  introTimers.push(tHide);
}

function playJointIntroAnimation(onDone) {
  clearIntroTimers();
  el.jointIntroText.textContent = getJointIntroGreeting();
  el.jointIntroOverlay.classList.remove('fade-out');

  // Force clean CSS animation restart on every entry
  const stage = el.jointIntroOverlay.querySelector('.joint-intro-stage');
  if (stage) {
    const clone = stage.cloneNode(true);
    stage.parentNode.replaceChild(clone, stage);
    el.jointIntroText = clone.querySelector('#joint-intro-text');
    el.jointIntroText.textContent = getJointIntroGreeting();
  }

  el.jointIntroOverlay.hidden = false;

  const skipHandler = () => {
    el.jointIntroOverlay.removeEventListener('click', skipHandler);
    finishIntroOverlay(onDone);
  };
  el.jointIntroOverlay.addEventListener('click', skipHandler);

  const tAuto = setTimeout(() => {
    el.jointIntroOverlay.removeEventListener('click', skipHandler);
    finishIntroOverlay(onDone);
  }, 1550);
  introTimers.push(tAuto);
}

// --- Joint Mode Switcher + Role-Restricted Exit & Restore Prompt ---

function checkPendingJointRestorePrompt() {
  if (state.mode !== 'joint' || !canArchiveJointEvents()) return;
  const backupEvt = getLatestRestorableBackupEvent();
  if (!backupEvt) return;

  state.pendingRestoreEvent = backupEvt;
  const dmy = formatDmyDate(backupEvt.date || toIsoDate(new Date(backupEvt.archivedAt || Date.now())));
  const count = (backupEvt.songIds || []).length;

  if (state.ui.lang === 'en') {
    el.jointRestoreDesc.innerHTML =
      `A backed-up Joint Worship setlist was found.<br/><br/>` +
      `Do you want to restore the <strong>${escapeHtml(dmy)}</strong> worship setlist ` +
      `(<strong>${escapeHtml(backupEvt.title)}</strong>, ${count} songs)?`;
    el.btnConfirmRestoreEvent.textContent = '♻️ Restore Setlist';
    el.btnDismissRestoreEvent.textContent = 'No, Keep Backup';
  } else if (state.ui.lang === 'ms') {
    el.jointRestoreDesc.innerHTML =
      `Salinan sandaran senarai lagu Pujian Bersama ditemui.<br/><br/>` +
      `Adakah anda ingin memulihkan senarai lagu <strong>${escapeHtml(dmy)}</strong> ` +
      `(<strong>${escapeHtml(backupEvt.title)}</strong>, ${count} lagu)?`;
    el.btnConfirmRestoreEvent.textContent = '♻️ Pulihkan Senarai';
    el.btnDismissRestoreEvent.textContent = 'Tidak Perlu';
  } else if (state.ui.lang === 'ta') {
    el.jointRestoreDesc.innerHTML =
      `<strong>${escapeHtml(dmy)}</strong> அன்று காப்புப்பிரதி செய்யப்பட்ட இணைந்த ஆராதனை பாடல் பட்டியலை ` +
      `(<strong>${escapeHtml(backupEvt.title)}</strong>, ${count} பாடல்கள்) மீட்டெடுக்கவா?`;
    el.btnConfirmRestoreEvent.textContent = '♻️ மீட்டெடு';
    el.btnDismissRestoreEvent.textContent = 'வேண்டாம்';
  } else {
    el.jointRestoreDesc.innerHTML =
      `检测到上次退出时备份保存的联合敬拜歌单：<br/><br/>` +
      `是否要恢复 <strong>${escapeHtml(dmy)}</strong> 的联合敬拜歌单` +
      `（<strong>${escapeHtml(backupEvt.title)}</strong>，共 ${count} 首歌）吗？`;
    el.btnConfirmRestoreEvent.textContent = '♻️ 恢复歌单';
    el.btnDismissRestoreEvent.textContent = '不需要';
  }

  el.jointRestoreModal.hidden = false;
}

function setAppMode(nextMode, { withIntro = false } = {}) {
  stopAutoScroll();
  stopBpmFlash();
  const enteringJoint = nextMode === 'joint';
  state.mode = enteringJoint ? 'joint' : 'normal';
  state.jointLangSectionFilter = 'ALL';

  if (enteringJoint) {
    state.ui.activeTab = 'setlist';
    const activeEvts = getActiveJointEvents();
    if ((!state.activeJointEventId || !activeEvts.some((e) => e.id === state.activeJointEventId)) && activeEvts.length > 0) {
      state.activeJointEventId = activeEvts[0].id;
    }
    const evtSongs = getOrderedSetlistSongs();
    if (evtSongs.length > 0) {
      state.ui.currentSongId = evtSongs[0].id;
    } else {
      ensureCurrentSongSelected();
    }
  } else {
    state.ui.activeTab = 'setlist';
    ensureCurrentSongSelected();
  }

  saveUiPrefs();
  el.sheetViewport.scrollTop = 0;
  renderAll();

  if (enteringJoint) {
    if (withIntro) {
      playJointIntroAnimation(() => checkPendingJointRestorePrompt());
    } else {
      checkPendingJointRestorePrompt();
    }
  }
}

function requestExitJointMode() {
  const activeEvt = getActiveJointEvent();
  // Only Super Admin OR appointed Joint Worship Director gets the Exit-Delete-With-Backup choice!
  if (canArchiveJointEvents() && activeEvt) {
    const dmy = formatDmyDate(activeEvt.date || toIsoDate(new Date()));
    if (state.ui.lang === 'en') {
      el.jointExitDesc.innerHTML =
        `Current Event: <strong>${escapeHtml(activeEvt.title)}</strong> (${escapeHtml(dmy)}).<br/>` +
        `Exiting normally keeps the setlist intact. If the joint service has finished, you can confirm removing this setlist (an automatic cloud backup will be saved so you can restore it anytime when re-entering).`;
      el.btnExitKeepEvent.textContent = '← Exit Only (Keep Setlist)';
      el.btnExitArchiveEvent.textContent = '🗑 Service Ended: Delete Setlist & Exit (Auto-Backup)';
    } else if (state.ui.lang === 'ms') {
      el.jointExitDesc.innerHTML =
        `Acara Semasa: <strong>${escapeHtml(activeEvt.title)}</strong> (${escapeHtml(dmy)}).<br/>` +
        `Keluar biasa akan mengekalkan senarai lagu ini. Jika ibadah gabungan sudah tamat, anda boleh mengesahkan pemadaman senarai (salinan sandaran awan disimpan secara automatik untuk dipulihkan bila masuk semula).`;
      el.btnExitKeepEvent.textContent = '← Keluar Sahaja (Kekalkan Senarai)';
      el.btnExitArchiveEvent.textContent = '🗑 Ibadah Tamat: Padam Senarai & Keluar (Auto Sandaran)';
    } else if (state.ui.lang === 'ta') {
      el.jointExitDesc.innerHTML =
        `தற்போதைய நிகழ்வு: <strong>${escapeHtml(activeEvt.title)}</strong> (${escapeHtml(dmy)}).<br/>` +
        `சாதாரணமாக வெளியேறினால் பட்டியல் அழிக்கப்படாது. ஆராதனை முடிந்திருந்தால் பட்டியலை நீக்கலாம் (மீண்டும் நுழையும்போது மீட்டெடுக்க காப்புப்பிரதி சேமிக்கப்படும்).`;
      el.btnExitKeepEvent.textContent = '← வெளியேறு மட்டும் (பட்டியலை வைத்திரு)';
      el.btnExitArchiveEvent.textContent = '🗑 முடிந்தது: பட்டியலை நீக்கி வெளியேறு (காப்புப்பிரதி)';
    } else {
      el.jointExitDesc.innerHTML =
        `当前联合活动：<strong>${escapeHtml(activeEvt.title)}</strong>（${escapeHtml(dmy)}）。<br/>` +
        `直接退出<strong>不会删除</strong>歌单。只有当本场联合敬拜正式结束后，您才可点击下方确认删除歌单（系统会自动在云端备份，若误点，下次重新进入联合敬拜时会弹窗询问是否恢复）。`;
      el.btnExitKeepEvent.textContent = '← 仅退出（保留本次联合歌单）';
      el.btnExitArchiveEvent.textContent = '🗑 聚会已结束：确认删除本次歌单并退出（自动云端备份）';
    }
    el.jointExitModal.hidden = false;
    return;
  }

  // Everyone else exits cleanly without touching/deleting any Joint Event!
  setAppMode('normal');
  showToast(
    state.ui.lang === 'en'
      ? 'Returned to Normal Section Worship'
      : `已退出联合敬拜，回到${getBrandTitleForCurrentContext()}`
  );
}

// --- Per-Section Legacy Setlist Subscription ---
function subscribeToActiveSectionSetlist() {
  if (setlistUnsub) {
    try { setlistUnsub(); } catch {}
    setlistUnsub = null;
  }
  const targetSection = state.activeSection;
  let hasInitialLegacySnap = false;
  setlistUnsub = subscribeSetlistConfig(
    targetSection,
    (cfg) => {
      if (state.inspectMode.active) return;
      if (state.activeSection !== targetSection) return;
      const prevLegacyKeys = { ...(state.legacySetlistKeys || {}) };
      if (cfg) {
        state.legacySetlist = cfg.songIds;
        state.legacySetlistKeys = cfg.setlistKeys || {};
        state.legacySetlistSortMode = cfg.sortMode === 'alpha' ? 'alpha' : 'custom';
        state.legacyCueNotes = cfg.cueNotes || {};
        state.legacyYoutubeLinks = cfg.youtubeLinks || {};
        state.legacyServingRoles = Array.isArray(cfg.servingRoles) ? cfg.servingRoles : null;
        state.legacyRosterNames = cfg.rosterNames || {};
        state.legacyServiceTheme = cfg.serviceTheme || '';
        state.legacyServiceNotes = cfg.serviceNotes || '';
        state.legacyLeaderNames = Array.isArray(cfg.leaderNames) ? cfg.leaderNames : [];
        state.legacyLeaderUids = Array.isArray(cfg.leaderUids) ? cfg.leaderUids : [];
      } else {
        state.legacySetlist = targetSection === 'Chinese' ? [...DEFAULT_SETLIST_IDS] : [];
        state.legacySetlistKeys = {};
        state.legacySetlistSortMode = 'custom';
        state.legacyCueNotes = {};
        state.legacyYoutubeLinks = {};
        state.legacyServingRoles = null;
        state.legacyRosterNames = {};
        state.legacyServiceTheme = '';
        state.legacyServiceNotes = '';
        state.legacyLeaderNames = [];
        state.legacyLeaderUids = [];
      }
      const hasDatedDoc = Boolean(state.sundaySetlistsBySection[state.activeSection]?.[state.selectedSundayDate]);
      if (state.mode === 'normal' && !hasDatedDoc && state.selectedSundayDate === getUpcomingSundayIso()) {
        reconcileBroadcastKeys(prevLegacyKeys, state.legacySetlistKeys, { announce: hasInitialLegacySnap });
      }
      hasInitialLegacySnap = true;
      saveOfflineSnapshot();
      if (state.mode === 'normal') {
        ensureCurrentSongSelected();
        renderAll();
      }
    },
    (err) => console.warn('Setlist snapshot error:', err)
  );
}

// --- Interactive Calendar Modal (Normal Sunday & Joint Worship) ---

function openCalendarModal(context) {
  state.calendarContext = context === 'joint' ? 'joint' : 'normal';
  const baseIso = state.calendarContext === 'joint'
    ? (getActiveJointEvent()?.date || getUpcomingSundayIso())
    : state.selectedSundayDate;
  const parts = String(baseIso || '').split('-');
  if (parts.length === 3) {
    state.calendarViewYear = parseInt(parts[0], 10) || new Date().getFullYear();
    state.calendarViewMonth = (parseInt(parts[1], 10) || 1) - 1;
  } else {
    const now = new Date();
    state.calendarViewYear = now.getFullYear();
    state.calendarViewMonth = now.getMonth();
  }
  renderCalendarModal();
  el.calendarModal.hidden = false;
}

function closeCalendarModal() {
  el.calendarModal.hidden = true;
}

function renderCalendarModal() {
  const isJoint = state.calendarContext === 'joint';
  const isEn = state.ui.lang === 'en';
  const isMs = state.ui.lang === 'ms';
  const isTa = state.ui.lang === 'ta';
  const y = state.calendarViewYear;
  const m = state.calendarViewMonth;

  el.calendarModalTitle.textContent = isJoint
    ? (isEn ? '📅 Joint Worship Calendar' : isMs ? '📅 Kalendar Pujian Bersama' : isTa ? '📅 இணைந்த ஆராதனை நாட்காட்டி' : '📅 联合敬拜排歌日历')
    : (isEn ? '📅 Sunday Worship Calendar' : isMs ? '📅 Kalendar Pujian Ahad' : isTa ? '📅 ஞாயிறு ஆராதனை நாட்காட்டி' : '📅 主日排歌日历');

  const monthNamesEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monthNamesMs = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
  el.calMonthLabel.textContent = isEn ? `${monthNamesEn[m]} ${y}` : isMs ? `${monthNamesMs[m]} ${y}` : `${y} 年 ${m + 1} 月`;
  el.btnCalThisSunday.textContent = tr('calendarThisSunday');

  const wdLabels = isEn
    ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    : isMs
      ? ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab']
      : isTa
        ? ['ஞா', 'தி', 'செ', 'பு', 'வி', 'வெ', 'ச']
        : ['日', '一', '二', '三', '四', '五', '六'];
  el.calWeekdays.innerHTML = wdLabels.map((w) => `<span>${w}</span>`).join('');

  const todayIso = toIsoDate(new Date());
  const upcomingSunIso = getUpcomingSundayIso();
  const selectedIso = isJoint ? (getActiveJointEvent()?.date || '') : state.selectedSundayDate;

  // Build map of scheduled dates
  const scheduledMap = new Map();
  if (isJoint) {
    for (const evt of getActiveJointEvents()) {
      if (evt.date) {
        scheduledMap.set(evt.date, evt);
      }
    }
  } else {
    const secMap = state.sundaySetlistsBySection[state.activeSection] || {};
    for (const [dKey, docObj] of Object.entries(secMap)) {
      if ((docObj.songIds || []).length > 0) {
        scheduledMap.set(dKey, docObj);
      }
    }
    if (!scheduledMap.has(upcomingSunIso) && (state.legacySetlist || []).length > 0) {
      scheduledMap.set(upcomingSunIso, { songIds: state.legacySetlist });
    }
  }

  const firstDay = new Date(y, m, 1);
  const startOffset = firstDay.getDay();
  const gridStart = new Date(y, m, 1 - startOffset);

  el.calDaysGrid.innerHTML = '';
  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    const iso = toIsoDate(cellDate);
    const inMonth = cellDate.getMonth() === m;
    const isSunday = cellDate.getDay() === 0;
    const hasPlan = scheduledMap.has(iso);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cal-day-cell';
    if (!inMonth) btn.classList.add('other-month');
    if (isSunday) btn.classList.add('is-sunday');
    if (iso === todayIso) btn.classList.add('is-today');
    if (iso === selectedIso) btn.classList.add('is-selected');

    btn.innerHTML = `<span>${cellDate.getDate()}</span>${hasPlan ? '<span class="cal-day-dot"></span>' : ''}`;
    btn.addEventListener('click', () => handleCalendarDatePicked(iso, scheduledMap.get(iso) || null));
    el.calDaysGrid.appendChild(btn);
  }

  const dmySel = formatDmyDate(selectedIso || upcomingSunIso);
  if (isJoint) {
    el.calDaySummary.textContent = isEn
      ? `Tap any date to open that Joint Event or create a new Joint Event on that date. Yellow dots indicate scheduled events.`
      : `点击任意日期即可打开该日联合活动，或直接新建该日活动开始提前排歌（带亮点的日期已有排程）。`;
  } else {
    const count = getOrderedSetlistSongs().length;
    el.calDaySummary.textContent = isEn
      ? `Selected: ${dmySel} (${count} songs). Tap any future Sunday/date to arrange its setlist ahead of time — yellow dots mark dates with songs.`
      : `当前日期：${dmySel}（已排 ${count} 首歌）。点击任意日期即可提前排歌，完成后点「📱 二维码」分享给伴唱与乐手。`;
  }
}

function handleCalendarDatePicked(iso, existingEntry) {
  const dmy = formatDmyDate(iso);
  if (state.calendarContext === 'joint') {
    if (existingEntry && existingEntry.id) {
      state.activeJointEventId = existingEntry.id;
      const evtSongs = getOrderedSetlistSongs();
      if (evtSongs.length > 0) state.ui.currentSongId = evtSongs[0].id;
      closeCalendarModal();
      renderAll();
      showToast(state.ui.lang === 'en' ? `Opened Joint Event: ${existingEntry.title}` : `已切换至 ${dmy} 联合活动「${existingEntry.title}」`);
      return;
    }
    closeCalendarModal();
    if (canEditSongs()) {
      openJointEventModal(null, iso);
      showToast(state.ui.lang === 'en' ? `Create Joint Event for ${dmy}` : `为 ${dmy} 新建联合敬拜活动并开始排歌`);
    } else {
      showToast(state.ui.lang === 'en' ? `No Joint Event scheduled on ${dmy}` : `${dmy} 暂无已排好的联合敬拜活动`);
    }
    return;
  }

  // Normal Sunday Mode date switch!
  state.selectedSundayDate = iso;
  state.ui.activeTab = 'setlist';
  closeCalendarModal();
  const ordered = getOrderedSetlistSongs();
  if (ordered.length > 0) {
    state.ui.currentSongId = ordered[0].id;
  } else {
    ensureCurrentSongSelected();
  }
  renderAll();
  if (ordered.length > 0) {
    showToast(
      state.ui.lang === 'en'
        ? `Switched to ${dmy} (${ordered.length} songs)`
        : `已切换至 ${dmy} 主日歌单（共 ${ordered.length} 首）`
    );
  } else {
    showToast(
      state.ui.lang === 'en'
        ? `Selected ${dmy} — switch to All Songs and tap "+ Set" to arrange`
        : `已选定 ${dmy}：切换到「全部歌库」点「+ 歌单」即可为该日提前排歌`
    );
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
      if (!document.hidden) state.wakeLockSentinel = null;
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

function getEffectiveBpm(song) {
  if (typeof state.bpmOverride === 'number' && state.bpmOverride >= 40 && state.bpmOverride <= 210) {
    return state.bpmOverride;
  }
  return parseSongBpm(song?.tempo) || 72;
}

function playMetronomeClickSound(isAccent) {
  if (!state.bpmSoundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!state.audioCtx) state.audioCtx = new AudioCtx();
    if (state.audioCtx.state === 'suspended') state.audioCtx.resume().catch(() => {});
    const now = state.audioCtx.currentTime;
    const osc = state.audioCtx.createOscillator();
    const gain = state.audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isAccent ? 1040 : 720, now);
    gain.gain.setValueAtTime(isAccent ? 0.22 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(state.audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  } catch {}
}

function updateMetronomeLeds(activeBeatIdx = -1) {
  document.querySelectorAll('#metronome-strip .metro-led').forEach((dot) => {
    const b = parseInt(dot.dataset.beat, 10);
    dot.classList.remove('lit', 'lit-accent');
    if (b === activeBeatIdx) {
      dot.classList.add(b === 0 ? 'lit-accent' : 'lit');
    }
  });
}

function stopBpmFlash() {
  state.bpmRunning = false;
  if (state.bpmTimer) {
    clearInterval(state.bpmTimer);
    state.bpmTimer = null;
  }
  el.btnBpmFlash.classList.remove('running', 'pulse-beat', 'pulse-accent');
  updateMetronomeLeds(-1);
  if (el.metronomeStrip) {
    el.metronomeStrip.hidden = state.servingRole !== 'drums';
  }
}

function startBpmTimer() {
  if (state.bpmTimer) {
    clearInterval(state.bpmTimer);
    state.bpmTimer = null;
  }
  const song = getCurrentSong();
  const bpm = getEffectiveBpm(song);
  el.bpmText.textContent = `${bpm} BPM`;
  state.bpmRunning = true;
  el.btnBpmFlash.classList.add('running');
  if (el.metronomeStrip) el.metronomeStrip.hidden = false;

  const intervalMs = Math.round(60000 / bpm);
  const pulse = () => {
    if (!state.bpmRunning) return;
    const beatIdx = state.bpmBeat % 4;
    const isBeatOne = beatIdx === 0;
    state.bpmBeat++;
    el.btnBpmFlash.classList.remove('pulse-beat', 'pulse-accent');
    el.btnBpmFlash.classList.add(isBeatOne ? 'pulse-accent' : 'pulse-beat');
    updateMetronomeLeds(beatIdx);
    playMetronomeClickSound(isBeatOne);
    setTimeout(() => {
      el.btnBpmFlash.classList.remove('pulse-beat', 'pulse-accent');
    }, Math.min(180, Math.floor(intervalMs * 0.42)));
  };
  pulse();
  state.bpmTimer = setInterval(pulse, intervalMs);
}

function toggleBpmFlash() {
  if (state.bpmRunning) {
    stopBpmFlash();
    return;
  }
  state.bpmBeat = 0;
  startBpmTimer();
}

// --- Sidebar Toggle ---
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

function clearLeaderSubscriptions() {
  for (const unsub of leaderUnsubscribers) {
    try { unsub(); } catch {}
  }
  leaderUnsubscribers = [];
}

function clearCloudSubscriptions() {
  for (const unsub of unsubscribers) {
    try { unsub(); } catch {}
  }
  unsubscribers = [];
  clearLeaderSubscriptions();
  if (setlistUnsub) {
    try { setlistUnsub(); } catch {}
    setlistUnsub = null;
  }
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
  const lang = state.ui.lang;
  document.documentElement.lang = lang === 'en' ? 'en' : lang === 'ms' ? 'ms' : lang === 'ta' ? 'ta' : 'zh-CN';

  if (lang === 'en') {
    if (el.authGateTitle) el.authGateTitle.textContent = t('en', 'brandEnglish');
    if (el.authGateSub) el.authGateSub.textContent = t('en', 'brandSubNormal');
    if (el.authGateDesc) el.authGateDesc.innerHTML = 'Please sign in with your <strong>Google account</strong> to continue.';
    if (el.btnGoogleLoginLabel) el.btnGoogleLoginLabel.textContent = 'Sign in with Google';
    if (el.btnAuthChangeLang) el.btnAuthChangeLang.textContent = '🌐 Change Language / Section';
    el.profileGateTitle.textContent = state.editingOwnProfile ? 'Edit Your Profile' : 'Complete Your Profile';
    el.profileGateSub.textContent = state.editingOwnProfile
      ? 'Update your display name or church section'
      : 'Your section has been auto-detected — confirm your details to continue';
    el.labelProfileName.textContent = 'Name *';
    el.inputProfileName.placeholder = 'Enter your name';
    el.labelProfileSection.textContent = 'Section *';
    el.secOptChinese.textContent = 'Chinese';
    el.secOptEnglish.textContent = 'English';
    el.secOptMalay.textContent = 'BM / Malay';
    el.secOptTamil.textContent = 'Tamil';
    el.secOptOthers.textContent = 'Others';
    el.labelOtherSection.textContent = 'Please specify which church / group you are from *';
    el.inputOtherSection.placeholder = 'e.g., Guest / Youth / Church name';
    el.btnSaveProfile.textContent = state.editingOwnProfile ? 'Save Changes' : 'Save & Continue';
    el.btnProfileCancel.textContent = 'Cancel';
    el.btnProfileLogout.textContent = 'Switch Google Account';
    el.kickedTitle.textContent = 'Account Removed';
    el.kickedDesc.textContent = 'Your account has been removed by the administrator. Please contact your worship leader if this is a mistake.';
    el.btnKickedLogout.textContent = 'Sign Out';
  } else if (lang === 'ms') {
    if (el.authGateTitle) el.authGateTitle.textContent = t('ms', 'brandMalay');
    if (el.authGateSub) el.authGateSub.textContent = t('ms', 'brandSubNormal');
    if (el.authGateDesc) el.authGateDesc.innerHTML = 'Sila log masuk dengan <strong>akaun Google</strong> anda untuk meneruskan.';
    if (el.btnGoogleLoginLabel) el.btnGoogleLoginLabel.textContent = 'Log masuk dengan Google';
    if (el.btnAuthChangeLang) el.btnAuthChangeLang.textContent = '🌐 Tukar Bahasa / Bahagian';
    el.profileGateTitle.textContent = state.editingOwnProfile ? 'Sunting Profil Anda' : 'Lengkapkan Profil Anda';
    el.profileGateSub.textContent = state.editingOwnProfile
      ? 'Kemas kini nama atau bahagian gereja anda'
      : 'Bahagian anda telah dikesan secara automatik — sahkan maklumat untuk masuk';
    el.labelProfileName.textContent = 'Nama *';
    el.inputProfileName.placeholder = 'Masukkan nama anda';
    el.labelProfileSection.textContent = 'Bahagian *';
    el.secOptChinese.textContent = 'Bahagian Cina';
    el.secOptEnglish.textContent = 'Bahagian Inggeris';
    el.secOptMalay.textContent = 'Bahasa Malaysia (BM)';
    el.secOptTamil.textContent = 'Bahagian Tamil';
    el.secOptOthers.textContent = 'Lain-lain';
    el.labelOtherSection.textContent = 'Sila nyatakan gereja / kumpulan asal anda *';
    el.inputOtherSection.placeholder = 'cth. Tetamu / Belia / Nama gereja';
    el.btnSaveProfile.textContent = state.editingOwnProfile ? 'Simpan Perubahan' : 'Simpan & Masuk';
    el.btnProfileCancel.textContent = 'Batal';
    el.btnProfileLogout.textContent = 'Tukar Akaun Google';
    el.kickedTitle.textContent = 'Akaun Dinyahaktifkan';
    el.kickedDesc.textContent = 'Akaun anda telah dikeluarkan oleh pentadbir. Sila hubungi pemimpin pujian jika ini satu kesilapan.';
    el.btnKickedLogout.textContent = 'Log Keluar';
  } else if (lang === 'ta') {
    if (el.authGateTitle) el.authGateTitle.textContent = t('ta', 'brandTamil');
    if (el.authGateSub) el.authGateSub.textContent = t('ta', 'brandSubNormal');
    if (el.authGateDesc) el.authGateDesc.innerHTML = 'தொடர உங்கள் <strong>Google கணக்கில்</strong> உள்நுழையவும்.';
    if (el.btnGoogleLoginLabel) el.btnGoogleLoginLabel.textContent = 'Google கணக்கில் உள்நுழைக';
    if (el.btnAuthChangeLang) el.btnAuthChangeLang.textContent = '🌐 மொழி / பிரிவு மாற்று';
    el.profileGateTitle.textContent = state.editingOwnProfile ? 'சுயவிவரத்தைத் திருத்து' : 'சுயவிவரத்தை பூர்த்தி செய்க';
    el.profileGateSub.textContent = state.editingOwnProfile
      ? 'உங்கள் பெயர் அல்லது பிரிவை மாற்றவும்'
      : 'உங்கள் பிரிவு தானாக தேர்ந்தெடுக்கப்பட்டது — தொடர உறுதிப்படுத்தவும்';
    el.labelProfileName.textContent = 'பெயர் *';
    el.inputProfileName.placeholder = 'உங்கள் பெயரை உள்ளிடவும்';
    el.labelProfileSection.textContent = 'பிரிவு *';
    el.secOptChinese.textContent = 'சீனப் பிரிவு';
    el.secOptEnglish.textContent = 'ஆங்கிலப் பிரிவு';
    el.secOptMalay.textContent = 'மலாய் பிரிவு (BM)';
    el.secOptTamil.textContent = 'தமிழ் பிரிவு';
    el.secOptOthers.textContent = 'மற்றவை';
    el.labelOtherSection.textContent = 'நீங்கள் எந்த சபை / குழுவிலிருந்து வருகிறீர்கள் *';
    el.inputOtherSection.placeholder = 'எ.கா: விருந்தினர் / சபை பெயர்';
    el.btnSaveProfile.textContent = state.editingOwnProfile ? 'மாற்றங்களை சேமி' : 'சேமித்து தொடரவும்';
    el.btnProfileCancel.textContent = 'ரத்து செய்';
    el.btnProfileLogout.textContent = 'Google கணக்கை மாற்று';
    el.kickedTitle.textContent = 'கணக்கு நீக்கப்பட்டது';
    el.kickedDesc.textContent = 'நிர்வாகியால் உங்கள் கணக்கு நீக்கப்பட்டது. இது தவறு எனில் ஆராதனைத் தலைவரைத் தொடர்பு கொள்ளவும்.';
    el.btnKickedLogout.textContent = 'வெளியேறு';
  } else {
    if (el.authGateTitle) el.authGateTitle.textContent = t('zh', 'brandChinese');
    if (el.authGateSub) el.authGateSub.textContent = t('zh', 'brandSubNormal');
    if (el.authGateDesc) el.authGateDesc.innerHTML = '请使用您的 <strong>Google 账号</strong> 登录或注册。';
    if (el.btnGoogleLoginLabel) el.btnGoogleLoginLabel.textContent = '使用 Google 账号登录';
    if (el.btnAuthChangeLang) el.btnAuthChangeLang.textContent = '🌐 切换语言 / 部门';
    el.profileGateTitle.textContent = state.editingOwnProfile ? '修改个人资料' : '完善个人资料';
    el.profileGateSub.textContent = state.editingOwnProfile
      ? '更新您的名字或所属部门（切换部门后将进入该部门歌库）'
      : '已根据您的语言自动匹配对应部门，确认名字即可进入本部门歌库';
    el.labelProfileName.textContent = '名字 *';
    el.inputProfileName.placeholder = '请输入您的名字';
    el.labelProfileSection.textContent = '部门 *';
    el.secOptChinese.textContent = '中文部';
    el.secOptEnglish.textContent = '英文部';
    el.secOptMalay.textContent = '马来文部';
    el.secOptTamil.textContent = '淡米尔部';
    el.secOptOthers.textContent = '其他';
    el.labelOtherSection.textContent = '请填写来自哪一个教会 / 部门 *';
    el.inputOtherSection.placeholder = '例如：XX 教会 / 青年团契';
    el.btnSaveProfile.textContent = state.editingOwnProfile ? '保存修改' : '完成并进入本部门歌库';
    el.btnProfileCancel.textContent = '取消返回';
    el.btnProfileLogout.textContent = '切换 Google 账号';
    el.kickedTitle.textContent = '账号已被停用';
    el.kickedDesc.textContent = '您的账号已被管理员移出 KAOG 敬拜和弦谱，目前无法访问歌库。如有疑问请联系敬拜团管理员。';
    el.btnKickedLogout.textContent = '退出登录';
  }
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
  // Auto-detect department from user's chosen language on first-time onboarding (user can still adjust if needed!)
  const curSection = (isEditMode && existing?.section) ? existing.section : sectionFromLang(state.ui.lang);
  const curOther = (isEditMode && existing?.otherSection) ? existing.otherSection : '';

  document.querySelectorAll('input[name="profileSection"]').forEach((r) => {
    r.checked = r.value === curSection;
  });
  const isOthers = curSection === 'Others';
  el.otherSectionWrap.hidden = !isOthers;
  el.inputOtherSection.required = isOthers;
  el.inputOtherSection.value = isOthers ? curOther : '';
  if (state.bootIntroState === 'dismissed') {
    el.inputProfileName.focus();
  }
}

async function handleSignedInUser(user) {
  clearCloudSubscriptions();
  state.user = user;
  state.isAdmin = isAdminUser(user);
  state.myProfile = null;
  state.isApprovedEditor = false;
  state.editorRole = 'viewer';
  state.leaderSection = '';
  state.myEditRequest = null;

  if (needsFirstVisitLanguageGate()) {
    setBootDestination('lang');
    return;
  }

  await continuePostLanguageSignIn(user);
}

async function continuePostLanguageSignIn(user) {
  applySingleLanguageToGates();
  if (state.bootIntroState === 'dismissed') {
    showOnlyGate('loading');
  }

  try {
    const profile = await fetchMyUserProfile(user.uid);
    if (profile && profile.kicked === true && !state.isAdmin) {
      state.myProfile = profile;
      setBootDestination('kicked');
      return;
    }

    if (!profile || !profile.profileCompleted || !profile.name || !profile.section) {
      openProfileGate(user, false);
      setBootDestination('profile');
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
    setBootDestination('profile');
  }
}

async function hydrateUserSectionCacheForUids(uids) {
  const missing = [...new Set(uids)].filter((uid) => uid && !state.userSectionCache[uid]);
  if (missing.length === 0) return;
  await Promise.all(
    missing.map(async (uid) => {
      try {
        const prof = await fetchMyUserProfile(uid);
        state.userSectionCache[uid] = prof
          ? { section: prof.section || '', name: prof.name || prof.displayName || '' }
          : { section: '', name: '' };
      } catch {
        state.userSectionCache[uid] = { section: '', name: '' };
      }
    })
  );
  renderUserRoleUi();
  if (!el.adminModal.hidden) renderAdminModal();
}

function attachSectionLeaderSubscriptions() {
  clearLeaderSubscriptions();
  if (!isSectionLeader()) return;

  leaderUnsubscribers.push(
    subscribeAllEditRequests((reqs) => {
      state.allEditRequests = reqs;
      hydrateUserSectionCacheForUids(reqs.map((r) => r.uid));
      renderUserRoleUi();
      if (!el.adminModal.hidden) renderAdminModal();
    })
  );
  leaderUnsubscribers.push(
    subscribeAllApprovedEditors((editors) => {
      state.allApprovedEditors = editors;
      hydrateUserSectionCacheForUids(editors.map((e) => e.uid));
      if (!el.adminModal.hidden) renderAdminModal();
    })
  );
}

async function startAuthenticatedAppSession(user) {
  if (sessionActive) return;
  sessionActive = true;

  state.activeSection = sectionFromProfile(state.myProfile);
  state.selectedSundayDate = getUpcomingSundayIso();

  // Check if user scanned a Normal Sunday QR code (?section=...&date=...)
  let enteredViaSundayQr = false;
  if (state.pendingSundayTarget && state.pendingSundayTarget.date) {
    if (['Chinese', 'English', 'Malay', 'Tamil'].includes(state.pendingSundayTarget.section)) {
      state.activeSection = state.pendingSundayTarget.section;
    }
    state.selectedSundayDate = state.pendingSundayTarget.date;
    state.ui.activeTab = 'setlist';
    enteredViaSundayQr = true;
    state.pendingQrRolePrompt = true;
    try { sessionStorage.removeItem(SUNDAY_TARGET_SESSION_KEY); } catch {}
    showToast(
      state.ui.lang === 'en'
        ? `Opened ${formatDmyDate(state.selectedSundayDate)} Sunday Setlist`
        : `已直达 ${formatDmyDate(state.selectedSundayDate)} 主日歌单`
    );
  }

  let enteredViaJointQr = false;
  if (state.pendingJointEventId) {
    state.mode = 'joint';
    state.activeJointEventId = state.pendingJointEventId;
    state.ui.activeTab = 'setlist';
    enteredViaJointQr = true;
    state.pendingQrRolePrompt = true;
    try { sessionStorage.removeItem(JOINT_EVENT_SESSION_KEY); } catch {}
  } else {
    state.mode = 'normal';
  }

  if (state.songs.length === 0) {
    state.songs = mergeCatalogWithCloudSongs([], []);
    if (state.legacySetlist.length === 0 && state.activeSection === 'Chinese') {
      state.legacySetlist = [...DEFAULT_SETLIST_IDS];
    }
    ensureCurrentSongSelected();
  }

  renderAll();

  const afterWelcomeDone = () => {
    if (state.pendingQrRolePrompt) {
      state.pendingQrRolePrompt = false;
      openServingRoleModal();
    } else if (enteredViaJointQr) {
      checkPendingJointRestorePrompt();
    }
  };

  // Boot intro is ALREADY playing during load! Simply attach destination & post-enter action cleanly.
  setBootDestination('app', afterWelcomeDone);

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
        if (state.inspectMode.active) {
          state.inspectCloudBuffer.songs = { active, trashed };
          return;
        }
        state.songs = mergeCatalogWithCloudSongs(active, trashed);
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

  // Per-department legacy setlist fallback
  subscribeToActiveSectionSetlist();

  // Per-date Advance Calendar Sunday Setlists
  let hasInitialSundaySnap = false;
  unsubscribers.push(
    subscribeSundaySetlists(
      (bySec) => {
        if (state.inspectMode.active) {
          state.inspectCloudBuffer.sundaySetlists = bySec;
          return;
        }
        const prevActiveKeys = {
          ...(state.sundaySetlistsBySection[state.activeSection]?.[state.selectedSundayDate]?.setlistKeys || {})
        };
        state.sundaySetlistsBySection = bySec;
        const nextActiveKeys = bySec[state.activeSection]?.[state.selectedSundayDate]?.setlistKeys || {};
        if (state.mode === 'normal') {
          reconcileBroadcastKeys(prevActiveKeys, nextActiveKeys, { announce: hasInitialSundaySnap });
        }
        hasInitialSundaySnap = true;
        saveOfflineSnapshot();
        if (state.pendingSundayTarget && state.mode === 'normal') {
          const ordered = getOrderedSetlistSongs();
          if (ordered.length > 0) state.ui.currentSongId = ordered[0].id;
          state.pendingSundayTarget = null;
        }
        if (state.mode === 'normal') {
          ensureCurrentSongSelected();
          renderAll();
        }
        if (!el.calendarModal.hidden && state.calendarContext === 'normal') {
          renderCalendarModal();
        }
        if (!el.servingRoleModal.hidden && state.mode === 'normal') {
          openServingRoleModal();
        }
      },
      (err) => console.warn('sundaySetlists listener:', err)
    )
  );

  // Joint Worship Events (Active + Archived Cloud Backups)
  let hasInitialJointSnap = false;
  unsubscribers.push(
    subscribeJointEvents(
      (events) => {
        if (state.inspectMode.active) {
          state.inspectCloudBuffer.jointEvents = events;
          return;
        }
        const prevJointEvt = state.activeJointEventId
          ? state.jointEvents.find((e) => e.id === state.activeJointEventId)
          : null;
        const prevEvtKeys = { ...(prevJointEvt?.eventKeys || {}) };
        state.jointEvents = events;
        saveOfflineSnapshot();
        const activeEvts = getActiveJointEvents();

        if (state.pendingJointEventId) {
          const matched = activeEvts.find((e) => e.id === state.pendingJointEventId);
          if (matched) {
            state.activeJointEventId = matched.id;
            state.pendingJointEventId = null;
            if (matched.songIds.length > 0) {
              state.ui.currentSongId = matched.songIds[0];
            }
          }
        }
        if ((!state.activeJointEventId || !activeEvts.some((e) => e.id === state.activeJointEventId)) && activeEvts.length > 0) {
          state.activeJointEventId = activeEvts[0].id;
        }
        const nextJointEvt = state.activeJointEventId
          ? activeEvts.find((e) => e.id === state.activeJointEventId)
          : null;
        if (state.mode === 'joint' && nextJointEvt) {
          reconcileBroadcastKeys(prevEvtKeys, nextJointEvt.eventKeys || {}, { announce: hasInitialJointSnap });
        }
        hasInitialJointSnap = true;
        if (state.mode === 'joint') {
          ensureCurrentSongSelected();
          renderAll();
        }
        if (!el.calendarModal.hidden && state.calendarContext === 'joint') {
          renderCalendarModal();
        }
        if (!el.servingRoleModal.hidden && state.mode === 'joint') {
          openServingRoleModal();
        }
      },
      (err) => console.warn('jointEvents listener:', err)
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
        for (const u of users) {
          state.userSectionCache[u.uid] = { section: u.section || '', name: u.name || u.displayName || '' };
        }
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
      subscribeMyEditorStatus(user.uid, (status) => {
        const wasApproved = state.isApprovedEditor;
        const wasLeader = isSectionLeader();
        state.isApprovedEditor = Boolean(status?.approved);
        state.editorRole = status?.role || 'viewer';
        state.leaderSection = status?.leaderSection || '';

        if (!wasApproved && state.isApprovedEditor) {
          showToast(state.ui.lang === 'en' ? '🎉 Edit access approved!' : '🎉 管理员已批准您的编辑权限！');
        }
        if (!wasLeader && isSectionLeader()) {
          attachSectionLeaderSubscriptions();
        } else if (wasLeader && !isSectionLeader()) {
          clearLeaderSubscriptions();
          state.allEditRequests = [];
          state.allApprovedEditors = [];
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
  const prevUid = state.user?.uid;
  if (prevUid) {
    try { sessionStorage.removeItem(`${LOGIN_ANIM_SESSION_PREFIX}${prevUid}`); } catch {}
  }
  clearCloudSubscriptions();
  state.user = null;
  state.myProfile = null;
  state.isAdmin = false;
  state.isApprovedEditor = false;
  state.editorRole = 'viewer';
  state.leaderSection = '';
  state.myEditRequest = null;
  state.allEditRequests = [];
  state.allApprovedEditors = [];
  state.allUsers = [];
  state.userSectionCache = {};
  state.allPdfDownloads = [];
  state.trashedSongs = [];
  state.jointEvents = [];
  state.activeJointEventId = null;
  state.sundaySetlistsBySection = { Chinese: {}, English: {}, Malay: {}, Tamil: {} };
  state.mode = 'normal';

  if (state.inspectMode.active) {
    state.inspectMode.active = false;
    state.inspectSnapshot = null;
    state.inspectCloudBuffer = {};
  }
  el.authError.hidden = true;
  setBootDestination('auth');
}

// --- Rendering ---
function renderAll() {
  applyUiPreferences();
  renderUserRoleUi();
  renderJointEventControls();
  renderSidebar();
  renderStage();
  renderNavigation();
}

function getBrandTitleForCurrentContext() {
  if (state.mode === 'joint') return tr('brandJoint');
  if (state.activeSection === 'English') return tr('brandEnglish');
  if (state.activeSection === 'Malay') return tr('brandMalay');
  if (state.activeSection === 'Tamil') return tr('brandTamil');
  return tr('brandChinese');
}

function applyUiPreferences() {
  const isJoint = state.mode === 'joint';

  document.documentElement.style.setProperty('--sheet-font-size', `${state.ui.fontSize}px`);
  el.fontSizeLabel.textContent = String(state.ui.fontSize);

  const isDay = state.ui.themeMode === 'day';
  document.body.classList.toggle('day-mode', isDay);
  document.body.classList.toggle('joint-mode', isJoint);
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
  document.body.classList.toggle('stage-lyrics-only', state.stageLyricsOnly);
  document.body.classList.toggle('sidebar-collapsed', state.ui.sidebarCollapsedDesktop);
  el.btnExitFocus.hidden = !state.ui.stageFocus;

  // Serving Role pill & Lyrics-Only toggle & Offline status badge
  if (state.servingRole && SERVING_ROLE_META[state.servingRole]) {
    const rm = SERVING_ROLE_META[state.servingRole];
    el.btnServingRole.textContent = `${rm.icon} ${tr(rm.titleKey)}`;
    el.btnServingRole.classList.add('role-active');
  } else {
    el.btnServingRole.textContent = tr('rolePickerBtn');
    el.btnServingRole.classList.remove('role-active');
  }

  el.btnStageLyricsOnly.classList.toggle('tool-active', state.stageLyricsOnly);
  el.btnStageLyricsOnly.textContent = state.stageLyricsOnly ? tr('stageLyricsOnlyOn') : tr('stageLyricsOnlyOff');

  if (el.offlineStatusBadge) {
    el.offlineStatusBadge.classList.toggle('online', state.isOnline);
    el.offlineStatusBadge.classList.toggle('offline', !state.isOnline);
    el.offlineStatusBadge.textContent = state.isOnline ? tr('offlineReady') : tr('offlineActive');
  }

  if (el.btnBpmSound) {
    el.btnBpmSound.classList.toggle('sound-on', state.bpmSoundEnabled);
    el.btnBpmSound.textContent = state.bpmSoundEnabled ? tr('metroSoundOn') : tr('metroSoundOff');
  }
  if (el.metronomeStrip) {
    el.metronomeStrip.hidden = !(state.bpmRunning || state.servingRole === 'drums');
  }

  el.btnWakeLock.classList.toggle('tool-active', state.wakeLockEnabled);
  el.btnWakeLock.textContent = state.wakeLockEnabled ? tr('wakeOn') : tr('wakeOff');

  el.btnAutoScroll.classList.toggle('tool-active', state.autoScrollActive);
  el.btnAutoScroll.textContent = state.autoScrollActive ? tr('scrollStop') : tr('scrollStart');
  el.btnScrollSpeed.hidden = !state.autoScrollActive;
  el.btnScrollSpeed.textContent = `${state.autoScrollSpeed}x`;

  el.brandTitle.textContent = getBrandTitleForCurrentContext();
  el.brandSub.textContent = isJoint ? tr('brandSubJoint') : tr('brandSubNormal');

  el.btnToggleJointMode.textContent = isJoint ? tr('exitJointBtn') : tr('enterJointBtn');
  el.btnExitJointBanner.textContent = tr('exitJointBtn');

  el.jointModeBanner.hidden = !isJoint;
  el.jointEventControls.hidden = !isJoint;
  el.jointStageExtras.hidden = !isJoint;

  // Super Admin Inspect Mode Sandbox Top Banner
  const isInspect = state.inspectMode.active;
  el.inspectModeBanner.hidden = !isInspect;
  if (isInspect) {
    el.inspectQuickSection.value = state.inspectMode.section;
    el.inspectQuickRole.value = state.inspectMode.role;
    const roleLabelMap = {
      viewer: '普通成员',
      sunday_leader: '当天主日领诗',
      editor: '已获批编辑',
      section_leader: '部门组长',
      admin: '管理员视角'
    };
    el.inspectBannerDesc.textContent =
      `正在巡检「${formatSectionLabel(state.inspectMode.section, '', 'zh')}」· 模拟${roleLabelMap[state.inspectMode.role] || ''} · 所有改动均不写入云端`;
  }

  // Normal Sunday Calendar Date, Roster & QR Display
  const dmy = formatDmyDate(state.selectedSundayDate);
  const isUpcomingSun = state.selectedSundayDate === getUpcomingSundayIso();
  el.normalDateLabel.textContent = isUpcomingSun ? `${dmy} (${tr('calendarThisSunday')})` : dmy;
  el.btnOpenSundayRoster.textContent = tr('rosterBtn');
  el.btnShareNormalQr.textContent = tr('shareSundayQrBtn');

  el.tabSetlistLabel.textContent = isJoint ? tr('tabJointEvents') : tr('tabSetlist');
  el.tabLibraryLabel.textContent = isJoint ? tr('tabJointLibrary') : tr('tabLibrary');

  el.deptPillAll.textContent = tr('filterAll');
  el.deptPillZh.textContent = tr('filterChinese');
  el.deptPillEn.textContent = tr('filterEnglish');
  el.deptPillMs.textContent = tr('filterMalay');
  el.deptPillTa.textContent = tr('filterTamil');
  el.jointDeptFilter.hidden = !(isJoint && state.ui.activeTab === 'library');
  document.querySelectorAll('#joint-dept-filter .dept-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.dept === state.jointDeptFilter);
  });
  const secLangKeyMap = { ALL: 'secLangAll', zh: 'secLangZh', en: 'secLangEn', ms: 'secLangMs', ta: 'secLangTa' };
  document.querySelectorAll('#joint-lang-filter button[data-seclang]').forEach((btn) => {
    const k = secLangKeyMap[btn.dataset.seclang];
    if (k) btn.textContent = tr(k);
  });

  const normalCfg = getActiveNormalSetlistConfig();
  el.songSearch.placeholder = tr('searchPlaceholder');
  el.btnSetlistSortMode.hidden = isJoint;
  el.btnSetlistSortMode.textContent = normalCfg.sortMode === 'alpha' ? tr('setlistSortAlpha') : tr('setlistSortCustom');
  el.btnBundlePdf.textContent = tr('bundlePdfBtn');
  el.btnResetDefaults.textContent = tr('resetDefaults');
  el.btnLogout.textContent = tr('logoutBtn');
  el.adminManageLabel.textContent = tr('adminManageBtn');
  el.adminHeaderLabel.textContent = tr('adminHeaderBtn');
  el.btnDownloadPdf.textContent = tr('pdfBtn');
  const currentLangShort = { zh: '中文', en: 'EN', ms: 'BM', ta: 'தமிழ்' };
  if (el.langToggleLabel) {
    el.langToggleLabel.textContent = currentLangShort[state.ui.lang] || '中文';
  }
  if (el.langDropdownMenu) {
    el.langDropdownMenu.querySelectorAll('.lang-option-btn').forEach((optBtn) => {
      const isActive = optBtn.dataset.lang === state.ui.lang;
      optBtn.classList.toggle('active', isActive);
      optBtn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
  }
  el.btnStageFocus.textContent = tr('focusBtn');
  el.btnExitFocus.textContent = tr('exitFocusBtn');
  el.btnTransposeDown.textContent = tr('transposeDown');
  el.btnTransposeUp.textContent = tr('transposeUp');
  el.btnTransposeReset.textContent = tr('transposeReset');
  el.btnBroadcastKey.textContent = isJoint ? tr('broadcastEventKeyBtn') : tr('broadcastKeyBtn');
  el.labelCapo.textContent = tr('capoLabel');
  if (el.capoSelect.options[0]) el.capoSelect.options[0].textContent = tr('capoNone');
  el.btnPrevSong.textContent = tr('prevSong');
  el.btnNextSong.textContent = tr('nextSong');
  el.btnOpenJointCalendar.textContent = tr('jointCalendarBtn');
  el.btnNewJointEvent.textContent = tr('newEventBtn');
  el.btnEditJointEvent.textContent = tr('editEventBtn');
  el.btnShareJointEvent.textContent = tr('shareEventBtn');
  el.songCueLabel.textContent = tr('cueNoteLabel');
  el.btnEditSongCue.textContent = tr('editCueBtn');
  el.btnEditSongYt.textContent = tr('editYtBtn');
  el.linkSongYt.textContent = tr('ytRefBtn');

  el.tabSetlist.classList.toggle('active', state.ui.activeTab === 'setlist');
  el.tabLibrary.classList.toggle('active', state.ui.activeTab === 'library');
  el.searchWrap.style.display = state.ui.activeTab === 'library' ? 'block' : 'none';
  el.setlistTools.style.display = 'flex';
  el.sidebarLibraryControls.classList.toggle('empty-hidden', state.ui.activeTab !== 'library');

  // Collapsible Sidebar Tools Drawer state & compact live summary
  const toolsOpen = Boolean(state.ui.sidebarToolsExpanded);
  el.sidebarToolsDrawer.classList.toggle('expanded', toolsOpen);
  el.btnToggleSidebarTools.setAttribute('aria-expanded', toolsOpen ? 'true' : 'false');
  el.sidebarToolsLabel.textContent = tr('sidebarToolsLabel');
  el.sidebarToolsStateText.textContent = toolsOpen ? tr('collapseWord') : tr('expandWord');
  const activeJointEvt = isJoint ? getActiveJointEvent() : null;
  el.sidebarToolsSummary.textContent = isJoint
    ? (activeJointEvt?.title || tr('tabJointEvents'))
    : dmy.slice(0, 5);

  // Collapsible Transpose / Key Panel state
  const transOpen = Boolean(state.ui.transposeExpanded);
  el.transposeToolbar.classList.toggle('expanded', transOpen);
  el.btnToggleTranspose.setAttribute('aria-expanded', transOpen ? 'true' : 'false');
  el.transposeToggleLabel.textContent = tr('transposeToggleLabel');
  el.transposeStateText.textContent = transOpen ? tr('collapseWord') : tr('expandWord');
}

function getScopedPendingEditRequests() {
  const pending = state.allEditRequests.filter((r) => r.status === 'pending');
  if (isEffectiveAdmin()) return pending;
  if (isSectionLeader()) {
    const sec = getEffectiveLeaderSection();
    return pending.filter((r) => state.userSectionCache[r.uid]?.section === sec);
  }
  return [];
}

function renderUserRoleUi() {
  if (!state.user) return;
  const user = state.user;
  const prof = state.myProfile;

  const displayName = prof?.name || user.displayName || user.email || 'Member';
  const shownSection = state.inspectMode.active
    ? formatSectionLabel(state.inspectMode.section, '', state.ui.lang)
    : (prof ? formatSectionLabel(prof.section, prof.otherSection, state.ui.lang) : '');
  el.userName.textContent = shownSection ? `${displayName} · ${shownSection}` : displayName;

  if (user.photoURL && /^https?:\/\//.test(user.photoURL)) {
    el.userAvatar.src = user.photoURL;
    el.userAvatar.hidden = false;
  } else {
    el.userAvatar.hidden = true;
  }

  const canEdit = canEditSongs();
  el.userRoleBadge.className = 'user-role-badge';

  if (isEffectiveAdmin()) {
    el.userRoleBadge.textContent = tr('roleAdmin');
    el.userRoleBadge.classList.add('role-admin');
  } else if (isJointDirector()) {
    el.userRoleBadge.textContent = tr('roleDirector');
    el.userRoleBadge.classList.add('role-admin');
  } else if (isSectionLeader()) {
    const secName = formatSectionLabel(getEffectiveLeaderSection(), '', state.ui.lang);
    el.userRoleBadge.textContent = `${tr('roleLeader')} (${secName})`;
    el.userRoleBadge.classList.add('role-admin');
  } else if (canEdit) {
    el.userRoleBadge.textContent = tr('roleEditor');
    el.userRoleBadge.classList.add('role-editor');
  } else if (state.myEditRequest?.status === 'pending') {
    el.userRoleBadge.textContent = tr('rolePending');
  } else {
    el.userRoleBadge.textContent = tr('roleViewer');
  }

  const pendingCount = getScopedPendingEditRequests().length;
  const showAdmin = canOpenAdminPanel();
  const canManageSet = canManageCurrentSetlist();
  el.btnOpenAdmin.hidden = !showAdmin;
  el.btnOpenAdminSidebar.hidden = !showAdmin;
  // Inspect Mode entry buttons are ALWAYS available to the real Super Admin!
  el.btnOpenInspect.hidden = !isRealAdmin();
  el.btnOpenInspectSidebar.hidden = !isRealAdmin();
  el.btnOpenInspect.textContent = state.inspectMode.active ? '🧪 巡检中' : '🧪 巡检';
  el.btnOpenInspectSidebar.textContent = state.inspectMode.active ? '🧪 切换巡检设置 / 退出' : '🧪 部门巡检 (Inspect Mode)';
  el.btnResetDefaults.hidden = !(isEffectiveAdmin() && !state.inspectMode.active && state.mode === 'normal' && state.activeSection === 'Chinese');
  el.btnBroadcastKey.hidden = !canManageSet;
  el.btnPasteSetlist.hidden = !canManageSet;
  el.btnPasteSetlist.textContent = state.ui.lang === 'en'
    ? '📋 Paste WhatsApp Setlist'
    : state.ui.lang === 'ms' ? '📋 Tampal Senarai WhatsApp' : '📋 粘贴导入歌单';

  if (!canEdit && isDesignatedCurrentSetlistLeader()) {
    el.userRoleBadge.textContent = state.ui.lang === 'en'
      ? '🎙 Sunday Worship Leader'
      : state.ui.lang === 'ms' ? '🎙 Pemimpin Pujian Ahad' : '🎙 本主日领诗（可排歌定调）';
    el.userRoleBadge.classList.add('role-editor');
  }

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

function renderJointEventControls() {
  if (state.mode !== 'joint') return;
  const activeEvts = getActiveJointEvents();
  const activeEvt = getActiveJointEvent();
  const canEdit = canEditSongs();

  el.jointEventSelect.innerHTML = '';
  if (activeEvts.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = state.ui.lang === 'en'
      ? 'No Joint Events Yet'
      : state.ui.lang === 'ms' ? 'Belum Ada Acara Gabungan'
      : state.ui.lang === 'ta' ? 'இணைந்த நிகழ்வுகள் இல்லை' : '暂无联合敬拜活动（请先点日历或新建）';
    el.jointEventSelect.appendChild(opt);
  } else {
    for (const evt of activeEvts) {
      const opt = document.createElement('option');
      opt.value = evt.id;
      opt.textContent = evt.date ? `${formatDmyDate(evt.date)} · ${evt.title}` : evt.title;
      if (activeEvt && evt.id === activeEvt.id) opt.selected = true;
      el.jointEventSelect.appendChild(opt);
    }
  }

  el.btnNewJointEvent.hidden = !canEdit;
  el.btnEditJointEvent.hidden = !(canEdit && activeEvt);
  el.btnShareJointEvent.hidden = !activeEvt;

  if (activeEvt) {
    const secLabels = (activeEvt.sections || []).map((s) => formatSectionLabel(s, '', state.ui.lang)).join(' + ');
    el.jointBannerInfo.textContent = [activeEvt.title, formatDmyDate(activeEvt.date), secLabels].filter(Boolean).join(' · ');
  } else {
    el.jointBannerInfo.textContent = tr('jointBannerText');
  }
}

function renderSidebar() {
  const isJoint = state.mode === 'joint';
  const orderedSetlistSongs = getOrderedSetlistSongs();
  const visibleSongs = getVisibleSongs();

  el.setlistCount.textContent = String(orderedSetlistSongs.length);
  el.libraryCount.textContent = String(visibleSongs.length);
  el.sidebarList.innerHTML = '';

  const activeEvt = isJoint ? getActiveJointEvent() : null;
  const normalCfg = isJoint ? null : getActiveNormalSetlistConfig();
  const setlistSet = new Set(isJoint ? (activeEvt?.songIds || []) : normalCfg.songIds);

  if (state.ui.activeTab === 'setlist') {
    if (orderedSetlistSongs.length === 0) {
      const emptyNormalHtml = state.ui.lang === 'en'
        ? `No songs scheduled for <b>${escapeHtml(formatDmyDate(state.selectedSundayDate))}</b> yet.<br/>Switch to <b>All Songs</b> and tap <b>+ Set</b> to arrange.`
        : state.ui.lang === 'ms'
          ? `Belum ada lagu dijadualkan untuk <b>${escapeHtml(formatDmyDate(state.selectedSundayDate))}</b>.<br/>Buka <b>Semua Lagu</b> dan tekan <b>+ Senarai</b>.`
          : `<b>${escapeHtml(formatDmyDate(state.selectedSundayDate))}</b> 还未排歌。<br/>切换到「全部歌库」点击 <b>+ 歌单</b> 即可为该日排歌。`;
      el.sidebarList.innerHTML = `
        <div style="padding: 24px 12px; text-align: center; color: var(--text-secondary); font-size: 13px; line-height:1.6;">
          ${isJoint ? tr('emptyJointEvent') : emptyNormalHtml}
        </div>`;
      return;
    }

    orderedSetlistSongs.forEach((song, index) => {
      const item = createSongListItem(song, {
        isSetlistMode: true,
        isJoint,
        sortMode: isJoint ? 'custom' : normalCfg.sortMode,
        index,
        total: orderedSetlistSongs.length,
        inSetlist: true
      });
      el.sidebarList.appendChild(item);
    });
  } else {
    const q = state.ui.searchQuery.trim().toLowerCase();
    const deptFiltered = isJoint && state.jointDeptFilter !== 'ALL'
      ? visibleSongs.filter((s) => (s.section || 'Chinese') === state.jointDeptFilter)
      : visibleSongs;

    const filtered = sortWorshipSongs(
      deptFiltered.filter((s) => {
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
      state.lastFilteredLibraryCount = 0;
      el.sidebarList.innerHTML = `
        <div style="padding: 24px 12px; text-align: center; color: var(--text-secondary); font-size: 13px;">
          ${tr('emptySearch')}
        </div>`;
      return;
    }

    state.lastFilteredLibraryCount = filtered.length;
    const limitCount = Math.min(filtered.length, state.sidebarLibraryLimit);
    const frag = document.createDocumentFragment();
    for (let i = 0; i < limitCount; i++) {
      const song = filtered[i];
      frag.appendChild(createSongListItem(song, {
        isSetlistMode: false,
        isJoint,
        sortMode: 'custom',
        inSetlist: setlistSet.has(song.id)
      }));
    }
    if (limitCount < filtered.length) {
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'btn btn-ghost btn-full';
      moreBtn.style.marginTop = '6px';
      moreBtn.textContent = state.ui.lang === 'en'
        ? `Show More (${limitCount} / ${filtered.length})`
        : `加载更多歌曲（已显示 ${limitCount} / ${filtered.length} 首）`;
      moreBtn.addEventListener('click', () => {
        state.sidebarLibraryLimit += 150;
        renderSidebar();
      });
      frag.appendChild(moreBtn);
    }
    el.sidebarList.appendChild(frag);
  }
}

function createSongListItem(song, { isSetlistMode, isJoint, sortMode, index, total, inSetlist }) {
  const div = document.createElement('div');
  div.className = `song-item${song.id === state.ui.currentSongId ? ' active' : ''}`;

  const keys = getEffectiveSongKeys(song);
  const displayTitle = getDisplaySongTitle(song);
  const broadcastTag = keys.broadcastKey ? '📢' : '';
  const deptBadgeHtml = isJoint
    ? `<span class="song-dept-badge">${escapeHtml(getShortDeptTag(song.section || 'Chinese'))}</span>`
    : '';

  const info = document.createElement('div');
  info.className = 'song-item-info';
  info.innerHTML = `
    <div class="song-item-title">${isSetlistMode ? `${index + 1}. ` : ''}${escapeHtml(displayTitle)}</div>
    <div class="song-item-sub">
      <span class="key-pill">${broadcastTag}${escapeHtml(keys.soundingKey)}</span>
      ${deptBadgeHtml}
      <span>${escapeHtml(song.artist || '')}</span>
    </div>
  `;

  div.addEventListener('click', () => {
    selectSong(song.id);
    if (window.innerWidth <= 900) closeSidebar();
  });

  const actions = document.createElement('div');
  actions.className = 'song-item-actions';

  const canManageSet = canManageCurrentSetlist();
  const canEditLib = canEditSongs();

  if (canManageSet) {
    if (isSetlistMode) {
      if (isJoint || sortMode === 'custom') {
        const upBtn = makeMiniBtn('↑', 'Up', () => moveSetlistItem(index, -1));
        upBtn.disabled = index === 0;
        const downBtn = makeMiniBtn('↓', 'Down', () => moveSetlistItem(index, 1));
        downBtn.disabled = index === total - 1;
        actions.append(upBtn, downBtn);
      }
      const rmBtn = makeMiniBtn('✕', 'Remove', () => toggleSetlist(song.id), 'danger');
      actions.append(rmBtn);
    } else {
      const addText = isJoint
        ? (inSetlist ? tr('inJoint') : tr('addJoint'))
        : (inSetlist ? tr('inSetlist') : tr('addSetlist'));
      const setBtn = makeMiniBtn(
        addText,
        inSetlist ? 'Remove' : 'Add',
        () => toggleSetlist(song.id),
        inSetlist ? 'in-setlist' : ''
      );
      actions.append(setBtn);
      if (canEditLib) {
        const editBtn = makeMiniBtn('✎', 'Edit', () => openSongModal(song));
        const delBtn = makeMiniBtn('🗑', 'Move to Trash', () => deleteSong(song.id), 'danger');
        actions.append(editBtn, delBtn);
      }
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

function detectSectionLanguage(label) {
  const s = String(label || '').toLowerCase();
  if (/中文|华语|國語|国语|mandarin|chinese|\(zh\)|·\s*zh\b/.test(s)) return 'zh';
  if (/英文|英语|english|\(en\)|·\s*en\b/.test(s)) return 'en';
  if (/马来|馬來|malay|bahasa|\bbm\b|\(ms\)|·\s*ms\b/.test(s)) return 'ms';
  if (/淡米尔|淡米爾|tamil|தமிழ்|\(ta\)|·\s*ta\b/.test(s)) return 'ta';
  return null;
}

function renderStage() {
  const song = getCurrentSong();
  const isJoint = state.mode === 'joint';
  const activeEvt = isJoint ? getActiveJointEvent() : null;

  if (!song) {
    const emptyTitle = state.ui.lang === 'en'
      ? 'No Songs in This Section Yet'
      : state.ui.lang === 'ms' ? 'Tiada Lagu Dalam Bahagian Ini'
      : state.ui.lang === 'ta' ? 'இந்த பிரிவில் பாடல்கள் இல்லை' : '本部门歌库暂无歌曲';
    const emptyHint = state.ui.lang === 'en'
      ? 'Tap "+ Add Song / YouTube Import" on the left to build this section\'s songbook, or tap "🤝 Joint Worship" to access songs across all departments.'
      : state.ui.lang === 'ms'
        ? 'Tekan "+ Tambah Lagu / YouTube" di sebelah kiri untuk membina pustaka lagu bahagian ini, atau tekan "🤝 Pujian Bersama" untuk lagu semua bahagian.'
        : state.ui.lang === 'ta'
          ? 'புதிய பாடலைச் சேர்க்க "+ பாடல் சேர்" அழுத்தவும், அல்லது அனைத்து பிரிவு பாடல்களுக்கும் "🤝 இணைந்த ஆராதனை" அழுத்தவும்.'
          : '点击左侧「+ 新增歌曲 / YouTube导入」即可建立本部门专属歌库；如需跨部门合作或调用其他部门歌曲，请点击左侧「🤝 进入联合敬拜」。';
    el.songTitle.textContent = emptyTitle;
    el.songMeta.textContent = '';
    el.btnBpmFlash.hidden = true;
    el.metronomeStrip.hidden = true;
    el.chordSheet.innerHTML = `<div style="padding:36px 12px;color:var(--text-secondary);font-size:15px;line-height:1.7;">${emptyHint}</div>`;
    el.sheetAttribution.hidden = true;
    el.keyButtons.innerHTML = '';
    el.keyStatusBadge.textContent = '';
    el.transposeSummaryKey.textContent = '—';
    el.roleModeBar.hidden = true;
    el.normalRosterDetails.hidden = true;
    el.songCueBar.hidden = true;
    el.jointRosterDetails.hidden = true;
    el.jointLangFilter.hidden = true;
    return;
  }

  const keys = getEffectiveSongKeys(song);
  const { origKey, broadcastKey, usingBroadcast, transposeSteps, soundingKey, capo, displayShift, playedKey } = keys;
  const isMinorSong = origKey.endsWith('m');
  const isEn = state.ui.lang === 'en';
  const isMs = state.ui.lang === 'ms';
  const isTa = state.ui.lang === 'ta';
  const isBassRootActive = state.servingRole === 'bass' && !state.bassShowFullChords;

  el.songTitle.textContent = getDisplaySongTitle(song);
  const origLabel = isEn ? 'Orig Key' : isMs ? 'Nada Asal' : isTa ? 'அசல்' : '原调';
  const bcastMetaLabel = isJoint
    ? (isEn ? 'Event Key' : isMs ? 'Nada Acara' : isTa ? 'நிகழ்வு சுருதி' : '活动定调')
    : (isEn ? 'Sunday Key' : isMs ? 'Nada Ahad' : isTa ? 'ஞாயிறு சுருதி' : '主日定调');

  el.songMeta.textContent = [
    song.artist,
    isJoint ? formatSectionLabel(song.section || 'Chinese', '', state.ui.lang) : '',
    `${origLabel} ${origKey}`,
    broadcastKey ? `${bcastMetaLabel} ${broadcastKey}` : '',
    song.tempo
  ].filter(Boolean).join(' · ');

  const bpmVal = getEffectiveBpm(song);
  el.btnBpmFlash.hidden = false;
  el.bpmText.textContent = `${bpmVal} BPM`;
  el.metronomeStrip.hidden = !(state.bpmRunning || state.servingRole === 'drums');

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
      pref.baseBroadcastKey = broadcastKey || '';
      saveSongPrefs();
      renderStage();
      renderSidebar();
    });
    el.keyButtons.appendChild(btn);
  });

  el.capoSelect.value = String(capo);
  const shiftLabel = transposeSteps === 0 ? '' : ` (${transposeSteps > 0 ? '+' : ''}${transposeSteps})`;
  const bcastPrefix = usingBroadcast
    ? (isJoint ? (isEn ? '📢 Event ' : isMs ? '📢 Acara ' : '📢 活动定调 ') : (isEn ? '📢 Sunday ' : isMs ? '📢 Ahad ' : '📢 主日定调 '))
    : '';
  if (isBassRootActive) {
    el.keyStatusBadge.textContent = isEn
      ? `${bcastPrefix}Bass Root Key: ${soundingKey}${shiftLabel} (B/D# → D#)`
      : isMs
        ? `${bcastPrefix}Nada Asas Bes: ${soundingKey}${shiftLabel} (B/D# → D#)`
        : `${bcastPrefix}Bass 实音 ${soundingKey} 调${shiftLabel}（仅显根音）`;
  } else if (capo > 0) {
    el.keyStatusBadge.textContent = isEn
      ? `${bcastPrefix}Key ${soundingKey}${shiftLabel} | Capo ${capo} → Play ${playedKey}`
      : isMs
        ? `${bcastPrefix}Nada ${soundingKey}${shiftLabel} | Capo ${capo} → Main ${playedKey}`
        : `${bcastPrefix}音高: ${soundingKey}${shiftLabel} | Capo ${capo} → 弹 ${playedKey} 调`;
  } else if (transposeSteps !== 0) {
    el.keyStatusBadge.textContent = isEn
      ? `${bcastPrefix}${origKey} → ${soundingKey}${shiftLabel}`
      : isMs
        ? `${bcastPrefix}${origKey} → ${soundingKey}${shiftLabel}`
        : `${bcastPrefix}原调 ${origKey} → 当前 ${soundingKey}${shiftLabel}`;
  } else {
    el.keyStatusBadge.textContent = isEn
      ? `${bcastPrefix}Original Key ${origKey}`
      : isMs
        ? `${bcastPrefix}Nada Asal ${origKey}`
        : `${bcastPrefix}原调 ${origKey}（未转调）`;
  }
  el.transposeSummaryKey.textContent = el.keyStatusBadge.textContent;

  // Render Serving Role Mode Adaptive Banner
  if (state.servingRole && SERVING_ROLE_META[state.servingRole]) {
    const rm = SERVING_ROLE_META[state.servingRole];
    el.roleModeBar.hidden = false;
    el.roleModeBar.classList.toggle('bass-active', isBassRootActive);
    el.roleModeText.textContent = tr(rm.bannerKey);
    el.btnRoleModeSwitch.textContent = isEn ? 'Switch Role' : isMs ? 'Tukar Peranan' : isTa ? 'பணி மாற்று' : '切换岗位';

    if (state.servingRole === 'bass') {
      el.btnRoleModeAction.hidden = false;
      el.btnRoleModeAction.textContent = state.bassShowFullChords ? tr('bassShowRootBtn') : tr('bassShowFullBtn');
    } else if (state.servingRole === 'vocals') {
      el.btnRoleModeAction.hidden = false;
      el.btnRoleModeAction.textContent = state.stageLyricsOnly ? tr('stageLyricsOnlyOn') : tr('stageLyricsOnlyOff');
    } else if (state.servingRole === 'drums') {
      el.btnRoleModeAction.hidden = false;
      el.btnRoleModeAction.textContent = state.bpmRunning
        ? (isEn ? '⏹ Stop BPM' : '⏹ 停止节拍')
        : (isEn ? `▶ Start ${bpmVal} BPM` : `▶ 开启 ${bpmVal} BPM 节拍灯`);
    } else {
      el.btnRoleModeAction.hidden = true;
    }
  } else {
    el.roleModeBar.hidden = true;
  }

  // Render Designated Sunday Worship Leader Auto-Permission Banner (Normal Mode only)
  const normalCfg = !isJoint ? getActiveNormalSetlistConfig() : null;
  if (!isJoint) {
    const isLeadingSelected = isDesignatedCurrentSetlistLeader();
    const upcomingDuty = findMyUpcomingLeaderDuty();
    if (isLeadingSelected && !canEditSongs()) {
      const dmy = formatDmyDate(state.selectedSundayDate);
      const themeTag = normalCfg?.serviceTheme ? ` ${normalCfg.serviceTheme}` : '';
      el.leaderDutyBanner.hidden = false;
      el.leaderDutyText.textContent = isEn
        ? `🎙 You are the Worship Leader for ${dmy}${themeTag} — Song selection, Sunday Key broadcast, cues & roster are unlocked!`
        : `🎙 您是 ${dmy}${themeTag} 的主日领诗 · 已自动解锁本主日选歌、排歌单、主日定调与服侍表权限！`;
      el.btnJumpLeaderSunday.hidden = true;
      state.jumpLeaderTargetDate = '';
    } else if (upcomingDuty && upcomingDuty.date !== state.selectedSundayDate && !canEditSongs()) {
      const dmy = formatDmyDate(upcomingDuty.date);
      const themeTag = upcomingDuty.serviceTheme ? ` ${upcomingDuty.serviceTheme}` : '';
      el.leaderDutyBanner.hidden = false;
      el.leaderDutyText.textContent = isEn
        ? `🎙 You are scheduled as Worship Leader on ${dmy}${themeTag}`
        : `🎙 您被安排为 ${dmy}${themeTag} 的主日领诗`;
      el.btnJumpLeaderSunday.textContent = isEn ? 'Arrange Setlist →' : '直达排歌定调 →';
      el.btnJumpLeaderSunday.hidden = false;
      state.jumpLeaderTargetDate = upcomingDuty.date;
    } else {
      el.leaderDutyBanner.hidden = true;
      state.jumpLeaderTargetDate = '';
    }
  } else {
    el.leaderDutyBanner.hidden = true;
    state.jumpLeaderTargetDate = '';
  }

  // Render Normal Sunday Roster summary (strictly Normal Mode only!)
  if (!isJoint && normalCfg) {
    const hasRosterInfo = (Array.isArray(normalCfg.servingRoles) && normalCfg.servingRoles.length > 0) ||
      Object.keys(normalCfg.rosterNames || {}).length > 0 ||
      Boolean((normalCfg.serviceNotes || '').trim());
    el.normalRosterDetails.hidden = !hasRosterInfo;
    if (hasRosterInfo) {
      const { roles, rosterNames } = getActiveServiceRosterData();
      const dmy = formatDmyDate(state.selectedSundayDate);
      const themeStr = normalCfg.serviceTheme ? ` · ${normalCfg.serviceTheme}` : '';
      el.normalRosterSummary.textContent = isEn
        ? `📋 Sunday Serving Roster (${dmy}${themeStr} · ${roles.length} roles)`
        : `📋 本主日服侍表（${dmy}${themeStr} · 共 ${roles.length} 个岗位）`;
      el.normalRosterChips.innerHTML = roles.map((rKey) => {
        const meta = SERVING_ROLE_META[rKey];
        const name = (rosterNames[rKey] || '').trim();
        return `<span class="roster-chip">${meta ? meta.icon : ''} ${escapeHtml(getRoleLabel(rKey))}${name ? `：<strong>${escapeHtml(name)}</strong>` : ''}</span>`;
      }).join('');
      const notes = (normalCfg.serviceNotes || '').trim();
      el.normalServiceNotes.hidden = !notes;
      el.normalServiceNotes.textContent = notes;
    }
  } else {
    el.normalRosterDetails.hidden = true;
  }

  // Unified Per-Song Cue Note & YouTube Practice Reference Bar (works in BOTH Normal Sunday & Joint Event!)
  const canManageSet = canManageCurrentSetlist();
  const activeCue = isJoint
    ? (activeEvt?.cueNotes?.[song.id] || '').trim()
    : (normalCfg?.cueNotes?.[song.id] || '').trim();
  const rawYt = isJoint
    ? (activeEvt?.youtubeLinks?.[song.id] || '').trim()
    : (normalCfg?.youtubeLinks?.[song.id] || '').trim();
  const safeYt = sanitizeSafeHttpUrl(rawYt);

  const showCueBar = (!isJoint || Boolean(activeEvt)) && (Boolean(activeCue) || Boolean(safeYt) || canManageSet);
  el.songCueBar.hidden = !showCueBar;
  if (showCueBar) {
    el.songCueText.textContent = activeCue || (isEn ? 'No cue note yet — add flow cue or practice link' : '暂无转场提示，点击右侧可添加给乐队的备注或原曲链接');
    el.linkSongYt.hidden = !safeYt;
    if (safeYt) el.linkSongYt.href = safeYt;
    el.btnEditSongCue.hidden = !canManageSet;
    el.btnEditSongYt.hidden = !canManageSet;
  }

  // Bass Root Mode uses sounding key directly (Bass guitar never uses guitar Capo!)
  const effectiveShift = isBassRootActive ? transposeSteps : displayShift;
  const effectiveTargetKey = isBassRootActive ? soundingKey : playedKey;
  const parsedLines = parseChordProForRender(song.content, effectiveShift, effectiveTargetKey);

  if (isJoint && activeEvt) {
    const roster = (activeEvt.roster || '').trim();
    el.jointRosterDetails.hidden = !roster;
    if (roster) {
      el.jointRosterSummary.textContent = `📋 ${tr('eventRosterTitle')} · ${activeEvt.title}`;
      el.jointRosterText.textContent = roster;
    }

    const foundLangs = new Set();
    for (const item of parsedLines) {
      if (item.type === 'section') {
        const dl = detectSectionLanguage(item.label);
        if (dl) foundLangs.add(dl);
      }
    }
    el.jointLangFilter.hidden = foundLangs.size < 2;
    if (foundLangs.size < 2) state.jointLangSectionFilter = 'ALL';
    document.querySelectorAll('#joint-lang-filter button').forEach((b) => {
      b.classList.toggle('active', b.dataset.seclang === state.jointLangSectionFilter);
    });
  } else {
    el.jointRosterDetails.hidden = true;
    el.jointLangFilter.hidden = true;
    state.jointLangSectionFilter = 'ALL';
  }

  el.chordSheet.innerHTML = '';
  const activeLangFilter = isJoint ? state.jointLangSectionFilter : 'ALL';
  let currentSecLang = null;

  for (const item of parsedLines) {
    if (item.type === 'section') {
      currentSecLang = detectSectionLanguage(item.label);
      if (activeLangFilter !== 'ALL' && currentSecLang && currentSecLang !== activeLangFilter) continue;
      const sec = document.createElement('div');
      sec.className = 'sheet-section';
      sec.textContent = item.label;
      el.chordSheet.appendChild(sec);
    } else if (item.type === 'blank') {
      if (activeLangFilter !== 'ALL' && currentSecLang && currentSecLang !== activeLangFilter) continue;
      const blank = document.createElement('div');
      blank.className = 'sheet-blank';
      el.chordSheet.appendChild(blank);
    } else if (item.type === 'line') {
      if (activeLangFilter !== 'ALL' && currentSecLang && currentSecLang !== activeLangFilter) continue;
      const lineDiv = document.createElement('div');
      lineDiv.className = `sheet-line${item.hasAnyChord ? '' : ' no-chords'}`;

      for (const seg of item.segments) {
        const segSpan = document.createElement('span');
        segSpan.className = 'chord-seg';

        const chordSpan = document.createElement('span');
        chordSpan.className = 'chord-tok';
        if (seg.chord) {
          chordSpan.classList.add('chord-clickable');
          chordSpan.dataset.chord = seg.chord;
          if (isBassRootActive) {
            const bassOnly = extractBassNote(seg.chord);
            chordSpan.textContent = bassOnly;
            chordSpan.classList.add('bass-root-tok');
            if (seg.chord.includes('/')) {
              chordSpan.classList.add('bass-slash-changed');
              chordSpan.title = `${seg.chord} → Bass: ${bassOnly}`;
            } else {
              chordSpan.title = `${seg.chord} (Bass: ${bassOnly})`;
            }
          } else {
            chordSpan.textContent = seg.chord;
            chordSpan.title = isEn ? `Tap to view ${seg.chord} diagram` : `点击查看 ${seg.chord} 指法图`;
          }
        } else {
          chordSpan.textContent = '\u00A0';
        }

        const lyricSpan = document.createElement('span');
        lyricSpan.className = 'lyric-tok';
        lyricSpan.textContent = seg.lyric || (seg.chord ? '\u00A0' : '');

        segSpan.append(chordSpan, lyricSpan);
        lineDiv.appendChild(segSpan);
      }
      el.chordSheet.appendChild(lineDiv);
    }
  }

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
  const isJoint = state.mode === 'joint';
  const orderedSetlistIds = getOrderedSetlistSongs().map((s) => s.id);
  const setLabel = isJoint ? tr('navEvent') : `${formatDmyDate(state.selectedSundayDate)} · ${tr('navSetlist')}`;

  if (orderedSetlistIds.length > 0 && orderedSetlistIds.includes(state.ui.currentSongId)) {
    return { list: orderedSetlistIds, label: setLabel };
  }
  if (orderedSetlistIds.length > 0 && state.ui.activeTab === 'setlist') {
    return { list: orderedSetlistIds, label: setLabel };
  }
  return { list: sortWorshipSongs(getVisibleSongs()).map((s) => s.id), label: tr('navLibrary') };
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
  state.bpmOverride = null;
  state.ui.currentSongId = songId;
  state.jointLangSectionFilter = 'ALL';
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
  if (!requireSetlistManagePermission()) return;

  if (state.mode === 'joint') {
    const activeEvt = getActiveJointEvent();
    if (!activeEvt) {
      showToast(state.ui.lang === 'en' ? 'Please pick a date or create a Joint Event first!' : '请先在日历选日期或新建一场联合敬拜活动！');
      openJointEventModal(null);
      return;
    }
    const nextIds = [...(activeEvt.songIds || [])];
    const nextKeys = { ...(activeEvt.eventKeys || {}) };
    const nextCues = { ...(activeEvt.cueNotes || {}) };
    const idx = nextIds.indexOf(songId);
    if (idx >= 0) {
      nextIds.splice(idx, 1);
      delete nextKeys[songId];
      delete nextCues[songId];
    } else {
      nextIds.push(songId);
    }
    try {
      await persistJointEvent(
        { ...activeEvt, songIds: nextIds, eventKeys: nextKeys, cueNotes: nextCues },
        state.user.email,
        { isDesignatedLeaderOnly: !canEditSongs() }
      );
      showToast(
        idx >= 0
          ? (state.ui.lang === 'en' ? 'Removed from Joint Event' : '已从该联合活动移除')
          : (state.ui.lang === 'en' ? 'Pulled song into Joint Event!' : '已直接拉入本场联合活动（全教会同步）！')
      );
    } catch (err) {
      console.error(err);
      showToast('更新联合活动歌单失败');
    }
    return;
  }

  const curCfg = getActiveNormalSetlistConfig();
  const nextSetlist = [...curCfg.songIds];
  const nextKeys = { ...curCfg.setlistKeys };
  const idx = nextSetlist.indexOf(songId);
  if (idx >= 0) {
    nextSetlist.splice(idx, 1);
    delete nextKeys[songId];
  } else {
    nextSetlist.push(songId);
  }
  try {
    await saveCurrentNormalSetlist({
      songIds: nextSetlist,
      setlistKeys: nextKeys,
      sortMode: curCfg.sortMode
    });
    const dmy = formatDmyDate(state.selectedSundayDate);
    showToast(
      idx >= 0
        ? (state.ui.lang === 'en' ? `Removed from ${dmy} setlist` : `已从 ${dmy} 歌单移除`)
        : (state.ui.lang === 'en' ? `Added to ${dmy} setlist` : `已加入 ${dmy} 主日歌单（已同步）`)
    );
  } catch (err) {
    console.error(err);
    showToast('更新主日歌单失败，请检查权限');
  }
}

async function moveSetlistItem(index, delta) {
  if (!requireSetlistManagePermission()) return;
  const validIds = getOrderedSetlistSongs().map((s) => s.id);
  const target = index + delta;
  if (target < 0 || target >= validIds.length) return;
  const tmp = validIds[index];
  validIds[index] = validIds[target];
  validIds[target] = tmp;

  try {
    if (state.mode === 'joint') {
      const activeEvt = getActiveJointEvent();
      if (!activeEvt) return;
      await persistJointEvent(
        { ...activeEvt, songIds: validIds },
        state.user.email,
        { isDesignatedLeaderOnly: !canEditSongs() }
      );
    } else {
      const curCfg = getActiveNormalSetlistConfig();
      await saveCurrentNormalSetlist({
        songIds: validIds,
        setlistKeys: curCfg.setlistKeys,
        sortMode: 'custom'
      });
    }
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
    await persistSoftDeleteSong(song, editorLabel);
    const curCfg = getActiveNormalSetlistConfig();
    const nextSetlist = curCfg.songIds.filter((id) => id !== songId);
    if (nextSetlist.length !== curCfg.songIds.length) {
      const nextKeys = { ...curCfg.setlistKeys };
      delete nextKeys[songId];
      await saveCurrentNormalSetlist({
        songIds: nextSetlist,
        setlistKeys: nextKeys,
        sortMode: curCfg.sortMode
      });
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

function requireSetlistManagePermission() {
  if (canManageCurrentSetlist()) return true;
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

  el.songSectionField.hidden = state.mode !== 'joint';
  if (song) {
    el.modalTitle.textContent = state.ui.lang === 'en' ? `Edit Song: ${song.title}` : `编辑歌曲：${song.title}`;
    el.editSongId.value = song.id;
    el.inputTitle.value = song.title;
    el.inputArtist.value = song.artist || '';
    el.inputKey.value = normalizeKey(song.originalKey);
    el.inputTempo.value = song.tempo || '';
    el.inputSongSection.value = song.section || 'Chinese';
    el.inputContent.value = song.content || '';
    el.smartImportPanel.classList.add('collapsed');
  } else {
    el.modalTitle.textContent = state.ui.lang === 'en' ? 'Add Song / YouTube Import' : '新增歌曲 / YouTube 智能导入';
    el.editSongId.value = '';
    el.inputTitle.value = '';
    el.inputArtist.value = '';
    el.inputKey.value = 'G';
    el.inputTempo.value = '';
    el.inputSongSection.value = state.mode === 'joint' ? 'Joint' : state.activeSection;
    el.inputContent.value = '';
    el.inputTwoline.value = '';
    el.smartImportPanel.classList.remove('collapsed');
  }
  el.inputTitle.focus();
}

function closeSongModal() {
  el.songModal.hidden = true;
}

// Modal: Joint Worship Event Create / Edit (NO direct delete inside — delete only happens on Exit by authorized role!)
function openJointEventModal(evt = null, presetDate = '') {
  if (!requireEditPermission()) return;
  el.jointEventModal.hidden = false;

  if (evt) {
    el.jointEventModalTitle.textContent = state.ui.lang === 'en' ? `Edit Joint Event: ${evt.title}` : `编辑联合活动：${evt.title}`;
    el.editJointEventId.value = evt.id;
    el.inputEventTitle.value = evt.title || '';
    el.inputEventDate.value = evt.date || '';
    el.inputEventRoster.value = evt.roster || '';
    const secSet = new Set(evt.sections || ['Chinese', 'English', 'Malay', 'Tamil']);
    document.querySelectorAll('input[name="eventSections"]').forEach((cb) => {
      cb.checked = secSet.has(cb.value);
    });
    const roleSet = new Set(
      Array.isArray(evt.servingRoles) && evt.servingRoles.length > 0 ? evt.servingRoles : ALL_SERVING_ROLES
    );
    document.querySelectorAll('input[name="jointEventRoles"]').forEach((cb) => {
      cb.checked = roleSet.has(cb.value);
    });
  } else {
    const defaultDate = presetDate || getUpcomingSundayIso();
    el.jointEventModalTitle.textContent = state.ui.lang === 'en' ? 'New Joint Worship Event' : '新建联合敬拜活动';
    el.editJointEventId.value = '';
    el.inputEventTitle.value = presetDate ? `KAOG 联合敬拜 (${formatDmyDate(presetDate)})` : '';
    el.inputEventDate.value = defaultDate;
    el.inputEventRoster.value = '';
    document.querySelectorAll('input[name="eventSections"]').forEach((cb) => {
      cb.checked = true;
    });
    document.querySelectorAll('input[name="jointEventRoles"]').forEach((cb) => {
      cb.checked = true;
    });
  }
  el.inputEventTitle.focus();
}

function closeJointEventModal() {
  el.jointEventModal.hidden = true;
}

// QR Share Audience Choice Popup (Musicians Login vs. Guests No-Login Direct Lyrics-Only PDF!)
function openShareTypeModal(kind) {
  if (kind === 'joint' && !getActiveJointEvent()) {
    showToast(state.ui.lang === 'en' ? 'Create a Joint Event first' : state.ui.lang === 'ms' ? 'Cipta Acara Gabungan dahulu' : '请先新建一场联合活动');
    return;
  }
  state.shareModalKind = kind === 'joint' ? 'joint' : 'normal';
  el.shareTypeTitle.textContent = tr('shareTypeModalTitle');
  el.shareTypeDesc.textContent = tr('shareTypeModalDesc');
  el.shareTypeMusicianTitle.textContent = tr('shareTypeMusicianTitle');
  el.shareTypeMusicianSub.textContent = tr('shareTypeMusicianSub');
  el.shareTypeGuestTitle.textContent = tr('shareTypeGuestTitle');
  el.shareTypeGuestSub.textContent = tr('shareTypeGuestSub');
  el.shareTypeModal.hidden = false;
}

function closeShareTypeModal() {
  el.shareTypeModal.hidden = true;
}

// Guest / Congregation No-Login Direct Lyrics-Only PDF QR Modal
async function openGuestQrModal(kind) {
  const base = (location.protocol.startsWith('http') && !location.hostname.includes('localhost'))
    ? `${location.origin}${location.pathname}`
    : PUBLIC_APP_URL;

  const isJoint = kind === 'joint';
  const evt = isJoint ? getActiveJointEvent() : null;
  if (isJoint && !evt) {
    showToast('请先新建一场联合活动');
    return;
  }

  const orderedSongs = getOrderedSetlistSongs();
  if (orderedSongs.length === 0) {
    showToast(tr('guestQrEmpty'));
    return;
  }

  const shareId = buildGuestShareId({
    kind: isJoint ? 'joint' : 'normal',
    section: state.activeSection,
    date: state.selectedSundayDate,
    eventId: evt?.id
  });
  if (!shareId) {
    showToast('无法生成访客链接');
    return;
  }

  const dmy = formatDmyDate(isJoint ? (evt.date || toIsoDate(new Date())) : state.selectedSundayDate);
  const titleStr = isJoint
    ? `${evt.title || 'KAOG 联合敬拜'}${dmy ? ` (${dmy})` : ''}`
    : `${getBrandTitleForCurrentContext()} · ${dmy} 主日诗歌`;
  const subtitleStr = `${getBrandTitleForCurrentContext()} · 纯歌词版 (Lyrics Only)`;

  try {
    if (canManageCurrentSetlist()) {
      if (!state.inspectMode.active) {
        await publishGuestSetlistSnapshot({
          shareId,
          title: titleStr,
          subtitle: subtitleStr,
          date: isJoint ? (evt.date || '') : state.selectedSundayDate,
          section: isJoint ? 'Joint' : state.activeSection,
          songs: orderedSongs.map((s) => ({
            title: getDisplaySongTitle(s),
            artist: s.artist || '',
            content: s.content || ''
          }))
        });
      }
    } else {
      const existing = await fetchGuestSetlistSnapshot(shareId);
      if (!existing || !Array.isArray(existing.songs) || existing.songs.length === 0) {
        showToast(tr('guestQrNeedLeader'));
        return;
      }
    }
  } catch (err) {
    console.error('Guest QR publish/check error:', err);
    showToast(state.ui.lang === 'en' ? 'Failed to prepare Guest PDF QR' : '生成访客二维码失败，请检查网络或重试');
    return;
  }

  const shareUrl = `${base}?guestPdf=${encodeURIComponent(shareId)}`;
  el.eventShareTitle.textContent = `${tr('guestQrTitle')}${dmy ? `（${dmy}）` : ''}`;
  el.eventShareDesc.textContent = tr('guestQrDesc');
  el.shareRolesPreview.innerHTML = [
    `<span class="roster-chip">🎁 免登录直下</span>`,
    `<span class="roster-chip">🎤 纯歌词（无和弦）</span>`,
    `<span class="roster-chip">📄 共 ${orderedSongs.length} 首歌 · A4 PDF</span>`
  ].join('');
  el.btnShareEditRoster.hidden = true;
  el.eventShareUrl.value = shareUrl;
  el.eventQrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(shareUrl)}`;
  el.eventShareModal.hidden = false;
}

// Shared QR Code Modal (Musicians / Vocals Login Version — Kept Unchanged!)
function openShareQrModal(kind) {
  const base = (location.protocol.startsWith('http') && !location.hostname.includes('localhost'))
    ? `${location.origin}${location.pathname}`
    : PUBLIC_APP_URL;

  let shareUrl = base;
  if (kind === 'joint') {
    const evt = getActiveJointEvent();
    if (!evt) {
      showToast('请先新建一场联合活动');
      return;
    }
    shareUrl = `${base}?jointEvent=${encodeURIComponent(evt.id)}`;
    el.eventShareTitle.textContent = state.ui.lang === 'en' ? '📱 Joint Event QR Code' : '📱 联合敬拜活动二维码';
    el.eventShareDesc.textContent = state.ui.lang === 'en'
      ? `Share this QR code for "${evt.title}" (${formatDmyDate(evt.date)}) — musicians & singers scan, sign in with Google, and go straight to this Joint Event:`
      : `伴唱与跨部门乐手扫码登录 Google 后，将直接进入「${evt.title}」（${formatDmyDate(evt.date)}）联合敬拜歌单：`;
  } else {
    const dmy = formatDmyDate(state.selectedSundayDate);
    shareUrl = `${base}?section=${encodeURIComponent(state.activeSection)}&date=${encodeURIComponent(state.selectedSundayDate)}`;
    el.eventShareTitle.textContent = state.ui.lang === 'en'
      ? `📱 Sunday Setlist QR (${dmy})`
      : `📱 主日歌单二维码（${dmy}）`;
    el.eventShareDesc.textContent = state.ui.lang === 'en'
      ? `Backing vocalists & musicians scan this QR code, sign in with Google, and immediately open the arranged setlist for ${dmy}:`
      : `伴唱与乐手扫码登录 Google 后，将直接看到领唱已排好的 ${dmy} 主日歌单与定调：`;
  }

  el.eventShareUrl.value = shareUrl;
  el.eventQrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(shareUrl)}`;

  // Show active serving roles preview so Worship Leader can confirm QR role choices before sharing
  const { roles } = getActiveServiceRosterData();
  el.shareRolesPreview.innerHTML = roles.map((rKey) => {
    const meta = SERVING_ROLE_META[rKey];
    return `<span class="roster-chip">${meta ? meta.icon : ''} ${escapeHtml(getRoleLabel(rKey))}</span>`;
  }).join('');
  el.btnShareEditRoster.hidden = !canManageCurrentSetlist();
  el.btnShareEditRoster.textContent = state.ui.lang === 'en' ? '📋 Edit Serving Roles' : '📋 调整本场服侍岗位表';

  el.eventShareModal.hidden = false;
}

function closeEventShareModal() {
  el.eventShareModal.hidden = true;
}

function hideFocusExitButton() {
  clearTimeout(focusExitHideTimer);
  focusExitHideTimer = null;
  if (el.btnExitFocus) {
    el.btnExitFocus.classList.remove('reveal-exit');
  }
}

function revealFocusExitButton() {
  if (!state.ui.stageFocus || !el.btnExitFocus) return;
  el.btnExitFocus.hidden = false;
  el.btnExitFocus.classList.add('reveal-exit');
  clearTimeout(focusExitHideTimer);
  focusExitHideTimer = setTimeout(() => {
    hideFocusExitButton();
  }, 4000);
}

function getDownloadOptionLabel(optKey) {
  switch (optKey) {
    case 'pdf-with-key': return tr('pdfWithKeyTitle');
    case 'pdf-lyrics-only': return tr('pdfLyricsOnlyTitle');
    case 'bundle-with-key': return tr('pdfBundleWithKey');
    case 'bundle-lyrics-only': return tr('pdfBundleLyricsOnly');
    case 'proj-single-txt': return tr('projSingleTxt');
    case 'proj-single-pptx': return tr('projSinglePptx');
    case 'proj-setlist-txt': return tr('projSetlistTxt');
    case 'proj-setlist-pptx': return tr('projSetlistPptx');
    default: return '';
  }
}

function selectDownloadOption(optKey) {
  state.selectedDownloadOption = optKey || '';
  el.pdfModal.querySelectorAll('.dl-selectable').forEach((btn) => {
    const isSel = btn.dataset.dlOption === state.selectedDownloadOption;
    btn.classList.toggle('selected', isSel);
    btn.setAttribute('aria-pressed', isSel ? 'true' : 'false');
  });
  if (!state.selectedDownloadOption) {
    el.btnConfirmDownload.disabled = true;
    el.btnConfirmDownload.textContent = tr('downloadPickFirst');
  } else {
    el.btnConfirmDownload.disabled = false;
    el.btnConfirmDownload.textContent = `${tr('downloadConfirmPrefix')}（${getDownloadOptionLabel(state.selectedDownloadOption)}）`;
  }
}

// Modal: Single Song PDF & Full Setlist / Event Bundle PDF (2-Step: Select First -> Confirm Download!)
function openPdfModal() {
  const song = getCurrentSong();
  if (!song) return;
  const keys = getEffectiveSongKeys(song);
  const isEn = state.ui.lang === 'en';
  const displayTitle = getDisplaySongTitle(song);

  el.pdfModalTitle.textContent = tr('pdfModalTitle');
  el.pdfModalDesc.textContent = isEn
    ? `"${displayTitle}" — Select a format first, then tap Download below:`
    : `《${displayTitle}》— 请先点选要导出的版本，确认后再点最下方「下载」：`;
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

  el.projSectionTitle.textContent = tr('projSectionTitle');
  el.btnProjSingleTxt.textContent = tr('projSingleTxt');
  el.btnProjSinglePptx.textContent = tr('projSinglePptx');
  el.btnProjSetlistTxt.textContent = tr('projSetlistTxt');
  el.btnProjSetlistPptx.textContent = tr('projSetlistPptx');
  el.projSetlistRow.hidden = setlistSongs.length === 0;
  el.btnCancelPdfModal.textContent = tr('cancelBtn');

  // Always reset selection on open so an accidental tap never triggers a download!
  selectDownloadOption('');
  el.pdfModal.hidden = false;
}

function closePdfModal() {
  state.selectedDownloadOption = '';
  el.pdfModal.hidden = true;
}

async function triggerPdfDownload(includeChords) {
  const song = getCurrentSong();
  if (!song) return;
  try {
    const keys = getEffectiveSongKeys(song);
    const isJoint = state.mode === 'joint';
    const activeEvt = isJoint ? getActiveJointEvent() : null;
    const headerLabel = isJoint && activeEvt
      ? `KAOG 联合敬拜 · ${activeEvt.title}`
      : `${getBrandTitleForCurrentContext()} · ${formatDmyDate(state.selectedSundayDate)}`;
    const normalCfg = !isJoint ? getActiveNormalSetlistConfig() : null;
    const cueNote = isJoint && activeEvt
      ? (activeEvt.cueNotes?.[song.id] || '')
      : (normalCfg?.cueNotes?.[song.id] || '');
    const enrichedSong = { ...song, title: getDisplaySongTitle(song) };

    const info = await downloadSongAsPdf({
      song: enrichedSong,
      origKey: keys.origKey,
      soundingKey: keys.soundingKey,
      playedKey: keys.playedKey,
      capo: keys.capo,
      transposeSteps: keys.transposeSteps,
      displayShift: keys.displayShift,
      includeChords,
      headerLabel,
      cueNote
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
      if (!state.inspectMode.active) {
        logPdfDownloadToCloud({
          user: state.user,
          profile: state.myProfile,
          song: enrichedSong,
          includeChords,
          keyLabel
        }).catch((err) => console.warn('PDF log skipped:', err));
      }
    }
  } catch (err) {
    console.error('PDF export failed:', err);
    showToast(state.ui.lang === 'en' ? 'PDF generation failed' : 'PDF 生成失败，请重试');
  }
}

async function triggerSetlistBundlePdf(includeChords) {
  const setlistSongs = getOrderedSetlistSongs();
  if (setlistSongs.length === 0) {
    showToast(state.ui.lang === 'en' ? 'Setlist is empty' : '歌单为空');
    return;
  }
  try {
    const isJoint = state.mode === 'joint';
    const activeEvt = isJoint ? getActiveJointEvent() : null;
    const bundleLabel = isJoint && activeEvt
      ? `KAOG联合敬拜-${activeEvt.title}`
      : `${getBrandTitleForCurrentContext()}-${state.selectedSundayDate}`;

    const normalCfg = !isJoint ? getActiveNormalSetlistConfig() : null;
    const configs = setlistSongs.map((s) => {
      const keys = getEffectiveSongKeys(s);
      return {
        song: { ...s, title: getDisplaySongTitle(s) },
        origKey: keys.origKey,
        soundingKey: keys.soundingKey,
        playedKey: keys.playedKey,
        capo: keys.capo,
        transposeSteps: keys.transposeSteps,
        displayShift: keys.displayShift,
        headerLabel: isJoint && activeEvt
          ? `KAOG 联合敬拜 · ${activeEvt.title}`
          : `${getBrandTitleForCurrentContext()} · ${formatDmyDate(state.selectedSundayDate)}`,
        cueNote: isJoint && activeEvt
          ? (activeEvt.cueNotes?.[s.id] || '')
          : (normalCfg?.cueNotes?.[s.id] || '')
      };
    });
    const info = await downloadSetlistBundleAsPdf(configs, includeChords, bundleLabel);
    closePdfModal();
    if (!info.cancelled) {
      showToast(
        state.ui.lang === 'en'
          ? `Exported ${info.pageCount}-page Setlist PDF: ${info.filename}`
          : `已打包导出整份歌单（共 ${info.pageCount} 页）：${info.filename}`
      );
      if (!state.inspectMode.active) {
        logPdfDownloadToCloud({
          user: state.user,
          profile: state.myProfile,
          song: { id: isJoint ? (activeEvt?.id || 'joint-bundle') : `setlist-${state.selectedSundayDate}`, title: `${bundleLabel} (${info.pageCount}首)` },
          includeChords,
          keyLabel: includeChords ? '歌单含和弦' : '歌单纯歌词'
        }).catch(() => {});
      }
    }
  } catch (err) {
    console.error('Bundle PDF failed:', err);
    showToast(state.ui.lang === 'en' ? 'Setlist PDF export failed' : '歌单打包 PDF 失败');
  }
}

function exportRowsToCsv(filename, headers, rows) {
  const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csvLines = [headers.map(escapeCell).join(',')];
  for (const row of rows) csvLines.push(row.map(escapeCell).join(','));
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
  const mailSubject = encodeURIComponent(`[KAOG和弦谱] 申请编辑权限：${displayName}`);
  const mailBody = encodeURIComponent(
    `管理员您好，\n\n我是 ${displayName} (${user.email})，申请 KAOG 敬拜团和弦谱的编辑权限。\n\n请在 Gmail 中点击下方链接一键批准：\n${approveUrl}\n`
  );
  el.linkMailtoAdmin.href = `mailto:${ADMIN_EMAIL}?subject=${mailSubject}&body=${mailBody}`;

  if (req && req.status === 'pending') {
    el.reqStatusBox.innerHTML =
      `⏳ <strong>您的编辑权限申请正在审核中</strong>。<br/>` +
      `系统已向管理员 <code>${ADMIN_EMAIL}</code> 发送审批邮件，管理员或本部门组长批准后，您的页面将自动解锁编辑权限。`;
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
      `如需新增、编辑或管理歌单，请提交申请，管理员 <code>${ADMIN_EMAIL}</code> 或本部门组长批准后即可开启编辑。`;
    el.reqEditForm.hidden = false;
    el.reqPendingActions.hidden = true;
  }
}

// Modal: Admin Center
function openAdminModal(initialTab = null) {
  if (!canOpenAdminPanel()) return;
  if (!isEffectiveAdmin()) state.adminActiveTab = 'approvals';
  else if (initialTab) state.adminActiveTab = initialTab;
  renderAdminModal();
  el.adminModal.hidden = false;
}

function closeAdminModal() {
  el.adminModal.hidden = true;
}

function setAdminTab(tab) {
  if (!isEffectiveAdmin() && tab !== 'approvals') return;
  state.adminActiveTab = tab;
  renderAdminModal();
}

function renderAdminModal() {
  const superAdmin = isEffectiveAdmin();
  const pending = getScopedPendingEditRequests();

  el.adminModalTitle.textContent = superAdmin
    ? (state.inspectMode.active ? '🧪 [巡检沙盒] 最高管理员后台（只读预览）' : '🛡 最高管理员后台（KAOG 全教会）')
    : `⭐ 部门组长审批（${formatSectionLabel(getEffectiveLeaderSection(), '', 'zh')}）${state.inspectMode.active ? ' · 巡检预览' : ''}`;

  el.adminTabUsers.hidden = !superAdmin;
  el.adminTabPdfs.hidden = !superAdmin;
  el.adminTabTrash.hidden = !superAdmin;
  el.btnAdminTestEmail.closest('.admin-inline-bar').hidden = !superAdmin;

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
  else if (state.adminActiveTab === 'users' && superAdmin) renderAdminUsersTab();
  else if (state.adminActiveTab === 'pdfs' && superAdmin) renderAdminPdfsTab();
  else if (state.adminActiveTab === 'trash' && superAdmin) renderAdminTrashTab();
}

function renderAdminApprovalsTab(pending) {
  const superAdmin = state.isAdmin;
  const approverEmail = state.user?.email || ADMIN_EMAIL;

  el.adminPendingList.innerHTML = '';
  if (pending.length === 0) {
    el.adminPendingList.innerHTML = `<div style="font-size:13px;color:var(--text-secondary);padding:8px 2px;">暂无待审批的编辑申请。</div>`;
  } else {
    for (const req of pending) {
      const cachedSec = state.userSectionCache[req.uid]?.section || '';
      const secBadge = cachedSec ? `<span class="section-tag">${escapeHtml(formatSectionLabel(cachedSec, '', 'zh'))}</span>` : '';
      const card = document.createElement('div');
      card.className = 'admin-item';
      card.innerHTML = `
        <div class="admin-item-info">
          <div class="admin-item-name">${escapeHtml(req.displayName || '未命名用户')} ${secBadge}</div>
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
        if (state.inspectMode.active) {
          showToast('🧪 [巡检沙盒] 预览模式不会修改真实权限记录');
          return;
        }
        btnOk.disabled = true;
        try {
          await adminApproveEditor(req, approverEmail);
          showToast(`已批准 ${req.displayName || req.email} 的编辑权限`);
        } catch (err) {
          console.error(err);
          showToast('批准失败，请检查权限或重试');
          btnOk.disabled = false;
        }
      });

      const btnNo = document.createElement('button');
      btnNo.type = 'button';
      btnNo.className = 'btn btn-danger';
      btnNo.textContent = '拒绝';
      btnNo.addEventListener('click', async () => {
        if (state.inspectMode.active) {
          showToast('🧪 [巡检沙盒] 预览模式不会修改真实权限记录');
          return;
        }
        btnNo.disabled = true;
        try {
          await adminRejectRequest(req.uid, approverEmail);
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

  let editors = state.allApprovedEditors.filter((e) => e.approved);
  if (!superAdmin && isSectionLeader()) {
    const sec = getEffectiveLeaderSection();
    editors = editors.filter((e) => state.userSectionCache[e.uid]?.section === sec);
  }

  el.adminEditorsList.innerHTML = '';
  if (editors.length === 0) {
    el.adminEditorsList.innerHTML = `<div style="font-size:13px;color:var(--text-secondary);padding:8px 2px;">暂无已获批编辑同工。</div>`;
  } else {
    for (const ed of editors) {
      const cachedSec = state.userSectionCache[ed.uid]?.section || '';
      const secTag = cachedSec ? `<span class="section-tag">${escapeHtml(formatSectionLabel(cachedSec, '', 'zh'))}</span>` : '';
      let roleTag = '';
      if (ed.role === 'joint_director') {
        roleTag = `<span class="section-tag" style="color:var(--chord-color);">🎖 联合敬拜负责人</span>`;
      } else if (ed.role === 'section_leader' && ed.leaderSection) {
        roleTag = `<span class="section-tag" style="color:var(--chord-color);">⭐ ${escapeHtml(formatSectionLabel(ed.leaderSection, '', 'zh'))}组长</span>`;
      }

      const card = document.createElement('div');
      card.className = 'admin-item';
      card.innerHTML = `
        <div class="admin-item-info">
          <div class="admin-item-name">${escapeHtml(ed.displayName || ed.email)} ${secTag} ${roleTag}</div>
          <div class="admin-item-sub">${escapeHtml(ed.email)}</div>
        </div>
        <div class="admin-item-actions"></div>
      `;
      const actions = card.querySelector('.admin-item-actions');

      if (superAdmin) {
        const roleSelect = document.createElement('select');
        roleSelect.className = 'leader-role-select';
        roleSelect.title = '指派职务（普通编辑 / 部门组长 / 联合敬拜负责人）';
        const curVal =
          ed.role === 'joint_director' ? 'joint_director' :
          (ed.role === 'section_leader' && ed.leaderSection) ? `leader:${ed.leaderSection}` :
          'editor';
        roleSelect.innerHTML = `
          <option value="editor"${curVal === 'editor' ? ' selected' : ''}>普通编辑</option>
          <option value="joint_director"${curVal === 'joint_director' ? ' selected' : ''}>🎖 联合敬拜负责人（可退出删除/恢复）</option>
          <option value="leader:Chinese"${curVal === 'leader:Chinese' ? ' selected' : ''}>⭐ 中文部组长</option>
          <option value="leader:English"${curVal === 'leader:English' ? ' selected' : ''}>⭐ 英文部组长</option>
          <option value="leader:Malay"${curVal === 'leader:Malay' ? ' selected' : ''}>⭐ 马来文部组长</option>
          <option value="leader:Tamil"${curVal === 'leader:Tamil' ? ' selected' : ''}>⭐ 淡米尔部组长</option>
        `;
        roleSelect.addEventListener('change', async () => {
          if (state.inspectMode.active) {
            showToast('🧪 [巡检沙盒] 预览模式不会修改真实职务');
            renderAdminModal();
            return;
          }
          const val = roleSelect.value;
          try {
            if (val === 'joint_director') {
              await adminSetEditorRole(ed, 'joint_director', '');
              showToast(`已指派 ${ed.displayName || ed.email} 为「联合敬拜负责人」`);
            } else if (val.startsWith('leader:')) {
              const sec = val.split(':')[1];
              await adminSetEditorRole(ed, 'section_leader', sec);
              showToast(`已指派 ${ed.displayName || ed.email} 为${formatSectionLabel(sec, '', 'zh')}组长`);
            } else {
              await adminSetEditorRole(ed, 'editor', '');
              showToast(`已将 ${ed.displayName || ed.email} 设为普通编辑`);
            }
          } catch (err) {
            console.error(err);
            showToast('更新职务失败');
          }
        });
        actions.append(roleSelect);
      }

      if (superAdmin || (ed.role !== 'section_leader' && ed.role !== 'joint_director')) {
        const btnRevoke = document.createElement('button');
        btnRevoke.type = 'button';
        btnRevoke.className = 'btn btn-danger';
        btnRevoke.textContent = '撤销权限';
        btnRevoke.addEventListener('click', async () => {
          if (state.inspectMode.active) {
            showToast('🧪 [巡检沙盒] 预览模式不会撤销真实权限');
            return;
          }
          if (!confirm(`确定要撤销 ${ed.displayName || ed.email} 的编辑权限吗？`)) return;
          try {
            await adminRevokeEditor(ed.uid, approverEmail);
            showToast(`已撤销 ${ed.email} 的编辑权限`);
          } catch (err) {
            console.error(err);
            showToast('撤销失败，请重试');
          }
        });
        actions.append(btnRevoke);
      }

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
          if (state.inspectMode.active) {
            showToast('🧪 [巡检沙盒] 预览模式不会修改成员状态');
            return;
          }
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
          if (state.inspectMode.active) {
            showToast('🧪 [巡检沙盒] 预览模式不会踢出真实成员');
            return;
          }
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
    const secTag = `<span class="section-tag">${escapeHtml(formatSectionLabel(song.section || 'Chinese', '', 'zh'))}</span>`;
    const card = document.createElement('div');
    card.className = 'admin-item';
    card.innerHTML = `
      <div class="admin-item-info">
        <div class="admin-item-name">《${escapeHtml(song.title)}》 <span class="key-pill">${escapeHtml(song.originalKey)}</span> ${secTag}</div>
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
      if (state.inspectMode.active) {
        state.trashedSongs = state.trashedSongs.filter((s) => s.id !== song.id);
        state.songs.unshift({ ...song, deleted: false });
        renderAdminModal();
        renderAll();
        showToast(`🧪 [巡检沙盒] 已本地模拟恢复《${song.title}》`);
        return;
      }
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
      if (state.inspectMode.active) {
        state.trashedSongs = state.trashedSongs.filter((s) => s.id !== song.id);
        renderAdminModal();
        showToast(`🧪 [巡检沙盒] 已本地模拟清空《${song.title}》`);
        return;
      }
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

  async function selectInitialLanguage(lang) {
    const wasAwaitingFirstLang = state.bootIntroState === 'awaiting-lang';
    state.ui.lang = lang;
    // Auto-detect corresponding church department immediately from chosen language!
    state.activeSection = sectionFromLang(lang);
    safeSetStorage(STORAGE_KEYS.LANG_CHOSEN, '1');
    saveUiPrefs();
    applySingleLanguageToGates();
    applyUiPreferences();

    if (wasAwaitingFirstLang) {
      // Hide language gate & immediately launch the matched department's Boot Intro (with its own covers, marquee & logo)!
      el.langGate.hidden = true;
      if (state.user) {
        state.bootDestination = 'pending';
      } else if (state.bootDestination === 'lang') {
        state.bootDestination = 'auth';
      }
      startBootIntroAnimation();
      if (state.user) {
        await continuePostLanguageSignIn(state.user);
      }
      return;
    }

    if (state.user) await continuePostLanguageSignIn(state.user);
  }
  el.btnChooseZh.addEventListener('click', () => selectInitialLanguage('zh'));
  el.btnChooseEn.addEventListener('click', () => selectInitialLanguage('en'));
  el.btnChooseMs.addEventListener('click', () => selectInitialLanguage('ms'));
  el.btnChooseTa.addEventListener('click', () => selectInitialLanguage('ta'));

  if (el.btnAuthChangeLang) {
    el.btnAuthChangeLang.addEventListener('click', () => {
      state.bootIntroState = 'awaiting-lang';
      state.bootDestination = 'auth';
      showOnlyGate('lang');
    });
  }

  function setLangMenuOpen(open) {
    if (!el.langSwitcherPanel || !el.btnLangToggle || !el.langDropdownMenu) return;
    if (open) {
      // Prevent left-edge clipping on mobile/tablet when header wraps
      const rect = el.btnLangToggle.getBoundingClientRect();
      el.langDropdownMenu.classList.toggle('align-left', rect.right < 225);
    }
    el.langSwitcherPanel.classList.toggle('expanded', open);
    el.btnLangToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  el.btnLangToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = el.langSwitcherPanel?.classList.contains('expanded');
    setLangMenuOpen(!isOpen);
  });

  if (el.langDropdownMenu) {
    el.langDropdownMenu.querySelectorAll('.lang-option-btn').forEach((optBtn) => {
      optBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const chosen = optBtn.dataset.lang;
        if (!['zh', 'en', 'ms', 'ta'].includes(chosen)) return;
        setLangMenuOpen(false);
        if (state.ui.lang === chosen) return;
        state.ui.lang = chosen;
        if (!state.inspectMode.active) {
          safeSetStorage(STORAGE_KEYS.LANG_CHOSEN, '1');
        }
        saveUiPrefs();
        applySingleLanguageToGates();
        renderAll();
        const labelMap = {
          zh: '已切换为简体中文',
          en: 'Switched to English',
          ms: 'Ditukar ke Bahasa Malaysia',
          ta: 'தமிழுக்கு மாற்றப்பட்டது'
        };
        showToast(labelMap[chosen]);
      });
    });
  }

  document.addEventListener('click', (e) => {
    if (el.langSwitcherPanel?.classList.contains('expanded') && !el.langSwitcherPanel.contains(e.target)) {
      setLangMenuOpen(false);
    }
  });

  // Dedicated Joint Worship Portal Enter (with minimalist glow logo intro!) / Exit (with role-restricted delete+backup!)
  el.btnToggleJointMode.addEventListener('click', () => {
    if (state.mode === 'joint') {
      requestExitJointMode();
    } else {
      if (window.innerWidth <= 900) closeSidebar();
      setAppMode('joint', { withIntro: true });
    }
  });

  el.btnExitJointBanner.addEventListener('click', requestExitJointMode);

  // Joint Exit Confirmation Modal actions
  el.btnCloseJointExit.addEventListener('click', () => { el.jointExitModal.hidden = true; });
  el.jointExitModal.addEventListener('click', (e) => {
    if (e.target === el.jointExitModal) el.jointExitModal.hidden = true;
  });
  el.btnExitKeepEvent.addEventListener('click', () => {
    el.jointExitModal.hidden = true;
    setAppMode('normal');
    showToast(state.ui.lang === 'en' ? 'Exited Joint Worship (Setlist kept safely)' : '已退出联合敬拜（歌单已安全保留）');
  });
  el.btnExitArchiveEvent.addEventListener('click', async () => {
    const evt = getActiveJointEvent();
    if (!evt || !canArchiveJointEvents()) return;
    el.btnExitArchiveEvent.disabled = true;
    try {
      const actor = state.myProfile?.name ? `${state.myProfile.name} (${state.user.email})` : state.user.email;
      await persistArchiveJointEvent(evt, actor);
      el.jointExitModal.hidden = true;
      state.activeJointEventId = null;
      setAppMode('normal');
      const dmy = formatDmyDate(evt.date || toIsoDate(new Date()));
      showToast(
        state.ui.lang === 'en'
          ? `Deleted & backed up "${evt.title}" (${dmy}). Re-enter Joint Worship anytime to restore.`
          : `已删除并自动备份 ${dmy} 歌单（如误点，重新进入联合敬拜即可一键恢复）`
      );
    } catch (err) {
      console.error(err);
      showToast('归档备份失败，请检查权限或重试');
    } finally {
      el.btnExitArchiveEvent.disabled = false;
    }
  });

  // Joint Re-Entry Backup Restore Modal actions
  el.btnCloseJointRestore.addEventListener('click', () => { el.jointRestoreModal.hidden = true; });
  el.jointRestoreModal.addEventListener('click', (e) => {
    if (e.target === el.jointRestoreModal) el.jointRestoreModal.hidden = true;
  });
  el.btnConfirmRestoreEvent.addEventListener('click', async () => {
    const evt = state.pendingRestoreEvent;
    if (!evt) return;
    el.btnConfirmRestoreEvent.disabled = true;
    try {
      const actor = state.myProfile?.name ? `${state.myProfile.name} (${state.user.email})` : state.user.email;
      await persistRestoreJointEvent(evt, actor);
      state.activeJointEventId = evt.id;
      state.pendingRestoreEvent = null;
      el.jointRestoreModal.hidden = true;
      const dmy = formatDmyDate(evt.date || toIsoDate(new Date()));
      showToast(
        state.ui.lang === 'en'
          ? `♻️ Restored ${dmy} Joint Worship setlist!`
          : `♻️ 已成功恢复 ${dmy} 的联合敬拜歌单！`
      );
    } catch (err) {
      console.error(err);
      showToast('恢复歌单失败，请重试');
    } finally {
      el.btnConfirmRestoreEvent.disabled = false;
    }
  });
  el.btnDismissRestoreEvent.addEventListener('click', async () => {
    const evt = state.pendingRestoreEvent;
    el.jointRestoreModal.hidden = true;
    state.pendingRestoreEvent = null;
    if (!evt || state.inspectMode.active) return;
    try {
      const actor = state.myProfile?.name ? `${state.myProfile.name} (${state.user.email})` : state.user.email;
      await dismissArchivedJointEventPrompt(evt, actor);
    } catch {}
  });

  // Intro Welcome Portal: Explicit "Enter" button + Center Logo click (Replay button removed)
  el.btnWelcomeEnter.addEventListener('click', () => triggerWelcomeEnterPortal());
  el.riStackBox.addEventListener('click', () => {
    if (welcomeReadyToEnter) triggerWelcomeEnterPortal();
  });

  // Super Admin Inspect Mode (Sandbox Preview) Controls
  el.btnOpenInspect.addEventListener('click', openInspectModeModal);
  el.btnOpenInspectSidebar.addEventListener('click', openInspectModeModal);
  el.btnCloseInspectModal.addEventListener('click', closeInspectModeModal);
  el.btnCancelInspectModal.addEventListener('click', closeInspectModeModal);
  el.inspectModeModal.addEventListener('click', (e) => {
    if (e.target === el.inspectModeModal) closeInspectModeModal();
  });
  el.inspectModeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!isRealAdmin()) return;
    closeInspectModeModal();
    if (window.innerWidth <= 900) closeSidebar();
    enterInspectMode({
      section: el.selectInspectSection.value,
      role: el.selectInspectRole.value,
      langMode: el.selectInspectLang.value
    });
  });
  el.inspectQuickSection.addEventListener('change', (e) => {
    if (!state.inspectMode.active) return;
    enterInspectMode({
      section: e.target.value,
      role: state.inspectMode.role,
      langMode: state.inspectMode.langMode
    });
  });
  el.inspectQuickRole.addEventListener('change', (e) => {
    if (!state.inspectMode.active) return;
    enterInspectMode({
      section: state.inspectMode.section,
      role: e.target.value,
      langMode: state.inspectMode.langMode
    });
  });
  el.btnExitInspect.addEventListener('click', exitInspectMode);

  // Normal Sunday Calendar, Roster & QR Share Buttons
  el.btnOpenNormalCalendar.addEventListener('click', () => openCalendarModal('normal'));
  el.btnOpenSundayRoster.addEventListener('click', openSundayRosterModal);
  el.btnShareNormalQr.addEventListener('click', () => openShareTypeModal('normal'));

  // QR Share Audience Choice Menu (Musicians Login vs. Guests No-Login Lyrics-Only PDF)
  el.btnCloseShareType.addEventListener('click', closeShareTypeModal);
  el.shareTypeModal.addEventListener('click', (e) => {
    if (e.target === el.shareTypeModal) closeShareTypeModal();
  });
  el.btnSharePickMusician.addEventListener('click', () => {
    closeShareTypeModal();
    openShareQrModal(state.shareModalKind);
  });
  el.btnSharePickGuest.addEventListener('click', async () => {
    closeShareTypeModal();
    await openGuestQrModal(state.shareModalKind);
  });

  // Serving Role Picker & Lyrics-Only Stage Controls
  el.btnServingRole.addEventListener('click', openServingRoleModal);
  el.btnRoleModeSwitch.addEventListener('click', openServingRoleModal);
  el.btnCloseRoleModal.addEventListener('click', closeServingRoleModal);
  el.servingRoleModal.addEventListener('click', (e) => {
    if (e.target === el.servingRoleModal) closeServingRoleModal();
  });
  el.btnRoleClear.addEventListener('click', () => {
    applyServingRole('');
    closeServingRoleModal();
  });

  el.btnRoleModeAction.addEventListener('click', () => {
    if (state.servingRole === 'bass') {
      state.bassShowFullChords = !state.bassShowFullChords;
      renderStage();
      showToast(state.bassShowFullChords ? '已临时显示完整和弦' : '已切回 Bass 根音模式 (B/D# → D#)');
    } else if (state.servingRole === 'vocals') {
      state.stageLyricsOnly = !state.stageLyricsOnly;
      applyUiPreferences();
    } else if (state.servingRole === 'drums') {
      toggleBpmFlash();
      renderStage();
    }
  });

  el.btnStageLyricsOnly.addEventListener('click', () => {
    state.stageLyricsOnly = !state.stageLyricsOnly;
    applyUiPreferences();
    renderStage();
    showToast(
      state.stageLyricsOnly
        ? (state.ui.lang === 'en' ? 'Lyrics-Only Stage Mode ON' : '已开启大字纯歌词模式（隐藏和弦）')
        : (state.ui.lang === 'en' ? 'Chords restored' : '已恢复显示和弦')
    );
  });

  // Designated Sunday Worship Leader Quick-Jump button
  el.btnJumpLeaderSunday.addEventListener('click', () => {
    if (!state.jumpLeaderTargetDate) return;
    state.selectedSundayDate = state.jumpLeaderTargetDate;
    state.ui.activeTab = 'setlist';
    ensureCurrentSongSelected();
    renderAll();
    showToast(`🎙 已切换至 ${formatDmyDate(state.selectedSundayDate)}，您现在可以自由排歌与设主日定调！`);
  });

  // Sunday Serving Roster Editor Modal + Smart WhatsApp Roster Paste Parser!
  el.btnCloseSundayRoster.addEventListener('click', closeSundayRosterModal);
  el.btnCancelSundayRoster.addEventListener('click', closeSundayRosterModal);
  el.sundayRosterModal.addEventListener('click', (e) => {
    if (e.target === el.sundayRosterModal) closeSundayRosterModal();
  });

  el.selectRosterLeaderUid.addEventListener('change', () => {
    el.selectRosterLeaderUid.dataset.userTouched = '1';
    updateRosterLeaderGrantPreview();
  });

  el.btnParseRoster.addEventListener('click', () => {
    const raw = el.inputRosterPaste.value.trim();
    if (!raw) {
      showToast('请先粘贴 WhatsApp 服侍表文字');
      el.inputRosterPaste.focus();
      return;
    }
    const parsed = parseWhatsAppRoster(raw);
    if (parsed.dateIso) {
      el.inputRosterDate.value = parsed.dateIso;
    }
    if (parsed.serviceTheme) {
      el.inputRosterTheme.value = parsed.serviceTheme;
    }
    if (parsed.serviceNotes) {
      el.inputRosterServiceNotes.value = parsed.serviceNotes;
    }

    const detectedSet = new Set(parsed.servingRoles);
    el.sundayRosterList.querySelectorAll('.roster-row').forEach((row) => {
      const cb = row.querySelector('input[name="sundayRosterRole"]');
      const inp = row.querySelector('input[data-roster-name]');
      if (!cb || !inp) return;
      const roleKey = cb.value;
      const hasRole = detectedSet.has(roleKey);
      cb.checked = hasRole;
      inp.value = parsed.rosterNames[roleKey] || '';
    });

    // Reset manual dropdown touch so auto-matching picks the newly detected worship leader!
    delete el.selectRosterLeaderUid.dataset.userTouched;
    el.selectRosterLeaderUid.value = '';
    updateRosterLeaderGrantPreview();

    const dateBadge = parsed.dateIso ? `日期 ${formatDmyDate(parsed.dateIso)}${parsed.serviceTheme ? ' ' + parsed.serviceTheme : ''} · ` : '';
    const leaderBadge = parsed.rosterNames.leader ? ` · 领诗 ${parsed.rosterNames.leader} 将自动获授权` : '';
    el.rosterParseStatus.textContent = `✅ 已自动识别：${dateBadge}共 ${parsed.matchedCount} 个音乐岗位${leaderBadge}（下方仍可自由微调）`;
    el.rosterParseStatus.classList.add('ok');
    showToast(`⚡ 已自动分配 ${parsed.matchedCount} 个服侍岗位！确认无误后点底部「保存」即可`);
  });

  el.sundayRosterForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!requireSetlistManagePermission()) return;
    const checkedRoles = [...el.sundayRosterList.querySelectorAll('input[name="sundayRosterRole"]:checked')].map((c) => c.value);
    const nextRoles = checkedRoles.length > 0 ? checkedRoles : [...ALL_SERVING_ROLES];
    const nextRosterNames = {};
    el.sundayRosterList.querySelectorAll('input[data-roster-name]').forEach((inp) => {
      const k = inp.dataset.rosterName;
      const v = inp.value.trim();
      if (k && v) nextRosterNames[k] = v;
    });

    const targetDate = (canEditSongs() && /^\d{4}-\d{2}-\d{2}$/.test(el.inputRosterDate.value))
      ? el.inputRosterDate.value
      : state.selectedSundayDate;
    const serviceTheme = el.inputRosterTheme.value.trim().slice(0, 80);
    const serviceNotes = el.inputRosterServiceNotes.value.trim().slice(0, 1500);

    // Compute auto-granted Worship Leader authorization fields (Admin / Editor only!)
    let nextLeaderNames;
    let nextLeaderUids;
    if (canEditSongs()) {
      nextLeaderNames = extractNormalizedLeaderNames(nextRosterNames.leader || '');
      const selectedUid = (el.selectRosterLeaderUid?.value || '').trim();
      if (selectedUid) {
        nextLeaderUids = [selectedUid];
      } else if (state.isAdmin && nextLeaderNames.length > 0) {
        nextLeaderUids = matchLeaderUsersFromDirectory(nextLeaderNames, state.allUsers).map((u) => u.uid);
      } else {
        nextLeaderUids = [];
      }
    }

    el.btnSaveSundayRoster.disabled = true;
    try {
      await saveCurrentNormalSetlist(
        {
          servingRoles: nextRoles,
          rosterNames: nextRosterNames,
          serviceTheme,
          serviceNotes,
          ...(canEditSongs() ? { leaderNames: nextLeaderNames, leaderUids: nextLeaderUids } : {})
        },
        targetDate
      );
      if (targetDate !== state.selectedSundayDate) {
        state.selectedSundayDate = targetDate;
      }
      closeSundayRosterModal();
      renderAll();
      const dmy = formatDmyDate(targetDate);
      const leaderMsg = nextRosterNames.leader
        ? `，已自动授权当天领诗「${nextRosterNames.leader}」选歌与定调！`
        : '（扫码者将只看到已勾选的岗位）';
      showToast(
        state.ui.lang === 'en'
          ? `Saved ${dmy} serving roster (${nextRoles.length} roles)`
          : `已保存 ${dmy}${serviceTheme ? ' ' + serviceTheme : ''} 服侍表（${nextRoles.length} 个岗位）${leaderMsg}`
      );
    } catch (err) {
      console.error(err);
      showToast('保存服侍岗位表失败，请检查权限');
    } finally {
      el.btnSaveSundayRoster.disabled = false;
    }
  });

  // Clickable Chord Diagrams (Event delegation on #chord-sheet)
  el.chordSheet.addEventListener('click', (e) => {
    const tok = e.target.closest('.chord-tok.chord-clickable');
    if (!tok) return;
    const chord = tok.dataset.chord;
    if (!chord) return;
    const song = getCurrentSong();
    const keys = song ? getEffectiveSongKeys(song) : { capo: 0 };
    const isBassRootActive = state.servingRole === 'bass' && !state.bassShowFullChords;
    openChordDiagramModal(chord, { isBassMode: isBassRootActive, capo: keys.capo });
  });
  el.btnCloseChordDiagram.addEventListener('click', closeChordDiagramModal);
  el.chordDiagramModal.addEventListener('click', (e) => {
    if (e.target === el.chordDiagramModal) closeChordDiagramModal();
  });

  // Share Modal quick jump to edit roster
  el.btnShareEditRoster.addEventListener('click', () => {
    closeEventShareModal();
    openSundayRosterModal();
  });

  // Enhanced Metronome Controls (- / + BPM & Audio Click toggle)
  el.btnBpmMinus.addEventListener('click', () => {
    const song = getCurrentSong();
    state.bpmOverride = Math.max(40, getEffectiveBpm(song) - 2);
    el.bpmText.textContent = `${state.bpmOverride} BPM`;
    if (state.bpmRunning) startBpmTimer();
  });
  el.btnBpmPlus.addEventListener('click', () => {
    const song = getCurrentSong();
    state.bpmOverride = Math.min(210, getEffectiveBpm(song) + 2);
    el.bpmText.textContent = `${state.bpmOverride} BPM`;
    if (state.bpmRunning) startBpmTimer();
  });
  el.btnBpmSound.addEventListener('click', () => {
    state.bpmSoundEnabled = !state.bpmSoundEnabled;
    applyUiPreferences();
    if (state.bpmSoundEnabled && !state.bpmRunning) toggleBpmFlash();
  });

  // Online / Offline Reactive Indicator
  window.addEventListener('online', () => {
    state.isOnline = true;
    applyUiPreferences();
    showToast(state.ui.lang === 'en' ? 'Back online — cloud sync active' : '网络已恢复，云端同步已连接');
  });
  window.addEventListener('offline', () => {
    state.isOnline = false;
    applyUiPreferences();
    showToast(state.ui.lang === 'en' ? 'Offline Mode — using local cached setlist & songbook' : '已切换离线模式：本地缓存歌单与歌库照常使用');
  });

  // Joint Worship Calendar & Event Controls
  el.btnOpenJointCalendar.addEventListener('click', () => openCalendarModal('joint'));
  el.jointEventSelect.addEventListener('change', (e) => {
    state.activeJointEventId = e.target.value || null;
    const evtSongs = getOrderedSetlistSongs();
    state.ui.currentSongId = evtSongs[0]?.id || state.ui.currentSongId;
    renderAll();
  });
  el.btnNewJointEvent.addEventListener('click', () => openJointEventModal(null));
  el.btnEditJointEvent.addEventListener('click', () => {
    const evt = getActiveJointEvent();
    if (evt) openJointEventModal(evt);
  });
  el.btnShareJointEvent.addEventListener('click', () => openShareTypeModal('joint'));

  // Interactive Calendar Modal navigation
  el.btnCloseCalendarModal.addEventListener('click', closeCalendarModal);
  el.calendarModal.addEventListener('click', (e) => {
    if (e.target === el.calendarModal) closeCalendarModal();
  });
  el.btnCalPrevMonth.addEventListener('click', () => {
    state.calendarViewMonth--;
    if (state.calendarViewMonth < 0) {
      state.calendarViewMonth = 11;
      state.calendarViewYear--;
    }
    renderCalendarModal();
  });
  el.btnCalNextMonth.addEventListener('click', () => {
    state.calendarViewMonth++;
    if (state.calendarViewMonth > 11) {
      state.calendarViewMonth = 0;
      state.calendarViewYear++;
    }
    renderCalendarModal();
  });
  el.btnCalThisSunday.addEventListener('click', () => {
    const sunIso = getUpcomingSundayIso();
    const parts = sunIso.split('-');
    state.calendarViewYear = parseInt(parts[0], 10);
    state.calendarViewMonth = parseInt(parts[1], 10) - 1;
    if (state.calendarContext === 'normal') {
      handleCalendarDatePicked(sunIso, null);
    } else {
      renderCalendarModal();
    }
  });

  // Joint Worship Cross-Department Song Filter Pills
  document.querySelectorAll('#joint-dept-filter .dept-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.jointDeptFilter = btn.dataset.dept || 'ALL';
      applyUiPreferences();
      renderSidebar();
    });
  });

  // Unified Per-Song Cue Note & YouTube Practice Link Quick Edit (Normal Sunday + Joint Event)
  el.btnEditSongCue.addEventListener('click', async () => {
    if (!requireSetlistManagePermission()) return;
    const song = getCurrentSong();
    if (!song) return;
    const isJoint = state.mode === 'joint';
    const evt = isJoint ? getActiveJointEvent() : null;
    if (isJoint && !evt) return;
    const curCfg = !isJoint ? getActiveNormalSetlistConfig() : null;
    const currentCue = isJoint ? (evt.cueNotes?.[song.id] || '') : (curCfg.cueNotes?.[song.id] || '');
    const promptMsg = state.ui.lang === 'en'
      ? `Enter flow / transition cue note for "${getDisplaySongTitle(song)}" (leave empty to clear):`
      : `请输入《${getDisplaySongTitle(song)}》的敬拜/转场提示（留空清除）：`;
    const next = prompt(promptMsg, currentCue);
    if (next === null) return;
    const nextCues = { ...(isJoint ? (evt.cueNotes || {}) : (curCfg.cueNotes || {})) };
    if (next.trim()) nextCues[song.id] = next.trim().slice(0, 500);
    else delete nextCues[song.id];
    try {
      if (isJoint) {
        await persistJointEvent(
          { ...evt, cueNotes: nextCues },
          state.user.email,
          { isDesignatedLeaderOnly: !canEditSongs() }
        );
      } else {
        await saveCurrentNormalSetlist({ cueNotes: nextCues });
      }
      showToast(state.inspectMode.active ? '🧪 [巡检沙盒] 提示已在本地模拟保存（不写入云端）' : (state.ui.lang === 'en' ? 'Cue note saved!' : '敬拜提示已同步给全团！'));
    } catch (err) {
      console.error(err);
      showToast('保存提示失败');
    }
  });

  el.btnEditSongYt.addEventListener('click', async () => {
    if (!requireSetlistManagePermission()) return;
    const song = getCurrentSong();
    if (!song) return;
    const isJoint = state.mode === 'joint';
    const evt = isJoint ? getActiveJointEvent() : null;
    if (isJoint && !evt) return;
    const curCfg = !isJoint ? getActiveNormalSetlistConfig() : null;
    const currentYt = isJoint ? (evt.youtubeLinks?.[song.id] || '') : (curCfg.youtubeLinks?.[song.id] || '');
    const promptMsg = state.ui.lang === 'en'
      ? `Paste YouTube practice reference URL for "${getDisplaySongTitle(song)}" (leave empty to clear):`
      : `请粘贴《${getDisplaySongTitle(song)}》的 YouTube 原曲练习链接（留空清除）：`;
    const next = prompt(promptMsg, currentYt);
    if (next === null) return;
    const trimmed = next.trim();
    const safeUrl = trimmed ? sanitizeSafeHttpUrl(trimmed) : '';
    if (trimmed && !safeUrl) {
      showToast(state.ui.lang === 'en' ? 'Please enter a valid http(s) URL' : '请输入有效的 https:// 链接');
      return;
    }
    const nextLinks = { ...(isJoint ? (evt.youtubeLinks || {}) : (curCfg.youtubeLinks || {})) };
    if (safeUrl) nextLinks[song.id] = safeUrl;
    else delete nextLinks[song.id];
    try {
      if (isJoint) {
        await persistJointEvent(
          { ...evt, youtubeLinks: nextLinks },
          state.user.email,
          { isDesignatedLeaderOnly: !canEditSongs() }
        );
      } else {
        await saveCurrentNormalSetlist({ youtubeLinks: nextLinks });
      }
      showToast(state.inspectMode.active ? '🧪 [巡检沙盒] 链接已在本地模拟保存（不写入云端）' : (state.ui.lang === 'en' ? 'Practice link saved!' : '原曲练习链接已同步！'));
    } catch (err) {
      console.error(err);
      showToast('保存练习链接失败');
    }
  });

  document.querySelectorAll('#joint-lang-filter button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.jointLangSectionFilter = btn.dataset.seclang || 'ALL';
      renderStage();
    });
  });

  // Joint Event Create / Edit Modal
  el.btnCloseJointModal.addEventListener('click', closeJointEventModal);
  el.btnCancelJointModal.addEventListener('click', closeJointEventModal);
  el.jointEventModal.addEventListener('click', (e) => {
    if (e.target === el.jointEventModal) closeJointEventModal();
  });

  el.jointEventForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!requireEditPermission()) return;
    const existingId = el.editJointEventId.value;
    const existingEvt = existingId ? state.jointEvents.find((ev) => ev.id === existingId) : null;
    const id = existingId || `evt-${Date.now()}`;
    const title = el.inputEventTitle.value.trim();
    if (!title) return;
    const date = el.inputEventDate.value.trim();
    const roster = el.inputEventRoster.value.trim();
    const checkedSecs = [...document.querySelectorAll('input[name="eventSections"]:checked')].map((c) => c.value);
    const sections = checkedSecs.length > 0 ? checkedSecs : ['Chinese', 'English', 'Malay', 'Tamil'];
    const checkedRoles = [...document.querySelectorAll('input[name="jointEventRoles"]:checked')].map((c) => c.value);
    const servingRoles = checkedRoles.length > 0 ? checkedRoles : [...ALL_SERVING_ROLES];

    try {
      await persistJointEvent(
        {
          ...(existingEvt || {}),
          id,
          title,
          date,
          sections,
          roster,
          servingRoles,
          rosterNames: existingEvt?.rosterNames || {},
          songIds: existingEvt?.songIds || [],
          eventKeys: existingEvt?.eventKeys || {},
          cueNotes: existingEvt?.cueNotes || {},
          youtubeLinks: existingEvt?.youtubeLinks || {},
          guestInviteEnabled: true,
          archived: false
        },
        state.user.email
      );
      state.activeJointEventId = id;
      closeJointEventModal();
      showToast(existingId ? `已更新联合活动「${title}」` : `已新建联合活动「${title}」，现在可从全教会歌库直接拉歌！`);
    } catch (err) {
      console.error(err);
      showToast('保存联合活动失败');
    }
  });

  // Shared QR Modal copy & close
  el.btnCloseShareModal.addEventListener('click', closeEventShareModal);
  el.eventShareModal.addEventListener('click', (e) => {
    if (e.target === el.eventShareModal) closeEventShareModal();
  });
  el.btnCopyEventUrl.addEventListener('click', async () => {
    const url = el.eventShareUrl.value;
    try {
      await navigator.clipboard.writeText(url);
      showToast(state.ui.lang === 'en' ? 'Link copied!' : '专属链接已复制！');
    } catch {
      el.eventShareUrl.select();
      document.execCommand('copy');
      showToast('专属链接已复制！');
    }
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
    const isMs = state.ui.lang === 'ms';

    const name = el.inputProfileName.value.trim();
    const selectedRadio = document.querySelector('input[name="profileSection"]:checked');
    const section = selectedRadio ? selectedRadio.value : '';
    const otherSection = el.inputOtherSection.value.trim();

    if (!name) {
      el.profileError.textContent = isEn ? 'Please enter your name.' : isMs ? 'Sila masukkan nama anda.' : '请填写您的名字。';
      el.profileError.hidden = false;
      return;
    }
    if (!section) {
      el.profileError.textContent = isEn ? 'Please select your section.' : isMs ? 'Sila pilih bahagian anda.' : '请选择您的部门。';
      el.profileError.hidden = false;
      return;
    }
    if (section === 'Others' && !otherSection) {
      el.profileError.textContent = isEn ? 'Please specify where you are from.' : isMs ? 'Sila nyatakan gereja atau kumpulan anda.' : '选择「其他」时请填写您来自哪一个教会或部门。';
      el.profileError.hidden = false;
      el.inputOtherSection.focus();
      return;
    }

    el.btnSaveProfile.disabled = true;
    el.btnSaveProfile.textContent = isEn ? 'Saving...' : isMs ? 'Menyimpan...' : '正在保存...';
    try {
      if (state.editingOwnProfile && state.myProfile) {
        if (state.inspectMode.active) {
          state.editingOwnProfile = false;
          showOnlyGate('app');
          showToast('🧪 [巡检沙盒] 预览模式不会修改真实个人资料');
          return;
        }
        state.myProfile = await updateMyUserProfile(state.user, state.myProfile, { name, section, otherSection });
        state.editingOwnProfile = false;
        const nextSec = sectionFromProfile(state.myProfile);
        if (nextSec !== state.activeSection) {
          state.activeSection = nextSec;
          subscribeToActiveSectionSetlist();
        }
        showOnlyGate('app');
        ensureCurrentSongSelected();
        renderAll();
        showToast(isEn ? 'Profile updated!' : '个人资料已更新！');
      } else {
        const profile = await createUserProfile(state.user, { name, section, otherSection });
        state.myProfile = profile;
        await startAuthenticatedAppSession(state.user);
        showToast(isEn ? `Welcome, ${name}!` : `欢迎 ${name}！已进入${getBrandTitleForCurrentContext()}`);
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

  // Sidebar & Tabs & Collapsible Panels
  el.btnOpenSidebar.addEventListener('click', openSidebar);
  el.btnCloseSidebar.addEventListener('click', closeSidebar);
  el.sidebarBackdrop.addEventListener('click', closeSidebar);

  el.btnToggleSidebarTools.addEventListener('click', () => {
    state.ui.sidebarToolsExpanded = !state.ui.sidebarToolsExpanded;
    saveUiPrefs();
    applyUiPreferences();
  });

  el.btnToggleTranspose.addEventListener('click', () => {
    state.ui.transposeExpanded = !state.ui.transposeExpanded;
    saveUiPrefs();
    applyUiPreferences();
  });

  el.tabSetlist.addEventListener('click', () => {
    state.ui.activeTab = 'setlist';
    saveUiPrefs();
    applyUiPreferences();
    renderSidebar();
  });

  el.tabLibrary.addEventListener('click', () => {
    state.ui.activeTab = 'library';
    state.sidebarLibraryLimit = 120;
    saveUiPrefs();
    applyUiPreferences();
    renderSidebar();
  });

  el.songSearch.addEventListener('input', (e) => {
    state.ui.searchQuery = e.target.value;
    state.sidebarLibraryLimit = 120;
    renderSidebar();
  });

  // Auto-load next batch seamlessly when scrolling near bottom of large library
  el.sidebarList.addEventListener('scroll', () => {
    if (state.ui.activeTab !== 'library') return;
    if (state.sidebarLibraryLimit >= state.lastFilteredLibraryCount) return;
    const nearBottom = el.sidebarList.scrollTop + el.sidebarList.clientHeight >= el.sidebarList.scrollHeight - 160;
    if (nearBottom) {
      state.sidebarLibraryLimit += 150;
      renderSidebar();
    }
  });

  // Smart WhatsApp Setlist Paste & Auto-Import Modal Events
  el.btnPasteSetlist.addEventListener('click', openPasteSetlistModal);
  el.btnClosePasteSetlist.addEventListener('click', closePasteSetlistModal);
  el.btnCancelPasteSetlist.addEventListener('click', closePasteSetlistModal);
  el.pasteSetlistModal.addEventListener('click', (e) => {
    if (e.target === el.pasteSetlistModal) closePasteSetlistModal();
  });
  el.inputSetlistImportDate.addEventListener('change', updatePasteSetlistConfirmButton);

  el.btnParseSetlist.addEventListener('click', () => {
    const raw = el.inputSetlistPaste.value.trim();
    if (!raw) {
      showToast('请先粘贴 WhatsApp 主日诗歌清单');
      el.inputSetlistPaste.focus();
      return;
    }
    const parsed = parseWhatsAppSetlist(raw);
    if (parsed.items.length === 0) {
      el.setlistParseStatus.textContent = '⚠️ 未识别到歌曲条目，请确认每首歌占一行（例如 *1.新酒*）';
      el.setlistParseStatus.classList.remove('ok');
      el.setlistImportPreview.hidden = true;
      el.btnConfirmImportSetlist.disabled = true;
      return;
    }

    const matchedRows = matchParsedSetlistToSongs(parsed.items, getVisibleSongs());
    state.pasteSetlistParsed = { ...parsed, rows: matchedRows };

    el.setlistImportConfig.hidden = false;
    if (state.mode === 'normal' && parsed.dateIso) {
      if (canEditSongs() || parsed.dateIso === state.selectedSundayDate) {
        el.inputSetlistImportDate.value = parsed.dateIso;
      }
    }

    renderPasteSetlistPreview(matchedRows);

    const matchedCount = matchedRows.filter((r) => r.matchedSong).length;
    const ytCount = matchedRows.filter((r) => r.youtubeUrl).length;
    const cueCount = matchedRows.filter((r) => r.cueNote).length;
    const dateTag = parsed.dateIso ? `日期 ${formatDmyDate(parsed.dateIso)} · ` : '';
    el.setlistParseStatus.textContent = `✅ 已识别：${dateTag}共 ${matchedRows.length} 首歌（已匹配歌库 ${matchedCount} 首 · YouTube ${ytCount} 条 · 提示 ${cueCount} 条）`;
    el.setlistParseStatus.classList.add('ok');
  });

  el.btnConfirmImportSetlist.addEventListener('click', async () => {
    if (!requireSetlistManagePermission()) return;
    if (!state.pasteSetlistParsed || !state.pasteSetlistParsed.rows) return;

    const domRows = [...el.setlistImportPreview.querySelectorAll('.setlist-preview-row')];
    const mode = el.selectSetlistImportMode.value === 'append' ? 'append' : 'replace';
    const isJoint = state.mode === 'joint';
    const targetDate = (!isJoint && canEditSongs() && /^\d{4}-\d{2}-\d{2}$/.test(el.inputSetlistImportDate.value))
      ? el.inputSetlistImportDate.value
      : state.selectedSundayDate;

    el.btnConfirmImportSetlist.disabled = true;
    el.btnConfirmImportSetlist.textContent = '正在导入歌单...';

    try {
      const importedIds = [];
      const importedCues = {};
      const importedYts = {};
      const importedKeys = {};
      let autoCreatedCount = 0;

      for (const domRow of domRows) {
        const idx = parseInt(domRow.dataset.rowIdx, 10);
        const item = state.pasteSetlistParsed.rows[idx];
        const sel = domRow.querySelector('.setlist-preview-select');
        const cueInput = domRow.querySelector('.setlist-preview-cue-input');
        if (!item || !sel || !sel.value || sel.value === '__SKIP__') continue;

        let songId = sel.value;
        if (songId === '__YT_AUTO_IMPORT__' && item.youtubeUrl && canEditSongs()) {
          el.btnConfirmImportSetlist.textContent = `正在联网识别新歌《${item.rawTitle}》...`;
          const ytRes = await lookupYouTubeSongWithVerification(item.youtubeUrl, item.keyOverride || 'G');
          const primary = ytRes?.primary;
          const newId = `song-${Date.now()}-${idx}`;
          const newTitle = await enrichChineseTitleWithEnglish(primary?.title || item.rawTitle, primary?.artist || '');
          const editorLabel = state.myProfile?.name ? `${state.myProfile.name} (${state.user.email})` : state.user.email;
          await persistSong(
            {
              id: newId,
              title: newTitle,
              artist: primary?.artist || '',
              originalKey: primary?.originalKey || item.keyOverride || 'G',
              tempo: primary?.tempo || '',
              section: isJoint ? 'Joint' : state.activeSection,
              content: primary?.content || `[Verse]\n[${item.keyOverride || 'G'}]${item.rawTitle}`
            },
            editorLabel
          );
          songId = newId;
          autoCreatedCount++;
        }

        if (!importedIds.includes(songId)) {
          importedIds.push(songId);
        }
        const cueVal = (cueInput?.value || '').trim();
        if (cueVal) importedCues[songId] = cueVal;
        const safeYt = sanitizeSafeHttpUrl(item.youtubeUrl || '');
        if (safeYt) importedYts[songId] = safeYt;
        if (item.keyOverride) importedKeys[songId] = item.keyOverride;
      }

      if (importedIds.length === 0) {
        showToast('没有可导入的歌曲');
        updatePasteSetlistConfirmButton();
        return;
      }

      if (isJoint) {
        const evt = getActiveJointEvent();
        if (!evt) return;
        const finalIds = mode === 'append'
          ? [...(evt.songIds || []), ...importedIds.filter((id) => !(evt.songIds || []).includes(id))]
          : importedIds;
        const finalCues = { ...(evt.cueNotes || {}), ...importedCues };
        const finalYts = { ...(evt.youtubeLinks || {}), ...importedYts };
        const finalKeys = { ...(evt.eventKeys || {}), ...importedKeys };
        await persistJointEvent(
          { ...evt, songIds: finalIds, cueNotes: finalCues, youtubeLinks: finalYts, eventKeys: finalKeys },
          state.user.email,
          { isDesignatedLeaderOnly: !canEditSongs() }
        );
        state.ui.activeTab = 'setlist';
        state.ui.currentSongId = finalIds[0] || state.ui.currentSongId;
        closePasteSetlistModal();
        renderAll();
        showToast(`✅ 已导入 ${importedIds.length} 首歌至联合活动「${evt.title}」！`);
      } else {
        const secMap = state.sundaySetlistsBySection[state.activeSection] || {};
        const existing = secMap[targetDate] || (targetDate === state.selectedSundayDate ? getActiveNormalSetlistConfig() : null);
        const prevIds = existing?.songIds || [];
        const finalIds = mode === 'append'
          ? [...prevIds, ...importedIds.filter((id) => !prevIds.includes(id))]
          : importedIds;
        const finalCues = { ...(existing?.cueNotes || {}), ...importedCues };
        const finalYts = { ...(existing?.youtubeLinks || {}), ...importedYts };
        const finalKeys = { ...(existing?.setlistKeys || {}), ...importedKeys };

        await saveCurrentNormalSetlist(
          {
            songIds: finalIds,
            setlistKeys: finalKeys,
            sortMode: 'custom',
            cueNotes: finalCues,
            youtubeLinks: finalYts
          },
          targetDate
        );

        state.selectedSundayDate = targetDate;
        state.ui.activeTab = 'setlist';
        state.ui.currentSongId = finalIds[0] || state.ui.currentSongId;
        saveUiPrefs();
        closePasteSetlistModal();
        renderAll();

        const dmy = formatDmyDate(targetDate);
        const ytCnt = Object.keys(importedYts).length;
        const cueCnt = Object.keys(importedCues).length;
        const extras = [
          ytCnt ? `${ytCnt} 条原曲链接` : '',
          cueCnt ? `${cueCnt} 条敬拜提示` : '',
          autoCreatedCount ? `新增 ${autoCreatedCount} 首新歌` : ''
        ].filter(Boolean).join(' · ');
        showToast(`✅ 已导入 ${importedIds.length} 首歌至 ${dmy} 主日歌单${extras ? `（${extras}）` : ''}！`);
      }
    } catch (err) {
      console.error('Paste setlist import failed:', err);
      showToast('导入歌单失败，请检查权限或重试');
      updatePasteSetlistConfirmButton();
    }
  });

  // Setlist Sort Mode Toggle (Normal Mode only)
  el.btnSetlistSortMode.addEventListener('click', async () => {
    if (state.mode === 'joint') return;
    const curCfg = getActiveNormalSetlistConfig();
    const nextMode = curCfg.sortMode === 'alpha' ? 'custom' : 'alpha';
    if (canManageCurrentSetlist()) {
      try {
        await saveCurrentNormalSetlist({
          songIds: curCfg.songIds,
          setlistKeys: curCfg.setlistKeys,
          sortMode: nextMode
        });
      } catch {}
    } else {
      state.legacySetlistSortMode = nextMode;
    }
    applyUiPreferences();
    renderSidebar();
    renderNavigation();
    showToast(
      nextMode === 'alpha'
        ? (state.ui.lang === 'en' ? 'Setlist: Auto Sort' : '本周歌单：已切换为字数拼音排序')
        : (state.ui.lang === 'en' ? 'Setlist: Custom Worship Flow Order' : '本周歌单：已切换为崇拜流程顺序（可上下调整）')
    );
  });

  el.btnBundlePdf.addEventListener('click', () => openPdfModal());

  // Broadcast Sunday Key (Normal Mode — scoped to selectedSundayDate!) OR Event Key (Joint Worship Mode)
  el.btnBroadcastKey.addEventListener('click', async () => {
    if (!requireSetlistManagePermission()) return;
    const song = getCurrentSong();
    if (!song) return;
    const keys = getEffectiveSongKeys(song);

    if (state.mode === 'joint') {
      const evt = getActiveJointEvent();
      if (!evt) {
        showToast('请先新建联合活动');
        return;
      }
      const nextKeys = { ...(evt.eventKeys || {}), [song.id]: keys.soundingKey };
      const nextIds = (evt.songIds || []).includes(song.id) ? evt.songIds : [...(evt.songIds || []), song.id];
      try {
        await persistJointEvent(
          { ...evt, songIds: nextIds, eventKeys: nextKeys },
          state.user.email,
          { isDesignatedLeaderOnly: !canEditSongs() }
        );
        const pref = getSongPref(song.id);
        pref.transpose = null;
        pref.baseBroadcastKey = keys.soundingKey;
        saveSongPrefs();
        renderStage();
        renderSidebar();
        showToast(`📢 已设为本场活动定调：《${getDisplaySongTitle(song)}》→ ${keys.soundingKey} 调（已自动同步全体乐手）`);
      } catch (err) {
        console.error(err);
        showToast('设置活动定调失败');
      }
      return;
    }

    const curCfg = getActiveNormalSetlistConfig();
    const nextKeys = { ...curCfg.setlistKeys, [song.id]: keys.soundingKey };
    const nextSetlist = curCfg.songIds.includes(song.id) ? curCfg.songIds : [...curCfg.songIds, song.id];
    try {
      await saveCurrentNormalSetlist({
        songIds: nextSetlist,
        setlistKeys: nextKeys,
        sortMode: curCfg.sortMode
      });
      const pref = getSongPref(song.id);
      pref.transpose = null;
      pref.baseBroadcastKey = keys.soundingKey;
      saveSongPrefs();
      renderStage();
      renderSidebar();
      const dmy = formatDmyDate(state.selectedSundayDate);
      showToast(
        state.ui.lang === 'en'
          ? `📢 Broadcast Key ${keys.soundingKey} for "${song.title}" (${dmy}) — synced to all musicians!`
          : state.ui.lang === 'ms'
            ? `📢 Nada Ahad ${keys.soundingKey} untuk "${song.title}" (${dmy}) disiarkan kepada semua pemuzik!`
            : `📢 已设为主日定调（${dmy}）：《${getDisplaySongTitle(song)}》→ ${keys.soundingKey} 调（已自动同步全体乐手）`
      );
    } catch (err) {
      console.error(err);
      showToast('设置主日定调失败');
    }
  });

  // Stage Tools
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
        if (p.content && !el.inputContent.value.trim()) el.inputContent.value = p.content;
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

  // Admin Center Controls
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
    if (state.inspectMode.active) {
      showToast('🧪 [巡检沙盒] 预览模式不发送测试邮件');
      return;
    }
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
    if (state.inspectMode.active) {
      state.myEditRequest = { status: 'pending', reason: el.inputReqReason.value.trim(), requestedAt: Date.now() };
      renderRequestEditModal();
      renderUserRoleUi();
      showToast('🧪 [巡检沙盒] 已模拟提交编辑申请（不会发邮件或写入云端）');
      return;
    }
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

  // Gmail review modal actions
  el.btnCloseGmailReview.addEventListener('click', closeGmailReviewModal);
  el.gmailReviewModal.addEventListener('click', (e) => {
    if (e.target === el.gmailReviewModal) closeGmailReviewModal();
  });
  el.btnGmailApprove.addEventListener('click', async () => {
    if (!state.pendingReviewTarget) return;
    el.btnGmailApprove.disabled = true;
    try {
      await adminApproveEditor(state.pendingReviewTarget, state.user?.email || ADMIN_EMAIL);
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
      await adminRejectRequest(state.pendingReviewTarget.uid, state.user?.email || ADMIN_EMAIL);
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
        await saveSongToCloud({ ...def, section: 'Chinese' }, state.user.email);
      }
      const curCfg = getActiveNormalSetlistConfig();
      const mergedSetlist = [...new Set([...curCfg.songIds, ...DEFAULT_SETLIST_IDS])];
      await saveCurrentNormalSetlist({
        songIds: mergedSetlist,
        setlistKeys: curCfg.setlistKeys,
        sortMode: curCfg.sortMode
      });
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
    pref.baseBroadcastKey = keys.broadcastKey || '';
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
    pref.baseBroadcastKey = keys.broadcastKey || '';
    saveSongPrefs();
    renderStage();
    renderSidebar();
  });

  el.btnTransposeReset.addEventListener('click', () => {
    const song = getCurrentSong();
    if (!song) return;
    const keys = getEffectiveSongKeys(song);
    const pref = getSongPref(song.id);
    if (keys.broadcastKey && keys.soundingKey !== keys.broadcastKey) {
      pref.transpose = null;
      pref.baseBroadcastKey = keys.broadcastKey;
      pref.capo = 0;
      saveSongPrefs();
      renderStage();
      renderSidebar();
      showToast(
        state.ui.lang === 'en'
          ? `Synced back to Worship Leader Key (${keys.broadcastKey})`
          : `已恢复领唱主日定调（${keys.broadcastKey} 调）`
      );
      return;
    }
    pref.transpose = 0;
    pref.baseBroadcastKey = keys.broadcastKey || '';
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
  el.btnCancelPdfModal.addEventListener('click', closePdfModal);
  el.pdfModal.addEventListener('click', (e) => {
    if (e.target === el.pdfModal) closePdfModal();
  });

  // 2-Step Download: Clicking any option card ONLY selects it (zero accidental downloads!)
  el.pdfModal.querySelectorAll('.dl-selectable').forEach((btn) => {
    btn.addEventListener('click', () => {
      const optKey = btn.dataset.dlOption || '';
      selectDownloadOption(optKey);
    });
  });

  // Explicit Bottom "Confirm Download" Button triggers the actual file export!
  el.btnConfirmDownload.addEventListener('click', async () => {
    const choice = state.selectedDownloadOption;
    if (!choice) return;
    if (choice === 'pdf-with-key') {
      await triggerPdfDownload(true);
    } else if (choice === 'pdf-lyrics-only') {
      await triggerPdfDownload(false);
    } else if (choice === 'bundle-with-key') {
      await triggerSetlistBundlePdf(true);
    } else if (choice === 'bundle-lyrics-only') {
      await triggerSetlistBundlePdf(false);
    } else if (choice === 'proj-single-txt') {
      const song = getCurrentSong();
      if (!song) return;
      exportProPresenterTxt([song], getDisplaySongTitle(song));
      closePdfModal();
      showToast(state.ui.lang === 'en' ? 'Exported ProPresenter (.txt)' : `已导出 ProPresenter 歌词：${getDisplaySongTitle(song)}`);
    } else if (choice === 'proj-single-pptx') {
      const song = getCurrentSong();
      if (!song) return;
      exportProjectionPptx([song], getDisplaySongTitle(song));
      closePdfModal();
      showToast(state.ui.lang === 'en' ? 'Exported PowerPoint (.pptx)' : `已导出 PowerPoint 投影：${getDisplaySongTitle(song)}`);
    } else if (choice === 'proj-setlist-txt') {
      const list = getOrderedSetlistSongs();
      if (list.length === 0) return;
      const base = state.mode === 'joint'
        ? `KAOG联合敬拜-${getActiveJointEvent()?.title || 'Setlist'}`
        : `${getBrandTitleForCurrentContext()}-${state.selectedSundayDate}`;
      exportProPresenterTxt(list, base);
      closePdfModal();
      showToast(state.ui.lang === 'en' ? `Exported ${list.length} songs to ProPresenter (.txt)` : `已导出整份歌单（${list.length}首）ProPresenter .txt`);
    } else if (choice === 'proj-setlist-pptx') {
      const list = getOrderedSetlistSongs();
      if (list.length === 0) return;
      const base = state.mode === 'joint'
        ? `KAOG联合敬拜-${getActiveJointEvent()?.title || 'Setlist'}`
        : `${getBrandTitleForCurrentContext()}-${state.selectedSundayDate}`;
      exportProjectionPptx(list, base);
      closePdfModal();
      showToast(state.ui.lang === 'en' ? `Exported ${list.length} songs to PowerPoint (.pptx)` : `已导出整份歌单（${list.length}首）PowerPoint 投影 .pptx`);
    }
  });

  // Focus Mode: Enter clean (exit button starts hidden!), reveal exit button ONLY when scrolling UP!
  el.btnStageFocus.addEventListener('click', () => {
    state.ui.stageFocus = true;
    focusLastScrollTop = el.sheetViewport.scrollTop;
    hideFocusExitButton();
    applyUiPreferences();
    showToast(tr('focusEnterToast'));
  });

  el.btnExitFocus.addEventListener('click', () => {
    state.ui.stageFocus = false;
    hideFocusExitButton();
    applyUiPreferences();
  });

  // Scroll-Up Detection for Focus Mode Corner Exit Button (Mobile Touch + Desktop Mouse/Trackpad + Short Songs!)
  el.sheetViewport.addEventListener('scroll', () => {
    if (!state.ui.stageFocus) return;
    const cur = el.sheetViewport.scrollTop;
    if (cur < focusLastScrollTop - 6) {
      revealFocusExitButton();
    } else if (cur > focusLastScrollTop + 10) {
      hideFocusExitButton();
    }
    focusLastScrollTop = cur;
  }, { passive: true });

  el.sheetViewport.addEventListener('wheel', (e) => {
    if (!state.ui.stageFocus) return;
    if (e.deltaY < -8) {
      revealFocusExitButton();
    } else if (e.deltaY > 12) {
      hideFocusExitButton();
    }
  }, { passive: true });

  el.sheetViewport.addEventListener('touchstart', (e) => {
    if (!state.ui.stageFocus || !e.touches || e.touches.length === 0) return;
    focusTouchStartY = e.touches[0].clientY;
  }, { passive: true });

  el.sheetViewport.addEventListener('touchmove', (e) => {
    if (!state.ui.stageFocus || focusTouchStartY === null || !e.touches || e.touches.length === 0) return;
    const dy = e.touches[0].clientY - focusTouchStartY;
    const isShortNonScrollable = el.sheetViewport.scrollHeight <= el.sheetViewport.clientHeight + 8;
    if (dy > 26) {
      // Pulling downward (scrolling up toward top) -> pop out top-right Exit Focus pill!
      revealFocusExitButton();
    } else if (dy < -42 && isShortNonScrollable) {
      // On short single-screen songs where page cannot scroll, upward swipe also pops out Exit pill so user is never stuck!
      revealFocusExitButton();
    } else if (dy < -24 && !isShortNonScrollable) {
      hideFocusExitButton();
    }
  }, { passive: true });

  el.sheetViewport.addEventListener('touchend', () => {
    focusTouchStartY = null;
  }, { passive: true });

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
    const section = state.mode === 'joint'
      ? (el.inputSongSection.value || 'Joint')
      : (el.editSongId.value ? (el.inputSongSection.value || state.activeSection) : state.activeSection);
    const content = el.inputContent.value.trim();

    if (!title || !content) return;

    el.btnSaveSong.disabled = true;
    el.btnSaveSong.textContent = state.ui.lang === 'en' ? 'Saving...' : '正在匹配英文歌名并保存...';
    try {
      if (/[\u4e00-\u9fff]/.test(title)) {
        title = await enrichChineseTitleWithEnglish(title, artist);
      }
      const editorLabel = state.myProfile?.name ? `${state.myProfile.name} (${state.user.email})` : state.user.email;
      await persistSong({ id, title, artist, originalKey, tempo, section, content }, editorLabel);
      state.ui.currentSongId = id;
      saveUiPrefs();
      closeSongModal();
      showToast(
        state.inspectMode.active
          ? `🧪 [巡检沙盒] 已本地模拟保存《${title}》（退出巡检后自动清除）`
          : (el.editSongId.value
            ? (state.ui.lang === 'en' ? `Updated "${title}"` : `已更新《${title}》（云端已同步）`)
            : (state.ui.lang === 'en' ? `Added "${title}"` : `已新增《${title}》（云端已同步）`))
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
    if (!el.loginWelcomeOverlay.hidden && welcomeReadyToEnter && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      triggerWelcomeEnterPortal();
      return;
    }
    if (!state.user || el.appShell.hidden) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.key === 'Escape') {
      if (el.langSwitcherPanel?.classList.contains('expanded')) {
        el.langSwitcherPanel.classList.remove('expanded');
        el.btnLangToggle?.setAttribute('aria-expanded', 'false');
      } else if (!el.chordDiagramModal.hidden) closeChordDiagramModal();
      else if (!el.inspectModeModal.hidden) closeInspectModeModal();
      else if (!el.pasteSetlistModal.hidden) closePasteSetlistModal();
      else if (!el.servingRoleModal.hidden) closeServingRoleModal();
      else if (!el.sundayRosterModal.hidden) closeSundayRosterModal();
      else if (!el.jointRestoreModal.hidden) el.jointRestoreModal.hidden = true;
      else if (!el.jointExitModal.hidden) el.jointExitModal.hidden = true;
      else if (!el.calendarModal.hidden) closeCalendarModal();
      else if (!el.shareTypeModal.hidden) closeShareTypeModal();
      else if (!el.eventShareModal.hidden) closeEventShareModal();
      else if (!el.jointEventModal.hidden) closeJointEventModal();
      else if (!el.gmailReviewModal.hidden) closeGmailReviewModal();
      else if (!el.adminModal.hidden) closeAdminModal();
      else if (!el.reqEditModal.hidden) closeRequestEditModal();
      else if (!el.pdfModal.hidden) closePdfModal();
      else if (!el.songModal.hidden) closeSongModal();
      else if (state.ui.stageFocus) {
        state.ui.stageFocus = false;
        hideFocusExitButton();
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

// --- Zero-Login Guest / Congregation Direct Lyrics-Only PDF Mode (?guestPdf=...) ---
async function startGuestPdfMode(shareId) {
  document.documentElement.classList.remove('first-visit-lang-gate');
  document.documentElement.classList.add('guest-pdf-mode');
  if (el.loginWelcomeOverlay) el.loginWelcomeOverlay.hidden = true;
  if (el.authLoading) el.authLoading.hidden = true;
  if (el.authGate) el.authGate.hidden = true;
  if (el.langGate) el.langGate.hidden = true;
  if (el.profileGate) el.profileGate.hidden = true;
  if (el.appShell) el.appShell.hidden = true;
  if (el.guestPdfGate) el.guestPdfGate.hidden = false;

  el.btnGuestGoMusician?.addEventListener('click', () => {
    window.location.href = `${window.location.origin}${window.location.pathname}`;
  });

  try {
    const data = await fetchGuestSetlistSnapshot(shareId);
    if (!data || !Array.isArray(data.songs) || data.songs.length === 0) {
      el.guestPdfStatus.className = 'guest-pdf-status is-error';
      el.guestPdfStatus.textContent = '未找到该份纯歌词歌单（可能已过期或领唱尚未发布）。请向现场敬拜团索取最新二维码。';
      el.btnGuestDownloadPdf.disabled = true;
      return;
    }

    el.guestPdfTitle.textContent = data.title || 'KAOG 敬拜纯歌词歌单';
    const dmy = formatDmyDate(data.date || '');
    el.guestPdfSub.textContent = [data.subtitle || 'KAOG 加影神召会 · 纯歌词版（无和弦）', dmy].filter(Boolean).join(' · ');

    // Show clean song lineup preview
    el.guestSongPreview.innerHTML = data.songs.map((s, idx) => `
      <div class="guest-song-preview-row">
        <span>${idx + 1}. ${escapeHtml(s.title)}</span>
        ${s.artist ? `<span class="guest-song-preview-artist">${escapeHtml(s.artist)}</span>` : ''}
      </div>
    `).join('');
    el.guestSongPreview.hidden = false;

    // Pre-build complete Lyrics-Only A4 PDF bytes (ZERO chords, ZERO key, KAOG watermark on every page!)
    const songConfigs = data.songs.map((s) => ({
      song: {
        title: s.title,
        artist: s.artist || '',
        content: s.content || ''
      },
      origKey: 'C',
      soundingKey: 'C',
      playedKey: 'C',
      capo: 0,
      transposeSteps: 0,
      displayShift: 0,
      headerLabel: `${data.subtitle || 'KAOG 加影神召会'} · 纯歌词版`
    }));

    const bundleLabel = `${data.title || 'KAOG纯歌词歌单'}`.replace(/\s+/g, '_');
    const built = buildSetlistBundlePdfBytes(songConfigs, false, bundleLabel);

    el.guestPdfStatus.className = 'guest-pdf-status is-ready';
    el.guestPdfStatus.textContent = `✅ 纯歌词 PDF 已自动准备完成（共 ${built.pageCount} 首 · 无和弦 · 无需登录）！若手机未自动弹出下载，请点击下方按钮：`;
    el.btnGuestDownloadPdf.disabled = false;
    el.btnGuestDownloadPdf.textContent = `⬇️ 下载全套纯歌词 PDF（共 ${built.pageCount} 首 · 无和弦）`;

    // Wire instant 0ms tap download (triggers native iOS Share Sheet / Save to Files on iPhone Safari!)
    el.btnGuestDownloadPdf.addEventListener('click', async () => {
      try {
        await deliverPdfBytes(built.pdfBytes, built.filename);
      } catch (err) {
        console.error('Guest PDF deliver error:', err);
        triggerDirectBlobDownload(built.pdfBytes, built.filename);
      }
    });

    // Wire fallback inline pure-lyrics reader (great for WhatsApp / WeChat in-app browsers!)
    el.guestInlineLyrics.innerHTML = data.songs.map((s, idx) => {
      const lines = String(s.content || '').split('\n');
      const bodyHtml = lines.map((ln) => {
        const trimmed = ln.trim();
        if (!trimmed) return '<div style="height:8px;"></div>';
        if (/^\[[^\]]+\]$/.test(trimmed)) {
          return `<div class="guest-inline-sec">${escapeHtml(trimmed.slice(1, -1).toUpperCase())}</div>`;
        }
        return `<div class="guest-inline-line">${escapeHtml(trimmed)}</div>`;
      }).join('');
      return `<div class="guest-inline-song"><h3>${idx + 1}. ${escapeHtml(s.title)}</h3>${bodyHtml}</div>`;
    }).join('');
    el.btnGuestReadInline.hidden = false;
    el.btnGuestReadInline.addEventListener('click', () => {
      const opening = el.guestInlineLyrics.hidden;
      el.guestInlineLyrics.hidden = !opening;
      el.btnGuestReadInline.textContent = opening ? '🔼 收起页面歌词' : '📖 直接在手机屏幕查看纯歌词';
    });

    // Auto-trigger direct PDF download immediately upon load!
    try {
      triggerDirectBlobDownload(built.pdfBytes, built.filename);
    } catch {}
  } catch (err) {
    console.error('Guest PDF load error:', err);
    el.guestPdfStatus.className = 'guest-pdf-status is-error';
    el.guestPdfStatus.textContent = '加载歌单失败，请检查网络后刷新重试。';
  }
}

async function init() {
  // Fast-path: Zero-Login Guest Direct Lyrics-Only PDF Mode (?guestPdf=...)
  try {
    const guestPdfId = new URLSearchParams(window.location.search).get('guestPdf');
    if (guestPdfId) {
      await startGuestPdfMode(guestPdfId);
      return;
    }
  } catch {}

  // Self-healing guard: if browser served an older cached index.html alongside fresh app.js,
  // automatically fetch fresh HTML once (preserving query params like ?date= or ?jointEvent=)
  if (
    !el.normalDateLabel ||
    !el.calendarModal ||
    !el.jointIntroOverlay ||
    !el.jointExitModal ||
    !el.loginWelcomeOverlay ||
    !el.btnWelcomeEnter ||
    !el.riCoversLayer ||
    !el.btnParseRoster ||
    !el.pasteSetlistModal ||
    !el.btnPasteSetlist ||
    !el.inspectModeModal ||
    !el.inspectModeBanner ||
    !el.leaderDutyBanner ||
    !el.servingRoleModal ||
    !el.sundayRosterModal ||
    !el.welcomeFooterCopy ||
    !el.btnConfirmDownload ||
    !el.btnToggleTranspose ||
    !el.btnToggleSidebarTools ||
    !el.btnChooseMs ||
    !el.deptPillMs ||
    !el.btnAuthChangeLang ||
    !el.langDropdownMenu ||
    !el.shareTypeModal ||
    !el.guestPdfGate ||
    !el.chordDiagramModal
  ) {
    try {
      if (sessionStorage.getItem('wc_html_heal_v40') !== '1') {
        sessionStorage.setItem('wc_html_heal_v40', '1');
        capturePendingUrlParams();
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        window.location.replace(`${window.location.origin}${window.location.pathname}?_refresh=40`);
        return;
      }
    } catch {}
  } else {
    try { sessionStorage.removeItem('wc_html_heal_v40'); } catch {}
  }

  capturePendingUrlParams();
  loadPersonalPrefs();

  // If explicit ?lang= or department QR ?section= was given on first visit, sync language & detected department immediately
  if (hasExplicitUrlLangOrSection()) {
    const resolvedLang = resolveBootIntroLang();
    state.ui.lang = resolvedLang;
    state.activeSection = sectionFromLang(resolvedLang);
  } else if (safeGetStorage(STORAGE_KEYS.LANG_CHOSEN)) {
    state.activeSection = sectionFromLang(state.ui.lang);
  }

  applySingleLanguageToGates();
  applyUiPreferences();
  bindEvents();
  registerSW();

  // First-time visitor (no saved language & no ?lang=/?section= hint):
  // Show the 4-language selector FIRST so we auto-detect their department and play THEIR department's intro!
  if (needsFirstVisitLanguageGate()) {
    state.bootIntroState = 'awaiting-lang';
    el.loginWelcomeOverlay.hidden = true;
    showOnlyGate('lang');
    document.documentElement.classList.remove('first-visit-lang-gate');
  } else {
    document.documentElement.classList.remove('first-visit-lang-gate');
    // Returning visitor (or direct department QR / ?lang= link): start department Boot Intro immediately during load!
    startBootIntroAnimation();
  }

  await consumeRedirectLogin();

  subscribeAuth((user) => {
    if (user) handleSignedInUser(user);
    else showSignedOutGate();
  });
}

init();
