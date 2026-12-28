import { open, ok, student } from './kit.mjs';
import lab from './lab.mjs';
/** هاتف بشاشة لمس: فتح الكتاب وقلبه بالإصبع، والتنقل بين الصفحتين، والمطابقة بالسحب. */
export default async function () {
  const t = await open({ mobile: true, as: student('ريم', 'match') }); const { page } = t;
  await t.wait(800); const c = await t.at('cover', 0.3, 0.5); await t.swipe(c, { x: c.x + 200, y: c.y }); await t.until(() => t.store('(s) => s.spread === 1'), 'فتح الغلاف بالإصبع'); await t.wait(600);
  await t.tap('page_contents', 0.5, 0.29); await t.until(() => t.store('(s) => s.spread === 2'), 'فتح الدرس'); await t.click('next-page'); await t.wait(900); ok(await t.store("(s) => s.page === 'left'"), 'الصفحة المقابلة في الهاتف'); await t.tap('page_left', 0.17, 0.12); await page.waitForSelector('.card'); await page.click('.card .x');
  await t.click('next-page'); await t.until(() => t.store('(s) => s.spread === 3'), 'الخريطة'); await t.click('stage-match'); await t.wait(1800); await page.click('.bubble [aria-label="أغلق"]').catch(() => {});
  await t.drag('tool_d', 'goal_potatoes'); await t.until(async () => (await t.id('points').innerText()) === '١٠', 'سحب باللمس'); await t.tap('tool_a'); await page.waitForSelector('.lens canvas'); await t.tap('goal_juice'); await t.until(async () => (await t.id('points').innerText()) === '٢٠', 'اختيار باللمس'); await t.click('leave'); t.clean();
}
export const mobileLab = () => lab(true);
