import { open, ok, eq, student } from './kit.mjs';
const T = { powder_b: 'w', juice: 'a', potatoes: 'd', jug: 'k', carrots: 'h', glass: 'b', onions: 'z', cup: 'hh', powder_a: 'y', jerrycan: 'j', powder_c: 't', spoon: 'l' };
export default async function () {
  const t = await open({ as: student('أحمد', 'match') }); const { page } = t, pts = () => t.id('points').innerText();
  await t.click('open-book'); await t.click('map'); await t.wait(1500); await t.tap('node_match'); await t.until(() => t.store("(s) => s.stageId === 'match'"), 'دخول المطابقة'); await t.wait(1800); await page.click('.bubble [aria-label="أغلق"]').catch(() => {});
  await t.drag('tool_a', 'goal_potatoes'); await page.waitForSelector('.hint'); ok((await page.locator('.hint').innerText()).includes('الميزان'), 'إشارة توضيحية عند الخطأ'); eq(await pts(), '٠', 'لا نقاط للخطأ'); await t.wait(800);
  await t.drag('tool_d', 'goal_potatoes'); await t.until(async () => (await pts()) === '٥', '٥ نقاط بعد محاولة خاطئة');
  await t.drag('tool_a', 'goal_juice'); await t.until(async () => (await pts()) === '١٥', '١٠ نقاط من أول محاولة');
  await t.click('timer'); await t.wait(1300); ok((await t.text()).includes('٣:٥'), 'المؤقت يعمل'); await t.click('timer');
  await t.click('retry'); await t.wait(1500); eq(await pts(), '٠', 'إعادة المحاولة تصفّر النقاط');
  t.clean();
}
export async function rounds() {
  const t = await open({ as: student('أحمد', 'match') }); const { page } = t, pts = () => t.id('points').innerText(); await t.store("(s) => { s.enter('match'); }"); await t.wait(1800); await page.click('.bubble [aria-label="أغلق"]', { timeout: 2000 }).catch(() => {});
  const rounds = [['powder_b', 'juice', 'potatoes', 'jug'], ['carrots', 'glass', 'onions', 'cup'], ['powder_a', 'jerrycan', 'powder_c', 'spoon']];
  let score = 0; for (const [r, items] of rounds.entries()) { await t.until(async () => page.evaluate((x) => !!window.__book.at(x), `tool_${T[items[0]]}`), `الجولة ${r + 1}`); await t.wait(1300);
    for (const [k, i] of items.entries()) { if ((r + k) % 2) { await t.tap(`tool_${T[i]}`); await page.waitForSelector('.lens canvas'); await t.tap(`goal_${i}`); } else await t.drag(`tool_${T[i]}`, `goal_${i}`); score += 10; const want = String(score).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]); await t.until(async () => (await pts()) === want, `مطابقة ${i}`); } }
  await page.waitForSelector('.reward'); const p = await t.progress(); eq([p.stages.match.stars, p.stages.match.score], [3, 100], 'النتيجة الكاملة'); ok((await t.store('(s) => s.student.badges')).includes('17-1/reader'), 'شارة قارئ التدريج'); t.clean();
}
