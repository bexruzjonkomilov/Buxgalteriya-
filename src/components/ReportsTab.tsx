import React, { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import {
  downloadCsv,
  exportTrialBalancePdf,
  formatMoney,
} from '../lib/accountingFormat';
import type { AccountingBootstrapPayload } from '../types';

interface ReportsTabProps {
  data: AccountingBootstrapPayload;
  fromDate: string;
  toDate: string;
  onDateRangeChange: (from: string, to: string) => void;
}

export function ReportsTab({
  data,
  fromDate,
  toDate,
  onDateRangeChange,
}: ReportsTabProps) {
  const [reportView, setReportView] = useState<'trial' | 'pnl' | 'balance'>('trial');
  const { accounts, reports, activeOrg } = data;
  const { trialBalanceTotals, profitAndLoss, balanceSheet } = reports;

  const nonZeroAccounts = accounts.filter(
    (a) =>
      a.opening_debit !== 0 ||
      a.opening_credit !== 0 ||
      a.period_debit !== 0 ||
      a.period_credit !== 0 ||
      a.closing_debit !== 0 ||
      a.closing_credit !== 0
  );

  const handleExportTrialCsv = () => {
    const headers = [
      'Schyot kodi',
      'Schyot nomi',
      'Bosh. Debet',
      'Bosh. Kredit',
      'Aylanma Debet',
      'Aylanma Kredit',
      'Oxirgi Debet',
      'Oxirgi Kredit',
    ];
    const rows = nonZeroAccounts.map((a) => [
      a.code,
      a.name,
      a.opening_debit,
      a.opening_credit,
      a.period_debit,
      a.period_credit,
      a.closing_debit,
      a.closing_credit,
    ]);
    rows.push([
      'JAMI',
      '',
      trialBalanceTotals.openingDebit,
      trialBalanceTotals.openingCredit,
      trialBalanceTotals.periodDebit,
      trialBalanceTotals.periodCredit,
      trialBalanceTotals.closingDebit,
      trialBalanceTotals.closingCredit,
    ]);
    downloadCsv(`aylanma-qoldiq-${activeOrg.fiscal_year}.csv`, headers, rows);
  };

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setReportView('trial')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              reportView === 'trial'
                ? 'bg-emerald-700 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Aylanma-qoldiq vedomosti
          </button>
          <button
            type="button"
            onClick={() => setReportView('pnl')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              reportView === 'pnl'
                ? 'bg-emerald-700 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Moliyaviy natijalar (P&L)
          </button>
          <button
            type="button"
            onClick={() => setReportView('balance')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              reportView === 'balance'
                ? 'bg-emerald-700 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Buxgalteriya balansi (1-shakl)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => onDateRangeChange(e.target.value, toDate)}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono-tabular text-slate-900 dark:text-white"
            title="Boshlanish sanasi"
          />
          <span className="text-xs text-slate-400">—</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => onDateRangeChange(fromDate, e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono-tabular text-slate-900 dark:text-white"
            title="Tugash sanasi"
          />
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => onDateRangeChange('', '')}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white px-2"
            >
              Tozalash
            </button>
          )}

          {reportView === 'trial' && (
            <>
              <button
                type="button"
                onClick={handleExportTrialCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => exportTrialBalancePdf(activeOrg, accounts, reports, fromDate, toDate)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 text-xs font-semibold"
              >
                <FileText className="h-3.5 w-3.5" />
                PDF yuklash
              </button>
            </>
          )}
        </div>
      </div>

      {/* Report 1: Trial Balance */}
      {reportView === 'trial' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Aylanma-qoldiq vedomosti
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeOrg.name} · STIR {activeOrg.stir || '—'} · Barcha summa UZS da
              </p>
            </div>
            <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {Math.abs(trialBalanceTotals.closingDebit - trialBalanceTotals.closingCredit) < 1
                ? 'Debet va Kredit qoldiqlari teng'
                : 'Qoldiqda nomuvofiqlik bor'}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-[11px] uppercase text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-semibold" rowSpan={2}>Kod</th>
                  <th className="py-2.5 px-3 font-semibold" rowSpan={2}>Schyot nomi</th>
                  <th className="py-1.5 px-3 font-semibold text-center border-l border-slate-200 dark:border-slate-800" colSpan={2}>
                    Boshlang‘ich qoldiq
                  </th>
                  <th className="py-1.5 px-3 font-semibold text-center border-l border-slate-200 dark:border-slate-800" colSpan={2}>
                    Davr aylanmasi
                  </th>
                  <th className="py-1.5 px-3 font-semibold text-center border-l border-slate-200 dark:border-slate-800" colSpan={2}>
                    Oxirgi qoldiq
                  </th>
                </tr>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-1.5 px-3 text-right border-l border-slate-200 dark:border-slate-800">Debet</th>
                  <th className="py-1.5 px-3 text-right">Kredit</th>
                  <th className="py-1.5 px-3 text-right border-l border-slate-200 dark:border-slate-800">Debet</th>
                  <th className="py-1.5 px-3 text-right">Kredit</th>
                  <th className="py-1.5 px-3 text-right border-l border-slate-200 dark:border-slate-800">Debet</th>
                  <th className="py-1.5 px-4 text-right">Kredit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {nonZeroAccounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-4 font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                      {acc.code}
                    </td>
                    <td className="py-2 px-3 text-slate-800 dark:text-slate-200">{acc.name}</td>
                    <td className="py-2 px-3 text-right font-mono-tabular border-l border-slate-100 dark:border-slate-800/70">
                      {acc.opening_debit > 0 ? formatMoney(acc.opening_debit, false) : '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-tabular">
                      {acc.opening_credit > 0 ? formatMoney(acc.opening_credit, false) : '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-tabular border-l border-slate-100 dark:border-slate-800/70">
                      {acc.period_debit > 0 ? formatMoney(acc.period_debit, false) : '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-tabular">
                      {acc.period_credit > 0 ? formatMoney(acc.period_credit, false) : '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-tabular font-semibold border-l border-slate-100 dark:border-slate-800/70">
                      {acc.closing_debit > 0 ? formatMoney(acc.closing_debit, false) : '—'}
                    </td>
                    <td className="py-2 px-4 text-right font-mono-tabular font-semibold">
                      {acc.closing_credit > 0 ? formatMoney(acc.closing_credit, false) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-tabular font-bold text-slate-900 dark:text-white">
                  <td className="py-3 px-4" colSpan={2}>JAMI BALANS</td>
                  <td className="py-3 px-3 text-right border-l border-slate-200 dark:border-slate-800">
                    {formatMoney(trialBalanceTotals.openingDebit, false)}
                  </td>
                  <td className="py-3 px-3 text-right">
                    {formatMoney(trialBalanceTotals.openingCredit, false)}
                  </td>
                  <td className="py-3 px-3 text-right border-l border-slate-200 dark:border-slate-800">
                    {formatMoney(trialBalanceTotals.periodDebit, false)}
                  </td>
                  <td className="py-3 px-3 text-right">
                    {formatMoney(trialBalanceTotals.periodCredit, false)}
                  </td>
                  <td className="py-3 px-3 text-right border-l border-slate-200 dark:border-slate-800">
                    {formatMoney(trialBalanceTotals.closingDebit, false)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {formatMoney(trialBalanceTotals.closingCredit, false)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Report 2: Profit & Loss */}
      {reportView === 'pnl' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Moliyaviy natijalar to‘g‘risida hisobot (2-shakl)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeOrg.name} · Daromadlar, xarajatlar va sof foyda hisob-kitobi
              </p>
            </div>
            <div className="text-right font-mono-tabular">
              <div className="text-xs text-slate-500">Rentabellik darajasi</div>
              <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                {profitAndLoss.totalRevenue > 0
                  ? `${((profitAndLoss.netProfit / profitAndLoss.totalRevenue) * 100).toFixed(1)}%`
                  : '0.0%'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-3">
                Daromadlar (90xx–93xx)
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800 text-xs">
                {profitAndLoss.revenues.map((r) => (
                  <div key={r.code} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-700 dark:text-slate-300">
                      <span className="font-mono-tabular font-semibold mr-2">{r.code}</span>
                      {r.name}
                    </span>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatMoney(r.amount)}
                    </span>
                  </div>
                ))}
                <div className="py-3 flex items-center justify-between font-bold text-slate-900 dark:text-white bg-slate-50/70 dark:bg-slate-950/60 px-2">
                  <span>Jami daromad</span>
                  <span className="font-mono-tabular">{formatMoney(profitAndLoss.totalRevenue)}</span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-3">
                Xarajatlar (91xx–98xx)
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800 text-xs">
                {profitAndLoss.expenses.map((ex) => (
                  <div key={ex.code} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-700 dark:text-slate-300">
                      <span className="font-mono-tabular font-semibold mr-2">{ex.code}</span>
                      {ex.name}
                    </span>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatMoney(ex.amount)}
                    </span>
                  </div>
                ))}
                <div className="py-3 flex items-center justify-between font-bold text-slate-900 dark:text-white bg-slate-50/70 dark:bg-slate-950/60 px-2">
                  <span>Jami xarajat</span>
                  <span className="font-mono-tabular">{formatMoney(profitAndLoss.totalExpenses)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 px-5 py-4 flex items-center justify-between">
            <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Hisobot davrining sof foydasi (zarari)
            </span>
            <span
              className={`font-mono-tabular text-xl font-extrabold ${
                profitAndLoss.netProfit >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {profitAndLoss.netProfit >= 0 ? '+' : ''}
              {formatMoney(profitAndLoss.netProfit)}
            </span>
          </div>
        </div>
      )}

      {/* Report 3: Balance Sheet */}
      {reportView === 'balance' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Buxgalteriya balansi (1-shakl)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Aktivlar = Majburiyatlar + Xususiy kapital (21-BHMS bo‘yicha)
              </p>
            </div>
            <div
              className={`text-xs font-semibold ${
                balanceSheet.isBalanced ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'
              }`}
            >
              {balanceSheet.isBalanced ? 'Balans aktiv va passivi teng' : 'Balans teng emas'}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* AKTIV */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-3">
                I. AKTIVLAR (Mulk va mablag‘lar)
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800 text-xs">
                {balanceSheet.assets.map((a) => (
                  <div key={a.code} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-700 dark:text-slate-300">
                      <span className="font-mono-tabular font-semibold mr-2">{a.code}</span>
                      {a.name}
                    </span>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatMoney(a.amount)}
                    </span>
                  </div>
                ))}
                <div className="py-3 flex items-center justify-between font-bold text-slate-900 dark:text-white bg-slate-50/70 dark:bg-slate-950/60 px-2">
                  <span>BALANS AKTIVI JAMI</span>
                  <span className="font-mono-tabular">{formatMoney(balanceSheet.totalAssets)}</span>
                </div>
              </div>
            </div>

            {/* PASSIV */}
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-3">
                  II. MAJBURIYATLAR
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800 text-xs">
                  {balanceSheet.liabilities.map((l) => (
                    <div key={l.code} className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-slate-700 dark:text-slate-300">
                        <span className="font-mono-tabular font-semibold mr-2">{l.code}</span>
                        {l.name}
                      </span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatMoney(l.amount)}
                      </span>
                    </div>
                  ))}
                  <div className="py-2.5 flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-950/40 px-2">
                    <span>Jami majburiyatlar</span>
                    <span className="font-mono-tabular">{formatMoney(balanceSheet.totalLiabilities)}</span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-3">
                  III. XUSUSIY KAPITAL
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800 text-xs">
                  {balanceSheet.equity.map((eq) => (
                    <div key={eq.code} className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-slate-700 dark:text-slate-300">
                        <span className="font-mono-tabular font-semibold mr-2">{eq.code}</span>
                        {eq.name}
                      </span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatMoney(eq.amount)}
                      </span>
                    </div>
                  ))}
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">
                      Joriy hisobot davrining sof foydasi
                    </span>
                    <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {formatMoney(balanceSheet.currentPeriodProfit)}
                    </span>
                  </div>
                  <div className="py-3 flex items-center justify-between font-bold text-slate-900 dark:text-white bg-slate-50/70 dark:bg-slate-950/60 px-2">
                    <span>BALANS PASSIVI JAMI</span>
                    <span className="font-mono-tabular">
                      {formatMoney(balanceSheet.totalLiabilities + balanceSheet.totalEquityWithProfit)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
