// Firebase Auth (Google Sign-In) + Cloud Firestore + Gmail Approval Integration
// Uses official Firebase Modular Web SDK v11 via gstatic CDN (zero build step, Safari ready).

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
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

export const ADMIN_EMAIL = 'sohminruii@gmail.com';
export const PUBLIC_APP_URL = 'https://kaog-cn-worship.web.app/';

// Use same-origin authDomain on Firebase Hosting for optimal iOS Safari PWA compatibility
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
export const db = getFirestore(firebaseApp);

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

/**
 * Trigger Google Sign-In. Uses popup first (works cleanly across desktop & mobile Safari),
 * with automatic fallback to redirect if popup is blocked (e.g., standalone iOS PWA).
 */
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
      const list = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({
          id: d.id,
          title: data.title || '',
          artist: data.artist || '',
          originalKey: data.originalKey || 'G',
          tempo: data.tempo || '',
          content: data.content || '',
          updatedAt: data.updatedAt || 0,
          updatedBy: data.updatedBy || ''
        });
      });
      onUpdate(list);
    },
    onError
  );
}

export function subscribeSetlist(onUpdate, onError) {
  return onSnapshot(
    doc(db, 'config', 'setlist'),
    (snap) => {
      if (snap.exists() && Array.isArray(snap.data().songIds)) {
        onUpdate(snap.data().songIds);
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
      onUpdate(snap.exists() && snap.data()?.approved === true);
    },
    () => onUpdate(false)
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

export async function saveSongToCloud(song, userEmail) {
  const payload = {
    title: String(song.title || '').trim().slice(0, 120),
    artist: String(song.artist || '').trim().slice(0, 120),
    originalKey: String(song.originalKey || 'G').trim().slice(0, 12),
    tempo: String(song.tempo || '').trim().slice(0, 50),
    content: String(song.content || '').trim().slice(0, 30000),
    updatedAt: Date.now(),
    updatedBy: String(userEmail || 'editor').slice(0, 150)
  };
  await setDoc(doc(db, 'songs', song.id), payload);
}

export async function deleteSongFromCloud(songId) {
  await deleteDoc(doc(db, 'songs', songId));
}

export async function saveSetlistToCloud(songIds, userEmail) {
  const cleanIds = (songIds || []).filter((id) => typeof id === 'string' && id.length > 0).slice(0, 200);
  await setDoc(doc(db, 'config', 'setlist'), {
    songIds: cleanIds,
    updatedAt: Date.now(),
    updatedBy: String(userEmail || 'editor').slice(0, 150)
  });
}

/**
 * Seed initial built-in worship songs to Firestore if cloud library is empty (Admin only).
 */
export async function seedCloudSongsIfEmpty(defaultSongs, defaultSetlistIds, userEmail) {
  const existing = await getDocs(collection(db, 'songs'));
  if (!existing.empty) return false;

  for (const s of defaultSongs) {
    await saveSongToCloud(s, userEmail);
  }
  await saveSetlistToCloud(defaultSetlistIds, userEmail);
  return true;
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

/**
 * Submit (or re-submit after rejection) an edit permission request,
 * and dispatch an automatic approval email to sohminruii@gmail.com.
 */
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

  // Send notification email directly to Admin's Gmail with one-click Approve/Reject links
  const { approveUrl, rejectUrl, panelUrl } = buildApprovalUrls(user.uid);
  let emailSent = false;
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${ADMIN_EMAIL}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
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

export async function fetchEditRequestByUid(uid) {
  const snap = await getDoc(doc(db, 'editRequests', uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function adminApproveEditor(requestDoc) {
  const now = Date.now();
  await setDoc(doc(db, 'approvedEditors', requestDoc.uid), {
    uid: requestDoc.uid,
    email: requestDoc.email,
    displayName: String(requestDoc.displayName || '').slice(0, 120),
    approved: true,
    approvedAt: now,
    approvedBy: ADMIN_EMAIL
  });

  // Update editRequests/{uid} touching ONLY ['status', 'reviewedAt', 'reviewedBy']
  const reqRef = doc(db, 'editRequests', requestDoc.uid);
  const existing = await getDoc(reqRef);
  if (existing.exists()) {
    await updateDoc(reqRef, {
      status: 'approved',
      reviewedAt: now,
      reviewedBy: ADMIN_EMAIL
    });
  }
}

export async function adminRejectRequest(uid) {
  const now = Date.now();
  const reqRef = doc(db, 'editRequests', uid);
  const existing = await getDoc(reqRef);
  if (existing.exists()) {
    await updateDoc(reqRef, {
      status: 'rejected',
      reviewedAt: now,
      reviewedBy: ADMIN_EMAIL
    });
  }
  // Ensure revoked from approvedEditors if previously approved
  try {
    await deleteDoc(doc(db, 'approvedEditors', uid));
  } catch {
    // ignore if not present
  }
}

export async function adminRevokeEditor(uid) {
  await deleteDoc(doc(db, 'approvedEditors', uid));
  const reqRef = doc(db, 'editRequests', uid);
  const existing = await getDoc(reqRef);
  if (existing.exists()) {
    await updateDoc(reqRef, {
      status: 'rejected',
      reviewedAt: Date.now(),
      reviewedBy: ADMIN_EMAIL
    });
  }
}
