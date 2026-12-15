import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'accounting.db');
export const accDb = new DatabaseSync(dbPath);

accDb.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS organizations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    stir TEXT NOT NULL DEFAULT '',
    oked TEXT NOT NULL DEFAULT '',
    bank_name TEXT NOT NULL DEFAULT '',
    mfo TEXT NOT NULL DEFAULT '',
    bank_account TEXT NOT NULL DEFAULT '',
    director_name TEXT NOT NULL DEFAULT '',
    accountant_name TEXT NOT NULL DEFAULT '',
    currency TEXT NOT NULL DEFAULT 'UZS',
    vat_rate REAL NOT NULL DEFAULT 12,
    fiscal_year INTEGER NOT NULL DEFAULT 2026,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    org_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('asset', 'liability', 'equity', 'revenue', 'expense')),
    normal_side TEXT NOT NULL CHECK (normal_side IN ('debit', 'credit')),
    opening_debit REAL NOT NULL DEFAULT 0,
    opening_credit REAL NOT NULL DEFAULT 0,
    is_system INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(org_id, code)
  );

  CREATE TABLE IF NOT EXISTS counterparties (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    org_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('customer', 'supplier', 'both', 'employee', 'tax')),
    stir TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    bank_account TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    org_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    invoice_number TEXT NOT NULL,
    direction TEXT NOT NULL CHECK (direction IN ('outgoing', 'incoming')),
    issue_date TEXT NOT NULL,
    due_date TEXT NOT NULL,
    counterparty_id INTEGER REFERENCES counterparties(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('draft', 'pending', 'paid', 'overdue')),
    include_vat INTEGER NOT NULL DEFAULT 1,
    vat_rate REAL NOT NULL DEFAULT 12,
    subtotal REAL NOT NULL DEFAULT 0,
    vat_amount REAL NOT NULL DEFAULT 0,
    total_amount REAL NOT NULL DEFAULT 0,
    paid_amount REAL NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS invoice_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    unit TEXT NOT NULL DEFAULT 'dona',
    quantity REAL NOT NULL DEFAULT 1,
    unit_price REAL NOT NULL DEFAULT 0,
    line_total REAL NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS journal_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    org_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    entry_number TEXT NOT NULL,
    entry_date TEXT NOT NULL,
    doc_number TEXT NOT NULL DEFAULT '',
    entry_type TEXT NOT NULL DEFAULT 'adjustment' CHECK (entry_type IN ('income', 'expense', 'transfer', 'adjustment')),
    description TEXT NOT NULL,
    counterparty_id INTEGER REFERENCES counterparties(id) ON DELETE SET NULL,
    invoice_id INTEGER REFERENCES invoices(id) ON DELETE SET NULL,
    total_amount REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS journal_lines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_id INTEGER NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    debit REAL NOT NULL DEFAULT 0,
    credit REAL NOT NULL DEFAULT 0,
    line_memo TEXT NOT NULL DEFAULT ''
  );
`);

export interface StandardAccountSeed {
  code: string;
  name: string;
  category: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  normal_side: 'debit' | 'credit';
  opening_debit?: number;
  opening_credit?: number;
}

// O'zbekiston Respublikasi 21-son BHMS (Schyotlar rejasi) asosidagi standart schyotlar
export const STANDARD_NSBU_ACCOUNTS: StandardAccountSeed[] = [
  // Aktivlar (Assets)
  { code: '0120', name: 'Binolar, inshootlar va jihozlar (Asosiy vositalar)', category: 'asset', normal_side: 'debit' },
  { code: '0220', name: 'Asosiy vositalarning eskirishi', category: 'asset', normal_side: 'credit' },
  { code: '1010', name: 'Xomashyo va materiallar', category: 'asset', normal_side: 'debit' },
  { code: '2910', name: 'Ombordagi tovarlar', category: 'asset', normal_side: 'debit' },
  { code: '4010', name: 'Xaridorlar va buyurtmachilardan olinadigan schyotlar', category: 'asset', normal_side: 'debit' },
  { code: '4210', name: 'Xodimlarga berilgan bo‘naklar', category: 'asset', normal_side: 'debit' },
  { code: '4310', name: 'Mol yetkazib beruvchilarga berilgan bo‘naklar', category: 'asset', normal_side: 'debit' },
  { code: '5010', name: 'Milliy valyutadagi pul mablag‘lari (Kassa)', category: 'asset', normal_side: 'debit' },
  { code: '5110', name: 'Hisob-kitob schyoti (Bank UZS)', category: 'asset', normal_side: 'debit' },
  { code: '5210', name: 'Xorijiy valyuta schyoti', category: 'asset', normal_side: 'debit' },

  // Majburiyatlar (Liabilities)
  { code: '6010', name: 'Mol yetkazib beruvchilarga to‘lanadigan schyotlar', category: 'liability', normal_side: 'credit' },
  { code: '6310', name: 'Xaridorlardan olingan bo‘naklar', category: 'liability', normal_side: 'credit' },
  { code: '6410', name: 'Budjetga soliqlar va to‘lovlar bo‘yicha qarz (QQS / Foyda solig‘i)', category: 'liability', normal_side: 'credit' },
  { code: '6520', name: 'Ijtimoiy sug‘urta va pensiya ajratmalari', category: 'liability', normal_side: 'credit' },
  { code: '6710', name: 'Mehnat haqi bo‘yicha xodimlar bilan hisob-kitoblar', category: 'liability', normal_side: 'credit' },
  { code: '6810', name: 'Qisqa muddatli bank kreditlari', category: 'liability', normal_side: 'credit' },

  // Xususiy kapital (Equity)
  { code: '8330', name: 'Ustav kapitali (Pay va ulushlar)', category: 'equity', normal_side: 'credit' },
  { code: '8520', name: 'Zaxira kapitali', category: 'equity', normal_side: 'credit' },
  { code: '8710', name: 'Taqsimlanmagan foyda (qoplanmagan zarar)', category: 'equity', normal_side: 'credit' },

  // Daromadlar (Revenue)
  { code: '9010', name: 'Tayyor mahsulot va tovarlarni sotishdan tushum', category: 'revenue', normal_side: 'credit' },
  { code: '9020', name: 'Xizmatlar ko‘rsatish va ishlarni bajarishdan tushum', category: 'revenue', normal_side: 'credit' },
  { code: '9390', name: 'Boshqa operatsion daromadlar', category: 'revenue', normal_side: 'credit' },

  // Xarajatlar (Expenses)
  { code: '9110', name: 'Sotilgan tovarlar va mahsulotlar tannarxi', category: 'expense', normal_side: 'debit' },
  { code: '9410', name: 'Sotish xarajatlari (Marketing va logistika)', category: 'expense', normal_side: 'debit' },
  { code: '9420', name: 'Ma’muriy xarajatlar (Ijara, ish haqi, kommunal)', category: 'expense', normal_side: 'debit' },
  { code: '9430', name: 'Boshqa operatsion xarajatlar', category: 'expense', normal_side: 'debit' },
  { code: '9610', name: 'Foizlar va bank xizmati xarajatlari', category: 'expense', normal_side: 'debit' },
  { code: '9810', name: 'Foyda solig‘i bo‘yicha xarajatlar', category: 'expense', normal_side: 'debit' },
];

export function seedAccountsForOrg(orgId: number, withOpeningBalances = false): void {
  const openingMap: Record<string, { d: number; c: number }> = {
    '0120': { d: 85_000_000, c: 0 },
    '2910': { d: 42_000_000, c: 0 },
    '4010': { d: 18_500_000, c: 0 },
    '5010': { d: 12_400_000, c: 0 },
    '5110': { d: 96_100_000, c: 0 },
    // Total opening debits: 85 + 42 + 18.5 + 12.4 + 96.1 = 254,000,000
    '6010': { d: 0, c: 24_000_000 },
    '6410': { d: 0, c: 8_500_000 },
    '6710': { d: 0, c: 16_500_000 },
    '8330': { d: 0, c: 150_000_000 },
    '8710': { d: 0, c: 55_000_000 },
    // Total opening credits: 24 + 8.5 + 16.5 + 150 + 55 = 254,000,000 (100% balanced!)
  };

  const insert = accDb.prepare(`
    INSERT OR IGNORE INTO accounts (org_id, code, name, category, normal_side, opening_debit, opening_credit, is_system)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
  `);

  for (const acc of STANDARD_NSBU_ACCOUNTS) {
    const ob = withOpeningBalances && openingMap[acc.code] ? openingMap[acc.code] : { d: 0, c: 0 };
    insert.run(orgId, acc.code, acc.name, acc.category, acc.normal_side, ob.d, ob.c);
  }
}

export function seedAccountingDatabaseIfEmpty(): void {
  const existingOrg = accDb.prepare('SELECT id FROM organizations LIMIT 1').get() as { id: number } | undefined;
  if (existingOrg) {
    return;
  }

  const currentYear = new Date().getFullYear();

  const orgRes = accDb.prepare(`
    INSERT INTO organizations (
      name, stir, oked, bank_name, mfo, bank_account, director_name, accountant_name, currency, vat_rate, fiscal_year
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'UZS', 12, ?)
  `).run(
    '"Sharq Texnika Savdo" MChJ',
    '308492715',
    '46510',
    'ATB "Kapitalbank" Toshkent sh. filiali',
    '00974',
    '20208000505412890001',
    'Karimov Sardor Rustamovich',
    'Abdullayeva Dilnoza Shavkatovna',
    currentYear
  );

  const orgId = Number(orgRes.lastInsertRowid);
  seedAccountsForOrg(orgId, true);

  const accountIdByCode = new Map<string, number>();
  const accRows = accDb.prepare('SELECT id, code FROM accounts WHERE org_id = ?').all(orgId) as Array<{ id: number; code: string }>;
  for (const row of accRows) {
    accountIdByCode.set(row.code, row.id);
  }

  // Counterparties
  const insertCp = accDb.prepare(`
    INSERT INTO counterparties (org_id, name, type, stir, phone, email, bank_account, address)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const cp1 = Number(insertCp.run(orgId, '"O‘zAvtoLogistika" AJ', 'customer', '201458932', '+998 71 200 45 10', 'moliya@uzavtolog.uz', '20210000400192837001', 'Toshkent sh., Chilonzor tumani, 14-uy').lastInsertRowid);
  const cp2 = Number(insertCp.run(orgId, '"Navoiy Qurilish Invest" MChJ', 'customer', '304819204', '+998 79 224 11 88', 'buxgalter@nqi.uz', '20208000900283710002', 'Navoiy sh., Zarafshon ko‘chasi, 8-uy').lastInsertRowid);
  const cp3 = Number(insertCp.run(orgId, '"Toshkent Elektromontaj" XK', 'supplier', '302918475', '+998 90 912 34 56', 'info@temontaj.uz', '20208000100394810001', 'Toshkent sh., Yashnobod tumani, 42-uy').lastInsertRowid);
  const cp4 = Number(insertCp.run(orgId, '"Baraka Ofis Markazi" MChJ', 'supplier', '305729183', '+998 71 233 90 12', 'arenda@baraka.uz', '20208000700481920003', 'Toshkent sh., Amir Temur shoh ko‘chasi, 108').lastInsertRowid);
  const cp5 = Number(insertCp.run(orgId, 'Soliq qo‘mitasi (Toshkent sh. DSQ)', 'tax', '200000001', '+998 71 244 98 98', '', '23402000300100001010', 'Toshkent sh., A.Qodiriy ko‘chasi, 13').lastInsertRowid);
  const cp6 = Number(insertCp.run(orgId, 'Korxona xodimlari shtati (12 nafar)', 'employee', '', '+998 71 200 00 01', '', '', 'Bosh ofis').lastInsertRowid);

  // Helper for dates across the last 5 months so monthly charts look grounded and realistic
  const now = new Date();
  const monthDate = (monthsAgo: number, day: number): string => {
    const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, Math.min(day, 28));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  };

  // Invoices
  const insertInv = accDb.prepare(`
    INSERT INTO invoices (
      org_id, invoice_number, direction, issue_date, due_date, counterparty_id, status,
      include_vat, vat_rate, subtotal, vat_amount, total_amount, paid_amount, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 12, ?, ?, ?, ?, ?)
  `);
  const insertInvItem = accDb.prepare(`
    INSERT INTO invoice_items (invoice_id, description, unit, quantity, unit_price, line_total)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const inv1Id = Number(insertInv.run(orgId, `SF-${currentYear}-001`, 'outgoing', monthDate(2, 6), monthDate(2, 20), cp1, 'paid', 1, 40_000_000, 4_800_000, 44_800_000, 44_800_000, 'Server va tarmoq uskunalari yetkazib berish').lastInsertRowid);
  insertInvItem.run(inv1Id, 'Korporativ server stoykasi va kommutator', 'komplekt', 2, 16_000_000, 32_000_000);
  insertInvItem.run(inv1Id, 'O‘rnatish va sozlash xizmati', 'xizmat', 1, 8_000_000, 8_000_000);

  const inv2Id = Number(insertInv.run(orgId, `SF-${currentYear}-002`, 'outgoing', monthDate(1, 10), monthDate(1, 25), cp2, 'paid', 1, 52_000_000, 6_240_000, 58_240_000, 58_240_000, 'IT infratuzilma auditi va dasturiy ta’minot litsenziyasi').lastInsertRowid);
  insertInvItem.run(inv2Id, 'Buxgalteriya va ombor integratsiyasi', 'loyiha', 1, 38_000_000, 38_000_000);
  insertInvItem.run(inv2Id, 'Texnik qo‘llab-quvvatlash (choraklik)', 'oy', 3, 4_666_667, 14_000_000);

  const inv3Id = Number(insertInv.run(orgId, `SF-${currentYear}-003`, 'outgoing', monthDate(0, 4), monthDate(0, 19), cp1, 'pending', 1, 25_000_000, 3_000_000, 28_000_000, 0, 'Yillik tizim monitoringi va texnik xizmat').lastInsertRowid);
  insertInvItem.run(inv3Id, 'Monitoring tizimi litsenziyasi', 'dona', 5, 5_000_000, 25_000_000);

  const inv4Id = Number(insertInv.run(orgId, `KF-${currentYear}-014`, 'incoming', monthDate(1, 4), monthDate(1, 18), cp3, 'paid', 1, 30_000_000, 3_600_000, 33_600_000, 33_600_000, 'Tovarlar partiyasi xaridi (omborga kirim)').lastInsertRowid);
  insertInvItem.run(inv4Id, 'Tarmoq kommutatorlari va kabellar partiyasi', 'partiya', 1, 30_000_000, 30_000_000);

  const inv5Id = Number(insertInv.run(orgId, `KF-${currentYear}-019`, 'incoming', monthDate(0, 2), monthDate(0, 10), cp4, 'pending', 0, 11_000_000, 0, 11_000_000, 0, 'Ofis ijarasi (joriy oy uchun)').lastInsertRowid);
  insertInvItem.run(inv5Id, 'Bosh ofis maydoni ijarasi (140 kv.m)', 'oy', 1, 11_000_000, 11_000_000);

  // Helper to post balanced journal entries
  let entrySeq = 1;
  const insertEntry = accDb.prepare(`
    INSERT INTO journal_entries (
      org_id, entry_number, entry_date, doc_number, entry_type, description, counterparty_id, invoice_id, total_amount
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertLine = accDb.prepare(`
    INSERT INTO journal_lines (entry_id, account_id, debit, credit, line_memo)
    VALUES (?, ?, ?, ?, ?)
  `);

  const post = (
    date: string,
    docNumber: string,
    type: 'income' | 'expense' | 'transfer' | 'adjustment',
    description: string,
    cpId: number | null,
    invId: number | null,
    lines: Array<{ code: string; debit?: number; credit?: number; memo?: string }>
  ) => {
    const totalDebit = lines.reduce((sum, l) => sum + (l.debit || 0), 0);
    const entryNumber = `PR-${currentYear}-${String(entrySeq++).padStart(3, '0')}`;
    const eRes = insertEntry.run(orgId, entryNumber, date, docNumber, type, description, cpId, invId, totalDebit);
    const entryId = Number(eRes.lastInsertRowid);
    for (const l of lines) {
      const accId = accountIdByCode.get(l.code);
      if (!accId) throw new Error(`Seed missing account code ${l.code}`);
      insertLine.run(entryId, accId, l.debit || 0, l.credit || 0, l.memo || '');
    }
  };

  // Month -4 (4 months ago)
  post(monthDate(4, 8), `SH-${currentYear}-01`, 'income', 'Tovarlar sotuvi (to‘g‘ridan-to‘g‘ri bank tushumi)', cp1, null, [
    { code: '5110', debit: 36_000_000, memo: 'Hisob-kitob schyotiga tushum' },
    { code: '9010', credit: 36_000_000, memo: 'Tovar realizatsiyasi' },
  ]);
  post(monthDate(4, 15), `TX-041`, 'expense', 'Sotilgan tovarlar tannarxini hisobdan chiqarish', null, null, [
    { code: '9110', debit: 19_500_000, memo: 'Tovar tannarxi' },
    { code: '2910', credit: 19_500_000, memo: 'Ombordan chiqim' },
  ]);
  post(monthDate(4, 26), `IH-04`, 'expense', 'Xodimlar ish haqini hisoblash va to‘lash', cp6, null, [
    { code: '9420', debit: 16_000_000, memo: 'Ma’muriy ish haqi' },
    { code: '5110', credit: 16_000_000, memo: 'Plastik kartalarga o‘tkazma' },
  ]);

  // Month -3
  post(monthDate(3, 9), `SH-${currentYear}-05`, 'income', 'IT konsalting xizmatlaridan daromad', cp2, null, [
    { code: '5110', debit: 48_000_000, memo: 'Bank schyotiga tushum' },
    { code: '9020', credit: 48_000_000, memo: 'Xizmat ko‘rsatish tushumi' },
  ]);
  post(monthDate(3, 18), `AR-03`, 'expense', 'Ofis ijarasi va kommunal xarajatlar', cp4, null, [
    { code: '9420', debit: 11_500_000, memo: 'Ijara to‘lovi' },
    { code: '5110', credit: 11_500_000, memo: 'Bankdan o‘tkazma' },
  ]);
  post(monthDate(3, 27), `IH-03`, 'expense', 'Oylik ish haqi to‘lovi', cp6, null, [
    { code: '9420', debit: 16_500_000, memo: 'Ish haqi fondi' },
    { code: '5110', credit: 16_500_000, memo: 'Xodimlarga to‘lov' },
  ]);

  // Month -2
  post(monthDate(2, 6), `SF-${currentYear}-001`, 'income', 'SF-001 hisob-fakturasi bo‘yicha sotuv va QQS hisobi', cp1, inv1Id, [
    { code: '4010', debit: 44_800_000, memo: 'Xaridor qarzdorligi' },
    { code: '9010', credit: 40_000_000, memo: 'Tovar va uskuna sotuvi' },
    { code: '6410', credit: 4_800_000, memo: 'Hisoblangan QQS (12%)' },
  ]);
  post(monthDate(2, 14), `TP-102`, 'income', 'SF-001 bo‘yicha xaridordan bankka to‘lov kelib tushdi', cp1, inv1Id, [
    { code: '5110', debit: 44_800_000, memo: 'Kapitalbank hisobiga kirim' },
    { code: '4010', credit: 44_800_000, memo: 'Debitorlik qarzi yopildi' },
  ]);
  post(monthDate(2, 19), `TX-088`, 'expense', 'SF-001 bo‘yicha sotilgan uskunalar tannarxi', null, null, [
    { code: '9110', debit: 22_000_000, memo: 'Sotilgan tovar tannarxi' },
    { code: '2910', credit: 22_000_000, memo: 'Ombor zaxirasidan chiqim' },
  ]);
  post(monthDate(2, 24), `MK-12`, 'expense', 'Raqamli marketing va reklama xizmatlari', null, null, [
    { code: '9410', debit: 6_400_000, memo: 'Sotish xarajatlari' },
    { code: '5010', credit: 6_400_000, memo: 'Kassadan naqd to‘lov' },
  ]);

  // Month -1
  post(monthDate(1, 4), `KF-${currentYear}-014`, 'adjustment', 'Yangi tovarlar partiyasi omborga kirim qilindi', cp3, inv4Id, [
    { code: '2910', debit: 33_600_000, memo: 'Omborga tovar kirimi' },
    { code: '6010', credit: 33_600_000, memo: 'Yetkazib beruvchi oldidagi qarz' },
  ]);
  post(monthDate(1, 10), `SF-${currentYear}-002`, 'income', 'SF-002 hisob-fakturasi: IT audit va litsenziya', cp2, inv2Id, [
    { code: '4010', debit: 58_240_000, memo: 'Navoiy Qurilish Invest qarzdorligi' },
    { code: '9020', credit: 52_000_000, memo: 'Xizmat ko‘rsatishdan tushum' },
    { code: '6410', credit: 6_240_000, memo: 'Hisoblangan QQS (12%)' },
  ]);
  post(monthDate(1, 15), `TP-145`, 'expense', 'KF-014 bo‘yicha yetkazib beruvchiga to‘lov', cp3, inv4Id, [
    { code: '6010', debit: 33_600_000, memo: 'Kreditorlik qarzi to‘landi' },
    { code: '5110', credit: 33_600_000, memo: 'Bank schyotidan chiqim' },
  ]);
  post(monthDate(1, 21), `TP-159`, 'income', 'SF-002 bo‘yicha to‘liq to‘lov qabul qilindi', cp2, inv2Id, [
    { code: '5110', debit: 58_240_000, memo: 'Hisob-kitob schyotiga tushum' },
    { code: '4010', credit: 58_240_000, memo: 'Xaridor qarzi yopildi' },
  ]);
  post(monthDate(1, 25), `KS-019`, 'transfer', 'Bank hisobidan kassaga naqd pul olindi', null, null, [
    { code: '5010', debit: 10_000_000, memo: 'Kassaga naqd pul kirimi' },
    { code: '5110', credit: 10_000_000, memo: 'Bankdan yechib olindi' },
  ]);

  // Current Month (Month 0)
  post(monthDate(0, 2), `KF-${currentYear}-019`, 'expense', 'Joriy oy ofis ijarasi hisoblandi', cp4, inv5Id, [
    { code: '9420', debit: 11_000_000, memo: 'Ofis ijarasi xarajati' },
    { code: '6010', credit: 11_000_000, memo: 'Baraka Ofis Markazi qarzdorligi' },
  ]);
  post(monthDate(0, 4), `SF-${currentYear}-003`, 'income', 'SF-003 hisob-fakturasi rasmiylashtirildi (to‘lov kutilmoqda)', cp1, inv3Id, [
    { code: '4010', debit: 28_000_000, memo: 'Xaridor qarzdorligi' },
    { code: '9020', credit: 25_000_000, memo: 'Monitoring xizmati tushumi' },
    { code: '6410', credit: 3_000_000, memo: 'Hisoblangan QQS (12%)' },
  ]);
  post(monthDate(0, 7), `SL-008`, 'expense', 'Budjetga oldingi davr soliq qarzi o‘tkazildi', cp5, null, [
    { code: '6410', debit: 8_500_000, memo: 'Soliq majburiyati to‘landi' },
    { code: '5110', credit: 8_500_000, memo: 'Budjetga to‘lov' },
  ]);
  post(monthDate(0, 11), `BN-033`, 'expense', 'Bank hisob-kitob xizmati va komissiya', null, null, [
    { code: '9610', debit: 1_450_000, memo: 'Bank komissiyasi' },
    { code: '5110', credit: 1_450_000, memo: 'Bank tomonidan yechildi' },
  ]);
}
