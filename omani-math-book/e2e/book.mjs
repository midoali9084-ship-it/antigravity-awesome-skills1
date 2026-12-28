import { open, ok, eq } from './kit.mjs';
/** الدخول، فتح الغلاف بالسحب، الفهرس، لمس عناصر الصفحة، القلب، القفل، ثم انبثاق الصفحة. */
export default async function () {
  const t = await open(); const { page } = t;
  await page.fill('[name=name]', 'سارة'); await page.fill('[name=section]', '٦/١'); await t.click('login'); await t.wait(1200);
  const c = await t.at('cover', 0.2, 0.5); await t.swipe(c, { x: c.x + 330, y: c.y }); await t.until(() => t.store('(s) => s.spread === 1'), 'فتح الغلاف بالسحب');
  await t.tap('page_contents', 0.5, 0.38); await t.until(() => t.store("(s) => s.spread === 2 && s.lesson.id !== '17-1'"), 'لمس درس آخر يفتحه'); await t.wait(1500);
  await page.evaluate(() => window.__book.store.getState().go(1)); await t.until(() => t.store('(s) => s.spread === 1'), 'العودة إلى الفهرس'); await t.wait(1800);
  await t.tap('page_contents', 0.5, 0.29); await t.until(() => t.store("(s) => s.spread === 2 && s.lesson.id === '17-1'"), 'اختيار الدرس ينقل إلى صفحته'); await t.wait(2000);
  await t.tap('page_left', 0.82, 0.12); await page.waitForSelector('.card'); ok((await page.locator('.card').innerText()).includes('٢٧٥ غم'), 'بطاقة المكوّن ٤'); await page.click('.card .x');
  await t.tap('page_left', 0.83, 0.66); await page.waitForSelector('.card canvas'); ok(!(await page.locator('.card').innerText()).includes('١٨٠٠'), 'القراءة لا تُكشف'); await page.click('.card .x');
  await t.tap('page_right', 0.6, 0.512); await t.wait(200); ok((await page.locator('.bubble').innerText()).includes('السعة'), 'مفردة تُنطق وتظهر');
  await t.click('zoom-page'); await t.wait(900); await t.click('other-page'); await t.click('zoom-page'); await t.wait(900);
  const l = await t.at('page_left', 0.1, 0.35); await t.swipe(l, { x: l.x + 330, y: l.y }); await t.until(() => t.store('(s) => s.spread === 3'), 'قلب الصفحة بالسحب إلى الخريطة'); await t.wait(1500);
  await t.tap('node_lab'); await t.wait(200); eq(await t.store('(s) => s.stageId'), null, 'المرحلة المقفلة لا تُفتح');
  const r = await t.at('page_map_right', 0.9, 0.2); await t.swipe(r, { x: r.x - 330, y: r.y }); await t.until(() => t.store('(s) => s.spread === 2'), 'الرجوع بالسحب');
  await t.tap('page_right', 0.2, 0.31); await t.until(() => t.store("(s) => s.stageId === 'intro'"), 'لمس السيارة يبدأ الانبثاق');
  await t.wait(4500); await t.until(() => page.evaluate(() => !!window.__book.at('start_sign')), 'اللوحة التفاعلية'); await t.wait(6500); await t.tap('start_sign'); await t.until(() => t.store("(s) => s.stageId === 'car'"), 'زر المشهد يبدأ المغامرة');
  const p = await t.progress(); eq(p.stages.intro.stars, 3, 'نجوم البداية'); ok((await t.store('(s) => s.student.badges')).includes('17-1/explorer'), 'شارة المستكشف');
  await t.wait(700); await page.reload(); await page.waitForSelector('.loader.done', { state: 'attached', timeout: 40000 }); eq(await t.store('(s) => s.student.name'), 'سارة', 'الحفظ بعد إعادة التحميل'); ok((await t.progress()).stages.intro, 'التقدم محفوظ');
  t.clean();
}
