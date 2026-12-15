import React, { useEffect, useState } from 'react';
import { Building2, Check, Plus, X } from 'lucide-react';
import type { Organization } from '../types';

interface SettingsTabProps {
  org: Organization;
  organizations: Organization[];
  onSwitchOrg: (orgId: number) => void;
  onRefresh: () => Promise<void>;
}

export function SettingsTab({
  org,
  organizations,
  onSwitchOrg,
  onRefresh,
}: SettingsTabProps) {
  const [name, setName] = useState(org.name);
  const [stir, setStir] = useState(org.stir);
  const [oked, setOked] = useState(org.oked);
  const [bankName, setBankName] = useState(org.bank_name);
  const [mfo, setMfo] = useState(org.mfo);
  const [bankAccount, setBankAccount] = useState(org.bank_account);
  const [directorName, setDirectorName] = useState(org.director_name);
  const [accountantName, setAccountantName] = useState(org.accountant_name);
  const [vatRate, setVatRate] = useState(String(org.vat_rate));
  const [fiscalYear, setFiscalYear] = useState(String(org.fiscal_year));
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Create new org modal
  const [showNewOrg, setShowNewOrg] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgStir, setNewOrgStir] = useState('');
  const [creatingOrg, setCreatingOrg] = useState(false);

  useEffect(() => {
    setName(org.name);
    setStir(org.stir);
    setOked(org.oked);
    setBankName(org.bank_name);
    setMfo(org.mfo);
    setBankAccount(org.bank_account);
    setDirectorName(org.director_name);
    setAccountantName(org.accountant_name);
    setVatRate(String(org.vat_rate));
    setFiscalYear(String(org.fiscal_year));
  }, [org]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      const res = await fetch(`/api/accounting/organizations/${org.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          stir: stir.trim(),
          oked: oked.trim(),
          bank_name: bankName.trim(),
          mfo: mfo.trim(),
          bank_account: bankAccount.trim(),
          director_name: directorName.trim(),
          accountant_name: accountantName.trim(),
          vat_rate: Number(vatRate) || 12,
          fiscal_year: Number(fiscalYear) || new Date().getFullYear(),
        }),
      });
      if (res.ok) {
        setSavedNotice(true);
        await onRefresh();
        setTimeout(() => setSavedNotice(false), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    setCreatingOrg(true);
    try {
      const res = await fetch('/api/accounting/organizations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newOrgName.trim(),
          stir: newOrgStir.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.id) {
        setNewOrgName('');
        setNewOrgStir('');
        setShowNewOrg(false);
        onSwitchOrg(json.id);
      }
    } finally {
      setCreatingOrg(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Organization Requisites Form */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Korxona rekvizitlari va soliq sozlamalari
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hisob-fakturalar va moliyaviy hisobotlarda aks etuvchi rasmiy ma’lumotlar
            </p>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <Check className="h-4 w-4" />
              Saqlandi
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Korxona rasmiy nomi
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              STIR (INN)
            </label>
            <input
              type="text"
              value={stir}
              onChange={(e) => setStir(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              IFUT (OKED)
            </label>
            <input
              type="text"
              value={oked}
              onChange={(e) => setOked(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Bank nomi
            </label>
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              MFO
            </label>
            <input
              type="text"
              value={mfo}
              onChange={(e) => setMfo(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Asosiy hisob-kitob raqami (20 xonali)
            </label>
            <input
              type="text"
              value={bankAccount}
              onChange={(e) => setBankAccount(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Rahbar (F.I.Sh)
            </label>
            <input
              type="text"
              value={directorName}
              onChange={(e) => setDirectorName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Bosh buxgalter (F.I.Sh)
            </label>
            <input
              type="text"
              value={accountantName}
              onChange={(e) => setAccountantName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              QQS stavkasi (%)
            </label>
            <input
              type="number"
              min="0"
              max="30"
              value={vatRate}
              onChange={(e) => setVatRate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Moliya yili
            </label>
            <input
              type="number"
              min="2020"
              max="2040"
              value={fiscalYear}
              onChange={(e) => setFiscalYear(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 text-xs font-semibold transition-colors"
          >
            {saving ? 'Saqlanmoqda...' : 'O‘zgarishlarni saqlash'}
          </button>
        </div>
      </form>

      {/* Organizations Switcher */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 space-y-4 h-fit">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Korxonalar ro‘yxati
          </h3>
          <button
            type="button"
            onClick={() => setShowNewOrg(true)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            <Plus className="h-3.5 w-3.5" />
            Yangi korxona
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Bir nechta yuridik shaxs yoki YaTT hisobini alohida-alohida yuriting. Har bir yangi korxona uchun 21-BHMS schyotlar rejasi avtomatik ochiladi.
        </p>

        <div className="space-y-2">
          {organizations.map((item) => {
            const active = item.id === org.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSwitchOrg(item.id)}
                className={`w-full text-left rounded-lg border p-3 transition-colors flex items-start gap-3 ${
                  active
                    ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <Building2 className={`h-4 w-4 mt-0.5 shrink-0 ${active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {item.name}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                    STIR: {item.stir || '—'} · {item.fiscal_year}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* New Organization Modal */}
      {showNewOrg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Yangi korxona ochish
              </h3>
              <button type="button" onClick={() => setShowNewOrg(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateOrg} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Korxona nomi
                </label>
                <input
                  type="text"
                  required
                  placeholder='"Yangi Avlod Logistika" MChJ'
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  STIR (ixtiyoriy)
                </label>
                <input
                  type="text"
                  placeholder="309112233"
                  value={newOrgStir}
                  onChange={(e) => setNewOrgStir(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewOrg(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 font-semibold"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={creatingOrg}
                  className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 font-semibold"
                >
                  {creatingOrg ? 'Yaratilmoqda...' : 'Yaratish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
