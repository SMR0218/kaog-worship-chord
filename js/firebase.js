// Firebase Auth (Google Sign-In) + Cloud Firestore (with Offline Persistence) + Gmail Approval + Trash + Broadcast Keys

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  query,
  orderBy,
  limit,
  onSnapshot
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

export const ADMIN_EMAIL = 'sohminruii@gmail.com';
export const PUBLIC_APP_URL = 'https://kaog-cn-worship.web.app/';

const isFirebaseHosting =
  typeof location !== 'undefined' &&
  (location.hostname === 'kaog-cn-worship.web.app' || location.hostname === 'kaog-cn-worship.firebaseapp.com');

const firebaseConfig = {
  apiKey: 'AIzaSyAl_B2n_NCba6Tn_K4Qym-QpJW4Vhsbpwc',
  authDomain: isFirebaseHosting ? location.hostname : 'kaog-cn-worship.firebaseapp.com',
  projectId: 'kaog-cn-worship',
  storageBucket: 'kaog-cn-worship.firebasestorage.app',
  messagingSenderId: '972601632577',
  appId: '1:972601632577:web:96f668df18e578049fe3c0',
  measurementId: 'G-Q5SX9SD098'
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);

// Enable Firestore persistent offline cache (survives hall Wi-Fi drops!), with Safari Private fallback
let dbInstance;
try {
  dbInstance = initializeFirestore(firebaseApp, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
} catch {
  dbInstance = getFirestore(firebaseApp);
}
export const db = dbInstance;

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function isAdminUser(user) {
  return Boolean(
    user &&
    user.email &&
    user.email.toLowerCase() === ADMIN_EMAIL &&
    user.emailVerified !== false
  );
}

export async function loginWithGoogle() {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    if (
      err?.code === 'auth/popup-blocked' ||
      err?.code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function consumeRedirectLogin() {
  try {
    return await getRedirectResult(auth);
  } catch (err) {
    console.warn('Redirect sign-in result check:', err?.code || err);
    return null;
  }
}

export async function logoutUser() {
  await signOut(auth);
}

export function subscribeAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

// --- Firestore Real-Time Subscriptions ---

export function subscribeSongs(onUpdate, onError) {
  return onSnapshot(
    collection(db, 'songs'),
    (snap) => {
      const active = [];
      const trashed = [];
      snap.forEach((d) => {
        const data = d.data();
        const item = {
          id: d.id,
          title: data.title || '',
          artist: data.artist || '',
          originalKey: data.originalKey || 'G',
          tempo: data.tempo || '',
          content: data.content || '',
          section: data.section || 'Chinese',
          updatedAt: data.updatedAt || 0,
          updatedBy: data.updatedBy || '',
          deleted: data.deleted === true,
          deletedAt: data.deletedAt || 0,
          deletedBy: data.deletedBy || ''
        };
        if (item.deleted) trashed.push(item);
        else active.push(item);
      });
      trashed.sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
      onUpdate({ active, trashed });
    },
    onError
  );
}

export function getSetlistDocIdForSection(section) {
  if (section === 'English') return 'setlist_English';
  if (section === 'Malay') return 'setlist_Malay';
  if (section === 'Tamil') return 'setlist_Tamil';
  return 'setlist'; // Chinese (and legacy compatibility)
}

export function sanitizeSafeHttpUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  let normalized = raw;
  if (/^(?:www\.)?(?:youtube\.com|youtu\.be|music\.youtube\.com)\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }
  if (!/^https?:\/\//i.test(normalized)) return '';
  return normalized.slice(0, 300);
}

function sanitizeBoundedMap(obj, maxEntries, minValLen, maxValLen, transformVal = null) {
  const out = {};
  let count = 0;
  for (const [k, v] of Object.entries(obj || {})) {
    if (count >= maxEntries) break;
    if (typeof k !== 'string' || k.length < 1 || k.length > 128) continue;
    if (typeof v !== 'string') continue;
    const val = transformVal ? transformVal(v) : v.trim().slice(0, maxValLen);
    if (val.length >= minValLen && val.length <= maxValLen) {
      out[k] = val;
      count++;
    }
  }
  return out;
}

function sanitizeServingRolesList(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  const seen = new Set();
  for (const item of list) {
    if (out.length >= 12) break;
    const clean = String(item || '').trim().slice(0, 40);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

function sanitizeRosterNamesMap(obj) {
  if (!obj || typeof obj !== 'object') return null;
  const out = {};
  let count = 0;
  for (const [k, v] of Object.entries(obj)) {
    if (count >= 12) break;
    const cleanKey = String(k || '').trim().slice(0, 128);
    const cleanVal = String(v || '').trim().slice(0, 120);
    if (cleanKey && cleanVal) {
      out[cleanKey] = cleanVal;
      count++;
    }
  }
  return out;
}

function sanitizeLeaderNamesList(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  const seen = new Set();
  for (const item of list) {
    if (out.length >= 5) break;
    const clean = String(item || '').trim().toLowerCase().slice(0, 60);
    if (clean.length >= 2 && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

function sanitizeLeaderUidsList(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  const seen = new Set();
  for (const item of list) {
    if (out.length >= 5) break;
    const clean = String(item || '').trim().slice(0, 128);
    if (clean.length >= 1 && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

export function subscribeSetlistConfig(section, onUpdate, onError) {
  const docId = getSetlistDocIdForSection(section);
  return onSnapshot(
    doc(db, 'config', docId),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        onUpdate({
          songIds: Array.isArray(d.songIds) ? d.songIds : [],
          setlistKeys: d.setlistKeys && typeof d.setlistKeys === 'object' ? d.setlistKeys : {},
          sortMode: d.sortMode === 'alpha' ? 'alpha' : 'custom',
          cueNotes: d.cueNotes && typeof d.cueNotes === 'object' ? d.cueNotes : {},
          youtubeLinks: d.youtubeLinks && typeof d.youtubeLinks === 'object' ? d.youtubeLinks : {},
          servingRoles: Array.isArray(d.servingRoles) ? d.servingRoles : null,
          rosterNames: d.rosterNames && typeof d.rosterNames === 'object' ? d.rosterNames : {},
          serviceTheme: typeof d.serviceTheme === 'string' ? d.serviceTheme : '',
          serviceNotes: typeof d.serviceNotes === 'string' ? d.serviceNotes : '',
          leaderNames: Array.isArray(d.leaderNames) ? d.leaderNames : [],
          leaderUids: Array.isArray(d.leaderUids) ? d.leaderUids : []
        });
      } else {
        onUpdate(null);
      }
    },
    onError
  );
}

export function subscribeMyEditorStatus(uid, onUpdate) {
  return onSnapshot(
    doc(db, 'approvedEditors', uid),
    (snap) => {
      if (snap.exists() && snap.data()?.approved === true) {
        const d = snap.data();
        const role =
          d.role === 'joint_director' ? 'joint_director' :
          d.role === 'section_leader' ? 'section_leader' :
          'editor';
        onUpdate({
          approved: true,
          role,
          leaderSection: role === 'section_leader' ? (d.leaderSection || '') : ''
        });
      } else {
        onUpdate({ approved: false, role: 'viewer', leaderSection: '' });
      }
    },
    () => onUpdate({ approved: false, role: 'viewer', leaderSection: '' })
  );
}

export function subscribeMyEditRequest(uid, onUpdate) {
  return onSnapshot(
    doc(db, 'editRequests', uid),
    (snap) => {
      onUpdate(snap.exists() ? { id: snap.id, ...snap.data() } : null);
    },
    () => onUpdate(null)
  );
}

export function subscribeAllEditRequests(onUpdate) {
  return onSnapshot(
    collection(db, 'editRequests'),
    (snap) => {
      const items = [];
      snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
      items.sort((a, b) => (b.requestedAt || 0) - (a.requestedAt || 0));
      onUpdate(items);
    },
    (err) => console.warn('editRequests listener:', err)
  );
}

export function subscribeAllApprovedEditors(onUpdate) {
  return onSnapshot(
    collection(db, 'approvedEditors'),
    (snap) => {
      const items = [];
      snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
      items.sort((a, b) => (b.approvedAt || 0) - (a.approvedAt || 0));
      onUpdate(items);
    },
    (err) => console.warn('approvedEditors listener:', err)
  );
}

// --- Cloud CRUD (Strict schema compliance with firestore.rules) ---

export async function saveSongToCloud(song, userLabel) {
  const validSections = new Set(['Chinese', 'English', 'Malay', 'Tamil', 'Joint']);
  const section = validSections.has(song.section) ? song.section : 'Chinese';
  const payload = {
    title: String(song.title || '').trim().slice(0, 120),
    artist: String(song.artist || '').trim().slice(0, 120),
    originalKey: String(song.originalKey || 'G').trim().slice(0, 12),
    tempo: String(song.tempo || '').trim().slice(0, 50),
    content: String(song.content || '').trim().slice(0, 30000),
    section,
    updatedAt: Date.now(),
    updatedBy: String(userLabel || 'editor').slice(0, 150),
    deleted: false
  };
  await setDoc(doc(db, 'songs', song.id), payload);
}

/**
 * Soft-delete a song into Trash (recoverable by Admin!).
 * Works seamlessly for BOTH cloud-created songs and built-in Chinese catalog songs!
 */
export async function softDeleteSongInCloud(song, userLabel) {
  const ref = doc(db, 'songs', song.id);
  const existing = await getDoc(ref);
  if (!existing.exists()) {
    await saveSongToCloud(song, userLabel);
  }
  const now = Date.now();
  await updateDoc(ref, {
    deleted: true,
    deletedAt: now,
    deletedBy: String(userLabel || 'editor').slice(0, 150),
    updatedAt: now,
    updatedBy: String(userLabel || 'editor').slice(0, 150)
  });
}

/**
 * Admin-only: restore a soft-deleted song from Trash (removes deletedAt/deletedBy cleanly).
 */
export async function adminRestoreSongFromTrash(songId, userLabel) {
  await updateDoc(doc(db, 'songs', songId), {
    deleted: false,
    deletedAt: deleteField(),
    deletedBy: deleteField(),
    updatedAt: Date.now(),
    updatedBy: String(userLabel || ADMIN_EMAIL).slice(0, 150)
  });
}

/**
 * Admin-only: permanently delete a song from Firestore.
 */
export async function adminPermanentlyDeleteSong(songId) {
  await deleteDoc(doc(db, 'songs', songId));
}

export async function saveSetlistConfigToCloud(
  section,
  {
    songIds, setlistKeys = {}, sortMode = 'custom', cueNotes, youtubeLinks,
    servingRoles, rosterNames, serviceTheme, serviceNotes, leaderNames, leaderUids,
    isDesignatedLeaderOnly = false
  },
  userEmail
) {
  const docId = getSetlistDocIdForSection(section);
  const cleanIds = (songIds || []).filter((id) => typeof id === 'string' && id.length > 0).slice(0, 200);
  const cleanKeys = sanitizeBoundedMap(setlistKeys, 200, 1, 12);
  const payload = {
    songIds: cleanIds,
    setlistKeys: cleanKeys,
    sortMode: sortMode === 'alpha' ? 'alpha' : 'custom',
    updatedAt: Date.now(),
    updatedBy: String(userEmail || 'editor').slice(0, 150)
  };
  if (cueNotes && typeof cueNotes === 'object') {
    payload.cueNotes = sanitizeBoundedMap(cueNotes, 200, 1, 500);
  }
  if (youtubeLinks && typeof youtubeLinks === 'object') {
    payload.youtubeLinks = sanitizeBoundedMap(youtubeLinks, 200, 1, 300, sanitizeSafeHttpUrl);
  }
  const cleanRoles = sanitizeServingRolesList(servingRoles);
  if (cleanRoles !== null) payload.servingRoles = cleanRoles;
  const cleanRoster = sanitizeRosterNamesMap(rosterNames);
  if (cleanRoster !== null) payload.rosterNames = cleanRoster;
  if (typeof serviceTheme === 'string') payload.serviceTheme = serviceTheme.trim().slice(0, 80);
  if (typeof serviceNotes === 'string') payload.serviceNotes = serviceNotes.trim().slice(0, 1500);

  if (isDesignatedLeaderOnly) {
    // Designated Sunday leader updates ONLY setlist fields (cannot overwrite leaderNames/leaderUids!)
    await updateDoc(doc(db, 'config', docId), payload);
    return;
  }

  const cleanLeaderNames = sanitizeLeaderNamesList(leaderNames);
  if (cleanLeaderNames !== null) payload.leaderNames = cleanLeaderNames;
  const cleanLeaderUids = sanitizeLeaderUidsList(leaderUids);
  if (cleanLeaderUids !== null) payload.leaderUids = cleanLeaderUids;

  await setDoc(doc(db, 'config', docId), payload);
}

export async function seedCloudSongsIfEmpty(defaultSongs, defaultSetlistIds, userEmail) {
  const existing = await getDocs(collection(db, 'songs'));
  if (!existing.empty) return false;

  for (const s of defaultSongs) {
    await saveSongToCloud({ ...s, section: s.section || 'Chinese' }, userEmail);
  }
  await saveSetlistConfigToCloud('Chinese', { songIds: defaultSetlistIds, setlistKeys: {}, sortMode: 'custom' }, userEmail);
  return true;
}

// --- Advance Calendar Sunday Setlists (Per-Department & Per-Date) ---

export function subscribeSundaySetlists(onUpdate, onError) {
  return onSnapshot(
    collection(db, 'sundaySetlists'),
    (snap) => {
      const bySection = { Chinese: {}, English: {}, Malay: {}, Tamil: {} };
      snap.forEach((d) => {
        const data = d.data();
        const sec = data.section;
        const date = data.date;
        if (!['Chinese', 'English', 'Malay', 'Tamil'].includes(sec) || !date) return;
        bySection[sec][date] = {
          id: d.id,
          section: sec,
          date,
          songIds: Array.isArray(data.songIds) ? data.songIds : [],
          setlistKeys: data.setlistKeys && typeof data.setlistKeys === 'object' ? data.setlistKeys : {},
          sortMode: data.sortMode === 'alpha' ? 'alpha' : 'custom',
          cueNotes: data.cueNotes && typeof data.cueNotes === 'object' ? data.cueNotes : {},
          youtubeLinks: data.youtubeLinks && typeof data.youtubeLinks === 'object' ? data.youtubeLinks : {},
          servingRoles: Array.isArray(data.servingRoles) ? data.servingRoles : null,
          rosterNames: data.rosterNames && typeof data.rosterNames === 'object' ? data.rosterNames : {},
          serviceTheme: typeof data.serviceTheme === 'string' ? data.serviceTheme : '',
          serviceNotes: typeof data.serviceNotes === 'string' ? data.serviceNotes : '',
          leaderNames: Array.isArray(data.leaderNames) ? data.leaderNames : [],
          leaderUids: Array.isArray(data.leaderUids) ? data.leaderUids : [],
          updatedAt: data.updatedAt || 0,
          updatedBy: data.updatedBy || ''
        };
      });
      onUpdate(bySection);
    },
    onError
  );
}

export async function saveSundaySetlistForDateToCloud(
  section,
  dateStr,
  {
    songIds = [], setlistKeys = {}, sortMode = 'custom', cueNotes, youtubeLinks,
    servingRoles, rosterNames, serviceTheme, serviceNotes, leaderNames, leaderUids,
    isDesignatedLeaderOnly = false
  },
  userEmail
) {
  const validSec = ['Chinese', 'English', 'Malay', 'Tamil'].includes(section) ? section : 'Chinese';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error('Invalid date format (expected YYYY-MM-DD)');
  }
  const docId = `${validSec}_${dateStr}`;
  const cleanIds = (songIds || []).filter((id) => typeof id === 'string' && id.length > 0).slice(0, 200);
  const cleanKeys = sanitizeBoundedMap(setlistKeys, 200, 1, 12);
  const payload = {
    songIds: cleanIds,
    setlistKeys: cleanKeys,
    sortMode: sortMode === 'alpha' ? 'alpha' : 'custom',
    updatedAt: Date.now(),
    updatedBy: String(userEmail || 'editor').slice(0, 150)
  };
  if (cueNotes && typeof cueNotes === 'object') {
    payload.cueNotes = sanitizeBoundedMap(cueNotes, 200, 1, 500);
  }
  if (youtubeLinks && typeof youtubeLinks === 'object') {
    payload.youtubeLinks = sanitizeBoundedMap(youtubeLinks, 200, 1, 300, sanitizeSafeHttpUrl);
  }
  const cleanRoles = sanitizeServingRolesList(servingRoles);
  if (cleanRoles !== null) payload.servingRoles = cleanRoles;
  const cleanRoster = sanitizeRosterNamesMap(rosterNames);
  if (cleanRoster !== null) payload.rosterNames = cleanRoster;
  if (typeof serviceTheme === 'string') payload.serviceTheme = serviceTheme.trim().slice(0, 80);
  if (typeof serviceNotes === 'string') payload.serviceNotes = serviceNotes.trim().slice(0, 1500);

  if (isDesignatedLeaderOnly) {
    // Designated Sunday leader updates ONLY mutable setlist fields via updateDoc (preserves immutable section/date/leaderNames/leaderUids!)
    await updateDoc(doc(db, 'sundaySetlists', docId), payload);
    return;
  }

  payload.section = validSec;
  payload.date = dateStr;
  const cleanLeaderNames = sanitizeLeaderNamesList(leaderNames);
  if (cleanLeaderNames !== null) payload.leaderNames = cleanLeaderNames;
  const cleanLeaderUids = sanitizeLeaderUidsList(leaderUids);
  if (cleanLeaderUids !== null) payload.leaderUids = cleanLeaderUids;

  await setDoc(doc(db, 'sundaySetlists', docId), payload);
}

// --- Joint Worship Events (Exclusively used inside Joint Worship Hub) ---

export function subscribeJointEvents(onUpdate, onError) {
  return onSnapshot(
    collection(db, 'jointEvents'),
    (snap) => {
      const list = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({
          id: d.id,
          title: data.title || '',
          date: data.date || '',
          sections: Array.isArray(data.sections) ? data.sections : ['Chinese', 'English', 'Malay', 'Tamil'],
          songIds: Array.isArray(data.songIds) ? data.songIds : [],
          eventKeys: data.eventKeys && typeof data.eventKeys === 'object' ? data.eventKeys : {},
          cueNotes: data.cueNotes && typeof data.cueNotes === 'object' ? data.cueNotes : {},
          youtubeLinks: data.youtubeLinks && typeof data.youtubeLinks === 'object' ? data.youtubeLinks : {},
          roster: data.roster || '',
          servingRoles: Array.isArray(data.servingRoles) ? data.servingRoles : null,
          rosterNames: data.rosterNames && typeof data.rosterNames === 'object' ? data.rosterNames : {},
          leaderNames: Array.isArray(data.leaderNames) ? data.leaderNames : [],
          leaderUids: Array.isArray(data.leaderUids) ? data.leaderUids : [],
          guestInviteEnabled: data.guestInviteEnabled !== false,
          archived: data.archived === true,
          archivedAt: data.archivedAt || 0,
          archivedBy: data.archivedBy || '',
          restoreDismissed: data.restoreDismissed === true,
          updatedAt: data.updatedAt || 0,
          updatedBy: data.updatedBy || ''
        });
      });
      list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      onUpdate(list);
    },
    onError
  );
}

export async function saveJointEventToCloud(evt, userLabel, { isDesignatedLeaderOnly = false } = {}) {
  const cleanIds = (evt.songIds || []).filter((id) => typeof id === 'string' && id.length > 0).slice(0, 100);
  const cleanKeys = sanitizeBoundedMap(evt.eventKeys, 100, 1, 12);
  const cleanCues = sanitizeBoundedMap(evt.cueNotes, 100, 1, 500);
  const cleanYts = sanitizeBoundedMap(evt.youtubeLinks, 100, 1, 300, sanitizeSafeHttpUrl);

  const mutablePayload = {
    songIds: cleanIds,
    eventKeys: cleanKeys,
    cueNotes: cleanCues,
    youtubeLinks: cleanYts,
    roster: String(evt.roster || '').trim().slice(0, 3000),
    updatedAt: Date.now(),
    updatedBy: String(userLabel || 'leader').slice(0, 150)
  };
  const cleanRoles = sanitizeServingRolesList(evt.servingRoles);
  if (cleanRoles !== null) mutablePayload.servingRoles = cleanRoles;
  const cleanRoster = sanitizeRosterNamesMap(evt.rosterNames);
  if (cleanRoster !== null) mutablePayload.rosterNames = cleanRoster;

  if (isDesignatedLeaderOnly) {
    await updateDoc(doc(db, 'jointEvents', evt.id), mutablePayload);
    return;
  }

  const cleanSections = (evt.sections || ['Chinese', 'English', 'Malay', 'Tamil']).slice(0, 10);
  const payload = {
    ...mutablePayload,
    title: String(evt.title || 'KAOG 联合敬拜').trim().slice(0, 120),
    date: String(evt.date || '').trim().slice(0, 40),
    sections: cleanSections,
    guestInviteEnabled: evt.guestInviteEnabled !== false,
    archived: evt.archived === true
  };
  const cleanLeaderNames = sanitizeLeaderNamesList(evt.leaderNames);
  if (cleanLeaderNames !== null) payload.leaderNames = cleanLeaderNames;
  const cleanLeaderUids = sanitizeLeaderUidsList(evt.leaderUids);
  if (cleanLeaderUids !== null) payload.leaderUids = cleanLeaderUids;

  if (evt.archivedAt) payload.archivedAt = evt.archivedAt;
  if (evt.archivedBy) payload.archivedBy = String(evt.archivedBy).slice(0, 150);
  if (typeof evt.restoreDismissed === 'boolean') payload.restoreDismissed = evt.restoreDismissed;

  await setDoc(doc(db, 'jointEvents', evt.id), payload);
}

/**
 * Authorized Exit-Delete (Super Admin or Joint Worship Director ONLY):
 * Soft-archives the Joint Event so it is safely backed up in cloud and can be restored on re-entry!
 */
export async function archiveJointEventAsBackup(evt, userLabel) {
  const now = Date.now();
  const cleanActor = String(userLabel || 'director').slice(0, 150);
  await updateDoc(doc(db, 'jointEvents', evt.id), {
    archived: true,
    archivedAt: now,
    archivedBy: cleanActor,
    restoreDismissed: false,
    updatedAt: now,
    updatedBy: cleanActor
  });
}

export async function restoreArchivedJointEvent(evt, userLabel) {
  const now = Date.now();
  const cleanActor = String(userLabel || 'director').slice(0, 150);
  await updateDoc(doc(db, 'jointEvents', evt.id), {
    archived: false,
    archivedAt: deleteField(),
    archivedBy: deleteField(),
    restoreDismissed: deleteField(),
    updatedAt: now,
    updatedBy: cleanActor
  });
}

export async function dismissArchivedJointEventPrompt(evt, userLabel) {
  const now = Date.now();
  const cleanActor = String(userLabel || 'director').slice(0, 150);
  await updateDoc(doc(db, 'jointEvents', evt.id), {
    restoreDismissed: true,
    updatedAt: now,
    updatedBy: cleanActor
  });
}

export async function deleteJointEventFromCloud(eventId) {
  await deleteDoc(doc(db, 'jointEvents', eventId));
}

// --- Edit Request & Gmail Approval Workflow ---

function sanitizePhotoUrl(url) {
  if (typeof url === 'string' && /^https?:\/\//.test(url)) {
    return url.slice(0, 500);
  }
  return '';
}

export function buildApprovalUrls(uid) {
  const base = (typeof location !== 'undefined' && location.protocol.startsWith('http'))
    ? `${location.origin}${location.pathname}`
    : PUBLIC_APP_URL;
  return {
    approveUrl: `${base}?review=approve&uid=${encodeURIComponent(uid)}`,
    rejectUrl: `${base}?review=reject&uid=${encodeURIComponent(uid)}`,
    panelUrl: `${base}?review=panel`
  };
}

export async function submitEditPermissionRequest(user, reason = '', existingRequest = null) {
  const ref = doc(db, 'editRequests', user.uid);
  const cleanName = String(user.displayName || user.email || '').slice(0, 120);
  const cleanPhoto = sanitizePhotoUrl(user.photoURL);
  const cleanReason = String(reason || '').trim().slice(0, 300);
  const now = Date.now();

  if (existingRequest && existingRequest.status === 'rejected') {
    await updateDoc(ref, {
      displayName: cleanName,
      photoURL: cleanPhoto,
      reason: cleanReason,
      status: 'pending',
      requestedAt: now
    });
  } else {
    await setDoc(ref, {
      uid: user.uid,
      email: user.email,
      displayName: cleanName,
      photoURL: cleanPhoto,
      reason: cleanReason,
      status: 'pending',
      requestedAt: now
    });
  }

  const { approveUrl, rejectUrl, panelUrl } = buildApprovalUrls(user.uid);
  let emailSent = false;
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${ADMIN_EMAIL}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        _subject: `[KAOG中文部和弦谱] 编辑权限申请：${cleanName} (${user.email})`,
        _template: 'table',
        _captcha: 'false',
        申请人姓名: cleanName,
        申请人Google邮箱: user.email,
        申请说明: cleanReason || '申请编辑敬拜团歌曲与歌单',
        点击此处批准编辑权限_Approve: approveUrl,
        点击此处拒绝申请_Reject: rejectUrl,
        打开管理员审批面板: panelUrl
      })
    });
    emailSent = res.ok;
  } catch (err) {
    console.warn('Email dispatch fallback needed:', err);
  }

  return { emailSent, approveUrl, rejectUrl };
}

/**
 * Admin helper: trigger a test notification email so Admin can activate FormSubmit & whitelist Gmail immediately.
 */
export async function sendAdminTestNotificationEmail() {
  const { panelUrl } = buildApprovalUrls('test');
  const res = await fetch(`https://formsubmit.co/ajax/${ADMIN_EMAIL}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      _subject: '[KAOG中文部和弦谱] 审批邮件通道测试（首次请点 Activate 激活）',
      _template: 'table',
      _captcha: 'false',
      说明: '如果您是第一次收到此邮件，请点击邮件中的 Activate Form 激活按钮，并将发件人移出垃圾箱，今后所有同工申请都会直达收件箱。',
      管理员审批后台链接: panelUrl
    })
  });
  return res.ok;
}

export async function fetchEditRequestByUid(uid) {
  const snap = await getDoc(doc(db, 'editRequests', uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function adminApproveEditor(requestDoc, approverEmail = ADMIN_EMAIL) {
  const now = Date.now();
  await setDoc(doc(db, 'approvedEditors', requestDoc.uid), {
    uid: requestDoc.uid,
    email: requestDoc.email,
    displayName: String(requestDoc.displayName || '').slice(0, 120),
    approved: true,
    role: 'editor',
    leaderSection: '',
    approvedAt: now,
    approvedBy: String(approverEmail || ADMIN_EMAIL).slice(0, 150)
  });

  const reqRef = doc(db, 'editRequests', requestDoc.uid);
  const existing = await getDoc(reqRef);
  if (existing.exists()) {
    await updateDoc(reqRef, {
      status: 'approved',
      reviewedAt: now,
      reviewedBy: String(approverEmail || ADMIN_EMAIL).slice(0, 150)
    });
  }
}

export async function adminSetEditorRole(editorDoc, role, leaderSection = '') {
  const validRole =
    role === 'joint_director' ? 'joint_director' :
    role === 'section_leader' ? 'section_leader' :
    'editor';
  const validSec = validRole === 'section_leader' && ['Chinese', 'English', 'Malay', 'Tamil'].includes(leaderSection)
    ? leaderSection
    : '';
  await setDoc(doc(db, 'approvedEditors', editorDoc.uid), {
    uid: editorDoc.uid,
    email: editorDoc.email,
    displayName: String(editorDoc.displayName || '').slice(0, 120),
    approved: true,
    role: validRole,
    leaderSection: validSec,
    approvedAt: editorDoc.approvedAt || Date.now(),
    approvedBy: ADMIN_EMAIL
  });
}

export async function adminRejectRequest(uid, reviewerEmail = ADMIN_EMAIL) {
  const now = Date.now();
  const reqRef = doc(db, 'editRequests', uid);
  const existing = await getDoc(reqRef);
  if (existing.exists()) {
    await updateDoc(reqRef, {
      status: 'rejected',
      reviewedAt: now,
      reviewedBy: String(reviewerEmail || ADMIN_EMAIL).slice(0, 150)
    });
  }
  try {
    await deleteDoc(doc(db, 'approvedEditors', uid));
  } catch {}
}

export async function adminRevokeEditor(uid, reviewerEmail = ADMIN_EMAIL) {
  await deleteDoc(doc(db, 'approvedEditors', uid));
  const reqRef = doc(db, 'editRequests', uid);
  const existing = await getDoc(reqRef);
  if (existing.exists()) {
    await updateDoc(reqRef, {
      status: 'rejected',
      reviewedAt: Date.now(),
      reviewedBy: String(reviewerEmail || ADMIN_EMAIL).slice(0, 150)
    });
  }
}

// --- Unique Member Profiles, Visit Counter, Kick Spam Accounts & Bounded PDF Audit Log ---

export function formatSectionLabel(section, otherSection = '', lang = 'zh') {
  if (lang === 'en') {
    if (section === 'Chinese') return 'Chinese';
    if (section === 'English') return 'English';
    if (section === 'Malay') return 'BM / Malay';
    if (section === 'Tamil') return 'Tamil';
    if (section === 'Joint') return 'Joint';
    if (section === 'Others') return otherSection ? `Others: ${otherSection}` : 'Others';
    return section || 'N/A';
  }
  if (lang === 'ms') {
    if (section === 'Chinese') return 'Bahagian Cina';
    if (section === 'English') return 'Bahagian Inggeris';
    if (section === 'Malay') return 'Bahasa Malaysia';
    if (section === 'Tamil') return 'Bahagian Tamil';
    if (section === 'Joint') return 'Gabungan';
    if (section === 'Others') return otherSection ? `Lain-lain: ${otherSection}` : 'Lain-lain';
    return section || '-';
  }
  if (lang === 'ta') {
    if (section === 'Chinese') return 'சீனப் பிரிவு';
    if (section === 'English') return 'ஆங்கிலம்';
    if (section === 'Malay') return 'மலாய்';
    if (section === 'Tamil') return 'தமிழ்';
    if (section === 'Joint') return 'இணைந்த';
    if (section === 'Others') return otherSection ? `மற்றவை: ${otherSection}` : 'மற்றவை';
    return section || '-';
  }
  if (section === 'Chinese') return '中文部';
  if (section === 'English') return '英文部';
  if (section === 'Malay') return '马来文部';
  if (section === 'Tamil') return '淡米尔部';
  if (section === 'Joint') return '联合专用';
  if (section === 'Others') return otherSection ? `其他: ${otherSection}` : '其他';
  return section || '未填写';
}

export function subscribeMyUserProfile(uid, onUpdate) {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onUpdate(snap.exists() ? { id: snap.id, ...snap.data() } : null);
    },
    (err) => {
      console.warn('myUserProfile listener:', err);
      onUpdate(null);
    }
  );
}

export async function fetchMyUserProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function createUserProfile(user, { name, section, otherSection = '' }) {
  const now = Date.now();
  const cleanName = String(name || '').trim().slice(0, 120);
  const cleanOther = section === 'Others' ? String(otherSection || '').trim().slice(0, 120) : '';
  const payload = {
    uid: user.uid,
    email: user.email,
    name: cleanName,
    displayName: String(user.displayName || '').trim().slice(0, 120),
    photoURL: sanitizePhotoUrl(user.photoURL),
    section,
    otherSection: cleanOther,
    profileCompleted: true,
    visitCount: 1,
    firstLoginAt: now,
    lastLoginAt: now,
    kicked: false
  };
  await setDoc(doc(db, 'users', user.uid), payload);
  try {
    sessionStorage.setItem(`wc_visit_logged_${user.uid}`, '1');
  } catch {}
  return payload;
}

/**
 * Self-edit own profile Name / Section (owner update strictly within allowed keys).
 */
export async function updateMyUserProfile(user, existingProfile, { name, section, otherSection = '' }) {
  const cleanName = String(name || '').trim().slice(0, 120);
  const cleanOther = section === 'Others' ? String(otherSection || '').trim().slice(0, 120) : '';
  const updates = {
    name: cleanName,
    section,
    otherSection: cleanOther,
    displayName: String(user.displayName || existingProfile?.displayName || '').trim().slice(0, 120),
    photoURL: sanitizePhotoUrl(user.photoURL || existingProfile?.photoURL),
    visitCount: Number(existingProfile?.visitCount) || 1,
    lastLoginAt: Date.now()
  };
  await updateDoc(doc(db, 'users', user.uid), updates);
  return { ...existingProfile, ...updates };
}

export async function recordReturningVisit(user, existingProfile) {
  if (!existingProfile || existingProfile.kicked) return;
  const sessionKey = `wc_visit_logged_${user.uid}`;
  let alreadyLogged = false;
  try {
    alreadyLogged = sessionStorage.getItem(sessionKey) === '1';
  } catch {}
  if (alreadyLogged) return;

  const nextVisits = Math.min(1000000, (Number(existingProfile.visitCount) || 1) + 1);
  await updateDoc(doc(db, 'users', user.uid), {
    displayName: String(user.displayName || existingProfile.displayName || '').trim().slice(0, 120),
    photoURL: sanitizePhotoUrl(user.photoURL || existingProfile.photoURL),
    visitCount: nextVisits,
    lastLoginAt: Date.now()
  });
  try {
    sessionStorage.setItem(sessionKey, '1');
  } catch {}
}

export async function logPdfDownloadToCloud({ user, profile, song, includeChords, keyLabel }) {
  if (!user || !song) return;
  const now = Date.now();
  const safeUidPart = String(user.uid || 'u').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20);
  const randPart = Math.random().toString(36).slice(2, 7);
  const logId = `${now}_${safeUidPart}_${randPart}`.slice(0, 128);

  const userName = String(profile?.name || user.displayName || user.email || 'Member').trim().slice(0, 120);
  const sectionText = profile
    ? formatSectionLabel(profile.section, profile.otherSection, 'zh').slice(0, 140)
    : '未填写';

  await setDoc(doc(db, 'pdfDownloads', logId), {
    uid: user.uid,
    email: user.email,
    userName,
    section: sectionText,
    songId: String(song.id || 'unknown').slice(0, 128),
    songTitle: String(song.title || '未命名').slice(0, 120),
    mode: includeChords ? 'with-key' : 'lyrics-only',
    keyLabel: String(keyLabel || (includeChords ? '原调' : '纯歌词')).slice(0, 60),
    downloadedAt: now
  });
}

export function subscribeAllUsers(onUpdate) {
  return onSnapshot(
    collection(db, 'users'),
    (snap) => {
      const list = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.lastLoginAt || 0) - (a.lastLoginAt || 0));
      onUpdate(list);
    },
    (err) => console.warn('users listener:', err)
  );
}

/**
 * Bounded query (latest 100 PDF download logs) to protect Firestore free-tier read quotas.
 */
export function subscribeAllPdfDownloads(onUpdate) {
  const q = query(collection(db, 'pdfDownloads'), orderBy('downloadedAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
      onUpdate(list);
    },
    (err) => console.warn('pdfDownloads listener:', err)
  );
}

export async function adminKickUser(uid) {
  const now = Date.now();
  await updateDoc(doc(db, 'users', uid), {
    kicked: true,
    kickedAt: now,
    kickedBy: ADMIN_EMAIL
  });
  try {
    await deleteDoc(doc(db, 'approvedEditors', uid));
  } catch {}
  try {
    const reqRef = doc(db, 'editRequests', uid);
    const reqSnap = await getDoc(reqRef);
    if (reqSnap.exists()) {
      await updateDoc(reqRef, { status: 'rejected', reviewedAt: now, reviewedBy: ADMIN_EMAIL });
    }
  } catch {}
}

export async function adminRestoreUser(uid) {
  await updateDoc(doc(db, 'users', uid), {
    kicked: false,
    kickedAt: Date.now(),
    kickedBy: ADMIN_EMAIL
  });
}

// --- Public Zero-PII Guest Lyrics-Only PDF Snapshots (guestSetlists/{shareId}) ---

const SECTION_TAG_RE = /^\s*\[(?:intro|verse|pre-?chorus|chorus|bridge|interlude|outro|ending|tag|instrumental|rap|coda|solo|vamp|ref(?:rain)?|主歌|副歌|桥段|前奏|间奏|尾奏|预副歌|回应)[^\]]*\]\s*$/i;

function stripChordsKeepSectionTags(rawContent) {
  const lines = String(rawContent || '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  for (const line of lines) {
    if (SECTION_TAG_RE.test(line)) {
      out.push(line.trim());
      continue;
    }
    // Remove inline [Chord] tags while preserving lyrics cleanly
    const stripped = line.replace(/\[[^\]]+\]/g, '').replace(/\s+/g, ' ').trim();
    if (stripped) {
      out.push(stripped);
    } else if (out.length > 0 && out[out.length - 1] !== '') {
      out.push('');
    }
  }
  while (out.length > 0 && out[out.length - 1] === '') out.pop();
  return out.join('\n').slice(0, 15000);
}

export function buildGuestShareId({ kind, section, date, eventId }) {
  if (kind === 'joint') {
    const cleanId = String(eventId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 110);
    return cleanId ? `joint_${cleanId}` : '';
  }
  const validSec = ['Chinese', 'English', 'Malay', 'Tamil'].includes(section) ? section : 'Chinese';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return '';
  return `normal_${validSec}_${date}`;
}

export async function publishGuestSetlistSnapshot({ shareId, title, subtitle, date, section, songs }) {
  if (!shareId || !Array.isArray(songs) || songs.length === 0) {
    throw new Error('Guest setlist requires a valid shareId and at least 1 song');
  }
  const cleanSongs = songs.slice(0, 30).map((s) => {
    const lyrics = stripChordsKeepSectionTags(s.content || '');
    return {
      title: String(s.title || 'Untitled').trim().slice(0, 120) || 'Untitled',
      artist: String(s.artist || '').trim().slice(0, 120),
      content: lyrics || String(s.title || 'Lyrics').trim().slice(0, 120)
    };
  });
  const payload = {
    title: String(title || 'KAOG Worship Lyrics').trim().slice(0, 120),
    subtitle: String(subtitle || 'KAOG 加影神召会 · 纯歌词版').trim().slice(0, 120),
    date: String(date || '').trim().slice(0, 40),
    section: ['Chinese', 'English', 'Malay', 'Tamil', 'Joint'].includes(section) ? section : 'Chinese',
    songs: cleanSongs,
    updatedAt: Date.now()
  };
  await setDoc(doc(db, 'guestSetlists', shareId), payload);
  return payload;
}

export async function fetchGuestSetlistSnapshot(shareId) {
  if (!shareId || typeof shareId !== 'string' || shareId.length > 128) return null;
  const snap = await getDoc(doc(db, 'guestSetlists', shareId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}
