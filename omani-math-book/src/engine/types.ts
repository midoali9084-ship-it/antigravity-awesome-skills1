/** مخطط بيانات الدرس. كل درس = ملف ‎<id>.lesson.json‎ واحد يطابق هذه الأنواع، بلا أي تعديل على المحرك. */
export type Unit = 'g' | 'kg' | 'ml' | 'l';
export type Quantity = 'mass' | 'capacity';
export type Skill = string;

export interface Line { text: string; say?: string }
export interface Concept extends Line { id: string; term: string; note?: string }
export interface Item { id: string; num: number; name: string; say?: string; model: string; kind: Quantity; value: number; unit: Unit; tool: string; liquid?: string }
export interface Tool { id: string; letter: string; type: 'scale' | 'beaker'; unit: Unit; max: number; label: number; minor: number; reading: number }

export type PageBlock =
  | { type: 'strand' }
  | { type: 'explore'; title: string; stage: string; model: string; text: string[] }
  | { type: 'vocab'; title: string }
  | { type: 'text'; text: string }
  | { type: 'items'; ids: string[]; rows: number }
  | { type: 'tools'; stage: string };

export interface IntroData { line: string; model: string; button: string; next: string }
export interface ProblemStep { id: string; prompt: string; answer: number; suffix: string; hints: string[]; traps?: { value: number; hint: string }[] }
export interface WordProblemData { line: string; model: string; hotspot: string; skill: Skill; tapPrompt: string; facts: { label: string; value: number; unit: Unit }[]; question: string; steps: ProblemStep[]; success: string }
export interface LabData { line: string; skill: Skill; minEach: number; twoStarsAt: number }
export interface MatchData { line: string; skill: Skill; timerSec: number; pointsFirst: number; pointsRetry: number; rounds: string[][] }
export interface Gate { id: Quantity; title: string; big: Unit; small: Unit; factor: number; line: string; color: string }
export interface ConvertData { line: string; skill: Skill; gates: Gate[]; challenges: { gate: Quantity; text: string; value: number; from: Unit; to: Unit }[] }

interface QBase { id: string; skill: Skill; prompt: string; explain: string }
export type Question =
  | QBase & { type: 'mcq'; options: string[]; answer: number }
  | QBase & { type: 'classify'; items: string[] }
  | QBase & { type: 'imageMatch'; items: string[] }
  | QBase & { type: 'reading'; tool: string }
  | QBase & { type: 'tool'; item: string; tools: string[] }
  | QBase & { type: 'problem'; model: string; answer: number; suffix: string };
export interface QuizData { line: string; passPercent: number; certificatePercent: number; questions: Question[] }

/** إعدادات المرحلة: الصعوبة والمكافأة والمدة وشرط الفتح. */
interface StageBase { id: string; title: string; short: string; xp: number; difficulty: 1 | 2 | 3; minutes: number; unlock: { after?: string; minStars?: number } }
export type Stage =
  | StageBase & { kind: 'intro'; data: IntroData }
  | StageBase & { kind: 'wordProblem'; data: WordProblemData }
  | StageBase & { kind: 'lab'; data: LabData }
  | StageBase & { kind: 'match'; data: MatchData }
  | StageBase & { kind: 'convert'; data: ConvertData }
  | StageBase & { kind: 'quiz'; data: QuizData };
export type StageOf<K extends Stage['kind']> = Extract<Stage, { kind: K }>;

export interface Badge { id: string; title: string; text: string; icon: string; when: { stage?: string; stars?: number; quiz?: number } }

export interface Lesson {
  id: string; code: string; title: string; strand: string; footer: string; pages: [number, number];
  objectives: string[]; concepts: Concept[]; items: Item[]; tools: Tool[];
  bookPages: { right: PageBlock[]; left: PageBlock[] };
  lines: Record<string, Line>; stages: Stage[]; skills: Record<Skill, string>; badges: Badge[];
}

// ---------- سجل الطالب ----------
export interface StageRecord { stars: number; attempts: number; mistakes: number; seconds: number; score: number; at: number }
export interface Answer { q: string; stage: string; skill: Skill; label: string; given: string; ok: boolean; first: boolean; at: number }
export interface LessonProgress { stages: Record<string, StageRecord>; answers: Answer[]; quizBest: number; quizTries: number }
export interface StudentRecord { id: string; name: string; section: string; xp: number; badges: string[]; lessons: Record<string, LessonProgress>; updatedAt: number }
