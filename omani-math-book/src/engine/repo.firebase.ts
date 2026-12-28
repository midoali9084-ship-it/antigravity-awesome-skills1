import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, updateProfile, type User } from 'firebase/auth';
import { collection, connectFirestoreEmulator, doc, getDoc, getDocs, initializeFirestore, persistentLocalCache, setDoc } from 'firebase/firestore';
import type { Repo } from './repo';
import type { StudentRecord } from './types';
import { newStudent } from './progress';

const e = import.meta.env;
const app = initializeApp({ apiKey: e.VITE_FIREBASE_API_KEY, authDomain: e.VITE_FIREBASE_AUTH_DOMAIN, projectId: e.VITE_FIREBASE_PROJECT_ID, appId: e.VITE_FIREBASE_APP_ID });
const auth = getAuth(app);
// ذاكرة محلية دائمة: يستمر اللعب والحفظ عند انقطاع الشبكة ثم تتم المزامنة
const db = initializeFirestore(app, { localCache: persistentLocalCache() });
if (e.VITE_FIREBASE_EMULATOR) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8080); }

const user = () => new Promise<User | null>((ok) => { const off = onAuthStateChanged(auth, (u) => { off(); ok(u); }); });
const ref = (uid: string) => doc(db, 'students', uid);
const load = async (uid: string) => { const d = await getDoc(ref(uid)); return d.exists() ? (d.data() as StudentRecord) : null; };

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة.', 'auth/wrong-password': 'البريد أو كلمة المرور غير صحيحة.', 'auth/user-not-found': 'البريد أو كلمة المرور غير صحيحة.', 'auth/email-already-in-use': 'هذا البريد مسجّل. اختر «لدي حساب».',
  'auth/weak-password': 'كلمة المرور قصيرة: ٦ أحرف على الأقل.', 'auth/invalid-email': 'صيغة البريد غير صحيحة.', 'auth/network-request-failed': 'لا يوجد اتصال بالإنترنت.',
};
const nice = async <T,>(p: Promise<T>) => { try { return await p; } catch (x) { throw new Error(MESSAGES[(x as { code?: string }).code ?? ''] ?? 'تعذّر تسجيل الدخول. حاول مرة أخرى.'); } };

export const firebaseRepo: Repo = {
  mode: 'firebase',
  async restore() { const u = await user(); return u ? load(u.uid) : null; },
  async signIn({ name, section, email = '', password = '', create }) {
    if (create) {
      const { user: u } = await nice(createUserWithEmailAndPassword(auth, email, password));
      await updateProfile(u, { displayName: name });
      const s = newStudent(u.uid, name, section); await setDoc(ref(u.uid), s); return s;
    }
    const { user: u } = await nice(signInWithEmailAndPassword(auth, email, password));
    const s = await load(u.uid);
    if (s) return s;
    const n = newStudent(u.uid, name || u.displayName || email.split('@')[0], section); await setDoc(ref(u.uid), n); return n;
  },
  signOut: () => signOut(auth),
  save: (r) => setDoc(ref(r.id), r),
  async list() { return (await getDocs(collection(db, 'students'))).docs.map((d) => d.data() as StudentRecord); },
  async teacherSignIn(email, password) {
    await nice(signInWithEmailAndPassword(auth, email, password));
    if (!(await this.teacherReady!())) { await signOut(auth); throw new Error('هذا الحساب ليس حساب معلم.'); }
  },
  async teacherReady() { const u = await user(); if (!u) return false; try { return (await getDoc(doc(db, 'teachers', u.uid))).exists(); } catch { return false; } },
};
