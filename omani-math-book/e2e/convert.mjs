import { open, ok, eq, student } from './kit.mjs';
export default async function () {
  const t = await open({ as: student('ليان', 'convert') }); const { page } = t, res = () => t.id('result').innerText();
  await t.click('open-book'); await t.click('map'); await t.wait(1500); await t.tap('node_convert'); await t.until(() => t.store("(s) => s.stageId === 'convert'"), 'دخول الغرفة'); await t.wait(1500);
  ok(!(await t.id('run').count()), 'الآلة مقفلة قبل البوابتين'); await t.tap('gate_mass'); await t.click('gate-capacity'); await page.waitForSelector('[data-id=run]');
  await page.fill('[data-id=machine-value]', '2.5'); await t.click('from-l'); eq(await t.id('to-ml').getAttribute('aria-pressed'), 'true', 'الوحدة الهدف تتبع المصدر'); await t.click('to-g'); await t.click('run'); ok((await page.locator('.hint').innerText()).includes('لا نحوّل'), 'منع خلط الكتلة والسعة');
  await t.click('to-ml'); await t.click('run'); await t.until(() => t.id('result').count(), 'نتيجة الآلة'); eq(await res(), '٢٫٥ لتر = ٢٥٠٠ مل', 'ناتج التحويل');
  await t.click('from-g'); await page.fill('[data-id=machine-value]', '٦٨'); await t.click('run'); await t.until(async () => (await t.id('result').count()) && (await res()) === '٦٨ غم = ٠٫٠٦٨ كغم', 'تحويل عكسي');
  await t.click('challenges'); ok(!/١٣٠٠ غم/.test(await t.text()), 'لا جواب قبل المحاولة'); await t.answer('١٣٠'); await page.waitForSelector('.hint'); ok(!/١٣٠٠/.test(await page.locator('.hint').innerText()), 'التلميح لا يكشف الجواب');
  for (const v of ['1300', '٣٣٠', '٠٫٩٥', '0.025']) { await t.answer(v); await t.until(() => t.id('next').count(), `التحدي ${v}`); await t.click('next'); }
  await t.click('finish'); await page.waitForSelector('.reward'); eq((await t.progress()).stages.convert.stars, 3, 'نجوم التحويل'); t.clean();
}
