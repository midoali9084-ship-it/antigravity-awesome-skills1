/** مخطط بيانات الدرس. كل درس = ملف ‎<id>.lesson.json‎ واحد يطابق هذه الأنواع، بلا أي تعديل على المحرك. */
export type Unit = 'g' | 'kg' | 'ml' | 'l';
export type Quantity = 'mass' | 'capacity';
export type Skill = string;

export interface Line { text: string; say?: string }
export interface Concept extends Line { id: string; term: string; note?: string }
export interface Item { id: string; num: number; name: string; say?: string; model: string; kind: Quantity; value: number; unit: Unit; tool: string; liquid?: string }
export interface Tool { id: string; letter: string; type: 'scale' | 'beaker'; unit: Unit; max: number; label: number; minor: number; reading: number }

// ---------- المهام العامة: لوحة ثلاثية الأبعاد + طريقة إجابة. تُبنى منها مراحل كل الدروس ----------
/** النصوص تقبل الترميز الرياضي الموصوف في rich.ts. الرمز ؟0 داخل خلية أو بطاقة = يظهر جواب الحقل رقم 0 بعد حلّه. */
export type Color = 'red' | 'blue' | 'green' | 'yellow' | 'orange' | 'purple' | 'pink' | 'cyan' | 'brown' | 'white' | 'gray';
export type SolidName = 'cube' | 'cuboid' | 'tetra' | 'octa' | 'dodeca' | 'icosa' | `prism${number}` | `pyramid${number}`;
export type Prop = 'mushroom' | 'leek' | 'garlic' | 'egg' | 'can' | 'butter' | 'coin' | 'marble' | 'flour' | 'milk' | 'purse' | 'book' | 'phone' | 'dice' | 'gallon' | 'watch' | 'runner' | 'fish';
export type Pt = [number, number];
export interface PlanShape { pts: Pt[]; color: Color; label?: string; dims?: { i: number; text: string }[]; corners?: (string | null)[]; round?: number }
export interface LineRow { label?: string; min: number; max: number; step: number; every?: number; names?: string[] }
export type Board =
  | { type: 'items'; items: { model?: string; prop?: Prop; color?: Color; label: string; n?: number }[] }
  | { type: 'cards'; cards: string[]; per?: number }
  | { type: 'table'; head?: string[]; rows: string[][]; title?: string }
  | { type: 'clock'; clocks: { label?: string; h: number; m: number }[] }
  | { type: 'map'; cities: string[]; /** جزء من الخريطة: طول وعرض الركنين */ view?: [number, number, number, number]; /** خط يصل المدن بترتيبها */ route?: boolean; /** بلا فروق توقيت عند اللمس */ plain?: boolean }
  | { type: 'lines'; rows: LineRow[]; marks?: { v: number; label: string }[]; at?: number; unit?: string }
  | { type: 'graph'; x: LineRow; y: LineRow; series: { pts: Pt[]; color: Color; label?: string }[] }
  | { type: 'bars'; y: LineRow; bars: { label: string; v: number; color?: Color }[]; title?: string }
  | { type: 'pie'; pies: { title?: string; from?: number; parts: { v: number; label?: string; color: Color }[] }[] }
  | { type: 'frac'; shape: 'bar' | 'circle'; items: { n: number; d: number; label?: string; color?: Color }[] }
  | { type: 'grid'; cols: number; rows: number; cells?: string[]; polys?: { pts: Pt[]; color: Color; label?: string }[]; axes?: Pt; points?: { x: number; y: number; label?: string }[]; mirror?: 'x' | 'y' | number; unit?: string }
  | { type: 'plan'; shapes: PlanShape[]; unit?: string }
  | { type: 'bags'; bags: { label: string; beads: Partial<Record<Color, number>> }[] }
  | { type: 'spinner'; spinners: { label?: string; parts: string[] }[] }
  | { type: 'balance'; right: string; left: string; heavy?: 'right' | 'left' | 'none' }
  | { type: 'jars'; jars: { label: string; max: number; parts: { v: number; color: Color; label?: string }[] }[] }
  | { type: 'pour'; caps: number[]; start: number[]; unit: string }
  /** منقلة بذراع متحرك. piece: قطعة زاويتها هذه الدرجات توضع على المنقلة لقياسها. */
  | { type: 'protractor'; piece?: number; label?: string }
  | { type: 'solid'; solids: { shape: SolidName; label?: string; color?: Color }[] };

/** حقل: عدد، أو وقت [ساعة، دقيقة]، أو كسر [بسط، مقام]، أو عدد كسري [صحيح، بسط، مقام]. */
export type Field = { label?: string; suffix?: string } & (
  | { kind?: 'num'; answer: number; tol?: number }
  | { kind: 'time'; answer: [number, number] }
  | { kind: 'frac'; answer: [number, number]; exact?: boolean }
  | { kind: 'mixed'; answer: [number, number, number]; exact?: boolean });
export interface Slot { text?: string; accept: string[]; many?: boolean; at?: Pt; color?: Color }
export type TaskInput =
  | { type: 'num'; fields: Field[] }
  | { type: 'pick'; options: string[]; answer: number | number[] }
  | { type: 'place'; cards: string[]; slots: Slot[]; decoys?: boolean; lines?: { slots: number[]; sum: number | number[]; /** أوزان المنازل */ w?: number[]; /** مسار الخط المرسوم */ path?: Pt[] }[]; fixed?: { text: string; at: Pt }[]; /** ترتيبات كاملة أخرى صحيحة */ any?: string[][]; /** خانات لا تقبل بطاقة */ ban?: { card: string; slots: number[] }; expr?: number; tiny?: boolean }
  | { type: 'shade'; counts: Partial<Record<Color, number>>; /** أبعاد المستطيل الذي يقع فيه كل لون (بأي اتجاه) */ box?: [number, number]; /** حل نموذجي حين لا يكفي العدد */ sample?: Record<string, Color> }
  | { type: 'points'; answer: Pt[]; any?: Pt[][] }
  | { type: 'dial'; answer: number; tol: number; step: number; start: number; suffix?: string }
  | { type: 'bars'; answer: number[]; step: number; tol?: number }
  | { type: 'pour'; goal: number[]; /** تُقبل الكميات في أي أوعية */ free?: boolean }
  | { type: 'paint'; colors: number }
  | { type: 'open'; button?: string };
export interface Task { id: string; prompt: string; skill: Skill; board?: Board; input: TaskInput; hints?: string[]; explain?: string }
export type Theme = 'road' | 'lab' | 'souq' | 'gates' | 'podium' | 'sea' | 'night' | 'garden';
export interface ActivityData { line: string; theme: Theme; tasks: Task[]; hints: string[]; timerSec?: number }

export type PageBlock =
  | { type: 'strand' }
  | { type: 'story'; title: string; stage: string; board?: Board; text: string }
  | { type: 'stage'; stage: string }
  | { type: 'explore'; title: string; stage: string; model: string; text: string[] }
  | { type: 'vocab'; title: string }
  | { type: 'text'; text: string }
  | { type: 'items'; ids: string[]; rows: number }
  | { type: 'tools'; stage: string };

export interface IntroData { line: string; model?: string; board?: Board; text?: string; theme?: Theme; button: string; next: string }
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
  | QBase & { type: 'problem'; model: string; answer: number; suffix: string }
  | QBase & { type: 'task'; task: Task };
export interface QuizData { line: string; theme?: Theme; passPercent: number; certificatePercent: number; questions: Question[] }

/** إعدادات المرحلة: الصعوبة والمكافأة والمدة وشرط الفتح. */
interface StageBase { id: string; title: string; short: string; xp: number; difficulty: 1 | 2 | 3; minutes: number; unlock: { after?: string; minStars?: number } }
export type Stage =
  | StageBase & { kind: 'intro'; data: IntroData }
  | StageBase & { kind: 'wordProblem'; data: WordProblemData }
  | StageBase & { kind: 'lab'; data: LabData }
  | StageBase & { kind: 'match'; data: MatchData }
  | StageBase & { kind: 'convert'; data: ConvertData }
  | StageBase & { kind: 'activity'; data: ActivityData }
  | StageBase & { kind: 'quiz'; data: QuizData };
export type StageOf<K extends Stage['kind']> = Extract<Stage, { kind: K }>;

export interface Badge { id: string; title: string; text: string; icon: string; when: { stage?: string; stars?: number; quiz?: number } }

export interface Lesson {
  id: string; code: string; title: string; strand: string; footer: string; pages: [number, number | null];
  objectives: string[]; concepts: Concept[]; items: Item[]; tools: Tool[];
  bookPages: { right: PageBlock[]; left: PageBlock[] };
  lines: Record<string, Line>; stages: Stage[]; skills: Record<Skill, string>; badges: Badge[];
}

// ---------- سجل الطالب ----------
export interface StageRecord { stars: number; attempts: number; mistakes: number; seconds: number; score: number; at: number }
export interface Answer { q: string; stage: string; skill: Skill; label: string; given: string; ok: boolean; first: boolean; at: number }
export interface LessonProgress { stages: Record<string, StageRecord>; answers: Answer[]; quizBest: number; quizTries: number }
export interface StudentRecord { id: string; name: string; section: string; xp: number; badges: string[]; lessons: Record<string, LessonProgress>; updatedAt: number }
