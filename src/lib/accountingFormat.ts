import { jsPDF } from 'jspdf';
import type {
  AccountCategory,
  AccountWithBalance,
  CounterpartyType,
  EntryType,
  FinancialReportsPayload,
  InvoiceRecord,
  Organization,
} from '../types';

export function formatMoney(amount: number, showCurrency = true): string {
  const rounded = Math.round(amount || 0);
  const absStr = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const signed = rounded < 0 ? `-${absStr}` : absStr;
  return showCurrency ? `${signed} so‘m` : signed;
}

export function formatCompactMoney(amount: number): string {
  const abs = Math.abs(amount || 0);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(2)} mlrd`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1)} mln`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)} ming`;
  }
  return `${sign}${Math.round(abs)}`;
}

export function formatUzDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return isoDate || '—';
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
}

export const CATEGORY_LABELS: Record<AccountCategory, string> = {
  asset: 'Aktivlar',
  liability: 'Majburiyatlar',
  equity: 'Xususiy kapital',
  revenue: 'Daromadlar',
  expense: 'Xarajatlar',
};

export const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  income: 'Kirim',
  expense: 'Chiqim',
  transfer: 'O‘tkazma',
  adjustment: 'Korrektirovka',
};

export const COUNTERPARTY_TYPE_LABELS: Record<CounterpartyType, string> = {
  customer: 'Xaridor',
  supplier: 'Yetkazib beruvchi',
  both: 'Hamkor (X/Y)',
  employee: 'Xodim',
  tax: 'Soliq / Davlat',
};

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Transliterate special Uzbek apostrophes so Helvetica in jsPDF renders cleanly without glyph artifacts
function pdfSafe(text: string): string {
  return (text || '')
    .replace(/[‘’`ʻʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/—/g, '-')
    .replace(/≠/g, '!=');
}

export function exportInvoicePdf(invoice: InvoiceRecord, org: Organization): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFillColor(13, 110, 82);
  doc.rect(0, 0, 210, 6, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafe(`HISOB-FAKTURA #${invoice.invoice_number}`), 16, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(pdfSafe(`Sana: ${formatUzDate(invoice.issue_date)}   |   To'lov muddati: ${formatUzDate(invoice.due_date)}`), 16, 29);

  // Two columns: Supplier & Buyer
  const isOutgoing = invoice.direction === 'outgoing';
  doc.setDrawColor(226, 232, 240);
  doc.line(16, 34, 194, 34);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(isOutgoing ? 'YETKAZIB BERUVCHI:' : 'BUYURTMACHI:', 16, 42);
  doc.text(isOutgoing ? 'XARIDOR / BUYURTMACHI:' : 'YETKAZIB BERUVCHI:', 110, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(pdfSafe(org.name), 16, 48);
  doc.text(pdfSafe(`STIR: ${org.stir || '—'}`), 16, 53);
  doc.text(pdfSafe(`H/R: ${org.bank_account || '—'}`), 16, 58);
  doc.text(pdfSafe(`Bank: ${org.bank_name || '—'} (MFO: ${org.mfo || '—'})`), 16, 63);

  doc.text(pdfSafe(invoice.counterparty_name || 'Ko‘rsatilmagan'), 110, 48);
  doc.text(pdfSafe(`STIR: ${invoice.counterparty_stir || '—'}`), 110, 53);
  doc.text(pdfSafe(`Holat: ${invoice.status === 'paid' ? "To'langan" : invoice.status === 'overdue' ? "Muddati o'tgan" : 'Kutilmoqda'}`), 110, 58);

  // Table header
  let y = 76;
  doc.setFillColor(241, 245, 249);
  doc.rect(16, y, 178, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('#', 18, y + 5.5);
  doc.text('Tovar / Xizmat nomi', 26, y + 5.5);
  doc.text('Birlik', 112, y + 5.5);
  doc.text('Soni', 130, y + 5.5, { align: 'right' });
  doc.text('Narxi', 160, y + 5.5, { align: 'right' });
  doc.text('Summa (UZS)', 192, y + 5.5, { align: 'right' });

  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  invoice.items.forEach((item, idx) => {
    doc.text(String(idx + 1), 18, y + 4);
    doc.text(pdfSafe(item.description.slice(0, 48)), 26, y + 4);
    doc.text(pdfSafe(item.unit), 112, y + 4);
    doc.text(String(item.quantity), 130, y + 4, { align: 'right' });
    doc.text(pdfSafe(formatMoney(item.unit_price, false)), 160, y + 4, { align: 'right' });
    doc.text(pdfSafe(formatMoney(item.line_total, false)), 192, y + 4, { align: 'right' });
    doc.setDrawColor(241, 245, 249);
    doc.line(16, y + 7, 194, y + 7);
    y += 9;
  });

  y += 6;
  doc.setFontSize(10);
  doc.text('QQSsiz summa:', 142, y, { align: 'right' });
  doc.text(pdfSafe(formatMoney(invoice.subtotal)), 192, y, { align: 'right' });
  y += 6;
  doc.text(`QQS (${invoice.include_vat ? invoice.vat_rate : 0}%):`, 142, y, { align: 'right' });
  doc.text(pdfSafe(formatMoney(invoice.vat_amount)), 192, y, { align: 'right' });
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('JAMI TO‘LOV:', 142, y, { align: 'right' });
  doc.text(pdfSafe(formatMoney(invoice.total_amount)), 192, y, { align: 'right' });

  if (invoice.notes) {
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(pdfSafe(`Izoh: ${invoice.notes}`), 16, y);
  }

  // Signatures
  const sigY = Math.max(y + 24, 235);
  doc.setDrawColor(203, 213, 225);
  doc.line(16, sigY, 90, sigY);
  doc.line(120, sigY, 194, sigY);
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(pdfSafe(`Rahbar: ${org.director_name || '________________'}`), 16, sigY + 5);
  doc.text(pdfSafe(`Bosh buxgalter: ${org.accountant_name || '________________'}`), 120, sigY + 5);

  doc.save(`${invoice.invoice_number}.pdf`);
}

export function exportTrialBalancePdf(
  org: Organization,
  accounts: AccountWithBalance[],
  reports: FinancialReportsPayload,
  fromDate: string,
  toDate: string
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFillColor(13, 110, 82);
  doc.rect(0, 0, 297, 5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafe(`${org.name} — AYLANMA-QOLDIQ VEDOMOSTI`), 14, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const periodLabel = fromDate || toDate ? `Davr: ${fromDate || '...'} - ${toDate || '...'}` : `Moliya yili: ${org.fiscal_year}`;
  doc.text(pdfSafe(`STIR: ${org.stir || '—'}   |   ${periodLabel}   |   Valyuta: ${org.currency}`), 14, 23);

  let y = 30;
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, 269, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Kod', 16, y + 5.5);
  doc.text('Schyot nomi', 32, y + 5.5);
  doc.text('Bosh. Debet', 142, y + 5.5, { align: 'right' });
  doc.text('Bosh. Kredit', 170, y + 5.5, { align: 'right' });
  doc.text('Aylanma D', 198, y + 5.5, { align: 'right' });
  doc.text('Aylanma K', 226, y + 5.5, { align: 'right' });
  doc.text('Oxir. Debet', 254, y + 5.5, { align: 'right' });
  doc.text('Oxir. Kredit', 281, y + 5.5, { align: 'right' });

  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);

  const activeAccounts = accounts.filter(
    (a) =>
      a.opening_debit !== 0 ||
      a.opening_credit !== 0 ||
      a.period_debit !== 0 ||
      a.period_credit !== 0 ||
      a.closing_debit !== 0 ||
      a.closing_credit !== 0
  );

  for (const acc of activeAccounts) {
    if (y > 186) {
      doc.addPage();
      y = 18;
    }
    doc.text(acc.code, 16, y + 4);
    doc.text(pdfSafe(acc.name.slice(0, 46)), 32, y + 4);
    doc.text(formatMoney(acc.opening_debit, false), 142, y + 4, { align: 'right' });
    doc.text(formatMoney(acc.opening_credit, false), 170, y + 4, { align: 'right' });
    doc.text(formatMoney(acc.period_debit, false), 198, y + 4, { align: 'right' });
    doc.text(formatMoney(acc.period_credit, false), 226, y + 4, { align: 'right' });
    doc.text(formatMoney(acc.closing_debit, false), 254, y + 4, { align: 'right' });
    doc.text(formatMoney(acc.closing_credit, false), 281, y + 4, { align: 'right' });
    doc.setDrawColor(241, 245, 249);
    doc.line(14, y + 6, 283, y + 6);
    y += 7;
  }

  y += 2;
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, 269, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  const t = reports.trialBalanceTotals;
  doc.text('JAMI:', 16, y + 5.5);
  doc.text(formatMoney(t.openingDebit, false), 142, y + 5.5, { align: 'right' });
  doc.text(formatMoney(t.openingCredit, false), 170, y + 5.5, { align: 'right' });
  doc.text(formatMoney(t.periodDebit, false), 198, y + 5.5, { align: 'right' });
  doc.text(formatMoney(t.periodCredit, false), 226, y + 5.5, { align: 'right' });
  doc.text(formatMoney(t.closingDebit, false), 254, y + 5.5, { align: 'right' });
  doc.text(formatMoney(t.closingCredit, false), 281, y + 5.5, { align: 'right' });

  doc.save(`aylanma-qoldiq-${org.fiscal_year}.pdf`);
}
