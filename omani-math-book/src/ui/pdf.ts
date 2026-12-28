/** يحوّل عنصرًا في الصفحة إلى PDF بحجم A4، مع تقسيم التقرير الطويل على صفحات. المتصفح هو من يشكّل النص العربي. */
export async function toPdf(el: HTMLElement, file: string, landscape = false) {
  const [{ default: shot }, { jsPDF }] = await Promise.all([import('html2canvas-pro'), import('jspdf')]);
  const c = await shot(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
  const pdf = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4', compress: true }), W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight(), m = landscape ? 0 : 8;
  const px = c.width / (W - 2 * m), max = Math.floor((H - 2 * m) * px); let y = 0;
  // نقاط قطع آمنة: بين الصفوف لا في منتصفها
  const top = el.getBoundingClientRect().top, cuts = [...el.querySelectorAll('[data-cut], tr, h3, li')].map((x) => (x.getBoundingClientRect().top - top) * 2);
  while (y < c.height - 2) {
    let end = Math.min(c.height, y + max); if (end < c.height) { const safe = cuts.filter((k) => k > y + max * 0.4 && k <= end); if (safe.length) end = Math.floor(Math.max(...safe)); }
    const s = document.createElement('canvas'); s.width = c.width; s.height = end - y; const g = s.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, s.width, s.height); g.drawImage(c, 0, -y);
    if (y) pdf.addPage(); pdf.addImage(s.toDataURL('image/jpeg', 0.93), 'JPEG', m, m, W - 2 * m, (end - y) / px); y = end;
  }
  // داخل صفحة منشورة على claude.ai يمر التنزيل عبر قدرتها الخاصة؛ وفي أي استضافة أخرى تنزيل عادي
  const host = (window as { claude?: { use?: (n: string) => Promise<{ save(o: { filename: string; data: Blob }): Promise<unknown> } | null> } }).claude;
  if (host?.use) { const d = await Promise.race([host.use('downloads'), new Promise<null>((r) => setTimeout(r, 8000, null))]); if (!d) throw new Error('التنزيل غير متاح هنا'); await d.save({ filename: file, data: pdf.output('blob') }); } else pdf.save(file);
  return pdf;
}
