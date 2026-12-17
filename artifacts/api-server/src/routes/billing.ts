import { Router, type IRouter, type Request, type Response } from "express";
import { eq, desc, inArray } from "drizzle-orm";
import { z } from "zod/v4";
import {
  db,
  orderBillsTable,
  ordersTable,
  orderItemsTable,
  branchesTable,
} from "@workspace/db";

const router: IRouter = Router();

const CreateBillSchema = z.object({
  orderId: z.number().int(),
  discountAmount: z.number().min(0).default(0),
  taxPercent: z.number().min(0).max(50).default(0),
  serviceCharge: z.number().min(0).default(0),
  paymentMethod: z.string().default("cash"),
  paymentStatus: z.enum(["unpaid", "paid"]).default("paid"),
  amountPaid: z.number().min(0).optional(),
  notes: z.string().nullable().optional(),
  generatedBy: z.string().optional(),
});

router.get("/billing", async (req: Request, res: Response) => {
  try {
    const branchId = req.query.branchId ? Number(req.query.branchId) : undefined;
    const [bills, orders, branches] = await Promise.all([
      db.select().from(orderBillsTable).orderBy(desc(orderBillsTable.createdAt)).limit(100),
      db.select().from(ordersTable).orderBy(desc(ordersTable.createdAt)).limit(60),
      db.select().from(branchesTable),
    ]);

    const branchMap = new Map(branches.map((b) => [b.id, b]));
    const orderIds = orders.map((o) => o.id);
    const allOrderItems = orderIds.length
      ? await db.select().from(orderItemsTable).where(inArray(orderItemsTable.orderId, orderIds))
      : [];

    const itemsByOrder = new Map<number, typeof allOrderItems>();
    for (const oi of allOrderItems) {
      const list = itemsByOrder.get(oi.orderId) ?? [];
      list.push(oi);
      itemsByOrder.set(oi.orderId, list);
    }

    const filteredBills = branchId ? bills.filter((b) => b.branchId === branchId) : bills;
    const filteredOrders = branchId ? orders.filter((o) => o.branchId === branchId) : orders;

    const totalBilled = filteredBills.reduce((s, b) => s + b.grandTotal, 0);
    const totalPaid = filteredBills.filter((b) => b.paymentStatus === "paid").reduce((s, b) => s + b.grandTotal, 0);
    const unpaidCount = filteredBills.filter((b) => b.paymentStatus !== "paid").length;

    res.json({
      bills: filteredBills.map((b) => {
        const br = branchMap.get(b.branchId);
        return {
          ...b,
          branchName: br?.name ?? "Moon Grill",
          branchAddress: br?.address ?? "",
          branchPhone: br?.phone ?? "",
          createdAt: b.createdAt.toISOString(),
        };
      }),
      billableOrders: filteredOrders.map((o) => {
        const br = branchMap.get(o.branchId);
        const oItems = itemsByOrder.get(o.id) ?? [];
        const existingBill = bills.find((b) => b.orderId === o.id);
        return {
          id: o.id,
          orderNumber: o.orderNumber,
          branchId: o.branchId,
          branchName: br?.name ?? "Moon Grill",
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          orderType: o.orderType,
          tableLabel: o.tableNumber,
          subtotal: o.subtotal,
          discountAmount: o.discountAmount,
          deliveryFee: o.deliveryFee,
          taxAmount: o.taxAmount,
          serviceCharge: o.serviceChargeAmount,
          totalAmount: o.grandTotal,
          status: o.status,
          paymentStatus: o.paymentStatus,
          paymentMethod: o.paymentMethod,
          billId: existingBill?.id ?? null,
          billNumber: existingBill?.billNumber ?? null,
          items: oItems.map((it) => ({
            name: it.itemName,
            variantName: it.variantName,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            lineTotal: it.lineTotal,
          })),
          createdAt: o.createdAt.toISOString(),
        };
      }),
      summary: {
        totalBills: filteredBills.length,
        totalBilled: Math.round(totalBilled),
        totalPaid: Math.round(totalPaid),
        unpaidCount,
      },
    });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch billing data");
    res.status(500).json({ error: "Failed to load billing records" });
  }
});

router.post("/billing", async (req: Request, res: Response) => {
  try {
    const parsed = CreateBillSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid bill data" });
      return;
    }

    const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, parsed.data.orderId));
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const [orderItems, branches] = await Promise.all([
      db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, order.id)),
      db.select().from(branchesTable).where(eq(branchesTable.id, order.branchId)),
    ]);

    const branch = branches[0];
    const subtotal = order.subtotal;
    const discountAmount = parsed.data.discountAmount;
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = Math.round((taxable * parsed.data.taxPercent) / 100);
    const serviceCharge = parsed.data.serviceCharge;
    const deliveryFee = order.deliveryFee ?? 0;
    const grandTotal = Math.max(0, Math.round(taxable + taxAmount + serviceCharge + deliveryFee));
    const amountPaid =
      parsed.data.paymentStatus === "paid"
        ? Math.max(grandTotal, parsed.data.amountPaid ?? grandTotal)
        : parsed.data.amountPaid ?? 0;
    const changeDue = parsed.data.paymentStatus === "paid" ? Math.max(0, amountPaid - grandTotal) : 0;

    const billNumber = `MG-BILL-${Date.now().toString().slice(-6)}`;

    const [created] = await db
      .insert(orderBillsTable)
      .values({
        billNumber,
        orderId: order.id,
        orderNumber: order.orderNumber,
        branchId: order.branchId,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        orderType: order.orderType,
        tableLabel: order.tableNumber,
        items: orderItems.map((it) => ({
          name: it.itemName,
          variantName: it.variantName,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          lineTotal: it.lineTotal,
        })),
        subtotal,
        discountAmount,
        taxPercent: parsed.data.taxPercent,
        taxAmount,
        serviceCharge,
        deliveryFee,
        grandTotal,
        paymentMethod: parsed.data.paymentMethod,
        paymentStatus: parsed.data.paymentStatus,
        amountPaid,
        changeDue,
        notes: parsed.data.notes ?? null,
        generatedBy: parsed.data.generatedBy ?? "Cashier",
      })
      .returning();

    if (parsed.data.paymentStatus === "paid") {
      await db
        .update(ordersTable)
        .set({ paymentStatus: "verified" })
        .where(eq(ordersTable.id, order.id));
    }

    res.status(201).json({
      ...created,
      branchName: branch?.name ?? "Moon Grill",
      branchAddress: branch?.address ?? "",
      branchPhone: branch?.phone ?? "",
      createdAt: created.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to generate bill");
    res.status(500).json({ error: "Failed to generate order bill" });
  }
});

router.patch("/billing/:id/pay", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(orderBillsTable).where(eq(orderBillsTable.id, id));
    if (!existing) {
      res.status(404).json({ error: "Bill not found" });
      return;
    }

    const amountPaid = Math.max(existing.grandTotal, Number(req.body?.amountPaid ?? existing.grandTotal));
    const changeDue = Math.max(0, amountPaid - existing.grandTotal);
    const paymentMethod = req.body?.paymentMethod || existing.paymentMethod;

    const [updated] = await db
      .update(orderBillsTable)
      .set({ paymentStatus: "paid", amountPaid, changeDue, paymentMethod })
      .where(eq(orderBillsTable.id, id))
      .returning();

    await db
      .update(ordersTable)
      .set({ paymentStatus: "verified" })
      .where(eq(ordersTable.id, existing.orderId));

    res.json({ ...updated, createdAt: updated.createdAt.toISOString() });
  } catch (err) {
    req.log.error({ err }, "Failed to settle bill");
    res.status(500).json({ error: "Failed to mark bill paid" });
  }
});

export default router;
