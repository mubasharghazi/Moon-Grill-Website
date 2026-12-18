import { Router, type IRouter, type Request, type Response } from "express";
import { desc, eq } from "drizzle-orm";
import { z } from "zod/v4";
import {
  db,
  financeTransactionsTable,
  ordersTable,
  purchaseOrdersTable,
  payrollRecordsTable,
} from "@workspace/db";
import { ensureErpSeeded } from "../lib/seedErp";

const router: IRouter = Router();

const CreateTxSchema = z.object({
  branchId: z.number().int().nullable().optional(),
  type: z.enum(["income", "expense"]),
  category: z.string().min(1),
  account: z.enum(["cash", "bank", "mobile_wallet"]).default("cash"),
  amount: z.number().positive(),
  description: z.string().min(1),
  reference: z.string().nullable().optional(),
  transactionDate: z.string().min(4),
});

router.get("/finance", async (req: Request, res: Response) => {
  try {
    await ensureErpSeeded();
    const branchId = req.query.branchId ? Number(req.query.branchId) : undefined;

    const [txs, orders, pos, payrolls] = await Promise.all([
      db.select().from(financeTransactionsTable).orderBy(desc(financeTransactionsTable.transactionDate), desc(financeTransactionsTable.id)),
      db.select().from(ordersTable),
      db.select().from(purchaseOrdersTable),
      db.select().from(payrollRecordsTable),
    ]);

    const filteredTxs =
      branchId && !Number.isNaN(branchId)
        ? txs.filter((t) => t.branchId === null || t.branchId === branchId)
        : txs;

    const filteredOrders = (
      branchId && !Number.isNaN(branchId)
        ? orders.filter((o) => o.branchId === branchId)
        : orders
    ).filter((o) => o.status !== "cancelled");

    const filteredPos = (
      branchId && !Number.isNaN(branchId)
        ? pos.filter((p) => p.branchId === null || p.branchId === branchId)
        : pos
    ).filter((p) => p.status !== "cancelled");

    const filteredPayroll =
      branchId && !Number.isNaN(branchId)
        ? payrolls.filter((p) => p.branchId === null || p.branchId === branchId)
        : payrolls;

    const orderRevenue = filteredOrders.reduce((s, o) => s + o.grandTotal, 0);
    const ledgerIncome = filteredTxs
      .filter((t) => t.type === "income")
      .reduce((s, t) => s + t.amount, 0);
    const totalIncome = orderRevenue + ledgerIncome;

    const totalExpenses = filteredTxs
      .filter((t) => t.type === "expense")
      .reduce((s, t) => s + t.amount, 0);

    const salaryExpenses = filteredTxs
      .filter((t) => t.type === "expense" && t.category === "Salaries")
      .reduce((s, t) => s + t.amount, 0);

    const purchaseExpenses = filteredTxs
      .filter((t) => t.type === "expense" && t.category === "Purchases")
      .reduce((s, t) => s + t.amount, 0);

    const operatingExpenses = totalExpenses - purchaseExpenses;
    const grossProfit = totalIncome - purchaseExpenses;
    const netProfit = totalIncome - totalExpenses;

    const supplierPayables = filteredPos.reduce(
      (s, p) => s + Math.max(0, p.totalAmount - p.paidAmount),
      0,
    );
    const unpaidPayroll = filteredPayroll
      .filter((p) => p.status !== "paid")
      .reduce((s, p) => s + p.netPayable, 0);

    // Expenses by category
    const expCatMap = new Map<string, number>();
    for (const t of filteredTxs) {
      if (t.type !== "expense") continue;
      expCatMap.set(t.category, (expCatMap.get(t.category) ?? 0) + t.amount);
    }

    // Account balances (cash / bank / mobile_wallet)
    const accounts = { cash: 0, bank: 0, mobile_wallet: 0 };
    for (const o of filteredOrders) {
      if (o.paymentMethod === "cod" || o.paymentMethod === "cash_at_restaurant") {
        accounts.cash += o.grandTotal;
      } else if (o.paymentMethod === "bank_transfer") {
        accounts.bank += o.grandTotal;
      } else {
        accounts.mobile_wallet += o.grandTotal;
      }
    }
    for (const t of filteredTxs) {
      const key = (t.account as keyof typeof accounts) in accounts ? (t.account as keyof typeof accounts) : "cash";
      accounts[key] += t.type === "income" ? t.amount : -t.amount;
    }

    res.json({
      transactions: filteredTxs.map((t) => ({ ...t, createdAt: t.createdAt.toISOString() })),
      pnl: {
        orderRevenue,
        ledgerIncome,
        totalIncome,
        purchaseExpenses,
        salaryExpenses,
        operatingExpenses,
        totalExpenses,
        grossProfit,
        netProfit,
        profitMarginPercent: totalIncome > 0 ? Math.round((netProfit / totalIncome) * 100) : 0,
        supplierPayables,
        unpaidPayroll,
      },
      accounts,
      expensesByCategory: [...expCatMap.entries()]
        .map(([category, amount]) => ({ category, amount }))
        .sort((a, b) => b.amount - a.amount),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to load finance data");
    res.status(500).json({ error: "Failed to load finance & P&L data" });
  }
});

router.post("/finance/transactions", async (req: Request, res: Response) => {
  try {
    await ensureErpSeeded();
    const parsed = CreateTxSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid transaction" });
      return;
    }
    const d = parsed.data;
    const [created] = await db
      .insert(financeTransactionsTable)
      .values({
        branchId: d.branchId ?? null,
        type: d.type,
        category: d.category,
        account: d.account,
        amount: d.amount,
        description: d.description,
        reference: d.reference ?? null,
        transactionDate: d.transactionDate,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    req.log.error({ err }, "Failed to record finance transaction");
    res.status(500).json({ error: "Failed to record transaction" });
  }
});

router.delete("/finance/transactions/:id", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    await db.delete(financeTransactionsTable).where(eq(financeTransactionsTable.id, id));
    res.json({ deleted: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete transaction");
    res.status(500).json({ error: "Failed to delete transaction" });
  }
});

export default router;
