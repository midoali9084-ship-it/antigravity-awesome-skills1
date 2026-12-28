// يلعب كل الدروس العامة من أولها إلى آخرها، ويفحص أن كل ما يُلمس في المشهد ظاهر وغير مغطى باللوحة.
import { open, ok, eq } from './kit.mjs';
import fs from 'node:fs';
export const IDS = fs.readdirSync(new URL('../src/lessons', import.meta.url)).filter((f) => f.endsWith('.lesson.ts')).map((f) => f.slice(0, -10)).sort();
const rec = (id, stages) => ({ id: 'هند|٦/١', name: 'هند', section: '٦/١', xp: 0, badges: [], updatedAt: 1, lessons: { [id]: { answers: [], quizBest: 0, quizTries: 0, stages: Object.fromEntries(stages.map((k) => [k, { stars: 2, attempts: 1, mistakes: 1, seconds: 60, score: 80, at: 1 }])) } } });

/** لعب كامل بأزرار اللوحة الحقيقية: ضغط «تحقّق» قبل الإجابة لا يحلّ شيئًا، ثم إجابة صحيحة لكل مهمة، ثم الاختبار. */
export async function play(id) {
  const t = await open({ as: rec(id, []), size: { width: 420, height: 260 } }); if (process.env.TRACE) t.page.on('console', (m) => m.type() === 'info' && console.log(id, m.text()));
  const out = await t.page.evaluate(async (id) => {
    const B = window.__book, st = B.store, wait = (n) => new Promise((r) => setTimeout(r, n)), $ = (x) => document.querySelector(`[data-id="${x}"]`), bad = [];
    const until = async (f, what) => { const end = performance.now() + 15000; for (;;) { const v = f(); if (v) return v; if (performance.now() > end) throw new Error(`لم يتحقق: ${what}`); await wait(25); } };
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; let n = 0;
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => setTimeout(() => raf(f), 1500); // رسم نادر: الفحص هنا لمنطق اللعب واللوحة، والمشهد يفحصه layout
    st.getState().openLesson(id); await wait(200); const L = st.getState().lesson; if (L.id !== id) throw new Error('لم يفتح الدرس');
    const give = async (task) => {
      const s = B.solve(task);
      if (task.input.type === 'num') for (const [k, vals] of s.vals.entries()) for (const [j, v] of vals.entries()) { const e = $(`f${k}-${j}`); if (!e) throw new Error(`${task.id}: لا خانة ${k}-${j}`); set.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })); await wait(0); }
      else if (task.input.type === 'pick') for (const k of s.pick) $(`opt-${k}`).click();
      else B.task.setState({ put: s.put, shade: s.shade, pts: s.pts, dial: s.dial, bars: s.bars, vols: s.vols, past: s.past });
      await wait(30);
    };
    for (const stage of L.stages) {
      if (st.getState().stageId !== stage.id) st.getState().enter(stage.id);
      if (stage.kind === 'intro') { (await until(() => $('start'), 'زر البدء')).click(); await until(() => st.getState().stageId !== stage.id, 'الخروج من المقدمة'); continue; }
      const quiz = stage.kind === 'quiz', tasks = quiz ? stage.data.questions.map((q) => q.task) : stage.data.tasks;
      for (const [i, task] of tasks.entries()) {
        const at = `${stage.id}/${task.id}`; n++; console.info(at, performance.now() | 0);
        await until(() => st.getState().stageId === stage.id && B.task.getState().id === task.id && $('check'), at);
        if (task.input.type !== 'open') { $('check').click(); await wait(30); if (B.task.getState().solved) bad.push(`${at}: حُلّت بلا إجابة`); if (/undefined|NaN|\[object|[{}]/.test(document.querySelector('.panel').innerText)) bad.push(`${at}: نص مكسور`); if (quiz && !$('check')) { bad.push(`${at}: قُبلت إجابة فارغة`); $('next').click(); continue; } }
        await give(task); $('check').click(); await wait(20);
        const next = await until(() => $('next'), `${at}: زر التالي بعد الإجابة الصحيحة`); if (/undefined|NaN|\[object|[{}]/.test(document.querySelector('.panel').innerText)) bad.push(`${at}: نص مكسور بعد الحل`);
        next.click(); if (i < tasks.length - 1) await wait(20);
      }
      const r = await until(() => st.getState().student.lessons[id].stages[stage.id], `${stage.id}: حفظ النتيجة`); if (r.stars !== 3 && quiz) bad.push(`${stage.id}: نجوم ${r.stars}`);
      await wait(60); if (st.getState().reward) st.getState().closeReward(true); await wait(60);
    }
    return { n, bad, best: st.getState().student.lessons[id].quizBest, badges: st.getState().student.badges.length };
  }, id);
  eq(out.bad, [], id); eq(out.best, 100, `${id}: نتيجة الاختبار`); ok(out.badges > 0, `${id}: بلا أوسمة`); t.clean(); await t.page.context().close(); return out.n;
}

/** كل بطاقة وخانة وخيار مجسّم داخل الشاشة، ولا تغطيه اللوحة، ولا تتراكب البطاقات. */
export async function layout(id, mobile = false) {
  const t = await open({ mobile, as: rec(id, ['intro', 's1', 's2', 's3', 's4', 's5', 's6']) });
  await t.page.evaluate((id) => window.__book.store.getState().openLesson(id), id); await t.wait(1500);
  const bad = await t.page.evaluate(async () => {
    const B = window.__book, wait = (n) => new Promise((r) => setTimeout(r, n)), L = B.store.getState().lesson, bad = [];
    for (const s of L.stages.filter((s) => s.kind === 'activity')) {
      const want = s.data.tasks.map((t, i) => [t, i]).filter(([t]) => ['place', 'pick', 'pour'].includes(t.input.type) && !(t.input.type === 'pick' && t.board && t.input.options.some((x) => x.length > 24))); if (!want.length) continue;
      B.store.getState().enter(s.id); await wait(1200); const seen = new Set();
      for (const [t, i] of want) {
        const key = t.input.type === 'pick' ? `p${t.input.options.length}${!!t.board}` : t.input.type === 'place' ? `${t.input.cards.length}/${JSON.stringify(t.input.slots.map((x) => x.at ?? 0))}${!!t.board}` : t.id; if (seen.has(key)) continue; seen.add(key);
        B.act.setState({ i, hint: null, tries: 0 }); B.startTask(t); await wait(900);
        const ids = t.input.type === 'place' ? [...t.input.cards.map((_, k) => `card_${k}`), ...t.input.slots.map((_, k) => `slot_${k}`)] : t.input.type === 'pick' ? t.input.options.map((_, k) => `opt_${k}`) : t.board.caps.map((_, k) => `vessel_${k}`);
        let P = {}, calm = 0; for (let q = 0; q < 60 && calm < 3; q++) { const now = Object.fromEntries(ids.map((n) => [n, B.at(n)])); calm = ids.every((n) => P[n] && now[n] && Math.hypot(P[n].x - now[n].x, P[n].y - now[n].y) < 1) ? calm + 1 : 0; P = now; await wait(90); }
        const box = document.querySelector('.panel').getBoundingClientRect();
        for (const n of ids) { const p = P[n]; if (!p) { bad.push(`${s.id}/${t.id} ${n}: غائب`); continue; } if (p.x < 6 || p.y < 6 || p.x > innerWidth - 6 || p.y > innerHeight - 6) bad.push(`${s.id}/${t.id} ${n}: خارج الشاشة ${p.x | 0},${p.y | 0}`); else if (p.x > box.left && p.x < box.right && p.y > box.top && p.y < box.bottom) bad.push(`${s.id}/${t.id} ${n}: خلف اللوحة`); }
        const list = ids.filter((n) => P[n]); for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) if (Math.hypot(P[list[a]].x - P[list[b]].x, P[list[a]].y - P[list[b]].y) < 13) bad.push(`${s.id}/${t.id}: ${list[a]} فوق ${list[b]}`);
      }
    }
    return bad;
  });
  t.clean(); await t.page.context().close(); return bad;
}
