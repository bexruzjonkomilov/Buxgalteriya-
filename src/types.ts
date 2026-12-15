export type AccountCategory = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
export type NormalSide = 'debit' | 'credit';
export type EntryType = 'income' | 'expense' | 'transfer' | 'adjustment';
export type CounterpartyType = 'customer' | 'supplier' | 'both' | 'employee' | 'tax';
export type InvoiceDirection = 'outgoing' | 'incoming';
export type InvoiceStatus = 'draft' | 'pending' | 'paid' | 'overdue';

export interface Organization {
  id: number;
  name: string;
  stir: string;
  oked: string;
  bank_name: string;
  mfo: string;
  bank_account: string;
  director_name: string;
  accountant_name: string;
  currency: string;
  vat_rate: number;
  fiscal_year: number;
  created_at?: string;
}

export interface AccountWithBalance {
  id: number;
  org_id: number;
  code: string;
  name: string;
  category: AccountCategory;
  normal_side: NormalSide;
  opening_debit: number;
  opening_credit: number;
  period_debit: number;
  period_credit: number;
  closing_debit: number;
  closing_credit: number;
  net_balance: number;
  is_system: number;
}

export interface Counterparty {
  id: number;
  org_id: number;
  name: string;
  type: CounterpartyType;
  stir: string;
  phone: string;
  email: string;
  bank_account: string;
  address: string;
}

export interface JournalLine {
  id: number;
  entry_id: number;
  account_id: number;
  account_code: string;
  account_name: string;
  account_category: AccountCategory;
  debit: number;
  credit: number;
  line_memo: string;
}

export interface JournalEntry {
  id: number;
  org_id: number;
  entry_number: string;
  entry_date: string;
  doc_number: string;
  entry_type: EntryType;
  description: string;
  counterparty_id: number | null;
  counterparty_name: string | null;
  invoice_id: number | null;
  total_amount: number;
  created_at: string;
  lines: JournalLine[];
}

export interface InvoiceItem {
  id?: number;
  description: string;
  unit: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface InvoiceRecord {
  id: number;
  org_id: number;
  invoice_number: string;
  direction: InvoiceDirection;
  issue_date: string;
  due_date: string;
  counterparty_id: number | null;
  counterparty_name: string | null;
  counterparty_stir: string | null;
  status: InvoiceStatus;
  include_vat: number;
  vat_rate: number;
  subtotal: number;
  vat_amount: number;
  total_amount: number;
  paid_amount: number;
  notes: string;
  items: InvoiceItem[];
}

export interface MonthlyCashflowPoint {
  month: string;
  label: string;
  income: number;
  expense: number;
  profit: number;
}

export interface ExpenseBreakdownItem {
  code: string;
  name: string;
  amount: number;
}

export interface DashboardSummary {
  cashAndBank: number;
  cashBalance: number;
  bankBalance: number;
  receivables: number;
  payables: number;
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  monthlySeries: MonthlyCashflowPoint[];
  expenseBreakdown: ExpenseBreakdownItem[];
}

export interface ProfitAndLossLine {
  code: string;
  name: string;
  amount: number;
}

export interface BalanceSheetReport {
  assets: Array<{ code: string; name: string; amount: number }>;
  liabilities: Array<{ code: string; name: string; amount: number }>;
  equity: Array<{ code: string; name: string; amount: number }>;
  currentPeriodProfit: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquityWithProfit: number;
  isBalanced: boolean;
}

export interface FinancialReportsPayload {
  trialBalanceTotals: {
    openingDebit: number;
    openingCredit: number;
    periodDebit: number;
    periodCredit: number;
    closingDebit: number;
    closingCredit: number;
  };
  profitAndLoss: {
    revenues: ProfitAndLossLine[];
    expenses: ProfitAndLossLine[];
    totalRevenue: number;
    totalExpenses: number;
    netProfit: number;
  };
  balanceSheet: BalanceSheetReport;
}

export interface AccountingBootstrapPayload {
  organizations: Organization[];
  activeOrg: Organization;
  accounts: AccountWithBalance[];
  counterparties: Counterparty[];
  entries: JournalEntry[];
  invoices: InvoiceRecord[];
  dashboard: DashboardSummary;
  reports: FinancialReportsPayload;
}
