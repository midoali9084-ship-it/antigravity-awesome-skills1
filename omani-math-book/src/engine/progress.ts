import type { Answer, Lesson, LessonProgress, StageRecord, StudentRecord } from './types';

export const emptyLesson = (): LessonProgress => ({ stages: {}, answers: [], quizBest: 0, quizTries: 0 });
export const newStudent = (id: string, name: string, section: string): StudentRecord => ({ id, name, section, xp: 0, badges: [], lessons: {}, updatedAt: Date.now() });

export const LEVEL_XP = 150;
export const levelOf = (xp: number) => ({ level: Math.floor(xp / LEVEL_XP) + 1, into: xp % LEVEL_XP });

export function isOpen(l: Lesson, p: LessonProgress | undefined, id: string): boolean {
  const u = l.stages.find((s) => s.id === id)?.unlock;
  if (!u) return false;
  return !u.after || (p?.stages[u.after]?.stars ?? 0) >= (u.minStars ?? 1);
}
export const currentStage = (l: Lesson, p?: LessonProgress) => l.stages.find((s) => !p?.stages[s.id]?.stars && isOpen(l, p, s.id)) ?? l.stages[l.stages.length - 1];

export interface Result { stars: number; mistakes: number; seconds: number; score: number }
export interface Reward { xp: number; stars: number; badges: string[]; levelUp: boolean; best: boolean }

/** نقاط الإجابة الواحدة: تُمنح للإجابة الصحيحة من أول محاولة، ومرة واحدة فقط لكل سؤال. */
export const ANSWER_XP = 5;

/** يسجّل إنهاء مرحلة. إعادة اللعب تمنح فرق النجوم فقط، فلا يمكن جمع النقاط بالتكرار. */
export function finishStage(s: StudentRecord, l: Lesson, stageId: string, r: Result): { student: StudentRecord; reward: Reward } {
  const lp = s.lessons[l.id] ?? emptyLesson(), old = lp.stages[stageId], stage = l.stages.find((x) => x.id === stageId)!;
  const share = (n: number) => Math.round((stage.xp * n) / 3);
  const xp = Math.max(0, share(r.stars) - share(old?.stars ?? 0));
  const rec: StageRecord = { stars: Math.max(r.stars, old?.stars ?? 0), score: Math.max(r.score, old?.score ?? 0), attempts: (old?.attempts ?? 0) + 1, mistakes: (old?.mistakes ?? 0) + r.mistakes, seconds: (old?.seconds ?? 0) + Math.round(r.seconds), at: Date.now() };
  const isQuiz = stage.kind === 'quiz';
  const next: LessonProgress = { ...lp, stages: { ...lp.stages, [stageId]: rec }, quizBest: isQuiz ? Math.max(lp.quizBest, r.score) : lp.quizBest, quizTries: lp.quizTries + (isQuiz ? 1 : 0) };
  const won = l.badges.filter((b) => {
    if (s.badges.includes(`${l.id}/${b.id}`)) return false;
    if (b.when.quiz !== undefined) return next.quizBest >= b.when.quiz;
    return (next.stages[b.when.stage!]?.stars ?? 0) >= (b.when.stars ?? 1);
  }).map((b) => b.id);
  const student: StudentRecord = { ...s, xp: s.xp + xp, badges: [...s.badges, ...won.map((b) => `${l.id}/${b}`)], lessons: { ...s.lessons, [l.id]: next }, updatedAt: Date.now() };
  return { student, reward: { xp, stars: r.stars, badges: won, levelUp: levelOf(student.xp).level > levelOf(s.xp).level, best: r.stars > (old?.stars ?? 0) } };
}

const KEEP = 400;
export function addAnswer(s: StudentRecord, lessonId: string, a: Omit<Answer, 'at' | 'first'>): { student: StudentRecord; xp: number } {
  const lp = s.lessons[lessonId] ?? emptyLesson();
  const first = !lp.answers.some((x) => x.q === a.q);
  const xp = first && a.ok ? ANSWER_XP : 0;
  return { xp, student: { ...s, xp: s.xp + xp, lessons: { ...s.lessons, [lessonId]: { ...lp, answers: [...lp.answers, { ...a, first, at: Date.now() }].slice(-KEEP) } }, updatedAt: Date.now() } };
}

/** نسبة الإتقان = ٧٠٪ أفضل درجة في الاختبار + ٣٠٪ نسبة النجوم في المراحل. */
export function mastery(l: Lesson, p?: LessonProgress): number {
  if (!p) return 0;
  const stars = l.stages.reduce((n, s) => n + (p.stages[s.id]?.stars ?? 0), 0) / (l.stages.length * 3);
  return Math.round(p.quizBest * 0.7 + stars * 30);
}
export const completion = (l: Lesson, p?: LessonProgress) => Math.round((100 * l.stages.filter((s) => p?.stages[s.id]?.stars).length) / l.stages.length);

export function skillStats(l: Lesson, p?: LessonProgress) {
  return Object.entries(l.skills).map(([id, title]) => {
    const a = (p?.answers ?? []).filter((x) => x.skill === id);
    return { id, title, total: a.length, ok: a.filter((x) => x.ok).length, percent: a.length ? Math.round((100 * a.filter((x) => x.ok).length) / a.length) : null };
  });
}
/** الأسئلة التي أخفق فيها الطالب، مع عدد الأخطاء وآخر إجابة خاطئة وهل صحّحها لاحقًا. */
export function missed(p?: LessonProgress) {
  const m = new Map<string, { q: string; label: string; stage: string; wrong: number; last: string; fixed: boolean }>();
  for (const a of p?.answers ?? []) {
    const e = m.get(a.q);
    if (!a.ok) m.set(a.q, { q: a.q, label: a.label, stage: a.stage, wrong: (e?.wrong ?? 0) + 1, last: a.given, fixed: false });
    else if (e) e.fixed = true;
  }
  return [...m.values()].sort((a, b) => b.wrong - a.wrong);
}
