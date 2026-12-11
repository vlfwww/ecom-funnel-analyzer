import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';

const fontCandidates = [
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/fonts/Roboto-Regular.ttf'),
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
];

function fontPath() {
  return fontCandidates.find((p) => fs.existsSync(p)) || null;
}

function money(n) {
  return `${Number(n || 0).toLocaleString('ru-RU')} Br`;
}

function needSpace(doc, height) {
  if (doc.y + height > doc.page.height - 56) doc.addPage();
}

function drawBars(doc, title, items) {
  const rows = (items || []).filter((item) => item && Number.isFinite(Number(item.value)));
  if (!rows.length) return;
  const rowH = 20;
  needSpace(doc, 28 + rows.length * rowH);
  doc.fillColor('#202722').fontSize(14).text(title, 48, doc.y, { width: 500 });
  let y = doc.y + 8;
  const max = Math.max(1, ...rows.map((item) => Number(item.value)));
  for (const item of rows) {
    const value = Number(item.value);
    doc.fontSize(9).fillColor('#3d4741').text(String(item.label), 48, y, { width: 128, lineBreak: false });
    doc.rect(180, y + 1, 250, 12).fill('#e7ece9');
    const width = Math.round((value / max) * 250);
    if (width > 0) doc.rect(180, y + 1, width, 12).fill(item.color || '#187a68');
    doc.fillColor('#202722').fontSize(9).text(String(Math.round(value * 100) / 100), 438, y, { lineBreak: false });
    y += rowH;
  }
  doc.x = 48;
  doc.y = y + 6;
  doc.fillColor('#202722');
}

/** Брендированный PDF: шапка, выводы, таблицы из сохранённого отчёта. */
export function renderReportPdf(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const font = fontPath();
    if (font) doc.font(font);

    doc.rect(0, 0, doc.page.width, 72).fill('#187a68');
    doc.fillColor('#ffffff').fontSize(18).text('Ecom Funnel Analyzer', 48, 22);
    doc.fontSize(11).text(report.title, 48, 46);
    doc.fillColor('#202722');
    doc.moveDown(3);
    doc.fontSize(10).fillColor('#737b75').text(new Date(report.created_at).toLocaleString('ru-RU'));
    doc.moveDown(0.6);
    doc.fillColor('#202722').fontSize(12).text(report.summary, { lineGap: 3 });

    const payload = report.payload || {};
    if (payload.kpi) {
      doc.moveDown();
      doc.fontSize(14).text('Показатели');
      doc.moveDown(0.4);
      doc.fontSize(11);
      const rows = [
        ['Сессии', String(payload.kpi.sessions ?? '—')],
        ['Средний индекс', String(payload.kpi.avg_friction_100 ?? '—')],
        ['С фрустрацией', String(payload.kpi.frustrated ?? '—')],
        ['Средняя вероятность отказа', payload.kpi.avg_p_abandon != null ? `${Math.round(payload.kpi.avg_p_abandon * 100)}%` : '—'],
      ];
      for (const [k, v] of rows) doc.text(`${k}: ${v}`);
    }
    drawBars(doc, 'Распределение сессий', payload.charts?.distribution);
    drawBars(doc, 'Сессии по дням', payload.charts?.dynamics);
    if (payload.economics) {
      doc.moveDown();
      doc.fontSize(14).text('Экономический эффект');
      doc.moveDown(0.4);
      doc.fontSize(11);
      doc.text(`Выручка в выборке: ${money(payload.economics.revenue)}`);
      doc.text(`Средний чек: ${money(payload.economics.average_order)}`);
      doc.text(`Конверсия: ${Math.round((payload.economics.conversion || 0) * 1000) / 10}%`);
      doc.text(`Ожидаемая дополнительная выручка: ${money(payload.economics.extra_revenue)}`);
      doc.moveDown(0.3);
      doc.fontSize(10).fillColor('#737b75').text(payload.economics.assumption || '');
      doc.fillColor('#202722');
      drawBars(doc, 'Выручка и оценка прироста', [
        { label: 'Выручка', value: Number(payload.economics.revenue || 0), color: '#187a68' },
        { label: 'Оценка прироста', value: Number(payload.economics.extra_revenue || 0), color: '#d4a017' },
      ]);
    }
    if (Array.isArray(payload.sessions) && payload.sessions.length) {
      drawBars(
        doc,
        'Индекс затруднений',
        payload.sessions.slice(0, 8).map((row, index) => ({
          label: String(row.id).slice(0, 8),
          value: Number(row.friction_score_100 || 0),
          color: index % 2 ? '#3d8f86' : '#187a68',
        })),
      );
      doc.moveDown();
      doc.fontSize(14).text('Сессии');
      doc.moveDown(0.4);
      doc.fontSize(10);
      for (const row of payload.sessions.slice(0, 12)) {
        const p = row.p_abandon == null ? '—' : `${Math.round(row.p_abandon * 100)}%`;
        doc.text(`${String(row.id).slice(0, 8)}   индекс ${row.friction_score_100 ?? '—'}   P отказа ${p}   ${row.status_label || row.status || ''}`);
      }
    }
    if (Array.isArray(payload.alerts) && payload.alerts.length) {
      doc.moveDown();
      doc.fontSize(14).text('Автоматические действия');
      doc.moveDown(0.4);
      doc.fontSize(10);
      for (const alert of payload.alerts.slice(0, 8)) {
        const id = alert.session_id ? `${String(alert.session_id).slice(0, 8)}  ` : '';
        doc.text(`• ${id}${alert.message}`);
      }
    }
    doc.moveDown(2);
    doc.fontSize(9).fillColor('#737b75').text('Сформировано автоматически по шаблону отчёта. Столбцы построены по данным кабинета на момент сборки.');
    doc.end();
  });
}
