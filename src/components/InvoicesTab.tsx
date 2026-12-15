import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileDown, Plus, Search, Trash2, Users, X } from 'lucide-react';
import {
  COUNTERPARTY_TYPE_LABELS,
  exportInvoicePdf,
  formatMoney,
  formatUzDate,
} from '../lib/accountingFormat';
import type {
  Counterparty,
  CounterpartyType,
  InvoiceDirection,
  InvoiceRecord,
  Organization,
} from '../types';

interface InvoicesTabProps {
  org: Organization;
  invoices: InvoiceRecord[];
  counterparties: Counterparty[];
  onRefresh: () => Promise<void>;
}

interface DraftInvoiceItem {
  key: string;
  description: string;
  unit: string;
  quantity: string;
  unit_price: string;
}

export function InvoicesTab({ org, invoices, counterparties, onRefresh }: InvoicesTabProps) {
  const [subView, setSubView] = useState<'invoices' | 'counterparties'>('invoices');
  const [search, setSearch] = useState('');
  const [dirFilter, setDirFilter] = useState<'all' | InvoiceDirection>('all');

  // Create invoice modal
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [direction, setDirection] = useState<InvoiceDirection>('outgoing');
  const [counterpartyId, setCounterpartyId] = useState<string>('');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 14 * 86400_000);
    return d.toISOString().slice(0, 10);
  });
  const [includeVat, setIncludeVat] = useState(true);
  const [autoPost, setAutoPost] = useState(true);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftInvoiceItem[]>([
    { key: 'i1', description: '', unit: 'dona', quantity: '1', unit_price: '' },
  ]);
  const [invError, setInvError] = useState('');
  const [savingInv, setSavingInv] = useState(false);

  // Payment modal
  const [payInvoice, setPayInvoice] = useState<InvoiceRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payAccountCode, setPayAccountCode] = useState<'5110' | '5010'>('5110');
  const [paying, setPaying] = useState(false);

  // Counterparty modal
  const [showCpModal, setShowCpModal] = useState(false);
  const [cpName, setCpName] = useState('');
  const [cpType, setCpType] = useState<CounterpartyType>('customer');
  const [cpStir, setCpStir] = useState('');
  const [cpPhone, setCpPhone] = useState('');
  const [cpBank, setCpBank] = useState('');
  const [cpAddress, setCpAddress] = useState('');
  const [cpSaving, setCpSaving] = useState(false);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (dirFilter !== 'all' && inv.direction !== dirFilter) return false;
      if (!q) return true;
      return `${inv.invoice_number} ${inv.counterparty_name || ''} ${inv.notes}`.toLowerCase().includes(q);
    });
  }, [invoices, dirFilter, search]);

  const filteredCounterparties = useMemo(() => {
    const q = search.trim().toLowerCase();
    return counterparties.filter((cp) => {
      if (!q) return true;
      return `${cp.name} ${cp.stir} ${cp.phone}`.toLowerCase().includes(q);
    });
  }, [counterparties, search]);

  const invoiceTotals = useMemo(() => {
    const subtotal = items.reduce(
      (s, it) => s + Math.round((Number(it.quantity) || 0) * (Number(it.unit_price) || 0)),
      0
    );
    const vat = includeVat ? Math.round((subtotal * (org.vat_rate || 12)) / 100) : 0;
    return { subtotal, vat, total: subtotal + vat };
  }, [items, includeVat, org.vat_rate]);

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvError('');
    setSavingInv(true);
    try {
      const payloadItems = items.map((it) => ({
        description: it.description.trim(),
        unit: it.unit.trim() || 'dona',
        quantity: Number(it.quantity) || 1,
        unit_price: Number(it.unit_price) || 0,
      }));
      const res = await fetch('/api/accounting/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          org_id: org.id,
          direction,
          counterparty_id: counterpartyId ? Number(counterpartyId) : null,
          issue_date: issueDate,
          due_date: dueDate,
          include_vat: includeVat,
          vat_rate: org.vat_rate || 12,
          auto_post: autoPost,
          notes: notes.trim(),
          items: payloadItems,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Hisob-fakturani yaratishda xatolik.');
      setShowInvoiceModal(false);
      setItems([{ key: 'i1', description: '', unit: 'dona', quantity: '1', unit_price: '' }]);
      setNotes('');
      await onRefresh();
    } catch (err) {
      setInvError(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setSavingInv(false);
    }
  };

  const openPayModal = (inv: InvoiceRecord) => {
    const remaining = Math.max(0, inv.total_amount - inv.paid_amount);
    setPayInvoice(inv);
    setPayAmount(String(remaining));
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayAccountCode('5110');
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    setPaying(true);
    try {
      const res = await fetch(`/api/accounting/invoices/${payInvoice.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(payAmount) || 0,
          pay_date: payDate,
          cash_account_code: payAccountCode,
        }),
      });
      if (res.ok) {
        setPayInvoice(null);
        await onRefresh();
      }
    } finally {
      setPaying(false);
    }
  };

  const handleDeleteInvoice = async (id: number) => {
    const res = await fetch(`/api/accounting/invoices/${id}`, { method: 'DELETE' });
    if (res.ok) await onRefresh();
  };

  const handleCreateCounterparty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cpName.trim()) return;
    setCpSaving(true);
    try {
      const res = await fetch('/api/accounting/counterparties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          org_id: org.id,
          name: cpName.trim(),
          type: cpType,
          stir: cpStir.trim(),
          phone: cpPhone.trim(),
          bank_account: cpBank.trim(),
          address: cpAddress.trim(),
        }),
      });
      if (res.ok) {
        setCpName('');
        setCpStir('');
        setCpPhone('');
        setCpBank('');
        setCpAddress('');
        setShowCpModal(false);
        await onRefresh();
      }
    } finally {
      setCpSaving(false);
    }
  };

  const handleDeleteCounterparty = async (id: number) => {
    const res = await fetch(`/api/accounting/counterparties/${id}`, { method: 'DELETE' });
    if (res.ok) await onRefresh();
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation & actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setSubView('invoices')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                subView === 'invoices'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Hisob-fakturalar ({invoices.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('counterparties')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                subView === 'counterparties'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Kontragentlar ({counterparties.length})
            </button>
          </div>

          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={subView === 'invoices' ? 'Faktura № yoki kontragent...' : 'Nomi yoki STIR...'}
              className="w-56 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
            />
          </div>

          {subView === 'invoices' && (
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
              {(
                [
                  { id: 'all', label: 'Barchasi' },
                  { id: 'outgoing', label: 'Chiqim (Sotuv)' },
                  { id: 'incoming', label: 'Kirim (Xarid)' },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDirFilter(d.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                    dirFilter === d.id
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {subView === 'invoices' ? (
          <button
            type="button"
            onClick={() => setShowInvoiceModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Yangi hisob-faktura
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowCpModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
          >
            <Users className="h-3.5 w-3.5" />
            Kontragent qo‘shish
          </button>
        )}
      </div>

      {subView === 'invoices' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
          {filteredInvoices.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Hisob-fakturalar topilmadi.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/60">
                    <th className="py-3 px-4 font-semibold">Faktura № · Sana</th>
                    <th className="py-3 px-4 font-semibold">Kontragent</th>
                    <th className="py-3 px-4 font-semibold">Yo‘nalish</th>
                    <th className="py-3 px-4 font-semibold">Holat</th>
                    <th className="py-3 px-4 font-semibold text-right">Jami summa</th>
                    <th className="py-3 px-4 font-semibold text-right">To‘langan</th>
                    <th className="py-3 px-4 font-semibold text-right">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {filteredInvoices.map((inv) => {
                    const isPaid = inv.status === 'paid';
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                            {inv.invoice_number}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            {formatUzDate(inv.issue_date)} · Muddat: {formatUzDate(inv.due_date)}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-slate-900 dark:text-white">
                            {inv.counterparty_name || 'Ko‘rsatilmagan'}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                            {inv.notes || `${inv.items.length} ta pozitsiya`}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {inv.direction === 'outgoing' ? 'Chiqim (Sotuv)' : 'Kirim (Xarid)'}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap font-semibold">
                          {inv.status === 'paid' ? (
                            <span className="text-emerald-700 dark:text-emerald-400">To‘langan</span>
                          ) : inv.status === 'overdue' ? (
                            <span className="text-red-600 dark:text-red-400">Muddati o‘tgan</span>
                          ) : (
                            <span className="text-amber-600 dark:text-amber-400">Kutilmoqda</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatMoney(inv.total_amount, false)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatMoney(inv.paid_amount, false)}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {!isPaid && (
                              <button
                                type="button"
                                onClick={() => openPayModal(inv)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                To‘lov
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => exportInvoicePdf(inv, org)}
                              title="PDF yuklash"
                              className="text-slate-500 hover:text-slate-900 dark:hover:text-white p-1"
                            >
                              <FileDown className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteInvoice(inv.id)}
                              title="O‘chirish"
                              className="text-slate-400 hover:text-red-600 p-1"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/60">
                  <th className="py-3 px-4 font-semibold">Nomi</th>
                  <th className="py-3 px-4 font-semibold">Turi</th>
                  <th className="py-3 px-4 font-semibold">STIR (INN)</th>
                  <th className="py-3 px-4 font-semibold">Telefon</th>
                  <th className="py-3 px-4 font-semibold">Hisob raqami</th>
                  <th className="py-3 px-4 w-12" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredCounterparties.map((cp) => (
                  <tr key={cp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">{cp.name}</div>
                      {cp.address && <div className="text-[11px] text-slate-500">{cp.address}</div>}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                      {COUNTERPARTY_TYPE_LABELS[cp.type]}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tabular text-slate-700 dark:text-slate-300">
                      {cp.stir || '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tabular text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {cp.phone || '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tabular text-slate-600 dark:text-slate-300">
                      {cp.bank_account || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteCounterparty(cp.id)}
                        className="text-slate-400 hover:text-red-600 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Invoice Modal */}
      {showInvoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Yangi hisob-faktura rasmiylashtirish
              </h3>
              <button type="button" onClick={() => setShowInvoiceModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateInvoice} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Hujjat yo‘nalishi
                  </label>
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as InvoiceDirection)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="outgoing">Chiqim faktura (Xaridorga sotuv)</option>
                    <option value="incoming">Kirim faktura (Yetkazib beruvchidan xarid)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kontragent
                  </label>
                  <select
                    value={counterpartyId}
                    onChange={(e) => setCounterpartyId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="">— Tanlang —</option>
                    {counterparties.map((cp) => (
                      <option key={cp.id} value={cp.id}>
                        {cp.name} {cp.stir ? `(STIR: ${cp.stir})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Sana
                  </label>
                  <input
                    type="date"
                    required
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    To‘lov muddati
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Line items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Tovar va xizmatlar</span>
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        { key: `i-${Date.now()}`, description: '', unit: 'dona', quantity: '1', unit_price: '' },
                      ])
                    }
                    className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    + Pozitsiya qo‘shish
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 px-2.5 text-left">Nomi</th>
                        <th className="py-2 px-2 w-20 text-left">Birlik</th>
                        <th className="py-2 px-2 w-20 text-right">Soni</th>
                        <th className="py-2 px-2 w-32 text-right">Narxi (UZS)</th>
                        <th className="py-2 px-2 w-8" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {items.map((it) => (
                        <tr key={it.key}>
                          <td className="p-1.5">
                            <input
                              type="text"
                              required
                              placeholder="Xizmat yoki tovar nomi"
                              value={it.description}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((x) => (x.key === it.key ? { ...x, description: e.target.value } : x))
                                )
                              }
                              className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={it.unit}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((x) => (x.key === it.key ? { ...x, unit: e.target.value } : x))
                                )
                              }
                              className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              min="0.01"
                              step="any"
                              value={it.quantity}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((x) => (x.key === it.key ? { ...x, quantity: e.target.value } : x))
                                )
                              }
                              className="w-full text-right rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono-tabular"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              min="1"
                              required
                              placeholder="0"
                              value={it.unit_price}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((x) => (x.key === it.key ? { ...x, unit_price: e.target.value } : x))
                                )
                              }
                              className="w-full text-right rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-mono-tabular"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            {items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setItems((prev) => prev.filter((x) => x.key !== it.key))}
                                className="text-slate-400 hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 text-xs">
                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeVat}
                      onChange={(e) => setIncludeVat(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-700"
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      QQS ({org.vat_rate || 12}%) hisoblash
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoPost}
                      onChange={(e) => setAutoPost(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-700"
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Buxgalteriya jurnaliga avtomatik provodka yozish
                    </span>
                  </label>
                </div>

                <div className="text-right font-mono-tabular space-y-1">
                  <div className="text-slate-500">QQSsiz: {formatMoney(invoiceTotals.subtotal)}</div>
                  <div className="text-slate-500">QQS: {formatMoney(invoiceTotals.vat)}</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    Jami: {formatMoney(invoiceTotals.total)}
                  </div>
                </div>
              </div>

              <div>
                <input
                  type="text"
                  placeholder="Qo‘shimcha izoh (ixtiyoriy)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>

              {invError && <div className="text-xs font-medium text-red-600">{invError}</div>}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowInvoiceModal(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={savingInv}
                  className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 text-xs font-semibold"
                >
                  {savingInv ? 'Saqlanmoqda...' : 'Fakturani saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Settlement Modal */}
      {payInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  To‘lovni qayd etish · {payInvoice.invoice_number}
                </h3>
                <p className="text-xs text-slate-500">
                  Avtomatik ravishda pul schyoti va qarzdorlik bo‘yicha provodka yoziladi
                </p>
              </div>
              <button type="button" onClick={() => setPayInvoice(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  To‘lov summasi (UZS)
                </label>
                <input
                  type="number"
                  min="1"
                  max={payInvoice.total_amount - payInvoice.paid_amount}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-bold font-mono-tabular"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Sana</label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Pul schyoti</label>
                  <select
                    value={payAccountCode}
                    onChange={(e) => setPayAccountCode(e.target.value as '5110' | '5010')}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  >
                    <option value="5110">5110 — Bank schyoti</option>
                    <option value="5010">5010 — Kassa (naqd)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayInvoice(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 font-semibold"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={paying}
                  className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 font-semibold"
                >
                  {paying ? 'Yozilmoqda...' : 'To‘lovni tasdiqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Counterparty Modal */}
      {showCpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Yangi kontragent
              </h3>
              <button type="button" onClick={() => setShowCpModal(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCounterparty} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Nomi</label>
                <input
                  type="text"
                  required
                  placeholder='"Alfa Savdo" MChJ'
                  value={cpName}
                  onChange={(e) => setCpName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Turi</label>
                  <select
                    value={cpType}
                    onChange={(e) => setCpType(e.target.value as CounterpartyType)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  >
                    <option value="customer">Xaridor</option>
                    <option value="supplier">Yetkazib beruvchi</option>
                    <option value="both">Hamkor</option>
                    <option value="employee">Xodim</option>
                    <option value="tax">Soliq / Davlat</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">STIR (INN)</label>
                  <input
                    type="text"
                    placeholder="308123456"
                    value={cpStir}
                    onChange={(e) => setCpStir(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-tabular"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Telefon</label>
                  <input
                    type="text"
                    placeholder="+998 90 123 45 67"
                    value={cpPhone}
                    onChange={(e) => setCpPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Hisob raqami</label>
                  <input
                    type="text"
                    placeholder="20208000..."
                    value={cpBank}
                    onChange={(e) => setCpBank(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono-tabular"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Manzil</label>
                <input
                  type="text"
                  placeholder="Toshkent sh..."
                  value={cpAddress}
                  onChange={(e) => setCpAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCpModal(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 font-semibold"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={cpSaving}
                  className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 font-semibold"
                >
                  {cpSaving ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
