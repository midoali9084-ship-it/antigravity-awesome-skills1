import type { StudentRecord } from './types';
import { newStudent } from './progress';

/** طبقة الحفظ. التطبيق لا يعرف أين تُحفظ البيانات: محليًا على الجهاز أو في Firebase. */
export interface Repo {
  mode: 'local' | 'firebase';
  /** الطالب المسجّل حاليًا إن وُجد. */
  restore(): Promise<StudentRecord | null>;
  signIn(a: { name: string; section: string; email?: string; password?: string; create?: boolean }): Promise<StudentRecord>;
  signOut(): Promise<void>;
  save(r: StudentRecord): Promise<void>;
  /** للمعلم فقط (تفرضها قواعد Firestore). */
  list(): Promise<StudentRecord[]>;
  teacherSignIn?(email: string, password: string): Promise<void>;
  teacherReady?(): Promise<boolean>;
}

const KEY = 'math-journey/v1/students', NOW = 'math-journey/v1/current';
const memory = new Map<string, string>();
const read = (k: string) => { try { return localStorage.getItem(k) ?? memory.get(k) ?? null; } catch { return memory.get(k) ?? null; } };
const write = (k: string, v: string | null) => { v === null ? memory.delete(k) : memory.set(k, v); try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* التخزين محجوب: نبقى في الذاكرة */ } };
const all = (): Record<string, StudentRecord> => { try { return JSON.parse(read(KEY) ?? '{}'); } catch { return {}; } };
const norm = (s: string) => s.trim().replace(/\s+/g, ' ');

export const localRepo: Repo = {
  mode: 'local',
  async restore() { return all()[read(NOW) ?? ''] ?? null; },
  async signIn({ name, section }) {
    const id = `${norm(name)}|${norm(section)}`, db = all(), s = db[id] ?? newStudent(id, norm(name), norm(section));
    write(KEY, JSON.stringify({ ...db, [id]: s })); write(NOW, id);
    return s;
  },
  async signOut() { write(NOW, null); },
  async save(r) { write(KEY, JSON.stringify({ ...all(), [r.id]: r })); },
  async list() { return Object.values(all()); },
};

const env = import.meta.env;
export const firebaseConfigured = Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID);
let repo: Promise<Repo> | null = null;
export const getRepo = () => (repo ??= firebaseConfigured ? import('./repo.firebase').then((m) => m.firebaseRepo) : Promise.resolve(localRepo));
