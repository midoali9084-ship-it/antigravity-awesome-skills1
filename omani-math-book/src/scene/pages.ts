import type { Board, Lesson, PageBlock } from '../engine/types';
import { CONTENTS, itemOf } from '../engine/lessons';
import { ar } from '../engine/numbers';
import { BOOK, UI, box, canvas, code, drawTool, para, rich, richHeight, type Ctx } from './draw';
import { sketch, sketchPlace } from './sketch';
import { thumb } from './thumbs';

/** منطقة قابلة للمس داخل الصفحة، بإحداثيات نسبية (٠–١) من أعلى اليسار. */
export interface Hot { x: number; y: number; w: number; h: number; type: 'item' | 'stage' | 'lesson' | 'concept' | 'tool' | 'soon' | 'map' | 'section'; id: string }
export interface Painted { canvas: HTMLCanvasElement; hot: Hot[] }
export const PW = 1200, PH = 1600;

function sheet(scale: number, paint: (g: Ctx, hot: Hot[]) => void, tone = '#fffdf7'): Painted {
  const [c, g] = canvas(PW * scale, PH * scale), hot: Hot[] = []; g.scale(scale, scale);
  g.fillStyle = tone; g.fillRect(0, 0, PW, PH); paint(g, hot);
  // ألياف خفيفة ليبدو الورق ورقًا
  g.globalAlpha = 0.035; for (let i = 0; i < 1500; i++) { g.fillStyle = i % 2 ? '#7a5c2e' : '#fff'; g.fillRect(Math.random() * PW, Math.random() * PH, 2 + Math.random() * 9, 1.4); } g.globalAlpha = 1;
  return { canvas: c, hot };
}
const add = (hot: Hot[], type: Hot['type'], id: string, x: number, y: number, w: number, h: number) => hot.push({ type, id, x: x / PW, y: y / PH, w: w / PW, h: h / PH });
/** ظل خفيف عند كعب الكتاب. */
function gutter(g: Ctx, side: 'right' | 'left') { const x = side === 'right' ? 0 : PW, d = side === 'right' ? 150 : -150, l = g.createLinearGradient(x, 0, x + d, 0); l.addColorStop(0, 'rgba(60,40,20,.2)'); l.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = l; g.fillRect(0, 0, PW, PH); }
function footer(g: Ctx, n: number | null, text: string, side: 'right' | 'left', c = STRAND['القياس']) {
  g.fillStyle = c.dark; g.beginPath(); g.moveTo(0, PH); g.lineTo(0, PH - 62); g.bezierCurveTo(PW * 0.35, PH - 104, PW * 0.65, PH - 30, PW, PH - 74); g.lineTo(PW, PH); g.fill();
  if (n === null) return; const x = side === 'right' ? PW - 90 : 90; g.fillStyle = '#005bac'; g.beginPath(); g.arc(x, PH - 72, 50, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.stroke();
  g.fillStyle = '#fff'; g.font = `800 48px ${UI}`; g.textAlign = 'center'; g.fillText(ar(n), x, PH - 55);
  g.fillStyle = '#41556a'; g.font = `400 25px ${UI}`; g.textAlign = side === 'right' ? 'right' : 'left'; g.fillText(text, side === 'right' ? PW - 165 : 165, PH - 98);
}
const pic = (g: Ctx, name: string, x: number, y: number, s: number) => { const t = thumb(name); if (t) g.drawImage(t, x, y, s, s); };

export function coverPage(scale: number) {
  return sheet(scale, (g) => {
    const l = g.createLinearGradient(0, 0, PW, PH); l.addColorStop(0, '#6d8dd0'); l.addColorStop(1, '#3f5fa6'); g.fillStyle = l; g.fillRect(0, 0, PW, PH);
    g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 3; for (let i = 0; i < 24; i++) { g.beginPath(); g.moveTo(-100, i * 85); g.lineTo(PW + 100, i * 85 - 420); g.stroke(); g.beginPath(); g.moveTo(i * 85 - 200, 0); g.lineTo(i * 85 + 200, PH); g.stroke(); }
    // أرقام وأشكال ملوّنة
    const marks: [string, number, number, number, string][] = [['٣', 170, 330, 150, '#ffd45c'], ['٪', 1010, 700, 130, '#8dc63f'], ['٧', 180, 900, 170, '#ff8fb0'], ['÷', 1020, 1130, 150, '#ffd45c'], ['×', 250, 1190, 130, '#9fe0f0']];
    g.textAlign = 'center'; for (const [t, x, y, s, c] of marks) { g.fillStyle = c; g.globalAlpha = 0.85; g.font = `800 ${s}px ${UI}`; g.fillText(t, x, y); } g.globalAlpha = 1;
    // شعار تعليمي مبتكر من البيئة العُمانية: جبل وشمس وموج ونخلة (ليس شعارًا رسميًا)
    emblem(g, PW / 2, 790, 300);
    box(g, 120, 130, PW - 240, 300, 46, '#fff'); g.fillStyle = '#2f4f96'; g.font = `800 176px ${UI}`; g.fillText('الرياضيات', PW / 2, 330);
    box(g, 290, 1230, PW - 580, 150, 40, '#ffd45c'); g.fillStyle = '#2b3f77'; g.font = `800 88px ${UI}`; g.fillText('الصف السادس', PW / 2, 1336);
    g.fillStyle = '#fff'; g.font = `700 50px ${UI}`; g.fillText('كتاب الطالب – الفصل الدراسي الثاني', PW / 2, 1470);
    g.fillStyle = 'rgba(20,30,70,.28)'; g.fillRect(PW - 34, 0, 34, PH);
  });
}
function emblem(g: Ctx, x: number, y: number, r: number) {
  g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, r + 22, 0, 7); g.fillStyle = '#ffd45c'; g.fill(); g.beginPath(); g.arc(0, 0, r, 0, 7); g.clip();
  g.fillStyle = '#bfe6f5'; g.fillRect(-r, -r, 2 * r, 2 * r); g.fillStyle = '#ffb02e'; g.beginPath(); g.arc(r * 0.38, -r * 0.42, r * 0.2, 0, 7); g.fill();
  const poly = (c: string, p: number[][]) => { g.fillStyle = c; g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a * r, b * r) : g.moveTo(a * r, b * r))); g.fill(); };
  poly('#b98a63', [[-1, 0.3], [-0.72, -0.18], [-0.45, 0.05], [-0.1, -0.45], [0.3, 0.02], [0.55, -0.2], [1, 0.3]]); poly('#9a6b48', [[-1, 0.4], [-0.5, 0], [-0.1, 0.3], [0.3, -0.05], [1, 0.4]]);
  g.fillStyle = '#e9cf9a'; g.fillRect(-r, r * 0.28, 2 * r, r * 0.3);
  for (let k = 0; k < 3; k++) { g.fillStyle = ['#2f9bc4', '#1f7fae', '#14648f'][k]; g.beginPath(); g.moveTo(-r, r); for (let i = 0; i <= 40; i++) g.lineTo(-r + (i / 40) * 2 * r, r * (0.55 + k * 0.15) + Math.sin(i * 0.8 + k * 2) * r * 0.035); g.lineTo(r, r); g.fill(); }
  g.strokeStyle = '#7a5230'; g.lineWidth = r * 0.07; g.beginPath(); g.moveTo(-r * 0.5, r * 0.45); g.quadraticCurveTo(-r * 0.42, 0, -r * 0.48, -r * 0.28); g.stroke();
  g.strokeStyle = '#3f8f3a'; g.lineWidth = r * 0.06; g.lineCap = 'round'; for (const a of [-2.9, -2.35, -1.57, -0.8, -0.25, 0.35, 2.8]) { g.beginPath(); g.moveTo(-r * 0.48, -r * 0.28); g.quadraticCurveTo(-r * 0.48 + Math.cos(a) * r * 0.26, -r * 0.34 + Math.sin(a) * r * 0.22, -r * 0.48 + Math.cos(a) * r * 0.44, -r * 0.2 + Math.sin(a) * r * 0.24); g.stroke(); }
  g.restore();
}

export function insidePage(scale: number, lesson: Lesson, student: string) {
  return sheet(scale, (g) => {
    g.fillStyle = '#eaf2fb'; g.fillRect(0, 0, PW, PH); gutter(g, 'right');
    g.fillStyle = '#005bac'; g.textAlign = 'center'; g.font = `800 72px ${UI}`; g.fillText('هذا الكتاب للبطل', PW / 2, 230);
    box(g, 200, 280, PW - 400, 140, 30, '#fff', '#ffd45c', 8); g.fillStyle = '#c81f5a'; g.font = `800 66px ${UI}`; g.fillText(student || '................', PW / 2, 374, PW - 460);
    box(g, 110, 520, PW - 220, 860, 40, '#fff', '#8dc63f', 7); g.fillStyle = '#5f9e1f'; g.font = `800 60px ${UI}`; g.fillText('ماذا سأتعلم؟', PW / 2, 630);
    let y = 740; lesson.objectives.forEach((o, i) => { g.fillStyle = ['#c81f5a', '#005bac', '#f28c28', '#2f8fa3', '#7a4fa0', '#5f9e1f'][i % 6]; g.beginPath(); g.arc(PW - 200, y - 16, 34, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 40px ${UI}`; g.fillText(ar(i + 1), PW - 200, y - 2); g.fillStyle = '#22303c'; g.font = `400 47px ${UI}`; g.textAlign = 'right'; g.fillText(o, PW - 262, y, PW - 420); y += 106; });
  });
}

/** لون كل محور كما في الكتاب: القياس، معالجة البيانات، العدد، الهندسة. */
export const STRAND: Record<string, { main: string; dark: string; soft: string }> = {
  'القياس': { main: '#8dc63f', dark: '#5f9e1f', soft: '#eef7e0' }, 'معالجة البيانات': { main: '#f6a13a', dark: '#c96f0c', soft: '#fff1de' },
  'العدد': { main: '#4aa3df', dark: '#1f6fb0', soft: '#e3f0fc' }, 'الهندسة': { main: '#f5c52c', dark: '#a87b00', soft: '#fff8da' },
};
const look = (s: string) => STRAND[s] ?? STRAND['القياس'];
export type Marks = Record<string, { stars: number; of: number }>;
export function contentsPage(scale: number, section: number, marks: Marks) {
  return sheet(scale, (g, hot) => {
    gutter(g, 'left'); head(g, 'المحتويات'); const n = CONTENTS.length, tw = (PW - 100) / n, S = CONTENTS[section], C = look(S.strand);
    CONTENTS.forEach((c, i) => { const x = PW - 50 - tw * (i + 1), on = i === section, k = look(c.strand); box(g, x + 5, on ? 222 : 236, tw - 10, on ? 118 : 100, [22, 22, on ? 0 : 14, on ? 0 : 14] as unknown as number, on ? k.dark : k.main); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 ${c.strand.length > 9 ? 32 : 44}px ${UI}`; g.fillText(c.strand, x + tw / 2, 288, tw - 26); g.font = `700 27px ${UI}`; g.fillText(`${code(ar(c.lessons[0].id))} … ${code(ar(c.lessons[c.lessons.length - 1].id))}`, x + tw / 2, 326, tw - 26); add(hot, 'section', String(i), x, 215, tw, 130); });
    g.fillStyle = C.dark; g.fillRect(50, 338, PW - 100, 9); const L = S.lessons, h = Math.min(170, (PH - 130 - 372) / L.length); let y = 372;
    for (const l of L) {
      const m = marks[l.id], bh = h - 14, fs = Math.min(50, bh * 0.44); box(g, 70, y, PW - 140, bh, 22, C.soft, C.main, 5); add(hot, l.ready ? 'lesson' : 'soon', l.id, 70, y, PW - 140, h);
      box(g, PW - 280, y + bh * 0.16, 180, bh * 0.68, 20, C.dark); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${fs}px ${UI}`; g.fillText(code(ar(l.id)), PW - 190, y + bh / 2 + 3);
      g.fillStyle = '#1d2f42'; g.textAlign = 'right'; g.font = `700 ${fs * 0.94}px ${UI}`; g.fillText(l.title, PW - 310, y + bh / 2 + 3, PW - 700);
      g.textAlign = 'left'; g.font = `700 ${fs * 0.8}px ${UI}`; g.fillStyle = '#c81f5a'; g.fillText(`ص ${ar(l.page)}`, 100, y + bh / 2 + 3);
      if (m) { const X = 235, W = 150; box(g, X, y + bh / 2 - 10, W, 20, 10, '#fff', C.main, 3); box(g, X + 2, y + bh / 2 - 8, Math.max(16, (W - 4) * (m.stars / m.of)), 16, 8, '#f5a81c'); }
      g.textBaseline = 'alphabetic'; y += h;
    }
    footer(g, 2, 'رحلتي في عالم الرياضيات', 'left');
  });
}
function head(g: Ctx, title: string, c = STRAND['القياس']) {
  g.fillStyle = c.main; g.beginPath(); g.moveTo(0, 0); g.lineTo(PW, 0); g.lineTo(PW, 170); g.bezierCurveTo(PW * 0.7, 235, PW * 0.35, 95, 0, 175); g.fill();
  g.fillStyle = c.dark; g.beginPath(); g.moveTo(0, 0); g.lineTo(PW, 0); g.lineTo(PW, 40); g.bezierCurveTo(PW * 0.7, 90, PW * 0.35, 10, 0, 60); g.fill();
  g.fillStyle = '#fff'; g.font = `800 82px ${UI}`; g.textAlign = 'right'; g.fillText(title, PW - 90, 146);
}
function titleBar(g: Ctx, l: Lesson, y: number) { box(g, 0, y, PW - 60, 104, [0, 52, 52, 0] as unknown as number, '#005bac'); g.fillStyle = '#fff'; g.font = `800 56px ${UI}`; g.textAlign = 'right'; g.fillText(`${code(l.code)}  ${l.title}`, PW - 110, y + 71); return y + 104; }

/** يرسم صفحة من صفحات الدرس من كتلها المعرفة في ملف الدرس. */
export function lessonPage(scale: number, l: Lesson, side: 'right' | 'left') {
  return sheet(scale, (g, hot) => {
    gutter(g, side); let y = side === 'right' ? 0 : 60; const B = l.bookPages[side], quizH = 190;
    B.forEach((b, i) => { if (b.type === 'stage') { const rest = B.slice(i).filter((x) => x.type === 'stage'), quiz = rest.some((x) => x.type === 'stage' && x.stage === 'quiz'), room = PH - 118 - y; y = stageBlock(g, hot, l, b.stage, y, b.stage === 'quiz' ? Math.min(quizH, room) : (room - (quiz ? quizH : 0)) / (rest.length - (quiz ? 1 : 0))); } else y = block(g, hot, l, b, y); });
    footer(g, l.pages[side === 'right' ? 0 : 1], l.footer, side, look(l.strand));
  });
}
/** مربع مرحلة على الصفحة: عنوانها وأول أسئلتها ورسم لوحتها، ولمسه يفتحها. */
function stageBlock(g: Ctx, hot: Hot[], l: Lesson, id: string, y: number, h: number) {
  const k = l.stages.findIndex((s) => s.id === id), s = l.stages[k], C = look(l.strand); if (h < 120) return y; const H = h - 20;
  const tasks = s.kind === 'activity' ? s.data.tasks : s.kind === 'quiz' ? s.data.questions.flatMap((q) => (q.type === 'task' ? [q.task] : [])) : [];
  box(g, 50, y, PW - 100, H, 30, '#fff', C.main, 5); g.fillStyle = C.dark; g.beginPath(); g.arc(PW - 104, y + 48, 32, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 38px ${UI}`; g.fillText(ar(k), PW - 104, y + 62);
  g.fillStyle = C.dark; g.textAlign = 'right'; g.font = `800 40px ${UI}`; g.fillText(s.title, PW - 152, y + 62, PW - 460); box(g, 80, y + 20, 190, 54, 27, '#c81f5a'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 28px ${UI}`; g.fillText('المس لتبدأ', 175, y + 57); add(hot, 'stage', id, 50, y, PW - 100, H);
  if (s.kind === 'quiz') { rich(g, `${tasks.length} أسئلة متنوعة من الدرس، تصحيحها فوري، وفي نهايتها شهادتك.`, PW - 90, y + 88, PW - 190, { size: 36, font: BOOK, weight: 400 }); return y + h; }
  const show = tasks.find((t) => t.board) ?? tasks.find((t) => t.input.type === 'place' && !t.input.tiny && t.input.expr === undefined), pic = show && (show.board ?? show.input), tall = H > 520 && !!pic, pw = pic ? 400 : 0, ph = H * 0.5, tw = PW - 190 - (pic && !tall ? pw + 20 : 0); const at: [number, number, number, number] = tall ? [110, y + H - ph - 16, PW - 220, ph] : [82, y + 92, pw, H - 112]; if (pic?.type === 'place') sketchPlace(g, pic, ...at); else if (pic) sketch(g, pic as Board, ...at, show!.input.type === 'bars' || show!.input.type === 'shade');
  const end = tall ? y + H - ph - 20 : y + H - 8; let t = y + 86; tasks.some((x, i) => { const p = x.prompt.split('\n')[0], o = { size: 35, font: BOOK, weight: 400 }, hh = richHeight(g, p, tw - 44, o); if (t + hh > end) return true; g.fillStyle = '#c81f5a'; g.font = `800 32px ${UI}`; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillText(`${'أبجدهوزحطي'[i] ?? '•'}`, PW - 84, t + 35); rich(g, p, PW - 130, t, tw - 44, o); t += hh + 4; return false; });
  return y + h;
}
function block(g: Ctx, hot: Hot[], l: Lesson, b: PageBlock, y: number): number {
  switch (b.type) {
    case 'stage': return y;
    case 'story': {
      const o = { size: 36, font: BOOK, weight: 400 }, tw = b.board ? 590 : PW - 200, th = richHeight(g, b.text, tw, o), h = Math.max(b.board ? 400 : 120, th + 110); box(g, 60, y, PW - 120, h, 34, '#f0ebf6', '#c9b6e2', 4); g.fillStyle = '#6a3fa0'; g.font = `800 46px ${UI}`; g.textAlign = 'right'; g.fillText(b.title, PW - 100, y + 62); rich(g, b.text, PW - 100, y + 82, tw, o); if (b.board) sketch(g, b.board, 90, y + 30, 400, h - 60); add(hot, 'stage', b.stage, 60, y, PW - 120, h); return y + h + 20;
    }
    case 'strand': head(g, l.strand, look(l.strand)); return titleBar(g, l, 208) + 26;
    case 'explore': {
      const h = 356; box(g, 60, y, PW - 120, h, 34, '#f0ebf6', '#c9b6e2', 4); g.fillStyle = '#6a3fa0'; g.font = `800 46px ${UI}`; g.textAlign = 'right'; g.fillText(b.title, PW - 100, y + 62);
      pic(g, b.model, 62, y + 2, 336); add(hot, 'stage', b.stage, 60, y, 390, h);
      box(g, 116, y + h - 76, 250, 58, 29, '#c81f5a'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 32px ${UI}`; g.fillText('المس السيارة', 241, y + h - 36);
      g.fillStyle = '#22303c'; g.font = `400 36px ${BOOK}`; let t = y + 112; for (const p of b.text) t = para(g, p, PW - 100, t, 650, 47) + 4;
      return y + h + 24;
    }
    case 'vocab': {
      const o = { size: l.concepts.length > 5 ? 29 : 33, font: BOOK, weight: 400 }, w = PW - 200, texts = l.concepts.map((c) => `${c.term}: ${c.text}${c.note ? ` ${c.note}` : ''}`), hs = texts.map((t) => richHeight(g, t, w, o) + 4), h = 80 + hs.reduce((a, n) => a + n, 0) + 10;
      box(g, 60, y, PW - 120, h, 30, '#fff2f2', '#f0b9c8', 4); g.fillStyle = '#c81f5a'; g.font = `800 42px ${UI}`; g.textAlign = 'right'; g.fillText(b.title, PW - 100, y + 56); let t = y + 78;
      l.concepts.forEach((c, i) => { rich(g, texts[i], PW - 100, t, w, o); rich(g, `${c.term}:`, PW - 100, t, w, { ...o, color: '#c81f5a' }); add(hot, 'concept', c.id, 60, t, PW - 120, hs[i]); t += hs[i]; });
      return y + h + 20;
    }
    case 'text': g.fillStyle = '#22303c'; g.font = `700 35px ${BOOK}`; return para(g, b.text, PW - 70, y + 36, PW - 140, 48) - 14;
    case 'items': {
      const cols = b.ids.length / b.rows, w = (PW - 120) / cols, h = b.rows === 1 ? Math.min(320, PH - 130 - y) : 262;
      b.ids.forEach((id, i) => {
        const it = itemOf(l, id), x = PW - 60 - w * ((i % cols) + 1), t = y + Math.floor(i / cols) * h, s = h - 62;
        pic(g, it.model, x + (w - s) / 2 - 16, t, s); g.fillStyle = '#005bac'; g.beginPath(); g.arc(x + w - 40, t + 42, 28, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `800 34px ${UI}`; g.textAlign = 'center'; g.fillText(ar(it.num), x + w - 40, t + 54);
        g.fillStyle = '#22303c'; g.font = `700 38px ${UI}`; g.fillText(`${ar(it.value)} ${{ g: 'غم', kg: 'كغم', ml: 'مل', l: 'لتر' }[it.unit]}`, x + w / 2 - 12, t + s + 38); add(hot, 'item', id, x, t, w, h);
      });
      return y + b.rows * h + 16;
    }
    case 'tools': {
      const h = PH - 130 - y; box(g, 40, y, PW - 80, h, 34, '#e4e7ea', '#c3cad0', 4); const cols = 4, rows = Math.ceil(l.tools.length / cols), w = (PW - 120) / cols, rh = (h - 20) / rows;
      l.tools.forEach((t, i) => {
        const x = PW - 60 - w * ((i % cols) + 1), ty = y + 14 + Math.floor(i / cols) * rh; drawTool(g, t, x + 14, ty + 8, w - 64, rh - 24); add(hot, 'tool', t.id, x, ty, w, rh);
        g.fillStyle = '#c81f5a'; g.font = `800 40px ${UI}`; g.textAlign = 'center'; g.fillText(t.letter, x + w - 24, ty + 44);
      });
      return PH;
    }
  }
}

export function mapPage(scale: number, side: 'right' | 'left', n = 6) {
  return sheet(scale, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, PH); sky.addColorStop(0, '#cfeaf4'); sky.addColorStop(0.42, '#f7e8c6'); sky.addColorStop(1, '#e8c98e'); g.fillStyle = sky; g.fillRect(0, 0, PW, PH);
    g.save(); if (side === 'right') g.translate(-PW, 0); // اللوحة ممتدة على الصفحتين (عرضها ٢٤٠٠)
    const hill = (c: string, base: number, amp: number, f: number, ph: number) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, PH); for (let x = 0; x <= 2400; x += 20) g.lineTo(x, base - Math.abs(Math.sin(x * f + ph)) * amp - Math.sin(x * f * 3.1) * amp * 0.18); g.lineTo(2400, PH); g.fill(); };
    hill('#c9a27c', 520, 270, 0.0032, 0.4); hill('#b1845c', 560, 190, 0.0047, 1.6); hill('#ecd3a0', 660, 60, 0.004, 0.3); hill('#e3c186', 1180, 70, 0.0035, 2); hill('#3f9dc2', 1520, 34, 0.012, 0); hill('#237fa8', 1565, 26, 0.016, 1);
    for (const [x, y, s] of [[180, 900, 1], [980, 760, 0.8], [1330, 1330, 1.1], [2230, 980, 1], [2060, 1370, 0.9], [560, 1340, 0.8]]) { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = '#8a5f36'; g.lineWidth = 20; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(14, -80, 0, -170); g.stroke(); g.strokeStyle = '#4c9a3f'; g.lineWidth = 17; g.lineCap = 'round'; for (const a of [-2.9, -2.2, -1.57, -0.9, -0.2, 0.4, 2.7]) { g.beginPath(); g.moveTo(0, -170); g.quadraticCurveTo(Math.cos(a) * 55, -195 + Math.sin(a) * 40, Math.cos(a) * 95, -155 + Math.sin(a) * 45); g.stroke(); } g.restore(); }
    g.strokeStyle = '#fff'; g.lineWidth = 46; g.lineCap = 'round'; road(g, n); g.strokeStyle = '#c98a3c'; g.lineWidth = 30; road(g, n); g.strokeStyle = '#fff3d6'; g.lineWidth = 7; g.setLineDash([34, 30]); road(g, n); g.setLineDash([]);
    g.restore();
    if (side === 'right') { box(g, 330, 60, 800, 150, 46, '#005bac', '#ffd45c', 9); g.fillStyle = '#fff'; g.font = `800 74px ${UI}`; g.textAlign = 'center'; g.fillText('خريطة المغامرة', 730, 160); }
    gutter(g, side);
  });
}
/** مواضع محطات الخريطة على لوحة ٢٤٠٠×١٦٠٠، من اليمين إلى اليسار. */
export const nodeAt = (i: number, n: number): [number, number] => { const per = Math.ceil(n / 2), row = Math.floor(i / per), k = i % per, x = per === 1 ? 0.5 : k / (per - 1); return row === 0 ? [2100 - x * 1780, 800 + Math.sin(k * 1.9) * 80] : [420 + x * 1680, 1270 + Math.sin(k * 2.1 + 1) * 60]; };
function road(g: Ctx, n: number) { g.beginPath(); const p = Array.from({ length: n }, (_, i) => nodeAt(i, n)); g.moveTo(...p[0]); for (let i = 1; i < n; i++) { const [a, b] = p[i - 1], [c, d] = p[i]; if (i === Math.ceil(n / 2)) g.bezierCurveTo(a - 260, b + 80, c - 260, d - 80, c, d); else g.bezierCurveTo((a + c) / 2, b, (a + c) / 2, d, c, d); } g.stroke(); }
