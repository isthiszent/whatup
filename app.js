// WhatUp web app: sign in with Google, set your name and picture, text Zent's iFruit.
// Firebase's web config is meant to be public; the security rules (firestore.rules) protect the data.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import {
  getFirestore, doc, getDoc, setDoc, collection, query, orderBy, limitToLast, onSnapshot,
  writeBatch, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyDMkq47T511SL3uTLy9PSrAiOKcLakovEA',
  authDomain: 'ifruit-whatup.firebaseapp.com',
  projectId: 'ifruit-whatup',
  storageBucket: 'ifruit-whatup.firebasestorage.app',
  messagingSenderId: '22166215399',
  appId: '1:22166215399:web:3b8becefe44854875b6042',
});
const auth = getAuth(app);
const db = getFirestore(app);

const $ = (id) => document.getElementById(id);
let user = null;
let profile = null;
let stopThread = null;
let newPhoto = null; // data URL picked on the profile screen

function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
}

function toast(text) {
  const t = $('toast');
  t.textContent = text;
  t.classList.remove('hidden');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.add('hidden'), 3500);
}

// ------------------------------------------------------------ images

/** Loads a file or URL into a square (crop) or bounded JPEG data URL. */
function shrink(src, size, square, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight, w, h;
      if (square) {
        const s = Math.min(sw, sh);
        sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s;
        w = h = Math.min(size, s);
      } else {
        const k = Math.min(1, size / Math.max(sw, sh));
        w = Math.round(sw * k); h = Math.round(sh * k);
      }
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      try { resolve(c.toDataURL('image/jpeg', quality)); } catch (e) { reject(e); }
    };
    img.onerror = reject;
    img.src = typeof src === 'string' ? src : URL.createObjectURL(src);
  });
}

function setAvatar(imgEl, initialEl, photo, name) {
  imgEl.src = photo || '';
  imgEl.classList.toggle('hidden', !photo);
  initialEl.textContent = photo ? '' : (name || '?').trim().charAt(0).toUpperCase();
}

// ------------------------------------------------------------ sign in

$('google').onclick = async () => {
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider);
    } else if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
      toast('Sign-in failed: ' + e.code);
    }
  }
};

$('signout').onclick = () => signOut(auth);

onAuthStateChanged(auth, async (u) => {
  user = u;
  if (stopThread) { stopThread(); stopThread = null; }
  if (!u) { show('signin'); return; }
  const snap = await getDoc(doc(db, 'users', u.uid)).catch(() => null);
  profile = snap && snap.exists() ? snap.data() : null;
  if (!profile) {
    // first time: start from the Google name and picture
    let photo = null;
    if (u.photoURL) photo = await shrink(u.photoURL.replace(/=s\d+-c$/, '=s256-c'), 256, true).catch(() => null);
    openProfile({ name: (u.displayName || '').slice(0, 30), photo }, false);
  } else {
    openChat();
  }
});

// ------------------------------------------------------------ profile

function openProfile(p, canGoBack) {
  newPhoto = p.photo || null;
  $('name').value = p.name || '';
  setAvatar($('avatar-preview'), $('avatar-initial'), newPhoto, p.name);
  $('profile-back').classList.toggle('hidden', !canGoBack);
  show('profile');
}

$('avatar-file').onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    newPhoto = await shrink(f, 256, true);
    setAvatar($('avatar-preview'), $('avatar-initial'), newPhoto, $('name').value);
  } catch { toast("Couldn't read that picture"); }
  e.target.value = '';
};

$('name').oninput = () => setAvatar($('avatar-preview'), $('avatar-initial'), newPhoto, $('name').value);

$('save-profile').onclick = async () => {
  const name = $('name').value.trim();
  if (!name) { toast('Add your name'); return; }
  const data = { name, updatedAt: serverTimestamp() };
  if (newPhoto) data.photo = newPhoto;
  try {
    await setDoc(doc(db, 'users', user.uid), data);
    profile = { name, photo: newPhoto };
    openChat();
  } catch (e) { toast("Couldn't save: " + (e.code || e.message)); }
};

$('profile-back').onclick = () => openChat();
$('open-profile').onclick = () => openProfile(profile, true);

// ------------------------------------------------------------ chat

function openChat() {
  setAvatar($('me-avatar'), $('me-initial'), profile.photo, profile.name);
  show('chat');
  if (stopThread) return;
  const q = query(collection(db, 'chats', user.uid, 'messages'), orderBy('at'), limitToLast(200));
  stopThread = onSnapshot(q, (snap) => render(snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))),
    (e) => toast('Connection problem: ' + e.code));
}

function render(msgs) {
  const t = $('thread');
  const atBottom = t.scrollHeight - t.scrollTop - t.clientHeight < 80;
  t.innerHTML = '';
  if (!msgs.length) {
    const hello = document.createElement('div');
    hello.className = 'chip';
    hello.textContent = 'Say something to Zent\'s iFruit';
    t.appendChild(hello);
  }
  for (const m of msgs) {
    const b = document.createElement('div');
    b.className = 'bubble ' + (m.from === 'them' ? 'out' : 'in');
    if (m.photo) {
      const img = document.createElement('img');
      img.src = m.photo;
      img.className = 'photo';
      b.appendChild(img);
    }
    if (m.text) {
      const p = document.createElement('div');
      p.className = 'text';
      p.textContent = m.text;
      b.appendChild(p);
    }
    t.appendChild(b);
  }
  if (atBottom || msgs.length < 3) t.scrollTop = t.scrollHeight;
}

async function send(text, photo) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'chats', user.uid), {
    lastText: text || '📷 Photo', lastFrom: 'them', updatedAt: serverTimestamp(),
    lastSentAt: serverTimestamp(), unread: true,
  });
  const m = { from: 'them', text: text || '', at: serverTimestamp() };
  if (photo) m.photo = photo;
  batch.set(doc(collection(db, 'chats', user.uid, 'messages')), m);
  try {
    await batch.commit();
    return true;
  } catch (e) {
    toast(e.code === 'permission-denied' ? 'Slow down: one message every 5 seconds' : "Couldn't send: " + e.code);
    return false;
  }
}

$('send').onclick = async () => {
  const text = $('text').value.trim();
  if (!text) return;
  $('send').disabled = true;
  if (await send(text.slice(0, 500), null)) { $('text').value = ''; grow(); }
  $('send').disabled = false;
};

$('text').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); $('send').click(); }
});

function grow() {
  const t = $('text');
  t.style.height = 'auto';
  t.style.height = Math.min(t.scrollHeight, 120) + 'px';
}
$('text').addEventListener('input', grow);

$('photo-file').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const photo = await shrink(f, 640, false, 0.72);
    await send('', photo);
  } catch { toast("Couldn't send that photo"); }
};

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
