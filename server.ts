import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { accDb, seedAccountingDatabaseIfEmpty } from './server/accountingDb.ts';
import {
  buildAccountingPayload,
  createOrganizationWithAccounts,
  postJournalEntry,
} from './server/accountingService.ts';

dotenv.config();
seedAccountingDatabaseIfEmpty();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// ==========================================
// ACCOUNTING API ROUTES
// ==========================================

app.get('/api/accounting/bootstrap', (req: Request, res: Response) => {
  try {
    const orgIdRaw = req.query.orgId ? Number(req.query.orgId) : undefined;
    const fromDate = typeof req.query.from === 'string' ? req.query.from : undefined;
    const toDate = typeof req.query.to === 'string' ? req.query.to : undefined;

    const payload = buildAccountingPayload(
      orgIdRaw && Number.isInteger(orgIdRaw) ? orgIdRaw : undefined,
      fromDate,
      toDate
    );
    res.json(payload);
  } catch (err) {
    console.error('bootstrap error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Ma’lumotlarni yuklashda xatolik.' });
  }
});

// Organizations
app.post('/api/accounting/organizations', (req: Request, res: Response) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (name.length < 2) {
      res.status(400).json({ error: 'Korxona nomi kamida 2 ta belgi bo‘lishi kerak.' });
      return;
    }

    const orgId = createOrganizationWithAccounts({
      name,
      stir: typeof req.body?.stir === 'string' ? req.body.stir.trim() : '',
      oked: typeof req.body?.oked === 'string' ? req.body.oked.trim() : '',
      bank_name: typeof req.body?.bank_name === 'string' ? req.body.bank_name.trim() : '',
      mfo: typeof req.body?.mfo === 'string' ? req.body.mfo.trim() : '',
      bank_account: typeof req.body?.bank_account === 'string' ? req.body.bank_account.trim() : '',
      director_name: typeof req.body?.director_name === 'string' ? req.body.director_name.trim() : '',
      accountant_name: typeof req.body?.accountant_name === 'string' ? req.body.accountant_name.trim() : '',
      vat_rate: req.body?.vat_rate !== undefined ? Number(req.body.vat_rate) : 12,
      fiscal_year: req.body?.fiscal_year !== undefined ? Number(req.body.fiscal_year) : new Date().getFullYear(),
    });

    res.status(201).json({ id: orgId });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Korxona yaratishda xatolik.' });
  }
});

app.patch('/api/accounting/organizations/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const existing = accDb.prepare('SELECT * FROM organizations WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Korxona topilmadi.' });
    return;
  }

  const name = typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim() : String(existing.name);
  const stir = typeof req.body?.stir === 'string' ? req.body.stir.trim() : String(existing.stir || '');
  const oked = typeof req.body?.oked === 'string' ? req.body.oked.trim() : String(existing.oked || '');
  const bankName = typeof req.body?.bank_name === 'string' ? req.body.bank_name.trim() : String(existing.bank_name || '');
  const mfo = typeof req.body?.mfo === 'string' ? req.body.mfo.trim() : String(existing.mfo || '');
  const bankAccount = typeof req.body?.bank_account === 'string' ? req.body.bank_account.trim() : String(existing.bank_account || '');
  const directorName = typeof req.body?.director_name === 'string' ? req.body.director_name.trim() : String(existing.director_name || '');
  const accountantName = typeof req.body?.accountant_name === 'string' ? req.body.accountant_name.trim() : String(existing.accountant_name || '');
  const vatRate = req.body?.vat_rate !== undefined ? Math.max(0, Math.min(30, Number(req.body.vat_rate) || 0)) : Number(existing.vat_rate);
  const fiscalYear = req.body?.fiscal_year !== undefined ? Math.max(2000, Math.min(2100, Number(req.body.fiscal_year) || 2026)) : Number(existing.fiscal_year);

  accDb.prepare(`
    UPDATE organizations
    SET name = ?, stir = ?, oked = ?, bank_name = ?, mfo = ?, bank_account = ?,
        director_name = ?, accountant_name = ?, vat_rate = ?, fiscal_year = ?
    WHERE id = ?
  `).run(name, stir, oked, bankName, mfo, bankAccount, directorName, accountantName, vatRate, fiscalYear, id);

  res.json({ ok: true });
});

// Chart of Accounts
app.post('/api/accounting/accounts', (req: Request, res: Response) => {
  try {
    const orgId = Number(req.body?.org_id);
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const category = req.body?.category;
    const normalSide = req.body?.normal_side === 'credit' ? 'credit' : 'debit';
    const openingDebit = Math.max(0, Number(req.body?.opening_debit) || 0);
    const openingCredit = Math.max(0, Number(req.body?.opening_credit) || 0);

    if (!Number.isInteger(orgId) || orgId <= 0) {
      res.status(400).json({ error: 'Korxona tanlanmagan.' });
      return;
    }
    if (!/^[A-Z0-9]{3,10}$/.test(code)) {
      res.status(400).json({ error: 'Schyot kodi 3–10 ta raqam/harfdan iborat bo‘lishi kerak (masalan: 5120).' });
      return;
    }
    if (name.length < 2) {
      res.status(400).json({ error: 'Schyot nomi kiritilishi shart.' });
      return;
    }
    if (!['asset', 'liability', 'equity', 'revenue', 'expense'].includes(category)) {
      res.status(400).json({ error: 'Noto‘g‘ri schyot toifasi.' });
      return;
    }

    const dup = accDb.prepare('SELECT id FROM accounts WHERE org_id = ? AND code = ?').get(orgId, code);
    if (dup) {
      res.status(409).json({ error: `${code} schyoti allaqachon mavjud.` });
      return;
    }

    const result = accDb.prepare(`
      INSERT INTO accounts (org_id, code, name, category, normal_side, opening_debit, opening_credit, is_system)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0)
    `).run(orgId, code, name, category, normalSide, openingDebit, openingCredit);

    res.status(201).json({ id: Number(result.lastInsertRowid) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Schyot qo‘shishda xatolik.' });
  }
});

app.patch('/api/accounting/accounts/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const acc = accDb.prepare('SELECT * FROM accounts WHERE id = ?').get(id) as
    | { id: number; name: string; opening_debit: number; opening_credit: number }
    | undefined;
  if (!acc) {
    res.status(404).json({ error: 'Schyot topilmadi.' });
    return;
  }

  const name = typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim() : acc.name;
  const openingDebit = req.body?.opening_debit !== undefined ? Math.max(0, Number(req.body.opening_debit) || 0) : acc.opening_debit;
  const openingCredit = req.body?.opening_credit !== undefined ? Math.max(0, Number(req.body.opening_credit) || 0) : acc.opening_credit;

  accDb.prepare('UPDATE accounts SET name = ?, opening_debit = ?, opening_credit = ? WHERE id = ?').run(
    name,
    openingDebit,
    openingCredit,
    id
  );
  res.json({ ok: true });
});

app.delete('/api/accounting/accounts/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const acc = accDb.prepare('SELECT id, is_system FROM accounts WHERE id = ?').get(id) as
    | { id: number; is_system: number }
    | undefined;
  if (!acc) {
    res.status(404).json({ error: 'Schyot topilmadi.' });
    return;
  }
  if (acc.is_system === 1) {
    res.status(400).json({ error: 'Tizimdagi asosiy BHMS schyotini o‘chirish mumkin emas.' });
    return;
  }
  const used = accDb.prepare('SELECT id FROM journal_lines WHERE account_id = ? LIMIT 1').get(id);
  if (used) {
    res.status(400).json({ error: 'Ushbu schyotda provodkalar mavjudligi sababli o‘chirib bo‘lmaydi.' });
    return;
  }
  accDb.prepare('DELETE FROM accounts WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Counterparties
app.post('/api/accounting/counterparties', (req: Request, res: Response) => {
  const orgId = Number(req.body?.org_id);
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const type = req.body?.type;

  if (!Number.isInteger(orgId) || orgId <= 0 || name.length < 2) {
    res.status(400).json({ error: 'Kontragent nomi kamida 2 ta belgi bo‘lishi kerak.' });
    return;
  }
  if (!['customer', 'supplier', 'both', 'employee', 'tax'].includes(type)) {
    res.status(400).json({ error: 'Kontragent turi noto‘g‘ri.' });
    return;
  }

  const resIns = accDb.prepare(`
    INSERT INTO counterparties (org_id, name, type, stir, phone, email, bank_account, address)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    orgId,
    name,
    type,
    typeof req.body?.stir === 'string' ? req.body.stir.trim() : '',
    typeof req.body?.phone === 'string' ? req.body.phone.trim() : '',
    typeof req.body?.email === 'string' ? req.body.email.trim() : '',
    typeof req.body?.bank_account === 'string' ? req.body.bank_account.trim() : '',
    typeof req.body?.address === 'string' ? req.body.address.trim() : ''
  );

  res.status(201).json({ id: Number(resIns.lastInsertRowid) });
});

app.delete('/api/accounting/counterparties/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  accDb.prepare('DELETE FROM counterparties WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Journal Entries
app.post('/api/accounting/journal', (req: Request, res: Response) => {
  try {
    const orgId = Number(req.body?.org_id);
    const entryDate = typeof req.body?.entry_date === 'string' ? req.body.entry_date.trim() : '';
    const docNumber = typeof req.body?.doc_number === 'string' ? req.body.doc_number.trim() : '';
    const entryType = ['income', 'expense', 'transfer', 'adjustment'].includes(req.body?.entry_type)
      ? req.body.entry_type
      : 'adjustment';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const counterpartyId = req.body?.counterparty_id ? Number(req.body.counterparty_id) : null;
    const lines = Array.isArray(req.body?.lines) ? req.body.lines : [];

    if (!Number.isInteger(orgId) || orgId <= 0) {
      res.status(400).json({ error: 'Korxona aniqlanmadi.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
      res.status(400).json({ error: 'Operatsiya sanasi noto‘g‘ri.' });
      return;
    }
    if (description.length < 2) {
      res.status(400).json({ error: 'Operatsiya tavsifi kiritilishi shart.' });
      return;
    }

    const entryId = postJournalEntry({
      org_id: orgId,
      entry_date: entryDate,
      doc_number: docNumber,
      entry_type: entryType,
      description,
      counterparty_id: counterpartyId,
      lines: lines.map((l: Record<string, unknown>) => ({
        account_id: Number(l.account_id),
        debit: Number(l.debit) || 0,
        credit: Number(l.credit) || 0,
        line_memo: typeof l.line_memo === 'string' ? l.line_memo.trim() : '',
      })),
    });

    res.status(201).json({ id: entryId });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Provodkani saqlashda xatolik.' });
  }
});

app.delete('/api/accounting/journal/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const existing = accDb.prepare('SELECT id FROM journal_entries WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Provodka topilmadi.' });
    return;
  }
  accDb.prepare('DELETE FROM journal_entries WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Invoices
app.post('/api/accounting/invoices', (req: Request, res: Response) => {
  try {
    const orgId = Number(req.body?.org_id);
    const direction = req.body?.direction === 'incoming' ? 'incoming' : 'outgoing';
    const issueDate = typeof req.body?.issue_date === 'string' ? req.body.issue_date.trim() : new Date().toISOString().slice(0, 10);
    const dueDate = typeof req.body?.due_date === 'string' ? req.body.due_date.trim() : issueDate;
    const counterpartyId = req.body?.counterparty_id ? Number(req.body.counterparty_id) : null;
    const includeVat = Boolean(req.body?.include_vat);
    const vatRate = includeVat ? Math.max(0, Number(req.body?.vat_rate) || 12) : 0;
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';
    const autoPost = req.body?.auto_post !== false;
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!Number.isInteger(orgId) || orgId <= 0) {
      res.status(400).json({ error: 'Korxona aniqlanmadi.' });
      return;
    }
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Kamida 1 ta tovar yoki xizmat qatori kiritilishi shart.' });
      return;
    }

    const items: Array<{
      description: string;
      unit: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
    }> = rawItems.map((it: Record<string, unknown>) => {
      const description = typeof it.description === 'string' ? it.description.trim() : '';
      const unit = typeof it.unit === 'string' && it.unit.trim() ? it.unit.trim() : 'dona';
      const quantity = Math.max(0.01, Number(it.quantity) || 1);
      const unitPrice = Math.max(0, Number(it.unit_price) || 0);
      const lineTotal = Math.round(quantity * unitPrice);
      if (!description || unitPrice <= 0) {
        throw new Error('Har bir satrda nomi va narxi 0 dan katta bo‘lishi kerak.');
      }
      return { description, unit, quantity, unitPrice, lineTotal };
    });

    const subtotal = items.reduce((s, it) => s + it.lineTotal, 0);
    const vatAmount = includeVat ? Math.round((subtotal * vatRate) / 100) : 0;
    const totalAmount = subtotal + vatAmount;

    const year = issueDate.slice(0, 4) || String(new Date().getFullYear());
    const cnt = (accDb.prepare('SELECT COUNT(*) as cnt FROM invoices WHERE org_id = ?').get(orgId) as { cnt: number }).cnt;
    const prefix = direction === 'outgoing' ? 'SF' : 'KF';
    const customNum = typeof req.body?.invoice_number === 'string' && req.body.invoice_number.trim()
      ? req.body.invoice_number.trim()
      : `${prefix}-${year}-${String(cnt + 1).padStart(3, '0')}`;

    const invRes = accDb.prepare(`
      INSERT INTO invoices (
        org_id, invoice_number, direction, issue_date, due_date, counterparty_id, status,
        include_vat, vat_rate, subtotal, vat_amount, total_amount, paid_amount, notes
      ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, 0, ?)
    `).run(orgId, customNum, direction, issueDate, dueDate, counterpartyId, includeVat ? 1 : 0, vatRate, subtotal, vatAmount, totalAmount, notes);

    const invoiceId = Number(invRes.lastInsertRowid);
    const insItem = accDb.prepare(`
      INSERT INTO invoice_items (invoice_id, description, unit, quantity, unit_price, line_total)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const it of items) {
      insItem.run(invoiceId, it.description, it.unit, it.quantity, it.unitPrice, it.lineTotal);
    }

    if (autoPost) {
      const getAcc = (code: string) =>
        (accDb.prepare('SELECT id FROM accounts WHERE org_id = ? AND code = ?').get(orgId, code) as { id: number } | undefined)?.id;

      if (direction === 'outgoing') {
        const a4010 = getAcc('4010');
        const a9020 = getAcc('9020') || getAcc('9010');
        const a6410 = getAcc('6410');
        if (a4010 && a9020) {
          const lines: Array<{ account_id: number; debit: number; credit: number; line_memo: string }> = [
            { account_id: a4010, debit: totalAmount, credit: 0, line_memo: `${customNum} bo‘yicha xaridor qarzdorligi` },
          ];
          if (vatAmount > 0 && a6410) {
            lines.push({ account_id: a9020, debit: 0, credit: subtotal, line_memo: 'Sotuvdan sof tushum' });
            lines.push({ account_id: a6410, debit: 0, credit: vatAmount, line_memo: `QQS (${vatRate}%)` });
          } else {
            lines.push({ account_id: a9020, debit: 0, credit: totalAmount, line_memo: 'Sotuvdan tushum' });
          }
          postJournalEntry({
            org_id: orgId,
            entry_date: issueDate,
            doc_number: customNum,
            entry_type: 'income',
            description: `${customNum} chiqim hisob-fakturasi rasmiylashtirildi`,
            counterparty_id: counterpartyId,
            invoice_id: invoiceId,
            lines,
          });
        }
      } else {
        const a9420 = getAcc('9420') || getAcc('2910');
        const a6010 = getAcc('6010');
        if (a9420 && a6010) {
          postJournalEntry({
            org_id: orgId,
            entry_date: issueDate,
            doc_number: customNum,
            entry_type: 'expense',
            description: `${customNum} kirim hisob-fakturasi (xarid/xizmat)`,
            counterparty_id: counterpartyId,
            invoice_id: invoiceId,
            lines: [
              { account_id: a9420, debit: totalAmount, credit: 0, line_memo: `${customNum} bo‘yicha xarajat/kirim` },
              { account_id: a6010, debit: 0, credit: totalAmount, line_memo: 'Yetkazib beruvchi oldidagi qarz' },
            ],
          });
        }
      }
    }

    res.status(201).json({ id: invoiceId, invoice_number: customNum });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Hisob-faktura yaratishda xatolik.' });
  }
});

app.post('/api/accounting/invoices/:id/pay', (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const inv = accDb.prepare('SELECT * FROM invoices WHERE id = ?').get(id) as
      | {
          id: number;
          org_id: number;
          invoice_number: string;
          direction: 'outgoing' | 'incoming';
          counterparty_id: number | null;
          total_amount: number;
          paid_amount: number;
        }
      | undefined;

    if (!inv) {
      res.status(404).json({ error: 'Hisob-faktura topilmadi.' });
      return;
    }

    const remaining = Math.max(0, inv.total_amount - inv.paid_amount);
    if (remaining <= 0) {
      res.status(400).json({ error: 'Ushbu hisob-faktura allaqachon to‘liq to‘langan.' });
      return;
    }

    const amount = req.body?.amount !== undefined ? Math.min(remaining, Math.max(1, Number(req.body.amount))) : remaining;
    const payDate = typeof req.body?.pay_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.pay_date)
      ? req.body.pay_date
      : new Date().toISOString().slice(0, 10);
    const paymentMethodCode = req.body?.cash_account_code === '5010' ? '5010' : '5110';

    const newPaid = inv.paid_amount + amount;
    const nextStatus = newPaid >= inv.total_amount - 0.01 ? 'paid' : 'pending';

    accDb.prepare('UPDATE invoices SET paid_amount = ?, status = ? WHERE id = ?').run(newPaid, nextStatus, id);

    const getAcc = (code: string) =>
      (accDb.prepare('SELECT id FROM accounts WHERE org_id = ? AND code = ?').get(inv.org_id, code) as { id: number } | undefined)?.id;

    const cashAccId = getAcc(paymentMethodCode);
    if (inv.direction === 'outgoing') {
      const a4010 = getAcc('4010');
      if (cashAccId && a4010) {
        postJournalEntry({
          org_id: inv.org_id,
          entry_date: payDate,
          doc_number: `TP-${inv.invoice_number}`,
          entry_type: 'income',
          description: `${inv.invoice_number} hisob-fakturasi bo‘yicha to‘lov kelib tushdi`,
          counterparty_id: inv.counterparty_id,
          invoice_id: inv.id,
          lines: [
            { account_id: cashAccId, debit: amount, credit: 0, line_memo: `${paymentMethodCode} schyotiga kirim` },
            { account_id: a4010, debit: 0, credit: amount, line_memo: 'Xaridor qarzdorligi yopildi' },
          ],
        });
      }
    } else {
      const a6010 = getAcc('6010');
      if (cashAccId && a6010) {
        postJournalEntry({
          org_id: inv.org_id,
          entry_date: payDate,
          doc_number: `TP-${inv.invoice_number}`,
          entry_type: 'expense',
          description: `${inv.invoice_number} hisob-fakturasi bo‘yicha yetkazib beruvchiga to‘lov`,
          counterparty_id: inv.counterparty_id,
          invoice_id: inv.id,
          lines: [
            { account_id: a6010, debit: amount, credit: 0, line_memo: 'Yetkazib beruvchi qarzi yopildi' },
            { account_id: cashAccId, debit: 0, credit: amount, line_memo: `${paymentMethodCode} schyotidan chiqim` },
          ],
        });
      }
    }

    res.json({ ok: true, status: nextStatus, paid_amount: newPaid });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'To‘lovni qayd etishda xatolik.' });
  }
});

app.delete('/api/accounting/invoices/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  accDb.prepare('DELETE FROM invoices WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ==========================================
// VITE / PRODUCTION STATIC SERVING
// ==========================================

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const publicDir = path.resolve(process.cwd(), 'public');
    if (fs.existsSync(publicDir)) {
      app.use(express.static(publicDir));
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HisobPro accounting server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
