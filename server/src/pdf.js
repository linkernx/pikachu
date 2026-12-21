/* Minimal dependency-free PDF writer for RibhLife statements.
   English labels + Helvetica (WinAnsi): embedding/shaping a Bangla
   font is impractical here, so non-Latin text is sanitised by the
   caller and amounts are written as "Tk". Real PDF bytes, multi-page,
   deterministic for identical input (no timestamps inside). */

const escPdf = s => String(s ?? '')
  .replace(/[^\x20-\x7E]/g, '')
  .replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

export const pdfText = (v, fallback = '') => {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim();
  const ascii = s.replace(/[^\x20-\x7E]/g, '').replace(/\s+/g, ' ').trim();
  return ascii.length >= 2 ? ascii : fallback;
};

const wrap = (text, max) => {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > max && line) { lines.push(line); line = w; }
    else line = (line + ' ' + w).trim();
    while (line.length > max) { lines.push(line.slice(0, max)); line = line.slice(max); }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
};

/* doc: { title, subtitle, meta: [[k,v]...], summary: [[k,v]...],
          columns: [{label,x,width,align}], rows: [[cell...]...],
          footerNote }
   Amount cells are pre-formatted strings by the caller. */
export function buildStatementPdf(doc) {
  const PAGE_W = 595, PAGE_H = 842, M = 42;
  const pages = [];
  let ops = [];
  let y = 0;
  const text = (x, yy, size, bold, s, align = 'left') => {
    const str = escPdf(s);
    const w = str.length * size * (bold ? 0.56 : 0.52);
    const xx = align === 'right' ? x - w : x;
    ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${xx.toFixed(1)} ${yy.toFixed(1)} Td (${str}) Tj ET`);
  };
  const line = (x1, x2, yy, gray = 0.85) => {
    ops.push(`${gray} G 0.7 w ${x1} ${yy} m ${x2} ${yy} l S 0 G`);
  };
  const header = () => {
    ops = [];
    /* Teal brand bar */
    ops.push(`0.03 0.45 0.42 rg 0 ${PAGE_H - 64} ${PAGE_W} 64 re f 0 g`);
    text(M, PAGE_H - 40, 20, true, 'RibhLife');
    text(M, PAGE_H - 54, 9, false, 'Profit in Every Step  |  ribhlife.com');
    text(PAGE_W - M, PAGE_H - 40, 13, true, doc.title, 'right');
    if (doc.subtitle) text(PAGE_W - M, PAGE_H - 54, 9, false, doc.subtitle, 'right');
    y = PAGE_H - 92;
  };
  const newPage = () => { pages.push(ops.join('\n')); header(); };
  const ensure = need => { if (y - need < M + 24) newPage(); };

  header();
  for (const [k, v] of doc.meta || []) {
    ensure(16);
    text(M, y, 10, true, k + ':');
    text(M + 150, y, 10, false, v);
    y -= 16;
  }
  y -= 6; line(M, PAGE_W - M, y); y -= 20;
  if (doc.summary?.length) {
    text(M, y, 12, true, 'Summary'); y -= 18;
    for (const [k, v] of doc.summary) {
      ensure(16);
      text(M, y, 10.5, false, k);
      text(PAGE_W - M, y, 10.5, true, v, 'right');
      y -= 16;
    }
    y -= 6; line(M, PAGE_W - M, y); y -= 22;
  }
  const cols = doc.columns || [];
  const colHeader = () => {
    ensure(30);
    for (const c of cols)
      text(c.align === 'right' ? c.x + c.width : c.x, y, 9.5, true, c.label, c.align);
    y -= 6; line(M, PAGE_W - M, y, 0.6); y -= 16;
  };
  if (cols.length) colHeader();
  for (const row of doc.rows || []) {
    const cellLines = cols.map((c, i) =>
      wrap(row[i] ?? '', Math.max(6, Math.floor(c.width / 5.4))));
    const height = Math.max(...cellLines.map(l => l.length)) * 12 + 5;
    if (y - height < M + 24) { newPage(); if (cols.length) colHeader(); }
    cols.forEach((c, i) => {
      cellLines[i].forEach((ln, j) =>
        text(c.align === 'right' ? c.x + c.width : c.x, y - j * 12, 9.5, false, ln, c.align));
    });
    y -= height;
    line(M, PAGE_W - M, y + 3, 0.93);
  }
  if (!(doc.rows || []).length) {
    ensure(20);
    text(M, y, 10.5, false, 'No entries in this period.');
    y -= 20;
  }
  if (doc.footerNote) {
    y -= 10;
    for (const ln of wrap(doc.footerNote, 105)) {
      ensure(14);
      text(M, y, 8.5, false, ln);
      y -= 13;
    }
  }
  pages.push(ops.join('\n'));

  /* Assemble objects: catalog, pages, fonts, per-page content. */
  const objects = [];
  const add = body => { objects.push(body); return objects.length; };
  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const fontBoldId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const pageIds = [];
  const contentIds = pages.map((content, i) => {
    const footer = `BT /F1 8 Tf ${M} 28 Td (RibhLife statement - page ${i + 1} of ${pages.length}) Tj ET`;
    const stream = content + '\n' + footer;
    return add(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`);
  });
  const pagesId = objects.length + pages.length + 1;
  pages.forEach((_, i) => {
    pageIds.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /Font << /F1 ${fontId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentIds[i]} 0 R >>`));
  });
  add(`<< /Type /Pages /Kids [${pageIds.map(id => id + ' 0 R').join(' ')}] /Count ${pages.length} >>`);
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let out = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefAt = Buffer.byteLength(out);
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++)
    out += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}
