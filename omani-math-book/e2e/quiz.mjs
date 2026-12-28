import { open, ok, eq, student } from './kit.mjs';
const next = async (t) => { await t.page.waitForSelector('.verdict'); await t.click('next'); await t.wait(1200); };
export default async function () {
  const t = await open({ as: student('نور', 'quiz') }); const { page } = t;
  await t.click('open-book'); await t.click('map'); await t.wait(1500); await t.tap('node_quiz'); await t.until(() => t.store("(s) => s.stageId === 'quiz'"), 'دخول الاختبار'); await t.wait(1500); await page.click('.bubble [aria-label="أغلق"]').catch(() => {});
  ok(!(await page.locator('.verdict').count()), 'لا تصحيح قبل الإجابة'); await t.click('opt-0'); ok((await page.locator('.verdict').innerText()).includes('إجابة صحيحة'), 'تصحيح فوري'); await next(t);
  for (const [c, g] of [['onions', 'mass'], ['juice', 'capacity'], ['powder_c', 'mass']]) { await t.drag(`chip_${c}`, `sort_${g}`); await t.wait(500); } await t.tap('chip_cup'); await t.wait(300); await t.tap('sort_capacity'); await t.click('submit-sort'); ok((await page.locator('.verdict').innerText()).includes('إجابة صحيحة'), 'التصنيف بالسحب واللمس'); await next(t);
  await t.answer('١٣٥٠'); ok((await page.locator('.verdict').innerText()).includes('١٣٠٠ غم'), 'الصحيح يظهر بعد الخطأ'); await next(t);
  for (const c of ['powder_b', 'spoon', 'jug']) { await t.drag(`chip_${c}`, `sort_${c}`); await t.wait(500); } await t.click('submit-sort'); ok((await page.locator('.verdict').innerText()).includes('إجابة صحيحة'), 'مطابقة الصور'); await next(t);
  const names = await page.locator('.opts .btn').allInnerTexts(); await t.tap(`choice_${names.indexOf('اللتر والمليلتر')}`); ok((await page.locator('.verdict').innerText()).includes('إجابة صحيحة'), 'اختيار من اللوحة ثلاثية الأبعاد'); await next(t);
  await t.tap('pick_a'); await page.waitForSelector('.lens canvas'); await t.click('submit-tool'); await next(t);
  for (const v of ['١٥٠', '330', '٢٢٥٠', '7']) { await t.answer(v); await next(t); }
  await page.waitForSelector('.reward'); const p = await t.progress(); eq([p.quizBest, p.quizTries, p.stages.quiz.stars], [90, 1, 3], 'الدرجة والنجوم'); eq(p.answers.length, 10, 'سجل الاختبار');
  await t.click('continue'); await page.waitForSelector('.cert'); ok((await page.locator('.cert').innerText()).includes('نور'), 'اسم الطالب في الشهادة'); const d = page.waitForEvent('download'); await t.click('cert-pdf'); const f = await d; ok((await f.suggestedFilename()).endsWith('.pdf'), 'شهادة PDF'); if (process.env.OUT) await f.saveAs(`${process.env.OUT}/cert.pdf`);
  await t.click('cert-close'); await t.wait(600); await t.click('badges'); ok((await page.locator('.badges .got').count()) >= 1, 'الشارات'); await t.click('close-badges'); t.clean();
}
/** مسار الرسوب: لا شهادة، والمحاولة تُسجَّل ويمكن الإعادة. */
export async function fail() {
  const t = await open({ as: student('هند', 'quiz') }); const { page } = t; await t.store("(s) => { s.enter('quiz'); }"); await t.wait(1200);
  for (let i = 0; i < 10; i++) { await page.waitForSelector('.question'); if (await t.id('opt-1').count()) await t.click('opt-1'); else if (await t.id('answer').count()) await t.answer('5'); else if (await t.id('submit-tool').count()) { await t.click('tool-z').catch(() => t.click('tool-j')); await t.click('submit-tool'); } else { const cl = await t.page.evaluate(() => !!window.__book.at('sort_mass')); await t.wait(900); for (const c of cl ? ['onions', 'juice', 'powder_c', 'cup'] : ['powder_b', 'spoon', 'jug']) { await t.tap(`chip_${c}`); await t.wait(250); await t.tap(cl ? 'sort_mass' : `sort_${{ powder_b: 'spoon', spoon: 'jug', jug: 'powder_b' }[c]}`); await t.wait(500); } await t.click('submit-sort'); } await page.waitForSelector('.verdict.no'); await t.click('next'); }
  await page.waitForSelector('.reward'); const p = await t.progress(); eq([p.quizBest, p.quizTries, p.stages.quiz.stars], [0, 1, 0], 'الرسوب مسجَّل'); await t.click('continue'); await t.until(() => t.store('(s) => !s.stageId && !s.certificate'), 'لا شهادة'); await t.click('badges'); ok(!(await t.id('my-certificate').count()), 'لا زر شهادة'); t.clean();
}
