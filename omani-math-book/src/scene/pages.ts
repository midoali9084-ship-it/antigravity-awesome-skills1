import type { Lesson, PageBlock } from '../engine/types';
import { CONTENTS, itemOf } from '../engine/lessons';
import { ar } from '../engine/numbers';
import { BOOK, UI, box, canvas, code, drawTool, para, type Ctx } from './draw';
import { thumb } from './thumbs';

/** منطقة قابلة للمس داخل الصفحة، بإحداثيات نسبية (٠–١) من أعلى اليسار. */
export interface Hot { x: number; y: number; w: number; h: number; type: 'item' | 'stage' | 'lesson' | 'concept' | 'tool' | 'soon' | 'map'; id: string }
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
function footer(g: Ctx, n: number, text: string, side: 'right' | 'left') {
  g.fillStyle = '#5f9e1f'; g.beginPath(); g.moveTo(0, PH); g.lineTo(0, PH - 62); g.bezierCurveTo(PW * 0.35, PH - 104, PW * 0.65, PH - 30, PW, PH - 74); g.lineTo(PW, PH); g.fill();
  const x = side === 'right' ? PW - 90 : 90; g.fillStyle = '#005bac'; g.beginPath(); g.arc(x, PH - 72, 50, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.stroke();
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

export function contentsPage(scale: number) {
  return sheet(scale, (g, hot) => {
    gutter(g, 'left'); head(g, 'المحتويات');
    let y = 330; g.fillStyle = '#5f9e1f'; g.font = `800 60px ${UI}`; g.textAlign = 'right'; g.fillText('القياس', PW - 100, y); y += 50;
    for (const l of CONTENTS) {
      box(g, 80, y, PW - 160, 170, 28, l.ready ? '#e3f0fc' : '#f3f1ea', l.ready ? '#005bac' : '#d8d3c4', l.ready ? 7 : 3); add(hot, l.ready ? 'lesson' : 'soon', l.id, 80, y, PW - 160, 170);
      box(g, PW - 320, y + 35, 200, 100, 24, l.ready ? '#005bac' : '#b9b4a6'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 56px ${UI}`; g.fillText(code(l.code), PW - 220, y + 104);
      g.fillStyle = l.ready ? '#123a63' : '#8b8677'; g.textAlign = 'right'; g.font = `700 52px ${UI}`; g.fillText(l.title, PW - 350, y + 103);
      g.textAlign = 'left'; g.font = `700 ${l.ready ? 46 : 38}px ${UI}`; g.fillStyle = l.ready ? '#c81f5a' : '#a5a092'; g.fillText(l.ready ? `ص ${ar(l.page)}` : 'قريبًا', 120, y + 101);
      y += 200;
    }
    footer(g, 2, 'رحلتي في عالم الرياضيات', 'left');
  });
}
function head(g: Ctx, title: string) {
  g.fillStyle = '#8dc63f'; g.beginPath(); g.moveTo(0, 0); g.lineTo(PW, 0); g.lineTo(PW, 170); g.bezierCurveTo(PW * 0.7, 235, PW * 0.35, 95, 0, 175); g.fill();
  g.fillStyle = '#5f9e1f'; g.beginPath(); g.moveTo(0, 0); g.lineTo(PW, 0); g.lineTo(PW, 40); g.bezierCurveTo(PW * 0.7, 90, PW * 0.35, 10, 0, 60); g.fill();
  g.fillStyle = '#fff'; g.font = `800 82px ${UI}`; g.textAlign = 'right'; g.fillText(title, PW - 90, 146);
}
function titleBar(g: Ctx, l: Lesson, y: number) { box(g, 0, y, PW - 60, 104, [0, 52, 52, 0] as unknown as number, '#005bac'); g.fillStyle = '#fff'; g.font = `800 56px ${UI}`; g.textAlign = 'right'; g.fillText(`${code(l.code)}  ${l.title}`, PW - 110, y + 71); return y + 104; }

/** يرسم صفحة من صفحات الدرس من كتلها المعرفة في ملف الدرس. */
export function lessonPage(scale: number, l: Lesson, side: 'right' | 'left') {
  return sheet(scale, (g, hot) => {
    gutter(g, side); let y = side === 'right' ? 0 : 60;
    for (const b of l.bookPages[side]) y = block(g, hot, l, b, y);
    footer(g, l.pages[side === 'right' ? 0 : 1], l.footer, side);
  });
}
function block(g: Ctx, hot: Hot[], l: Lesson, b: PageBlock, y: number): number {
  switch (b.type) {
    case 'strand': head(g, l.strand); return titleBar(g, l, 208) + 26;
    case 'explore': {
      const h = 356; box(g, 60, y, PW - 120, h, 34, '#f0ebf6', '#c9b6e2', 4); g.fillStyle = '#6a3fa0'; g.font = `800 46px ${UI}`; g.textAlign = 'right'; g.fillText(b.title, PW - 100, y + 62);
      pic(g, b.model, 62, y + 2, 336); add(hot, 'stage', b.stage, 60, y, 390, h);
      box(g, 116, y + h - 76, 250, 58, 29, '#c81f5a'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 32px ${UI}`; g.fillText('المس السيارة', 241, y + h - 36);
      g.fillStyle = '#22303c'; g.font = `400 36px ${BOOK}`; let t = y + 112; for (const p of b.text) t = para(g, p, PW - 100, t, 650, 47) + 4;
      return y + h + 24;
    }
    case 'vocab': {
      g.font = `400 33px ${BOOK}`; const w = PW - 200, rows = l.concepts.map((c) => { g.font = `800 34px ${UI}`; const tw = g.measureText(`${c.term}: `).width; g.font = `400 34px ${BOOK}`; return { c, tw, body: `${c.text}${c.note ? ` ${c.note}` : ''}` }; });
      const h = 92 + rows.length * 51; box(g, 60, y, PW - 120, h, 30, '#fff2f2', '#f0b9c8', 4); g.fillStyle = '#c81f5a'; g.font = `800 44px ${UI}`; g.textAlign = 'right'; g.fillText(b.title, PW - 100, y + 58);
      let t = y + 114; for (const r of rows) { g.fillStyle = '#c81f5a'; g.font = `800 34px ${UI}`; g.fillText(`${r.c.term}:`, PW - 100, t); g.fillStyle = '#22303c'; g.font = `400 34px ${BOOK}`; g.fillText(r.body, PW - 100 - r.tw, t, w - r.tw); add(hot, 'concept', r.c.id, 60, t - 38, PW - 120, 50); t += 51; }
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

export function mapPage(scale: number, side: 'right' | 'left') {
  return sheet(scale, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, PH); sky.addColorStop(0, '#cfeaf4'); sky.addColorStop(0.42, '#f7e8c6'); sky.addColorStop(1, '#e8c98e'); g.fillStyle = sky; g.fillRect(0, 0, PW, PH);
    g.save(); if (side === 'right') g.translate(-PW, 0); // اللوحة ممتدة على الصفحتين (عرضها ٢٤٠٠)
    const hill = (c: string, base: number, amp: number, f: number, ph: number) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, PH); for (let x = 0; x <= 2400; x += 20) g.lineTo(x, base - Math.abs(Math.sin(x * f + ph)) * amp - Math.sin(x * f * 3.1) * amp * 0.18); g.lineTo(2400, PH); g.fill(); };
    hill('#c9a27c', 520, 270, 0.0032, 0.4); hill('#b1845c', 560, 190, 0.0047, 1.6); hill('#ecd3a0', 660, 60, 0.004, 0.3); hill('#e3c186', 1180, 70, 0.0035, 2); hill('#3f9dc2', 1520, 34, 0.012, 0); hill('#237fa8', 1565, 26, 0.016, 1);
    for (const [x, y, s] of [[180, 900, 1], [980, 760, 0.8], [1330, 1330, 1.1], [2230, 980, 1], [2060, 1370, 0.9], [560, 1340, 0.8]]) { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = '#8a5f36'; g.lineWidth = 20; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(14, -80, 0, -170); g.stroke(); g.strokeStyle = '#4c9a3f'; g.lineWidth = 17; g.lineCap = 'round'; for (const a of [-2.9, -2.2, -1.57, -0.9, -0.2, 0.4, 2.7]) { g.beginPath(); g.moveTo(0, -170); g.quadraticCurveTo(Math.cos(a) * 55, -195 + Math.sin(a) * 40, Math.cos(a) * 95, -155 + Math.sin(a) * 45); g.stroke(); } g.restore(); }
    g.strokeStyle = '#fff'; g.lineWidth = 46; g.lineCap = 'round'; road(g); g.strokeStyle = '#c98a3c'; g.lineWidth = 30; road(g); g.strokeStyle = '#fff3d6'; g.lineWidth = 7; g.setLineDash([34, 30]); road(g); g.setLineDash([]);
    g.restore();
    if (side === 'right') { box(g, 330, 60, 800, 150, 46, '#005bac', '#ffd45c', 9); g.fillStyle = '#fff'; g.font = `800 74px ${UI}`; g.textAlign = 'center'; g.fillText('خريطة المغامرة', 730, 160); }
    gutter(g, side);
  });
}
/** مواضع محطات الخريطة على لوحة ٢٤٠٠×١٦٠٠، من اليمين إلى اليسار. */
export const nodeAt = (i: number, n: number): [number, number] => { const per = Math.ceil(n / 2), row = Math.floor(i / per), k = i % per, x = per === 1 ? 0.5 : k / (per - 1); return row === 0 ? [2100 - x * 1780, 800 + Math.sin(k * 1.9) * 80] : [420 + x * 1680, 1270 + Math.sin(k * 2.1 + 1) * 60]; };
function road(g: Ctx) { g.beginPath(); const p = Array.from({ length: 6 }, (_, i) => nodeAt(i, 6)); g.moveTo(...p[0]); for (let i = 1; i < 6; i++) { const [a, b] = p[i - 1], [c, d] = p[i]; if (i === 3) g.bezierCurveTo(a - 260, b + 80, c - 260, d - 80, c, d); else g.bezierCurveTo((a + c) / 2, b, (a + c) / 2, d, c, d); } g.stroke(); }
