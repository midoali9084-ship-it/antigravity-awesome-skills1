import { create } from 'zustand';
import type { Answer, Lesson, Line, StudentRecord } from './types';
import { LESSONS, itemOf, sectionOf, stageOf } from './lessons';
import { addAnswer, currentStage, finishStage, isOpen, type Result, type Reward } from './progress';
import { getRepo, type Repo } from './repo';
import { plain } from './rich';
import { setMuted, sfx, speak, stopVoice } from './audio';
import core from './lines.json';

/** مواضع الكتاب: 0 مغلق، 1 الفهرس، 2 صفحتا الدرس، 3 خريطة المغامرة */
export type Spread = 0 | 1 | 2 | 3;
export type Quality = 'high' | 'low';
export interface Insets { top: number; right: number; bottom: number; left: number }

interface App {
  ready: boolean; repo: Repo | null; student: StudentRecord | null; saveError: boolean;
  lesson: Lesson; spread: Spread; page: 'right' | 'left' | null; stageId: string | null; run: number; section: number;
  bubble: (Line & { path: string | null }) | null; reward: (Reward & { stageId: string; result: Result }) | null;
  toast: string | null; certificate: boolean; badges: boolean; muted: boolean; quality: Quality; insets: Insets;
  boot(): Promise<void>;
  signIn(a: Parameters<Repo['signIn']>[0]): Promise<void>;
  signOut(): Promise<void>;
  go(s: Spread): void; focus(p: 'right' | 'left' | null): void; openLesson(id: string): void;
  enter(stageId: string): void; leave(to?: Spread): void; restart(): void;
  say(key: string): void; tell(text: string, say?: string): void; sayItem(id: string): void; sayConcept(id: string): void; hush(): void;
  answer(a: Omit<Answer, 'at' | 'first' | 'stage'>): void;
  complete(r: Result): void; advance(next: string): void; closeReward(next: boolean): void;
  set(p: Partial<App>): void;
}

const lines = core as Record<string, Line>;
const coarse = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;
const forced = new URLSearchParams(globalThis.location?.search ?? '').get('q');
let timer: ReturnType<typeof setTimeout> | undefined;

/** يعود الطالب إلى آخر درس عمل فيه. */
/** الدروس العامة لها حزمة صوت واحدة لكل درس. */
const packOf = (l: Lesson) => (l.items.length ? null : l.id);
const resume = (s: StudentRecord) => { const at = (id: string) => Math.max(0, ...Object.values(s.lessons[id].stages).map((x) => x.at)), id = Object.keys(s.lessons).filter((k) => LESSONS[k]).sort((a, b) => at(b) - at(a))[0]; return id ? { lesson: LESSONS[id], section: sectionOf(id) } : {}; };

export const useApp = create<App>((set, get) => {
  const store = (student: StudentRecord) => {
    set({ student });
    clearTimeout(timer); timer = setTimeout(flush, 400);
  };
  const flush = () => { const { repo, student } = get(); if (repo && student) repo.save(student).then(() => set({ saveError: false }), () => set({ saveError: true })); };
  globalThis.addEventListener?.('pagehide', flush);
  return {
    ready: false, repo: null, student: null, saveError: false,
    lesson: Object.values(LESSONS)[0], spread: 0, page: null, stageId: null, run: 0, section: 0,
    bubble: null, reward: null, toast: null, certificate: false, badges: false, muted: false,
    quality: forced === 'low' || forced === 'high' ? forced : coarse || (navigator.hardwareConcurrency ?? 8) < 6 ? 'low' : 'high',
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
    set,
    async boot() { const repo = await getRepo(); let student = null; try { student = await repo.restore(); } catch { set({ saveError: true }); } set({ repo, student, ready: true, ...(student ? resume(student) : {}) }); },
    async signIn(a) { const student = await get().repo!.signIn(a); set({ student, ...resume(student) }); get().say('open'); },
    async signOut() { flush(); await get().repo!.signOut(); stopVoice(); set({ student: null, spread: 0, stageId: null, page: null, bubble: null, reward: null, certificate: false }); },
    go(spread) {
      if (spread === get().spread) return;
      sfx('page'); set({ spread, page: null, stageId: null, bubble: null }); stopVoice();
      if (spread === 0) get().say('open'); if (spread === 1) get().say('pickLesson'); if (spread === 2) get().say(get().lesson.id === '17-1' ? 'pageHint' : 'pageHint2');
    },
    focus: (page) => set({ page }),
    openLesson(id) { const l = LESSONS[id]; if (!l) return; set({ lesson: l, section: sectionOf(id), page: null }); if (get().spread === 2) set({ stageId: null }); get().go(2); },
    enter(stageId) {
      const { lesson, student } = get();
      if (!isOpen(lesson, student?.lessons[lesson.id], stageId)) { sfx('wrong'); get().tell(`أكمل مرحلة «${stageOf(lesson, stageOf(lesson, stageId).unlock.after!).title}» أولاً لتفتح هذه المرحلة.`); return; }
      const spread = stageOf(lesson, stageId).kind === 'intro' ? 2 : 3;
      if (get().spread !== spread) sfx('page');
      sfx('pop'); set({ stageId, spread, page: null, reward: null, certificate: false, badges: false, run: get().run + 1 });
      get().say(stageOf(lesson, stageId).data.line);
    },
    leave(to = 3) { stopVoice(); if (to !== get().spread) sfx('page'); set({ stageId: null, spread: to, reward: null, bubble: null, certificate: false }); },
    restart() { set({ run: get().run + 1, reward: null, certificate: false }); sfx('pop'); },
    say(key) {
      const own = get().lesson.lines[key], line = own ?? lines[key]; if (!line) return;
      const path = `${own ? get().lesson.id : 'core'}/${key}`;
      set({ bubble: { ...line, path } }); speak(path, line.say ?? line.text, packOf(get().lesson));
    },
    tell(text, say) { set({ bubble: { text, say, path: null } }); speak(null, say ?? text, packOf(get().lesson)); },
    sayItem(id) { const l = get().lesson, i = itemOf(l, id); speak(`${l.id}/item_${id}`, i.say ?? i.name); },
    sayConcept(id) { const l = get().lesson, c = l.concepts.find((x) => x.id === id)!; const path = `${l.id}/concept_${id}`; set({ bubble: { text: plain(`${c.term}: ${c.text}${c.note ? ` ${c.note}` : ''}`), path } }); speak(path, c.say ?? c.text, packOf(l)); },
    hush() { stopVoice(); set({ bubble: null }); },
    answer(a) {
      const { student, lesson, stageId } = get(); if (!student || !stageId) return;
      store(addAnswer(student, lesson.id, { ...a, stage: stageId }).student);
    },
    complete(result) {
      const { student, lesson, stageId } = get(); if (!student || !stageId || get().reward) return;
      const { student: s, reward } = finishStage(student, lesson, stageId, result);
      store(s); sfx('win'); set({ reward: { ...reward, stageId, result } }); get().say('stageDone');
    },
    /** ينهي مرحلة تمهيدية دون نافذة نتيجة، وينتقل مباشرة. */
    advance(next) {
      const { student, lesson, stageId } = get(); if (!student || !stageId) return;
      const { student: s, reward } = finishStage(student, lesson, stageId, { stars: 3, mistakes: 0, seconds: 0, score: 100 });
      store(s); sfx('star'); const b = lesson.badges.find((x) => x.id === reward.badges[0]);
      if (b) set({ toast: `شارة جديدة: ${b.title}` });
      get().enter(next);
    },
    closeReward(next) {
      const { reward, lesson, student } = get(); if (!reward) return;
      const st = stageOf(lesson, reward.stageId); set({ reward: null });
      if (st.kind === 'quiz') {
        if (reward.result.score >= st.data.certificatePercent) { set({ certificate: true }); get().say('certificate'); return; }
        get().leave(3); return;
      }
      if (!next) return get().leave(3);
      const after = lesson.stages[lesson.stages.indexOf(st) + 1] ?? currentStage(lesson, student!.lessons[lesson.id]);
      get().enter(after.id);
    },
  };
});
useApp.subscribe((s, p) => { if (s.muted !== p.muted) setMuted(s.muted); });
export const useProgress = () => useApp((s) => s.student?.lessons[s.lesson.id]);
