import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { formatMoney } from '../lib/accountingFormat';
import type { AccountWithBalance, Counterparty, EntryType } from '../types';

interface JournalModalProps {
  orgId: number;
  accounts: AccountWithBalance[];
  counterparties: Counterparty[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}

interface DraftLine {
  key: string;
  account_id: number;
  debit: string;
  credit: string;
  line_memo: string;
}

export function JournalModal({
  orgId,
  accounts,
  counterparties,
  onClose,
  onSaved,
}: JournalModalProps) {
  const todayIso = new Date().toISOString().slice(0, 10);

  const defaultBank = accounts.find((a) => a.code === '5110')?.id || accounts[0]?.id || 0;
  const defaultRev = accounts.find((a) => a.code === '9020')?.id || accounts.find((a) => a.code === '9010')?.id || accounts[0]?.id || 0;
  const defaultExp = accounts.find((a) => a.code === '9420')?.id || accounts[0]?.id || 0;

  const [mode, setMode] = useState<'quick' | 'compound'>('quick');
  const [entryDate, setEntryDate] = useState(todayIso);
  const [docNumber, setDocNumber] = useState('');
  const [entryType, setEntryType] = useState<EntryType>('income');
  const [description, setDescription] = useState('');
  const [counterpartyId, setCounterpartyId] = useState<string>('');

  // Quick mode state
  const [debitAccountId, setDebitAccountId] = useState<number>(defaultBank);
  const [creditAccountId, setCreditAccountId] = useState<number>(defaultRev);
  const [quickAmount, setQuickAmount] = useState<string>('');

  // Compound mode state
  const [lines, setLines] = useState<DraftLine[]>([
    { key: 'l1', account_id: defaultBank, debit: '', credit: '', line_memo: '' },
    { key: 'l2', account_id: defaultRev, debit: '', credit: '', line_memo: '' },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleTypePreset = (nextType: EntryType) => {
    setEntryType(nextType);
    if (nextType === 'income') {
      setDebitAccountId(defaultBank);
      setCreditAccountId(defaultRev);
    } else if (nextType === 'expense') {
      setDebitAccountId(defaultExp);
      setCreditAccountId(defaultBank);
    } else if (nextType === 'transfer') {
      const cashId = accounts.find((a) => a.code === '5010')?.id || defaultBank;
      setDebitAccountId(cashId);
      setCreditAccountId(defaultBank);
    }
  };

  const totals = useMemo(() => {
    if (mode === 'quick') {
      const amt = Math.max(0, Number(quickAmount) || 0);
      return { debit: amt, credit: amt, balanced: amt > 0 && debitAccountId !== creditAccountId };
    }
    const debit = lines.reduce((s, l) => s + (Math.max(0, Number(l.debit) || 0)), 0);
    const credit = lines.reduce((s, l) => s + (Math.max(0, Number(l.credit) || 0)), 0);
    return {
      debit,
      credit,
      balanced: debit > 0 && Math.abs(debit - credit) < 0.01,
    };
  }, [mode, quickAmount, debitAccountId, creditAccountId, lines]);

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      {
        key: `l-${Date.now()}-${prev.length}`,
        account_id: accounts[0]?.id || 0,
        debit: '',
        credit: '',
        line_memo: '',
      },
    ]);
  };

  const removeLine = (key: string) => {
    if (lines.length <= 2) return;
    setLines((prev) => prev.filter((l) => l.key !== key));
  };

  const updateLine = (key: string, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!description.trim()) {
      setError('Operatsiya tavsifini kiriting.');
      return;
    }

    let payloadLines: Array<{ account_id: number; debit: number; credit: number; line_memo?: string }> = [];
    if (mode === 'quick') {
      const amt = Number(quickAmount) || 0;
      if (amt <= 0) {
        setError('Summa 0 dan katta bo‘lishi kerak.');
        return;
      }
      if (debitAccountId === creditAccountId) {
        setError('Debet va Kredit schyotlari bir xil bo‘lishi mumkin emas.');
        return;
      }
      payloadLines = [
        { account_id: debitAccountId, debit: amt, credit: 0, line_memo: description.trim() },
        { account_id: creditAccountId, debit: 0, credit: amt, line_memo: description.trim() },
      ];
    } else {
      payloadLines = lines.map((l) => ({
        account_id: Number(l.account_id),
        debit: Math.max(0, Number(l.debit) || 0),
        credit: Math.max(0, Number(l.credit) || 0),
        line_memo: l.line_memo.trim(),
      }));
      if (!totals.balanced) {
        setError('Debet va Kredit yig‘indisi o‘zaro teng va 0 dan katta bo‘lishi shart.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/accounting/journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          org_id: orgId,
          entry_date: entryDate,
          doc_number: docNumber.trim(),
          entry_type: entryType,
          description: description.trim(),
          counterparty_id: counterpartyId ? Number(counterpartyId) : null,
          lines: payloadLines,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Provodkani saqlashda xatolik.');
      }
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Yangi buxgalteriya provodkasi
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ikki yoqlama yozuv · Debet va Kredit balansi avtomatik tekshiriladi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Mode selector */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => setMode('quick')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'quick'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Tezkor (2 schyot)
              </button>
              <button
                type="button"
                onClick={() => setMode('compound')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'compound'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Murakkab (ko‘p qatorli)
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              {(['income', 'expense', 'transfer', 'adjustment'] as EntryType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTypePreset(t)}
                  className={`rounded-md px-2.5 py-1.5 font-medium border transition-colors ${
                    entryType === t
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {t === 'income' ? 'Kirim' : t === 'expense' ? 'Chiqim' : t === 'transfer' ? 'O‘tkazma' : 'Korrektirovka'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Sana
              </label>
              <input
                type="date"
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Hujjat raqami (ixtiyoriy)
              </label>
              <input
                type="text"
                placeholder="Masalan: TP-108"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Kontragent
              </label>
              <select
                value={counterpartyId}
                onChange={(e) => setCounterpartyId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
              >
                <option value="">— Tanlanmagan —</option>
                {counterparties.map((cp) => (
                  <option key={cp.id} value={cp.id}>
                    {cp.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Operatsiya mazmuni / tavsifi
            </label>
            <input
              type="text"
              required
              placeholder="Masalan: Xaridordan xizmat haqi hisob-kitob schyotiga kelib tushdi"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
            />
          </div>

          {mode === 'quick' ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5">
                    Debet schyot (Qayerga / Nimaga)
                  </label>
                  <select
                    value={debitAccountId}
                    onChange={(e) => setDebitAccountId(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} — {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Kredit schyot (Qayerdan / Manba)
                  </label>
                  <select
                    value={creditAccountId}
                    onChange={(e) => setCreditAccountId(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} — {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Summa (UZS)
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  placeholder="0"
                  value={quickAmount}
                  onChange={(e) => setQuickAmount(e.target.value)}
                  className="w-full sm:w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-base font-bold font-mono-tabular text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Provodka qatorlari
                </span>
                <button
                  type="button"
                  onClick={addLine}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Qator qo‘shish
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 px-3 font-semibold">Schyot</th>
                      <th className="py-2 px-3 font-semibold text-right w-36">Debet (UZS)</th>
                      <th className="py-2 px-3 font-semibold text-right w-36">Kredit (UZS)</th>
                      <th className="py-2 px-3 font-semibold">Izoh</th>
                      <th className="py-2 px-2 w-8" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {lines.map((line) => (
                      <tr key={line.key}>
                        <td className="p-2">
                          <select
                            value={line.account_id}
                            onChange={(e) => updateLine(line.key, { account_id: Number(e.target.value) })}
                            className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-900 dark:text-white"
                          >
                            {accounts.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.code} — {a.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={line.debit}
                            onChange={(e) =>
                              updateLine(line.key, {
                                debit: e.target.value,
                                credit: e.target.value ? '' : line.credit,
                              })
                            }
                            className="w-full text-right rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono-tabular text-slate-900 dark:text-white"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={line.credit}
                            onChange={(e) =>
                              updateLine(line.key, {
                                credit: e.target.value,
                                debit: e.target.value ? '' : line.debit,
                              })
                            }
                            className="w-full text-right rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono-tabular text-slate-900 dark:text-white"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            placeholder="Qisqa izoh"
                            value={line.line_memo}
                            onChange={(e) => updateLine(line.key, { line_memo: e.target.value })}
                            className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-slate-900 dark:text-white"
                          />
                        </td>
                        <td className="p-2 text-center">
                          {lines.length > 2 && (
                            <button
                              type="button"
                              onClick={() => removeLine(line.key)}
                              className="text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 font-mono-tabular font-semibold">
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">JAMI</td>
                      <td className="py-2.5 px-3 text-right text-slate-900 dark:text-white">
                        {formatMoney(totals.debit, false)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-900 dark:text-white">
                        {formatMoney(totals.credit, false)}
                      </td>
                      <td colSpan={2} className="py-2.5 px-3 text-right">
                        <span
                          className={
                            totals.balanced
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }
                        >
                          {totals.balanced
                            ? 'Balans teng'
                            : `Farq: ${formatMoney(Math.abs(totals.debit - totals.credit), false)}`}
                        </span>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white px-5 py-2 text-xs font-semibold transition-colors"
            >
              {submitting ? 'Saqlanmoqda...' : 'Provodkani tasdiqlash'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
