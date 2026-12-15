import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownLeft, ArrowUpRight, Landmark, Plus, ReceiptText, Scale, Wallet } from 'lucide-react';
import {
  ENTRY_TYPE_LABELS,
  formatCompactMoney,
  formatMoney,
  formatUzDate,
} from '../lib/accountingFormat';
import type {
  AccountingBootstrapPayload,
  InvoiceRecord,
  JournalEntry,
} from '../types';

interface OverviewDashboardProps {
  data: AccountingBootstrapPayload;
  onNewEntry: () => void;
  onOpenTab: (tab: 'journal' | 'accounts' | 'invoices' | 'reports') => void;
}

export function OverviewDashboard({ data, onNewEntry, onOpenTab }: OverviewDashboardProps) {
  const { dashboard, entries, invoices, reports, activeOrg } = data;
  const recentEntries: JournalEntry[] = entries.slice(0, 7);
  const openInvoices: InvoiceRecord[] = invoices
    .filter((i) => i.status === 'pending' || i.status === 'overdue')
    .slice(0, 5);

  const profitPositive = dashboard.netProfit >= 0;

  return (
    <div className="space-y-6">
      {/* Top KPI Grid — Clean 4-column surface with subtle 1px border, zero nested cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Pul mablag‘lari (5010 + 5110)</span>
            <Landmark className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-mono-tabular">
            {formatMoney(dashboard.cashAndBank)}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            <span>Bank: {formatCompactMoney(dashboard.bankBalance)}</span>
            <span>·</span>
            <span>Kassa: {formatCompactMoney(dashboard.cashBalance)}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Sof moliyaviy natija</span>
            <Scale className={`h-4 w-4 ${profitPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`} />
          </div>
          <div
            className={`mt-2.5 text-2xl font-bold tracking-tight font-mono-tabular ${
              profitPositive ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
            }`}
          >
            {profitPositive ? '+' : ''}
            {formatMoney(dashboard.netProfit)}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            <span>Daromad: {formatCompactMoney(dashboard.totalRevenue)}</span>
            <span>·</span>
            <span>Xarajat: {formatCompactMoney(dashboard.totalExpenses)}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Debitorlik qarzlari (4010)</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-mono-tabular">
            {formatMoney(dashboard.receivables)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Xaridorlardan kutilayotgan tushumlar
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Kreditorlik qarzlari (6010)</span>
            <ArrowUpRight className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-mono-tabular">
            {formatMoney(dashboard.payables)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Yetkazib beruvchilarga to‘lov majburiyati
          </div>
        </div>
      </div>

      {/* Main Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Monthly Revenue vs Expense Chart */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Oylik daromad va xarajatlar dinamikasi
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {activeOrg.name} · 90xx daromad va 91xx–98xx xarajat schyotlari bo‘yicha
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600 inline-block" />
                Daromad
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-slate-400 dark:bg-slate-500 inline-block" />
                Xarajat
              </span>
            </div>
          </div>

          {dashboard.monthlySeries.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-6">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Hali oylik grafik uchun daromad yoki xarajat operatsiyalari yo‘q
              </p>
              <button
                type="button"
                onClick={onNewEntry}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-semibold transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Birinchi provodkani kiritish
              </button>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dashboard.monthlySeries} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatCompactMoney(Number(v))}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                  />
                  <Tooltip
                    formatter={(value) => formatMoney(Number(value))}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                      fontFamily: 'var(--font-mono)',
                    }}
                  />
                  <Bar dataKey="income" name="Daromad" fill="#0D6E52" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="expense" name="Xarajat" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Expense Structure & Balance Verification */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Xarajatlar tarkibi
              </h2>
              <button
                type="button"
                onClick={() => onOpenTab('reports')}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Hisobotlar →
              </button>
            </div>

            {dashboard.expenseBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                Joriy davrda xarajat schyotlari bo‘yicha aylanma qayd etilmagan.
              </p>
            ) : (
              <div className="space-y-3 mt-2">
                {dashboard.expenseBreakdown.slice(0, 5).map((item) => {
                  const pct =
                    dashboard.totalExpenses > 0
                      ? Math.min(100, Math.round((item.amount / dashboard.totalExpenses) * 100))
                      : 0;
                  return (
                    <div key={item.code}>
                      <div className="flex items-center justify-between text-xs mb-1 gap-2">
                        <span className="truncate text-slate-700 dark:text-slate-300 font-medium">
                          <span className="font-mono-tabular text-slate-400 mr-1.5">{item.code}</span>
                          {item.name}
                        </span>
                        <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white shrink-0">
                          {formatCompactMoney(item.amount)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Balans tengligi (A = M + K)</span>
              <span
                className={`font-semibold ${
                  reports.balanceSheet.isBalanced
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {reports.balanceSheet.isBalanced ? 'Tasdiqlangan · Teng' : 'Farq mavjud'}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs font-mono-tabular text-slate-700 dark:text-slate-300">
              <span>Jami aktivlar:</span>
              <span className="font-semibold">{formatMoney(reports.balanceSheet.totalAssets)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Net Profit Trend & Open Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Journal Entries */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                So‘nggi buxgalteriya provodkalari
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ikki yoqlama yozuv jurnali (Debet / Kredit)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenTab('journal')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Barcha provodkalar →
            </button>
          </div>

          {recentEntries.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Hali operatsiyalar jurnali bo‘sh.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900">
                    <th className="py-2.5 px-4 font-semibold">Sana / Raqam</th>
                    <th className="py-2.5 px-4 font-semibold">Tavsif</th>
                    <th className="py-2.5 px-4 font-semibold">Schyotlar (Dt / Kt)</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Summa (UZS)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {recentEntries.map((entry) => {
                    const debits = entry.lines.filter((l) => l.debit > 0).map((l) => l.account_code).join(', ');
                    const credits = entry.lines.filter((l) => l.credit > 0).map((l) => l.account_code).join(', ');
                    return (
                      <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div className="font-mono-tabular font-medium text-slate-900 dark:text-slate-100">
                            {formatUzDate(entry.entry_date)}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            {entry.entry_number} · {ENTRY_TYPE_LABELS[entry.entry_type]}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 max-w-xs">
                          <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                            {entry.description}
                          </div>
                          {entry.counterparty_name && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {entry.counterparty_name}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular whitespace-nowrap text-slate-700 dark:text-slate-300">
                          Dt {debits || '—'} / Kt {credits || '—'}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular font-semibold text-right whitespace-nowrap text-slate-900 dark:text-white">
                          {formatMoney(entry.total_amount, false)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pending Invoices + Monthly Profit Spark */}
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ReceiptText className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  To‘lov kutilayotgan fakturalar
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenTab('invoices')}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Barchasi
              </button>
            </div>

            {openInvoices.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                To‘lanmagan hisob-fakturalar mavjud emas.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {openInvoices.map((inv) => {
                  const remaining = Math.max(0, inv.total_amount - inv.paid_amount);
                  return (
                    <div key={inv.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {inv.invoice_number} · {inv.counterparty_name || 'Kontragent'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                          {inv.direction === 'outgoing' ? 'Chiqim (Kirim kutiladi)' : 'Kirim (To‘lash kerak)'} · Muddat: {formatUzDate(inv.due_date)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold font-mono-tabular text-slate-900 dark:text-white">
                          {formatCompactMoney(remaining)}
                        </div>
                        <div
                          className={`text-[11px] font-medium ${
                            inv.status === 'overdue'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {inv.status === 'overdue' ? 'Muddati o‘tgan' : 'Kutilmoqda'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {dashboard.monthlySeries.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Oylik sof foyda egri chizig‘i
                </h3>
                <Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="h-32 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dashboard.monthlySeries} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
                    <defs>
                      <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0D6E52" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#0D6E52" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      formatter={(val) => formatMoney(Number(val))}
                      contentStyle={{ fontSize: '11px', borderRadius: '8px', fontFamily: 'var(--font-mono)' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="profit"
                      name="Sof foyda"
                      stroke="#0D6E52"
                      strokeWidth={2}
                      fill="url(#profitGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
