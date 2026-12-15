import React, { useMemo, useState } from 'react';
import { BookOpen, Plus, Search, Trash2, X } from 'lucide-react';
import { CATEGORY_LABELS, formatMoney, formatUzDate } from '../lib/accountingFormat';
import type { AccountCategory, AccountWithBalance, JournalEntry, NormalSide } from '../types';

interface AccountsTabProps {
  orgId: number;
  accounts: AccountWithBalance[];
  entries: JournalEntry[];
  onRefresh: () => Promise<void>;
}

export function AccountsTab({ orgId, accounts, entries, onRefresh }: AccountsTabProps) {
  const [category, setCategory] = useState<'all' | AccountCategory>('all');
  const [search, setSearch] = useState('');
  const [selectedAccount, setSelectedAccount] = useState<AccountWithBalance | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add account modal state
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<AccountCategory>('asset');
  const [newNormalSide, setNewNormalSide] = useState<NormalSide>('debit');
  const [newOpeningDebit, setNewOpeningDebit] = useState('');
  const [newOpeningCredit, setNewOpeningCredit] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((a) => {
      if (category !== 'all' && a.category !== category) return false;
      if (!q) return true;
      return `${a.code} ${a.name}`.toLowerCase().includes(q);
    });
  }, [accounts, category, search]);

  const selectedAccountLines = useMemo(() => {
    if (!selectedAccount) return [];
    const list: Array<{
      entryId: number;
      date: string;
      entryNumber: string;
      description: string;
      debit: number;
      credit: number;
    }> = [];
    for (const e of entries) {
      for (const l of e.lines) {
        if (l.account_id === selectedAccount.id) {
          list.push({
            entryId: e.id,
            date: e.entry_date,
            entryNumber: e.entry_number,
            description: e.description,
            debit: l.debit,
            credit: l.credit,
          });
        }
      }
    }
    return list;
  }, [selectedAccount, entries]);

  const handleCategoryChange = (cat: AccountCategory) => {
    setNewCategory(cat);
    if (cat === 'asset' || cat === 'expense') {
      setNewNormalSide('debit');
    } else {
      setNewNormalSide('credit');
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const res = await fetch('/api/accounting/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          org_id: orgId,
          code: newCode.trim(),
          name: newName.trim(),
          category: newCategory,
          normal_side: newNormalSide,
          opening_debit: Number(newOpeningDebit) || 0,
          opening_credit: Number(newOpeningCredit) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Schyot yaratishda xatolik.');
      setNewCode('');
      setNewName('');
      setNewOpeningDebit('');
      setNewOpeningCredit('');
      setShowAddModal(false);
      await onRefresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Xatolik.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async (id: number) => {
    const res = await fetch(`/api/accounting/accounts/${id}`, { method: 'DELETE' });
    if (res.ok) {
      if (selectedAccount?.id === id) setSelectedAccount(null);
      await onRefresh();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Kod yoki schyot nomi..."
              className="w-60 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
            {(
              [
                { id: 'all', label: 'Barchasi' },
                { id: 'asset', label: 'Aktivlar' },
                { id: 'liability', label: 'Majburiyatlar' },
                { id: 'equity', label: 'Kapital' },
                { id: 'revenue', label: 'Daromadlar' },
                { id: 'expense', label: 'Xarajatlar' },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  category === c.id
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          Schyot qo‘shish
        </button>
      </div>

      {/* Accounts Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/60">
                <th className="py-3 px-4 font-semibold">Kod</th>
                <th className="py-3 px-4 font-semibold">Schyot nomi (21-BHMS)</th>
                <th className="py-3 px-4 font-semibold">Toifa</th>
                <th className="py-3 px-4 font-semibold text-right">Bosh. qoldiq</th>
                <th className="py-3 px-4 font-semibold text-right">Aylanma Debet</th>
                <th className="py-3 px-4 font-semibold text-right">Aylanma Kredit</th>
                <th className="py-3 px-4 font-semibold text-right">Joriy qoldiq (UZS)</th>
                <th className="py-3 px-3 w-12" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {filtered.map((acc) => {
                const openingNet =
                  acc.normal_side === 'debit'
                    ? acc.opening_debit - acc.opening_credit
                    : acc.opening_credit - acc.opening_debit;
                return (
                  <tr
                    key={acc.id}
                    onClick={() => setSelectedAccount(acc)}
                    className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {acc.code}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {acc.name}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {CATEGORY_LABELS[acc.category]} · {acc.normal_side === 'debit' ? 'Aktiv (D)' : 'Passiv (K)'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {openingNet !== 0 ? formatMoney(openingNet, false) : '0'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {acc.period_debit > 0 ? formatMoney(acc.period_debit, false) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {acc.period_credit > 0 ? formatMoney(acc.period_credit, false) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatMoney(acc.net_balance, false)}
                    </td>
                    <td
                      className="py-2.5 px-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {acc.is_system === 0 && acc.period_debit === 0 && acc.period_credit === 0 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAccount(acc.id)}
                          title="O‘chirish"
                          className="text-slate-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Account Ledger Drill-down Drawer */}
      {selectedAccount && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 h-full overflow-y-auto border-l border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                    <BookOpen className="h-4 w-4" />
                    SCHYOT KARTOCHKASI · {selectedAccount.code}
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1">
                    {selectedAccount.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {CATEGORY_LABELS[selectedAccount.category]} · Joriy qoldiq:{' '}
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                      {formatMoney(selectedAccount.net_balance)}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAccount(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {selectedAccountLines.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  Ushbu schyot bo‘yicha davr mobaynida provodkalar kiritilmagan.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3">Sana · №</th>
                      <th className="py-2 pr-3">Operatsiya</th>
                      <th className="py-2 pr-3 text-right">Debet</th>
                      <th className="py-2 text-right">Kredit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedAccountLines.map((row, idx) => (
                      <tr key={`${row.entryId}-${idx}`}>
                        <td className="py-2.5 pr-3 whitespace-nowrap font-mono-tabular">
                          <div className="font-semibold text-slate-900 dark:text-white">{formatUzDate(row.date)}</div>
                          <div className="text-[11px] text-slate-500">{row.entryNumber}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300">{row.description}</td>
                        <td className="py-2.5 pr-3 text-right font-mono-tabular text-slate-900 dark:text-white whitespace-nowrap">
                          {row.debit > 0 ? formatMoney(row.debit, false) : '—'}
                        </td>
                        <td className="py-2.5 text-right font-mono-tabular text-slate-900 dark:text-white whitespace-nowrap">
                          {row.credit > 0 ? formatMoney(row.credit, false) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Account Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Yangi schyot qo‘shish
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="p-5 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Schyot kodi
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="5120"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Toifa
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => handleCategoryChange(e.target.value as AccountCategory)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="asset">Aktivlar</option>
                    <option value="liability">Majburiyatlar</option>
                    <option value="equity">Xususiy kapital</option>
                    <option value="revenue">Daromadlar</option>
                    <option value="expense">Xarajatlar</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Schyot nomi
                </label>
                <input
                  type="text"
                  required
                  placeholder="Masalan: Ikkinchi bank hisob-kitob schyoti"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Bosh. qoldiq (Debet)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={newOpeningDebit}
                    onChange={(e) => setNewOpeningDebit(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Bosh. qoldiq (Kredit)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={newOpeningCredit}
                    onChange={(e) => setNewOpeningCredit(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {formError && (
                <div className="text-xs font-medium text-red-600 dark:text-red-400">{formError}</div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-semibold"
                >
                  {saving ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
