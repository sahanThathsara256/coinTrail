-- CreateEnum
CREATE TYPE "BudgetPeriod" AS ENUM ('WEEKLY', 'MONTHLY', 'YEARLY');

-- CreateEnum
CREATE TYPE "BudgetScope" AS ENUM ('OVERALL', 'CATEGORY');

-- CreateEnum
CREATE TYPE "BudgetAlertLevel" AS ENUM ('EIGHTY', 'HUNDRED');

-- CreateEnum
CREATE TYPE "BudgetAlertPreference" AS ENUM ('BOTH', 'EIGHTY', 'HUNDRED');

-- AlterTable
ALTER TABLE "users" ADD COLUMN "budgetPeriod" "BudgetPeriod" NOT NULL DEFAULT 'MONTHLY';
ALTER TABLE "users" ADD COLUMN "budgetAlertPreference" "BudgetAlertPreference" NOT NULL DEFAULT 'BOTH';

-- CreateTable
CREATE TABLE "budgets" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "scope" "BudgetScope" NOT NULL,
    "categoryId" TEXT,
    "amount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budget_alerts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "budgetId" TEXT NOT NULL,
    "level" "BudgetAlertLevel" NOT NULL,
    "periodStart" DATE NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "budget_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "budgets_userId_categoryId_key" ON "budgets"("userId", "categoryId");

-- CreateIndex
CREATE INDEX "budgets_userId_idx" ON "budgets"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "budgets_user_overall_key" ON "budgets"("userId") WHERE "scope" = 'OVERALL';

-- CreateIndex
CREATE UNIQUE INDEX "budget_alerts_budgetId_level_periodStart_key" ON "budget_alerts"("budgetId", "level", "periodStart");

-- CreateIndex
CREATE INDEX "budget_alerts_userId_isRead_idx" ON "budget_alerts"("userId", "isRead");

-- AddForeignKey
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_alerts" ADD CONSTRAINT "budget_alerts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_alerts" ADD CONSTRAINT "budget_alerts_budgetId_fkey" FOREIGN KEY ("budgetId") REFERENCES "budgets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
