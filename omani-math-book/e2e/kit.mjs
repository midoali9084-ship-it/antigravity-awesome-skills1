import { createRequire } from 'node:module';
let pw; try { pw = await import('playwright'); } catch { pw = createRequire('/')('playwright'); }
const chromium = pw.chromium ?? pw.default.chromium;
export const BASE = process.env.BASE ?? 'http://localhost:4173';
const browser = await chromium.launch({ env: { ...process.env, LANG: 'C.UTF-8' }, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
export const done = () => browser.close();
const ORDER = ['intro', 'car', 'lab', 'match', 'convert', 'quiz'];
/** طالب أنهى المراحل السابقة لـ upTo. */
export const student = (name, upTo, extra = {}) => ({ id: `${name}|٦/١`, name, section: '٦/١', xp: 40, badges: [], updatedAt: 1767000000000, lessons: { '17-1': { answers: [], quizBest: 0, quizTries: 0, stages: Object.fromEntries(ORDER.slice(0, ORDER.indexOf(upTo)).map((k) => [k, { stars: 2, attempts: 1, mistakes: 1, seconds: 60, score: 80, at: 1767000000000 }])), ...extra } } });
export async function open({ size = { width: 960, height: 580 }, mobile = false, as = null, others = [], path = '/' } = {}) {
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 } : { viewport: size });
  const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  const all = [as, ...others].filter(Boolean);
  if (all.length) await page.addInitScript(([db, now]) => { if (sessionStorage.seeded) return; sessionStorage.seeded = 1; localStorage.setItem('math-journey/v1/students', JSON.stringify(db)); if (now) localStorage.setItem('math-journey/v1/current', now); }, [Object.fromEntries(all.map((s) => [s.id, s])), as?.id]);
  await page.goto(`${BASE}${path}?test&q=low`); if (path === '/') await page.waitForSelector('.loader.done', { state: 'attached', timeout: 40000 });
  const cdp = mobile ? await ctx.newCDPSession(page) : null;
  const t = {
    page, errors, id: (x) => page.locator(`[data-id="${x}"]`), click: (x) => page.click(`[data-id="${x}"]`), wait: (n) => page.waitForTimeout(n),
    store: (f) => page.evaluate(`(${f})(window.__book.store.getState())`), progress: () => t.store("(s) => s.student.lessons['17-1']"),
    text: () => page.locator('.panel .body').innerText(),
    async until(f, what, ms = 20000) { const end = Date.now() + ms; for (;;) { if (await f()) return; if (Date.now() > end) throw new Error(`لم يتحقق: ${what}`); await page.waitForTimeout(120); } },
    /** ينتظر ثبات العنصر ثم يعيد موضعه على الشاشة. */
    async at(name, u, v) {
      const p = await page.evaluate(async (args) => { let a = null, calm = 0; const end = performance.now() + 9000; while (performance.now() < end) { const b = window.__book.at(...args); calm = a && b && Math.hypot(a.x - b.x, a.y - b.y) < 1.2 ? calm + 1 : 0; a = b; if (calm >= 2) return a; await new Promise((r) => setTimeout(r, 110)); } return a; }, [name, u, v].filter((x) => x !== undefined));
      if (!p) throw new Error(`${name} غير موجود في المشهد`); return p;
    },
    async tap(...n) { const p = await t.at(...n); if (mobile) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); },
    async swipe(a, b) { if (!mobile) { await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 }); await page.mouse.move(b.x, b.y, { steps: 4 }); await page.waitForTimeout(120); await page.mouse.up(); return; }
      const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] }); await send('touchStart', a); for (let i = 1; i <= 6; i++) await send('touchMove', { x: a.x + ((b.x - a.x) * i) / 6, y: a.y + ((b.y - a.y) * i) / 6 }); await page.waitForTimeout(120); await send('touchEnd'); },
    async drag(from, to) { const b = await t.at(to), a = await t.at(from); await t.swipe(a, b); },
    async answer(v) { await page.fill('[data-id=answer]', v); await t.click('check'); },
    clean() { eq(errors, [], 'أخطاء في المتصفح'); },
  };
  return t;
}
export function ok(v, m) { if (!v) throw new Error(m); }
export function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: وُجد ${JSON.stringify(a)} والمتوقع ${JSON.stringify(b)}`); }
