import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Download, Plus, Search, Trash2 } from 'lucide-react';
import {
  ENTRY_TYPE_LABELS,
  downloadCsv,
  formatMoney,
  formatUzDate,
} from '../lib/accountingFormat';
import type { EntryType, JournalEntry } from '../types';

interface JournalTabProps {
  entries: JournalEntry[];
  onNewEntry: () => void;
  onRefresh: () => Promise<void>;
}

export function JournalTab({ entries, onNewEntry, onRefresh }: JournalTabProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | EntryType>('all');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (typeFilter !== 'all' && e.entry_type !== typeFilter) return false;
      if (!q) return true;
      const hay = [
        e.entry_number,
        e.doc_number,
        e.description,
        e.counterparty_name || '',
        ...e.lines.map((l) => `${l.account_code} ${l.account_name}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [entries, search, typeFilter]);

  const totalTurnover = useMemo(
    () => filtered.reduce((s, e) => s + e.total_amount, 0),
    [filtered]
  );

  const handleDelete = async (id: number) => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/accounting/journal/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setConfirmDeleteId(null);
        await onRefresh();
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Raqam', 'Sana', 'Hujjat', 'Tur', 'Tavsif', 'Kontragent', 'Debet schyot', 'Kredit schyot', 'Summa (UZS)'];
    const rows = filtered.map((e) => [
      e.entry_number,
      e.entry_date,
      e.doc_number || '—',
      ENTRY_TYPE_LABELS[e.entry_type],
      e.description,
      e.counterparty_name || '—',
      e.lines.filter((l) => l.debit > 0).map((l) => `${l.account_code} (${l.debit})`).join('; '),
      e.lines.filter((l) => l.credit > 0).map((l) => `${l.account_code} (${l.credit})`).join('; '),
      e.total_amount,
    ]);
    downloadCsv('provodkalar-jurnali.csv', headers, rows);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Qidiruv (schyot, tavsif, hujjat)..."
              className="w-64 sm:w-72 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
            {(
              [
                { id: 'all', label: 'Barchasi' },
                { id: 'income', label: 'Kirim' },
                { id: 'expense', label: 'Chiqim' },
                { id: 'transfer', label: 'O‘tkazma' },
                { id: 'adjustment', label: 'Korrektirovka' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTypeFilter(f.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  typeFilter === f.id
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            CSV yuklash
          </button>
          <button
            type="button"
            onClick={onNewEntry}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Yangi provodka
          </button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
        <span>
          Ko‘rsatilmoqda: <strong className="text-slate-900 dark:text-white font-mono-tabular">{filtered.length}</strong> ta operatsiya
        </span>
        <span>
          Tanlangan operatsiyalar aylanmasi:{' '}
          <strong className="text-slate-900 dark:text-white font-mono-tabular">{formatMoney(totalTurnover)}</strong>
        </span>
      </div>

      {/* Ledger Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Ushbu mezonlar bo‘yicha provodkalar topilmadi
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Filterni tozalang yoki yangi buxgalteriya operatsiyasini kiriting.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/60">
                  <th className="py-3 px-4 w-8" />
                  <th className="py-3 px-3 font-semibold">Sana · №</th>
                  <th className="py-3 px-3 font-semibold">Mazmun va Kontragent</th>
                  <th className="py-3 px-3 font-semibold">Debet schyot</th>
                  <th className="py-3 px-3 font-semibold">Kredit schyot</th>
                  <th className="py-3 px-4 font-semibold text-right">Summa (UZS)</th>
                  <th className="py-3 px-3 w-20 text-right font-semibold">Amal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filtered.map((entry) => {
                  const isOpen = expandedId === entry.id;
                  const debitCodes = entry.lines.filter((l) => l.debit > 0).map((l) => l.account_code).join(', ');
                  const creditCodes = entry.lines.filter((l) => l.credit > 0).map((l) => l.account_code).join(', ');
                  return (
                    <React.Fragment key={entry.id}>
                      <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 pl-4 pr-1">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isOpen ? null : entry.id)}
                            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            title="Qatorlarni ko‘rish"
                          >
                            {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                            {formatUzDate(entry.entry_date)}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            {entry.entry_number}
                            {entry.doc_number ? ` · ${entry.doc_number}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 max-w-sm">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {entry.description}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            <span
                              className={
                                entry.entry_type === 'income'
                                  ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                  : entry.entry_type === 'expense'
                                  ? 'text-red-600 dark:text-red-400 font-medium'
                                  : 'text-slate-600 dark:text-slate-400 font-medium'
                              }
                            >
                              {ENTRY_TYPE_LABELS[entry.entry_type]}
                            </span>
                            {entry.counterparty_name && ` · ${entry.counterparty_name}`}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {debitCodes || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {creditCodes || '—'}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular font-bold text-right whitespace-nowrap text-slate-900 dark:text-white">
                          {formatMoney(entry.total_amount, false)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {confirmDeleteId === entry.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deleting}
                                onClick={() => handleDelete(entry.id)}
                                className="text-[11px] font-semibold text-red-600 hover:underline"
                              >
                                Tasdiq
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[11px] text-slate-500 hover:underline"
                              >
                                Yo‘q
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(entry.id)}
                              title="O‘chirish"
                              className="text-slate-400 hover:text-red-600 p-1"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-slate-50/70 dark:bg-slate-950/60">
                          <td colSpan={7} className="px-10 py-3">
                            <table className="w-full text-xs border-collapse">
                              <thead>
                                <tr className="text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                                  <th className="py-1.5 text-left font-semibold">Schyot</th>
                                  <th className="py-1.5 text-left font-semibold">Qator izohi</th>
                                  <th className="py-1.5 text-right font-semibold">Debet (UZS)</th>
                                  <th className="py-1.5 text-right font-semibold">Kredit (UZS)</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                                {entry.lines.map((line) => (
                                  <tr key={line.id}>
                                    <td className="py-1.5 font-medium text-slate-800 dark:text-slate-200">
                                      <span className="font-mono-tabular font-semibold mr-2">{line.account_code}</span>
                                      {line.account_name}
                                    </td>
                                    <td className="py-1.5 text-slate-500 dark:text-slate-400">
                                      {line.line_memo || '—'}
                                    </td>
                                    <td className="py-1.5 text-right font-mono-tabular text-slate-900 dark:text-white">
                                      {line.debit > 0 ? formatMoney(line.debit, false) : '—'}
                                    </td>
                                    <td className="py-1.5 text-right font-mono-tabular text-slate-900 dark:text-white">
                                      {line.credit > 0 ? formatMoney(line.credit, false) : '—'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
