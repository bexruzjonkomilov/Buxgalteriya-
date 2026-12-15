import { accDb, seedAccountsForOrg } from './accountingDb.ts';
import type {
  AccountCategory,
  AccountWithBalance,
  AccountingBootstrapPayload,
  Counterparty,
  DashboardSummary,
  ExpenseBreakdownItem,
  FinancialReportsPayload,
  InvoiceItem,
  InvoiceRecord,
  JournalEntry,
  JournalLine,
  MonthlyCashflowPoint,
  Organization,
} from '../src/types.ts';

const UZ_MONTHS_SHORT = [
  'Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun',
  'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek',
];

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  if (idx >= 0 && idx < 12) {
    return `${UZ_MONTHS_SHORT[idx]} ${y.slice(2)}`;
  }
  return ym;
}

export function buildAccountingPayload(
  requestedOrgId?: number,
  fromDate?: string,
  toDate?: string
): AccountingBootstrapPayload {
  const organizations = accDb
    .prepare('SELECT * FROM organizations ORDER BY id ASC')
    .all() as unknown as Organization[];

  if (organizations.length === 0) {
    throw new Error('Hech qanday korxona topilmadi.');
  }

  const activeOrg =
    (requestedOrgId ? organizations.find((o) => o.id === requestedOrgId) : undefined) || organizations[0];

  const orgId = activeOrg.id;

  const rawAccounts = accDb
    .prepare('SELECT * FROM accounts WHERE org_id = ? ORDER BY code ASC')
    .all(orgId) as Array<{
    id: number;
    org_id: number;
    code: string;
    name: string;
    category: AccountCategory;
    normal_side: 'debit' | 'credit';
    opening_debit: number;
    opening_credit: number;
    is_system: number;
  }>;

  const counterparties = accDb
    .prepare('SELECT * FROM counterparties WHERE org_id = ? ORDER BY name ASC')
    .all(orgId) as unknown as Counterparty[];

  // Fetch all journal entries with optional filter for list, plus all lines for accurate balance computation
  const allEntryRows = accDb
    .prepare(`
      SELECT je.*, cp.name as counterparty_name
      FROM journal_entries je
      LEFT JOIN counterparties cp ON cp.id = je.counterparty_id
      WHERE je.org_id = ?
      ORDER BY je.entry_date DESC, je.id DESC
    `)
    .all(orgId) as Array<{
    id: number;
    org_id: number;
    entry_number: string;
    entry_date: string;
    doc_number: string;
    entry_type: 'income' | 'expense' | 'transfer' | 'adjustment';
    description: string;
    counterparty_id: number | null;
    counterparty_name: string | null;
    invoice_id: number | null;
    total_amount: number;
    created_at: string;
  }>;

  const allLineRows = accDb
    .prepare(`
      SELECT jl.*, je.entry_date, a.code as account_code, a.name as account_name, a.category as account_category
      FROM journal_lines jl
      JOIN journal_entries je ON je.id = jl.entry_id
      JOIN accounts a ON a.id = jl.account_id
      WHERE je.org_id = ?
      ORDER BY jl.id ASC
    `)
    .all(orgId) as Array<{
    id: number;
    entry_id: number;
    account_id: number;
    debit: number;
    credit: number;
    line_memo: string;
    entry_date: string;
    account_code: string;
    account_name: string;
    account_category: AccountCategory;
  }>;

  const linesByEntryId = new Map<number, JournalLine[]>();
  const priorTurnoverByAccount = new Map<number, { d: number; c: number }>();
  const periodTurnoverByAccount = new Map<number, { d: number; c: number }>();

  const cleanFrom = fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate) ? fromDate : '';
  const cleanTo = toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate) ? toDate : '';

  for (const row of allLineRows) {
    const lineObj: JournalLine = {
      id: row.id,
      entry_id: row.entry_id,
      account_id: row.account_id,
      account_code: row.account_code,
      account_name: row.account_name,
      account_category: row.account_category,
      debit: Number(row.debit) || 0,
      credit: Number(row.credit) || 0,
      line_memo: row.line_memo,
    };

    const existingList = linesByEntryId.get(row.entry_id);
    if (existingList) {
      existingList.push(lineObj);
    } else {
      linesByEntryId.set(row.entry_id, [lineObj]);
    }

    if (cleanFrom && row.entry_date < cleanFrom) {
      const cur = priorTurnoverByAccount.get(row.account_id) || { d: 0, c: 0 };
      cur.d += lineObj.debit;
      cur.c += lineObj.credit;
      priorTurnoverByAccount.set(row.account_id, cur);
    } else if ((!cleanFrom || row.entry_date >= cleanFrom) && (!cleanTo || row.entry_date <= cleanTo)) {
      const cur = periodTurnoverByAccount.get(row.account_id) || { d: 0, c: 0 };
      cur.d += lineObj.debit;
      cur.c += lineObj.credit;
      periodTurnoverByAccount.set(row.account_id, cur);
    }
  }

  const entries: JournalEntry[] = allEntryRows
    .filter((e) => {
      if (cleanFrom && e.entry_date < cleanFrom) return false;
      if (cleanTo && e.entry_date > cleanTo) return false;
      return true;
    })
    .map((e) => ({
      ...e,
      lines: linesByEntryId.get(e.id) || [],
    }));

  // Compute AccountWithBalance rows
  let openingDebitTotal = 0;
  let openingCreditTotal = 0;
  let periodDebitTotal = 0;
  let periodCreditTotal = 0;
  let closingDebitTotal = 0;
  let closingCreditTotal = 0;

  const accounts: AccountWithBalance[] = rawAccounts.map((acc) => {
    const prior = priorTurnoverByAccount.get(acc.id) || { d: 0, c: 0 };
    const period = periodTurnoverByAccount.get(acc.id) || { d: 0, c: 0 };

    const rawOpening = (Number(acc.opening_debit) || 0) + prior.d - ((Number(acc.opening_credit) || 0) + prior.c);
    const opening_debit = rawOpening >= 0 ? rawOpening : 0;
    const opening_credit = rawOpening < 0 ? Math.abs(rawOpening) : 0;

    const period_debit = period.d;
    const period_credit = period.c;

    const rawClosing = opening_debit + period_debit - (opening_credit + period_credit);
    const closing_debit = rawClosing >= 0 ? rawClosing : 0;
    const closing_credit = rawClosing < 0 ? Math.abs(rawClosing) : 0;

    const net_balance =
      acc.normal_side === 'debit'
        ? closing_debit - closing_credit
        : closing_credit - closing_debit;

    openingDebitTotal += opening_debit;
    openingCreditTotal += opening_credit;
    periodDebitTotal += period_debit;
    periodCreditTotal += period_credit;
    closingDebitTotal += closing_debit;
    closingCreditTotal += closing_credit;

    return {
      ...acc,
      opening_debit,
      opening_credit,
      period_debit,
      period_credit,
      closing_debit,
      closing_credit,
      net_balance,
    };
  });

  // Invoices
  const rawInvoices = accDb
    .prepare(`
      SELECT inv.*, cp.name as counterparty_name, cp.stir as counterparty_stir
      FROM invoices inv
      LEFT JOIN counterparties cp ON cp.id = inv.counterparty_id
      WHERE inv.org_id = ?
      ORDER BY inv.issue_date DESC, inv.id DESC
    `)
    .all(orgId) as Array<{
    id: number;
    org_id: number;
    invoice_number: string;
    direction: 'outgoing' | 'incoming';
    issue_date: string;
    due_date: string;
    counterparty_id: number | null;
    counterparty_name: string | null;
    counterparty_stir: string | null;
    status: 'draft' | 'pending' | 'paid' | 'overdue';
    include_vat: number;
    vat_rate: number;
    subtotal: number;
    vat_amount: number;
    total_amount: number;
    paid_amount: number;
    notes: string;
  }>;

  const invItemStmt = accDb.prepare('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY id ASC');
  const todayIso = new Date().toISOString().slice(0, 10);

  const invoices: InvoiceRecord[] = rawInvoices.map((inv) => {
    const items = invItemStmt.all(inv.id) as unknown as InvoiceItem[];
    let derivedStatus = inv.status;
    if (derivedStatus === 'pending' && inv.due_date < todayIso && inv.paid_amount < inv.total_amount) {
      derivedStatus = 'overdue';
    }
    return {
      ...inv,
      status: derivedStatus,
      items,
    };
  });

  // Dashboard Metrics & P&L / Balance Sheet
  const byCode = (code: string) => accounts.find((a) => a.code === code);
  const cashBalance = byCode('5010')?.net_balance ?? 0;
  const bankBalance = (byCode('5110')?.net_balance ?? 0) + (byCode('5210')?.net_balance ?? 0);
  const cashAndBank = cashBalance + bankBalance;
  const receivables = byCode('4010')?.net_balance ?? 0;
  const payables = byCode('6010')?.net_balance ?? 0;

  // P&L uses period activity if filtered, or cumulative net balances for revenue/expense accounts
  const revenues = accounts
    .filter((a) => a.category === 'revenue' && (a.period_credit - a.period_debit !== 0 || a.closing_credit - a.closing_debit !== 0))
    .map((a) => ({
      code: a.code,
      name: a.name,
      amount: cleanFrom || cleanTo ? a.period_credit - a.period_debit : a.closing_credit - a.closing_debit,
    }));

  const expenses = accounts
    .filter((a) => a.category === 'expense' && (a.period_debit - a.period_credit !== 0 || a.closing_debit - a.closing_credit !== 0))
    .map((a) => ({
      code: a.code,
      name: a.name,
      amount: cleanFrom || cleanTo ? a.period_debit - a.period_credit : a.closing_debit - a.closing_credit,
    }));

  const totalRevenue = revenues.reduce((s, r) => s + r.amount, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const netProfit = totalRevenue - totalExpenses;

  // Balance Sheet (using closing balances)
  const assetLines = accounts
    .filter((a) => a.category === 'asset' && (a.closing_debit !== 0 || a.closing_credit !== 0))
    .map((a) => ({
      code: a.code,
      name: a.name,
      amount: a.closing_debit - a.closing_credit,
    }));

  const liabilityLines = accounts
    .filter((a) => a.category === 'liability' && (a.closing_debit !== 0 || a.closing_credit !== 0))
    .map((a) => ({
      code: a.code,
      name: a.name,
      amount: a.closing_credit - a.closing_debit,
    }));

  const equityLines = accounts
    .filter((a) => a.category === 'equity' && (a.closing_debit !== 0 || a.closing_credit !== 0))
    .map((a) => ({
      code: a.code,
      name: a.name,
      amount: a.closing_credit - a.closing_debit,
    }));

  // Cumulative P&L across all dates for Balance Sheet equilibrium
  const cumulativeRevenue = accounts
    .filter((a) => a.category === 'revenue')
    .reduce((s, a) => s + (a.closing_credit - a.closing_debit), 0);
  const cumulativeExpense = accounts
    .filter((a) => a.category === 'expense')
    .reduce((s, a) => s + (a.closing_debit - a.closing_credit), 0);
  const cumulativeProfit = cumulativeRevenue - cumulativeExpense;

  const totalAssets = assetLines.reduce((s, a) => s + a.amount, 0);
  const totalLiabilities = liabilityLines.reduce((s, l) => s + l.amount, 0);
  const totalEquityOnly = equityLines.reduce((s, e) => s + e.amount, 0);
  const totalEquityWithProfit = totalEquityOnly + cumulativeProfit;
  const isBalanced = Math.abs(totalAssets - (totalLiabilities + totalEquityWithProfit)) < 1;

  // Monthly Revenue vs Expense series (from all lines across months)
  const monthlyMap = new Map<string, { income: number; expense: number }>();
  for (const row of allLineRows) {
    const ym = row.entry_date.slice(0, 7);
    if (!monthlyMap.has(ym)) {
      monthlyMap.set(ym, { income: 0, expense: 0 });
    }
    const bucket = monthlyMap.get(ym)!;
    if (row.account_category === 'revenue') {
      bucket.income += (Number(row.credit) || 0) - (Number(row.debit) || 0);
    } else if (row.account_category === 'expense') {
      bucket.expense += (Number(row.debit) || 0) - (Number(row.credit) || 0);
    }
  }

  const monthlySeries: MonthlyCashflowPoint[] = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([month, vals]) => ({
      month,
      label: formatMonthLabel(month),
      income: Math.max(0, Math.round(vals.income)),
      expense: Math.max(0, Math.round(vals.expense)),
      profit: Math.round(vals.income - vals.expense),
    }));

  const expenseBreakdown: ExpenseBreakdownItem[] = expenses
    .filter((e) => e.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const dashboard: DashboardSummary = {
    cashAndBank,
    cashBalance,
    bankBalance,
    receivables,
    payables,
    totalRevenue,
    totalExpenses,
    netProfit,
    monthlySeries,
    expenseBreakdown,
  };

  const reports: FinancialReportsPayload = {
    trialBalanceTotals: {
      openingDebit: openingDebitTotal,
      openingCredit: openingCreditTotal,
      periodDebit: periodDebitTotal,
      periodCredit: periodCreditTotal,
      closingDebit: closingDebitTotal,
      closingCredit: closingCreditTotal,
    },
    profitAndLoss: {
      revenues,
      expenses,
      totalRevenue,
      totalExpenses,
      netProfit,
    },
    balanceSheet: {
      assets: assetLines,
      liabilities: liabilityLines,
      equity: equityLines,
      currentPeriodProfit: cumulativeProfit,
      totalAssets,
      totalLiabilities,
      totalEquityWithProfit,
      isBalanced,
    },
  };

  return {
    organizations,
    activeOrg,
    accounts,
    counterparties,
    entries,
    invoices,
    dashboard,
    reports,
  };
}

export function createOrganizationWithAccounts(input: {
  name: string;
  stir?: string;
  oked?: string;
  bank_name?: string;
  mfo?: string;
  bank_account?: string;
  director_name?: string;
  accountant_name?: string;
  vat_rate?: number;
  fiscal_year?: number;
}): number {
  const res = accDb.prepare(`
    INSERT INTO organizations (
      name, stir, oked, bank_name, mfo, bank_account, director_name, accountant_name, currency, vat_rate, fiscal_year
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'UZS', ?, ?)
  `).run(
    input.name,
    input.stir || '',
    input.oked || '',
    input.bank_name || '',
    input.mfo || '',
    input.bank_account || '',
    input.director_name || '',
    input.accountant_name || '',
    input.vat_rate ?? 12,
    input.fiscal_year ?? new Date().getFullYear()
  );

  const orgId = Number(res.lastInsertRowid);
  seedAccountsForOrg(orgId, false);
  return orgId;
}

export function postJournalEntry(input: {
  org_id: number;
  entry_date: string;
  doc_number?: string;
  entry_type: 'income' | 'expense' | 'transfer' | 'adjustment';
  description: string;
  counterparty_id?: number | null;
  invoice_id?: number | null;
  lines: Array<{ account_id: number; debit: number; credit: number; line_memo?: string }>;
}): number {
  if (!input.lines || input.lines.length < 2) {
    throw new Error('Ikki yoqlama yozuv kamida 2 ta satrdan (Debet va Kredit) iborat bo‘lishi kerak.');
  }

  let totalDebit = 0;
  let totalCredit = 0;
  for (const line of input.lines) {
    const d = Number(line.debit) || 0;
    const c = Number(line.credit) || 0;
    if (d < 0 || c < 0) {
      throw new Error('Debet va Kredit summalari manfiy bo‘lishi mumkin emas.');
    }
    if (d === 0 && c === 0) {
      throw new Error('Har bir qatorda Debet yoki Kredit summasi kiritilishi shart.');
    }
    if (d > 0 && c > 0) {
      throw new Error('Bitta qatorda ham Debet, ham Kredit bir vaqtda kiritilmaydi.');
    }
    totalDebit += d;
    totalCredit += c;
  }

  if (totalDebit <= 0) {
    throw new Error('Provodka summasi 0 dan katta bo‘lishi shart.');
  }

  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    throw new Error(
      `Balans teng emas: Debet (${totalDebit.toLocaleString('uz-UZ')}) ≠ Kredit (${totalCredit.toLocaleString('uz-UZ')}).`
    );
  }

  const year = input.entry_date.slice(0, 4) || String(new Date().getFullYear());
  const countRow = accDb
    .prepare('SELECT COUNT(*) as cnt FROM journal_entries WHERE org_id = ?')
    .get(input.org_id) as { cnt: number };
  const entryNumber = `PR-${year}-${String(countRow.cnt + 1).padStart(3, '0')}`;

  accDb.exec('BEGIN IMMEDIATE');
  try {
    const res = accDb.prepare(`
      INSERT INTO journal_entries (
        org_id, entry_number, entry_date, doc_number, entry_type, description, counterparty_id, invoice_id, total_amount
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      input.org_id,
      entryNumber,
      input.entry_date,
      input.doc_number || '',
      input.entry_type,
      input.description,
      input.counterparty_id || null,
      input.invoice_id || null,
      totalDebit
    );

    const entryId = Number(res.lastInsertRowid);
    const insertLine = accDb.prepare(`
      INSERT INTO journal_lines (entry_id, account_id, debit, credit, line_memo)
      VALUES (?, ?, ?, ?, ?)
    `);

    const checkAcc = accDb.prepare('SELECT id FROM accounts WHERE id = ? AND org_id = ?');
    for (const line of input.lines) {
      const acc = checkAcc.get(line.account_id, input.org_id);
      if (!acc) {
        throw new Error('Tanlangan schyot ushbu korxonaga tegishli emas.');
      }
      insertLine.run(entryId, line.account_id, Number(line.debit) || 0, Number(line.credit) || 0, line.line_memo || '');
    }

    accDb.exec('COMMIT');
    return entryId;
  } catch (err) {
    try {
      accDb.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }
}
