// يشغّل اختبارات اللعب الكاملة على النسخة المبنية: npm run build && npm run e2e [اسم…]
import { spawn } from 'node:child_process';
const server = process.env.BASE ? null : spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore', detached: true });
if (server) for (let i = 0; i < 50; i++) { try { await fetch('http://localhost:4173'); break; } catch { await new Promise((r) => setTimeout(r, 200)); } }
const [{ done }, lab, match, quiz, mobile] = [await import('./kit.mjs'), await import('./lab.mjs'), await import('./match.mjs'), await import('./quiz.mjs'), await import('./mobile.mjs')];
const all = { book: (await import('./book.mjs')).default, car: (await import('./car.mjs')).default, lab: lab.default, labAll: lab.items, match: match.default, matchRounds: match.rounds, convert: (await import('./convert.mjs')).default, quiz: quiz.default, quizFail: quiz.fail, teacher: (await import('./teacher.mjs')).default, mobile: mobile.default, mobileLab: mobile.mobileLab };
const want = process.argv.slice(2).filter((a) => !a.startsWith('-')), queue = Object.entries(all).filter(([n]) => !want.length || want.includes(n)); let bad = 0;
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 3) }, async () => { for (let j; (j = queue.shift()); ) { const t0 = Date.now(); try { await Promise.race([j[1](), new Promise((_, no) => setTimeout(no, 240000, new Error('تجاوز ٤ دقائق')))]); console.log(`✓ ${j[0]} (${Math.round((Date.now() - t0) / 1000)} ث)`); } catch (e) { bad++; console.log(`✗ ${j[0]}: ${e.message.split('\n').slice(0, 4).join(' | ')}`); } } }));
await done(); if (server) process.kill(-server.pid); process.exit(bad ? 1 : 0);
