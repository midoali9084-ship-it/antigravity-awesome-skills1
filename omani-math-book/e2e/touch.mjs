// لعب المهام المجسّمة بسحب ونقر ولمس حقيقيين داخل المشهد، مهمة من كل نوع.  node e2e/touch.mjs [رقم…]
import { open, ok, done } from './kit.mjs';
const JOBS = [['17-2', 's2', 1], ['20-1', 's3', 4], ['20-2', 's1', 0], ['27-1', 's3', 0], ['28-2', 's1', 1], ['30-1', 's1', 0], ['33-1', 's1', 0], ['33-2', 's2', 0], ['34-1', 's2', 0], ['34-2', 's2', 1], ['24-1', 's2', 0], ['19-1', 's2', 2], ['18-2', 's2', 0], ['35-1', 's2', 0], ['35-1', 's2', 10], ['24-1', 's2', 0, 1], ['34-2', 's3', 2, 1], ['27-1', 's3', 1, 1], ['26-1', 's1', 2, 1], ['35-1', 's2', 1, 1]];
async function run(job) { const box = {}; try { await go(job, box); } finally { await box.t?.page.context().close(); } }
async function go([id, stage, i, mobile], box0) {
  const rec = { id: 'هند|', name: 'هند', section: '', xp: 0, badges: [], updatedAt: 1, lessons: { [id]: { answers: [], quizBest: 0, quizTries: 0, stages: Object.fromEntries(['intro', 's1', 's2', 's3', 's4', 's5'].map((k) => [k, { stars: 2, attempts: 1, mistakes: 1, seconds: 60, score: 80, at: 1 }])) } } };
  const t = await open({ mobile: !!mobile, as: rec }); box0.t = t; const ev = (f, a) => t.page.evaluate(f, a);
  await ev((id) => window.__book.store.getState().openLesson(id), id); await t.wait(1800); await ev((s) => window.__book.store.getState().enter(s), stage); await t.wait(2200);
  const q = await ev((i) => { const B = window.__book, S = B.store.getState(), task = S.lesson.stages.find((x) => x.id === S.stageId).data.tasks[i]; B.act.setState({ i, hint: null, tries: 0 }); B.startTask(task); return { task, sol: B.solve(task) }; }, i); await t.wait(1800);
  const { input, board } = q.task, st = (k) => ev((k) => window.__book.task.getState()[k], k), press = (p) => (mobile ? t.page.touchscreen.tap(p.x, p.y) : t.page.mouse.click(p.x, p.y));
  if (input.type === 'place') for (const [n, [c, s]] of Object.entries(q.sol.put).entries()) {
    const put = async () => (await st('put'))[c] === Number(s);
    if (n % 2) { await t.tap(`card_${c}`); await t.wait(150); await t.tap(`slot_${s}`); } else await t.drag(`card_${c}`, `slot_${s}`);
    await t.until(put, `${n % 2 ? 'لمس' : 'سحب'} card_${c} إلى slot_${s}`, 4000);
  } else if (input.type === 'shade' || input.type === 'points') {
    const m = board.axes ? 0.3 : 0.06, [ox, oy] = board.axes ?? [0, 0], g = await ev(() => window.__book.size('grid')), u = (g.width - 2 * m) / board.cols, W = u * board.cols, H = u * board.rows, hit = async (x, y) => { await press(await ev(([x, y]) => window.__book.on('grid', x, y), [x, y])); await t.wait(90); };
    if (input.type === 'points') for (const [x, y] of input.answer) await hit(-W / 2 + (x + ox) * u, -H / 2 + (y + oy) * u);
    else { let brush = ''; for (const [k, c] of Object.entries(q.sol.shade).sort((a, b) => (a[1] < b[1] ? -1 : 1))) { if (c !== brush) { await t.click(`brush-${c}`); brush = c; } const [r, col] = k.split('/').map(Number); await hit(-W / 2 + (col + 0.5) * u, H / 2 - (r + 0.5) * u); } }
  } else if (input.type === 'dial') {
    const c = await t.at('cursor'), box = { x: c.x, y: c.y }; await t.swipe(box, board.type === 'protractor' ? { x: c.x - 40, y: c.y - 60 } : { x: c.x + 60, y: c.y }); await t.wait(200); const moved = await st('dial'); ok(moved !== input.start, `المؤشر لم يتحرك بالسحب (${moved})`);
    for (let k = 0; k < 400; k++) { const d = await st('dial'); if (Math.abs(d - input.answer) <= input.tol + 1e-9) break; await t.click(d < input.answer ? 'dial-inc' : 'dial-dec'); }
  } else if (input.type === 'bars') {
    const a = await t.at('bar_0_top').catch(() => null); if (a) { await t.swipe(a, { x: a.x, y: a.y - 40 }); await t.wait(200); ok((await st('bars'))[0] > 0, 'العمود لم يرتفع بالسحب'); }
    for (const [k, v] of input.answer.entries()) for (let z = 0; z < 300; z++) { const d = (await st('bars'))[k]; if (Math.abs(d - v) <= (input.tol ?? 0) + 1e-9) break; await t.click(`bar-${k}-${d < v ? 'inc' : 'dec'}`); }
  } else if (input.type === 'pour') {
    const seen = new Map([[board.start.join(), []]]), Q = [board.start]; let way; while (Q.length && !way) { const v = Q.shift(), p = seen.get(v.join()); if (v.join() === input.goal.join()) { way = p; break; } v.forEach((_, a) => v.forEach((__, b) => { if (a === b) return; const m = Math.min(v[a], board.caps[b] - v[b]), n = [...v]; n[a] -= m; n[b] += m; if (m && !seen.has(n.join())) { seen.set(n.join(), [...p, [a, b]]); Q.push(n); } })); }
    ok(way, 'لا حل للّغز بصبّ كامل'); for (const [a, b] of way) { await t.tap(`vessel_${a}`); await t.wait(200); await t.tap(`vessel_${b}`); await t.wait(1200); }
  } else if (input.type === 'paint') {
    let n = 0; for (const c of ['red', 'blue', 'yellow']) { await t.click(`brush-${c}`); const p = await t.at('solid_0'); for (const [dx, dy] of [[0, -44], [-30, 16], [30, 16]]) { await press({ x: p.x + dx, y: p.y + dy }); await t.wait(100); } } n = Object.keys(await st('shade')).length; ok(n >= 2, `لُوّن ${n} من الأوجه باللمس`);
    const p = await t.at('solid_0'); const y0 = await ev(() => window.__book.yaw('solid_0')); await t.swipe(p, { x: p.x + 90, y: p.y }); await t.wait(500); ok(Math.abs((await ev(() => window.__book.yaw('solid_0'))) - y0) > 0.2, 'المجسم لم يدُر'); await ev((s) => window.__book.task.setState({ shade: s }), q.sol.shade);
  }
  await t.click('check'); await t.until(() => st('solved'), `قبول الحل ${JSON.stringify(await st('pts'))} ${JSON.stringify(input.answer ?? '')}`, 4000); t.clean();
}
const pick = process.argv.slice(2).map(Number), queue = JOBS.filter((_, k) => !pick.length || pick.includes(k)); let bad = 0;
await Promise.all([0, 1, 2].map(async () => { for (let j; (j = queue.shift()); ) { const n = `${j.slice(0, 2).join(' ')}:${j[2]}${j[3] ? ' لمس' : ''}`; try { await run(j); console.log('✓', n); } catch (e) { bad++; console.log('✗', n, e.message.slice(0, 260)); } } }));
await done(); process.exit(bad ? 1 : 0);
