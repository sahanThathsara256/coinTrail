export interface SpendingCategorySample {
  category: string
  amount: number
}

export interface RecordSample {
  id: string
  title: string
  category: string
  date: string
  amount: number
}

export interface BudgetSample {
  category: string
  spent: number
  limit: number
}

/** All amounts are whole numbers in the smallest currency unit (USD cents). */
export const sampleSpending: readonly SpendingCategorySample[] = [
  { category: 'Food', amount: 96_000 },
  { category: 'Transport', amount: 54_000 },
  { category: 'Bills', amount: 82_000 },
  { category: 'Shopping', amount: 46_000 },
  { category: 'Other', amount: 40_000 },
]

export const sampleIncome = 520_000

export const sampleExpenses = sampleSpending.reduce((total, item) => total + item.amount, 0)

export const sampleNet = sampleIncome - sampleExpenses

export const sampleRecords: readonly RecordSample[] = [
  {
    id: 'salary',
    title: 'Monthly salary',
    category: 'Salary',
    date: 'Dec 1',
    amount: 520_000,
  },
  {
    id: 'groceries',
    title: 'Weekly groceries',
    category: 'Food',
    date: 'Dec 2',
    amount: -8_640,
  },
  {
    id: 'train',
    title: 'Train pass',
    category: 'Transport',
    date: 'Dec 1',
    amount: -4_200,
  },
  {
    id: 'electricity',
    title: 'Electricity bill',
    category: 'Bills',
    date: 'Dec 1',
    amount: -7_300,
  },
]

export const sampleBudgets: readonly BudgetSample[] = [
  { category: 'Food', spent: 31_000, limit: 40_000 },
  { category: 'Transport', spent: 12_800, limit: 15_000 },
  { category: 'Shopping', spent: 21_400, limit: 20_000 },
]

export const sampleGoal = {
  name: 'Laptop fund',
  saved: 120_000,
  target: 200_000,
}
