// node e2e/all.mjs play|layout|phone [درس …] : يفحص الدروس العامة بالتوازي (JOBS=3)
import { done } from './kit.mjs'; import { IDS, layout, play } from './lessons.mjs';
const [mode, ...want] = process.argv.slice(2), queue = want.length ? [...want] : [...IDS]; let bad = 0;
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 3) }, async () => { for (let id; (id = queue.shift()); ) { const t0 = Date.now(); try { const r = mode === 'play' ? await play(id) : await layout(id, mode === 'phone'); if (Array.isArray(r) && r.length) { bad++; console.log('✗', id, r.slice(0, 12).join(' | ')); } else console.log('✓', id, Array.isArray(r) ? '' : `${r} مهمة`, `${((Date.now() - t0) / 1000).toFixed(0)}ث`); } catch (e) { bad++; console.log('✗', id, e.message.slice(0, 600)); } } }));
await done(); process.exit(bad ? 1 : 0);
