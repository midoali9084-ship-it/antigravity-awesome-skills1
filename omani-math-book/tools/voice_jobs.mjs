// يكتب كل نص منطوق في الدروس العامة (سالم، المفردات، الأسئلة، التلميحات) إلى ملف JSON: {درس: {مفتاح: نص}}
import { createServer } from 'vite'; import fs from 'node:fs';
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error', appType: 'custom', optimizeDeps: { noDiscovery: true } });
const { LESSONS } = await v.ssrLoadModule('/src/engine/lessons.ts'), { spoken, voiceKey } = await v.ssrLoadModule('/src/engine/rich.ts'), out = {};
for (const l of Object.values(LESSONS)) {
  if (l.items.length) continue; const j = out[l.id] = {}, add = (t) => { if (t) j[voiceKey(t)] = t; };
  Object.values(l.lines).forEach((x) => add(x.say ?? x.text)); l.concepts.forEach((c) => add(c.say ?? c.text));
  for (const s of l.stages) { const T = s.kind === 'activity' ? s.data.tasks : s.kind === 'quiz' ? s.data.questions.flatMap((q) => (q.type === 'task' ? [q.task] : [])) : []; if (!process.argv.includes('--no-hints')) s.data.hints?.forEach((h) => add(spoken(h))); T.forEach((t) => { add(spoken(t.prompt)); if (!process.argv.includes('--no-hints')) t.hints?.forEach((h) => add(spoken(h))); }); }
}
fs.writeFileSync(process.argv[2], JSON.stringify(out)); const a = Object.values(out).map((x) => Object.values(x)); console.log(a.length, 'درسًا', a.flat().length, 'مقطعًا', a.flat().join('').length, 'حرفًا'); await v.close(); process.exit(0);
