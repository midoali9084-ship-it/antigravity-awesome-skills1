import { open, ok, eq, student } from './kit.mjs';
export default async function () {
  const t = await open({ as: student('سالم', 'car') }); const { page } = t;
  await t.click('open-book'); await t.click('map'); await t.wait(2800); await t.tap('node_car'); await t.until(() => t.store("(s) => s.stageId === 'car'"), 'فتح المرحلة من الخريطة');
  const yaw = () => page.evaluate(() => window.__book.yaw('problem_car')); await t.wait(1500); const a = await t.at('problem_car'), y0 = await yaw(); await t.swipe(a, { x: a.x + 120, y: a.y }); ok(Math.abs((await yaw()) - y0) > 0.3, 'السحب يدوّر السيارة'); ok(!(await t.id('answer').count()), 'السحب لا يفتح الغطاء');
  await t.tap('problem_car'); await page.waitForSelector('[data-id=answer]');
  ok(!/١٣٫٣|١٣٣٠٠|١٩/.test(await t.text()), 'لا إجابة ظاهرة قبل المحاولة');
  await page.fill('[data-id=answer]', 'أ'); await t.click('check'); ok((await t.text()).includes('اكتب عددًا'), 'إدخال غير عددي'); eq((await t.progress()).answers.length, 0, 'الإدخال غير العددي ليس محاولة');
  await t.answer('2442.7'); ok((await page.locator('.hint').innerText()).includes('جمعت'), 'تلميح مناسب للخطأ'); ok(!/١٣٫٣/.test(await t.text()), 'التلميح لا يكشف الحل');
  await t.answer('13,3'); await t.answer('١٣٣٠'); ok((await page.locator('.hint').innerText()).includes('١٠٠'), 'تلميح التحويل'); await t.click('hint'); await t.answer('١٣٣٠٠'); await t.answer('19');
  await page.waitForSelector('.reward', { timeout: 20000 }); const p = await t.progress(); eq(p.stages.car.stars, 2, 'نجمتان مع خطأين وتلميح'); eq(p.answers.map((x) => x.ok), [false, true, false, true, true], 'سجل المحاولات');
  await t.click('continue'); await t.until(() => t.store("(s) => s.stageId === 'lab'"), 'المرحلة التالية'); t.clean();
}
