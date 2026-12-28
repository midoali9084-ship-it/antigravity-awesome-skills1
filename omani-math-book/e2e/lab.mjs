import { open, ok, eq, student } from './kit.mjs';
export default async function (mobile = false) {
  const t = await open({ as: student('مريم', 'lab'), mobile }); const { page } = t, n = () => page.evaluate(() => document.querySelector('.bars').innerText);
  await t.click('open-book'); await t.click('map'); await t.wait(1500); if (mobile) await t.click('stage-lab'); else await t.tap('node_lab'); await t.until(() => t.store("(s) => s.stageId === 'lab'"), 'دخول المختبر'); await t.wait(1500); await page.click('.bubble [aria-label="أغلق"]').catch(() => {});
  await t.drag('item_potatoes', 'lab_capacity'); await page.waitForSelector('.hint'); ok((await page.locator('.hint').innerText()).includes('الميزان'), 'الأداة الخطأ تُرفض مع توضيح'); ok(await t.id('finish').isDisabled(), 'لا إنهاء قبل القياس'); await t.wait(700);
  const measured = async (a, b) => { await t.until(async () => (await n()).includes(a), `قياس ${b}`); };
  await t.drag('item_potatoes', 'lab_mass'); await measured('١ من ٦', 'البطاطس بالسحب'); ok((await t.text()).includes('١٣٠٠ غم'), 'قراءة الميزان');
  await t.drag('item_juice', 'lab_capacity'); await t.until(async () => (await t.text()).includes('١٨٠٠ مل'), 'صب العصير'); await t.wait(900);
  await t.tap('item_onions'); await page.waitForSelector('[data-id=use-scale]'); ok((await t.text()).includes('١٫٧٢ كغم'), 'قيمة الكتاب'); await t.click('hear'); await t.wait(900);
  if (!mobile) { const p = await t.at('look_item'); await page.mouse.move(p.x, p.y); await page.mouse.wheel(0, -400); await t.wait(300); ok((await page.evaluate(() => window.__book.zoom())) > 1.2, 'التكبير بالعجلة'); }
  await t.click('use-beaker'); await page.waitForSelector('.hint'); await t.click('use-scale'); await t.until(async () => (await n()).includes('٢ من ٦'), 'البصل بالأزرار');
  await t.tap('item_cup'); await page.waitForSelector('[data-id=close-look]'); await t.click('close-look'); await t.wait(900);
  t.clean();
}
const MASS = ['potatoes', 'carrots', 'onions', 'powder_a', 'powder_b', 'powder_c'];
/** يقيس المكوّنات الاثني عشر كلها: ٣ نجوم وشارة العالِم. */
export async function items() {
  const list = [...MASS, 'cup', 'spoon', 'jug', 'glass', 'jerrycan', 'juice'];
  const t = await open({ as: student('مريم', 'lab') }); const { page } = t; await t.store("(s) => { s.enter('lab'); }"); await t.wait(1500); await page.click('.bubble [aria-label="أغلق"]', { timeout: 2000 }).catch(() => {});
  for (const i of list) { const k = (await t.progress()).answers.length; await t.tap(`item_${i}`); await t.until(() => t.id('use-scale').count(), `فحص ${i}`); await t.click(MASS.includes(i) ? 'use-scale' : 'use-beaker'); await t.until(async () => (await t.progress()).answers.length > k, `قياس ${i}`); await t.until(async () => !(await t.id('use-scale').count()) && !(await t.text()).includes('جارٍ'), `انتهاء ${i}`); }
  await t.click('finish'); await page.waitForSelector('.reward'); eq((await t.progress()).stages.lab.stars, 3, 'نجوم المختبر'); ok((await t.store('(s) => s.student.badges')).includes('17-1/scientist'), 'شارة العالِم'); await t.click('reward-map'); await t.until(() => t.store('(s) => !s.stageId && s.spread === 3'), 'الرجوع إلى الخريطة'); t.clean();
}
