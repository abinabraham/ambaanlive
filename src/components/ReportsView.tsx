import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFinance } from '../contexts/FinanceContext';
import { formatMoney } from '../utils/ledger';

const CHART_COLORS = [
  '#EAB308',
  '#3B82F6',
  '#10B981',
  '#F97316',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
  '#EF4444',
  '#6366F1',
  '#64748B',
];

export const ReportsView: React.FC = () => {
  const {
    accounts,
    transactions,
    debts,
    repayments,
    selectedCurrency,
    setSelectedCurrency,
    availableCurrencies,
    theme,
  } = useFinance();

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(String(currentYear));
  const [selectedMonth, setSelectedMonth] = useState<string>('all'); // 'all' or '01'..'12'

  const gridStroke = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const axisTick = theme === 'dark' ? '#94A3B8' : '#64748B';
  const tooltipBg = theme === 'dark' ? '#0B1B32' : '#FFFFFF';
  const tooltipBorder = theme === 'dark' ? '#1E293B' : '#CBD5E1';

  const yearOptions = useMemo(() => {
    const years = new Set<string>([String(currentYear)]);
    transactions.forEach((tx) => {
      if (tx.transactionDate?.length >= 4) years.add(tx.transactionDate.slice(0, 4));
    });
    return Array.from(years).sort().reverse();
  }, [transactions, currentYear]);

  // Filter transactions by currency & period (excluding reversed & internal transfers from income/expense)
  const scopedTx = useMemo(() => {
    const prefix = selectedMonth === 'all' ? `${selectedYear}-` : `${selectedYear}-${selectedMonth}-`;
    return transactions.filter(
      (tx) =>
        !tx.isReversed &&
        tx.currency === selectedCurrency &&
        tx.transactionDate.startsWith(prefix)
    );
  }, [transactions, selectedCurrency, selectedYear, selectedMonth]);

  const totals = useMemo(() => {
    let incomeMinor = 0;
    let expenseMinor = 0;
    for (const tx of scopedTx) {
      if (tx.type === 'income') incomeMinor += tx.amountMinor;
      if (tx.type === 'expense') expenseMinor += tx.amountMinor;
    }
    return {
      incomeMinor,
      expenseMinor,
      netCashFlowMinor: incomeMinor - expenseMinor,
    };
  }, [scopedTx]);

  // 1 & 3. Monthly Income vs Expenses & Spending Trend (12 months of selectedYear)
  const monthlySeries = useMemo(() => {
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const buckets = months.map((label, idx) => ({
      month: label,
      key: `${selectedYear}-${String(idx + 1).padStart(2, '0')}`,
      income: 0,
      expense: 0,
      net: 0,
    }));

    for (const tx of transactions) {
      if (tx.isReversed || tx.currency !== selectedCurrency) continue;
      if (!tx.transactionDate.startsWith(`${selectedYear}-`)) continue;
      const monthIdx = parseInt(tx.transactionDate.slice(5, 7), 10) - 1;
      if (monthIdx < 0 || monthIdx > 11) continue;
      if (tx.type === 'income') buckets[monthIdx].income += tx.amountMinor / 100;
      if (tx.type === 'expense') buckets[monthIdx].expense += tx.amountMinor / 100;
    }

    buckets.forEach((b) => {
      b.income = Math.round(b.income * 100) / 100;
      b.expense = Math.round(b.expense * 100) / 100;
      b.net = Math.round((b.income - b.expense) * 100) / 100;
    });

    return buckets;
  }, [transactions, selectedCurrency, selectedYear]);

  // 2. Expense Distribution by Category
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of scopedTx) {
      if (tx.type !== 'expense') continue;
      const name = tx.categoryName || 'Other';
      map.set(name, (map.get(name) ?? 0) + tx.amountMinor);
    }
    return Array.from(map.entries())
      .map(([name, amountMinor], idx) => ({
        name,
        amountMinor,
        value: Math.round(amountMinor) / 100,
        color: CHART_COLORS[idx % CHART_COLORS.length],
      }))
      .sort((a, b) => b.amountMinor - a.amountMinor);
  }, [scopedTx]);

  // 4. Receivables vs Payables
  const debtComparison = useMemo(() => {
    const curDebts = debts.filter((d) => d.currency === selectedCurrency);
    const recOutstanding = curDebts
      .filter((d) => d.type === 'receivable')
      .reduce((s, d) => s + d.outstandingAmountMinor, 0);
    const recRepaid = curDebts
      .filter((d) => d.type === 'receivable')
      .reduce((s, d) => s + d.repaidAmountMinor, 0);
    const payOutstanding = curDebts
      .filter((d) => d.type === 'payable')
      .reduce((s, d) => s + d.outstandingAmountMinor, 0);
    const payRepaid = curDebts
      .filter((d) => d.type === 'payable')
      .reduce((s, d) => s + d.repaidAmountMinor, 0);

    return [
      {
        label: 'Owed to Me',
        outstanding: recOutstanding / 100,
        repaid: recRepaid / 100,
      },
      {
        label: 'I Owe Others',
        outstanding: payOutstanding / 100,
        repaid: payRepaid / 100,
      },
    ];
  }, [debts, selectedCurrency]);

  // 5. Account Balance Distribution
  const accountDistribution = useMemo(() => {
    return accounts
      .filter((a) => a.isActive && a.currency === selectedCurrency)
      .map((a) => ({
        name: a.name,
        balance: Math.round(a.currentBalanceMinor) / 100,
      }));
  }, [accounts, selectedCurrency]);

  const scopedRepaymentsCount = repayments.filter((r) => r.currency === selectedCurrency).length;

  return (
    <div className="space-y-6">
      {/* Period & Currency Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            aria-label="Select report year"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1B32] px-3.5 py-2 text-xs font-mono font-semibold text-slate-900 dark:text-white"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Select report month"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1B32] px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-white"
          >
            <option value="all">Full Year</option>
            {[
              'January', 'February', 'March', 'April', 'May', 'June',
              'July', 'August', 'September', 'October', 'November', 'December',
            ].map((m, i) => (
              <option key={m} value={String(i + 1).padStart(2, '0')}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800">
          {availableCurrencies.map((cur) => (
            <button
              key={cur}
              type="button"
              onClick={() => setSelectedCurrency(cur)}
              className={`px-3 py-1 rounded-lg text-xs font-mono font-semibold transition-colors ${
                selectedCurrency === cur
                  ? 'bg-white dark:bg-[#13294B] text-slate-900 dark:text-[#F5C451] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {cur}
            </button>
          ))}
        </div>
      </div>

      {/* Period Summary Strip */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Period Income</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatMoney(totals.incomeMinor, selectedCurrency)}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Period Expenses</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatMoney(totals.expenseMinor, selectedCurrency)}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Net Cash Flow</div>
          <div
            className={`mt-1 text-xl font-bold font-mono tabular-nums ${
              totals.netCashFlowMinor >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatMoney(totals.netCashFlowMinor, selectedCurrency, { showPlus: true })}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Repayments Logged</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#F5C451]">
            {scopedRepaymentsCount}
          </div>
        </div>
      </section>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Income vs Expenses */}
        <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
            Income vs Expenses ({selectedYear})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Monthly comparison in {selectedCurrency} (excludes internal transfers)
          </p>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="income" name="Income" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="#EAB308" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 2. Expense Distribution by Category */}
        <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
            Expense Breakdown by Category
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {selectedMonth === 'all' ? selectedYear : `${selectedYear}-${selectedMonth}`} · {selectedCurrency}
          </p>
          {categoryBreakdown.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              No expense records in this period.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={84}
                      paddingAngle={2}
                    >
                      {categoryBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: 12,
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {categoryBreakdown.map((item) => (
                  <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate text-slate-700 dark:text-slate-300">{item.name}</span>
                    </div>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                      {formatMoney(item.amountMinor, selectedCurrency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 3. Monthly Spending Trend */}
        <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
            Monthly Spending Trend
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Expense trajectory across {selectedYear} ({selectedCurrency})
          </p>
          <div className="mt-5 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlySeries}>
                <defs>
                  <linearGradient id="ambaanSpendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EAB308" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#EAB308" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="Expenses"
                  stroke="#EAB308"
                  strokeWidth={2}
                  fill="url(#ambaanSpendGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 4. Receivables vs Payables */}
        <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
            Receivables vs Payables
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Outstanding vs settled amounts in {selectedCurrency}
          </p>
          <div className="mt-5 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={debtComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisTick, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="outstanding" name="Outstanding" fill="#EF4444" radius={[4, 4, 0, 0]} />
                <Bar dataKey="repaid" name="Repaid" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* 5. Account Balance Distribution */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1B32] border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
          Account Balance Distribution ({selectedCurrency})
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Live computed balance across active accounts
        </p>
        {accountDistribution.length === 0 ? (
          <div className="h-48 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            No active {selectedCurrency} accounts to plot.
          </div>
        ) : (
          <div className="mt-5 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={accountDistribution} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis type="number" tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={120}
                  tick={{ fill: axisTick, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="balance" name="Balance" fill="#3B82F6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
};
