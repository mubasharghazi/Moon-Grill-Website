import { Router, type IRouter, type Request, type Response } from "express";
import { eq, desc, asc } from "drizzle-orm";
import { z } from "zod/v4";
import {
  db,
  employeesTable,
  attendanceTable,
  leaveRequestsTable,
  payrollRecordsTable,
  rolesTable,
  financeTransactionsTable,
} from "@workspace/db";
import { ensureErpSeeded } from "../lib/seedErp";

const router: IRouter = Router();

const CreateEmployeeSchema = z.object({
  branchId: z.number().int().nullable().optional(),
  name: z.string().min(1),
  phone: z.string().min(5),
  email: z.string().nullable().optional(),
  department: z.string().min(1),
  designation: z.string().min(1),
  joiningDate: z.string().min(4),
  baseSalary: z.number().min(0),
  roleId: z.number().int().nullable().optional(),
});

const AttendanceSchema = z.object({
  employeeId: z.number().int(),
  date: z.string().min(4),
  checkIn: z.string().nullable().optional(),
  checkOut: z.string().nullable().optional(),
  status: z.enum(["present", "late", "absent", "half_day"]).default("present"),
  workingHours: z.number().min(0).default(8),
  overtimeHours: z.number().min(0).default(0),
  notes: z.string().nullable().optional(),
});

const LeaveSchema = z.object({
  employeeId: z.number().int(),
  leaveType: z.enum(["annual", "sick", "casual", "unpaid"]),
  startDate: z.string().min(4),
  endDate: z.string().min(4),
  days: z.number().int().min(1),
  reason: z.string().nullable().optional(),
});

const PayrollSchema = z.object({
  employeeId: z.number().int(),
  month: z.string().min(7), // YYYY-MM
  allowances: z.number().min(0).default(0),
  overtimeHours: z.number().min(0).default(0),
  overtimeRate: z.number().min(0).default(500),
  bonuses: z.number().min(0).default(0),
  advances: z.number().min(0).default(0),
  deductions: z.number().min(0).default(0),
  unpaidLeaveDeduction: z.number().min(0).default(0),
  paymentMethod: z.enum(["cash", "bank", "mobile_wallet"]).default("bank"),
});

router.get("/hr", async (req: Request, res: Response) => {
  try {
    await ensureErpSeeded();
    const branchId = req.query.branchId ? Number(req.query.branchId) : undefined;

    const [employees, roles, attendance, leaves, payroll] = await Promise.all([
      db.select().from(employeesTable).orderBy(asc(employeesTable.name)),
      db.select().from(rolesTable),
      db.select().from(attendanceTable).orderBy(desc(attendanceTable.date), desc(attendanceTable.id)).limit(100),
      db.select().from(leaveRequestsTable).orderBy(desc(leaveRequestsTable.createdAt)).limit(100),
      db.select().from(payrollRecordsTable).orderBy(desc(payrollRecordsTable.month), desc(payrollRecordsTable.id)),
    ]);

    const roleMap = new Map(roles.map((r) => [r.id, r.name]));
    const filteredEmps =
      branchId && !Number.isNaN(branchId)
        ? employees.filter((e) => e.branchId === null || e.branchId === branchId)
        : employees;
    const empIds = new Set(filteredEmps.map((e) => e.id));

    const filteredAttendance = attendance.filter((a) => empIds.has(a.employeeId));
    const filteredLeaves = leaves.filter((l) => empIds.has(l.employeeId));
    const filteredPayroll = payroll.filter((p) => empIds.has(p.employeeId));

    res.json({
      employees: filteredEmps.map((e) => ({
        ...e,
        roleName: e.roleId ? roleMap.get(e.roleId) ?? null : null,
        createdAt: e.createdAt.toISOString(),
      })),
      attendance: filteredAttendance,
      leaves: filteredLeaves.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
      payroll: filteredPayroll.map((p) => ({
        ...p,
        paidAt: p.paidAt ? p.paidAt.toISOString() : null,
        createdAt: p.createdAt.toISOString(),
      })),
      summary: {
        totalEmployees: filteredEmps.length,
        activeEmployees: filteredEmps.filter((e) => e.status === "active").length,
        monthlyPayrollBudget: filteredEmps
          .filter((e) => e.status === "active")
          .reduce((s, e) => s + e.baseSalary, 0),
        pendingLeaves: filteredLeaves.filter((l) => l.status === "pending").length,
        totalPaidPayroll: filteredPayroll
          .filter((p) => p.status === "paid")
          .reduce((s, p) => s + p.netPayable, 0),
      },
    });
  } catch (err) {
    req.log.error({ err }, "Failed to load HR data");
    res.status(500).json({ error: "Failed to load HR & Payroll data" });
  }
});

router.post("/hr/employees", async (req: Request, res: Response) => {
  try {
    await ensureErpSeeded();
    const parsed = CreateEmployeeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid employee" });
      return;
    }
    const d = parsed.data;
    const code = `MG-EMP-${Math.floor(100 + Math.random() * 900)}`;
    const [created] = await db
      .insert(employeesTable)
      .values({
        employeeCode: code,
        branchId: d.branchId ?? null,
        name: d.name,
        phone: d.phone,
        email: d.email ?? null,
        department: d.department,
        designation: d.designation,
        joiningDate: d.joiningDate,
        status: "active",
        baseSalary: d.baseSalary,
        roleId: d.roleId ?? null,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    req.log.error({ err }, "Failed to create employee");
    res.status(500).json({ error: "Failed to add employee" });
  }
});

router.patch("/hr/employees/:id", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const updates: Record<string, unknown> = {};
    if (req.body.roleId !== undefined) updates.roleId = req.body.roleId === null ? null : Number(req.body.roleId);
    if (req.body.status !== undefined) updates.status = req.body.status;
    if (req.body.baseSalary !== undefined) updates.baseSalary = Number(req.body.baseSalary);
    if (req.body.department !== undefined) updates.department = req.body.department;
    if (req.body.designation !== undefined) updates.designation = req.body.designation;
    if (req.body.branchId !== undefined) updates.branchId = req.body.branchId === null ? null : Number(req.body.branchId);

    const [updated] = await db
      .update(employeesTable)
      .set(updates)
      .where(eq(employeesTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Employee not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update employee");
    res.status(500).json({ error: "Failed to update employee" });
  }
});

router.post("/hr/attendance", async (req: Request, res: Response) => {
  try {
    await ensureErpSeeded();
    const parsed = AttendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid attendance entry" });
      return;
    }
    const d = parsed.data;
    const [emp] = await db
      .select()
      .from(employeesTable)
      .where(eq(employeesTable.id, d.employeeId));
    if (!emp) {
      res.status(404).json({ error: "Employee not found" });
      return;
    }
    const [created] = await db
      .insert(attendanceTable)
      .values({
        employeeId: emp.id,
        employeeName: emp.name,
        branchId: emp.branchId,
        date: d.date,
        checkIn: d.checkIn ?? null,
        checkOut: d.checkOut ?? null,
        status: d.status,
        workingHours: d.workingHours,
        overtimeHours: d.overtimeHours,
        notes: d.notes ?? null,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    req.log.error({ err }, "Failed to log attendance");
    res.status(500).json({ error: "Failed to record attendance" });
  }
});

router.post("/hr/leaves", async (req: Request, res: Response) => {
  try {
    await ensureErpSeeded();
    const parsed = LeaveSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid leave request" });
      return;
    }
    const d = parsed.data;
    const [emp] = await db
      .select()
      .from(employeesTable)
      .where(eq(employeesTable.id, d.employeeId));
    if (!emp) {
      res.status(404).json({ error: "Employee not found" });
      return;
    }
    const [created] = await db
      .insert(leaveRequestsTable)
      .values({
        employeeId: emp.id,
        employeeName: emp.name,
        leaveType: d.leaveType,
        startDate: d.startDate,
        endDate: d.endDate,
        days: d.days,
        reason: d.reason ?? null,
        status: "pending",
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    req.log.error({ err }, "Failed to create leave request");
    res.status(500).json({ error: "Failed to create leave request" });
  }
});

router.patch("/hr/leaves/:id", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const status = req.body.status;
    if (!["pending", "approved", "rejected"].includes(status)) {
      res.status(400).json({ error: "Invalid leave status" });
      return;
    }
    const [updated] = await db
      .update(leaveRequestsTable)
      .set({ status })
      .where(eq(leaveRequestsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Leave request not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update leave request");
    res.status(500).json({ error: "Failed to update leave request" });
  }
});

router.post("/hr/payroll", async (req: Request, res: Response) => {
  try {
    await ensureErpSeeded();
    const parsed = PayrollSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid payroll entry" });
      return;
    }
    const d = parsed.data;
    const [emp] = await db
      .select()
      .from(employeesTable)
      .where(eq(employeesTable.id, d.employeeId));
    if (!emp) {
      res.status(404).json({ error: "Employee not found" });
      return;
    }

    const overtimePay = Math.round(d.overtimeHours * d.overtimeRate);
    const gross = emp.baseSalary + d.allowances + overtimePay + d.bonuses;
    const totalDeductions = d.advances + d.deductions + d.unpaidLeaveDeduction;
    const netPayable = Math.max(0, Math.round(gross - totalDeductions));

    const [created] = await db
      .insert(payrollRecordsTable)
      .values({
        employeeId: emp.id,
        employeeName: emp.name,
        department: emp.department,
        branchId: emp.branchId,
        month: d.month,
        baseSalary: emp.baseSalary,
        allowances: d.allowances,
        overtimeHours: d.overtimeHours,
        overtimePay,
        bonuses: d.bonuses,
        advances: d.advances,
        deductions: d.deductions,
        unpaidLeaveDeduction: d.unpaidLeaveDeduction,
        netPayable,
        status: "approved",
        paymentMethod: d.paymentMethod,
      })
      .returning();

    res.status(201).json(created);
  } catch (err) {
    req.log.error({ err }, "Failed to generate payroll");
    res.status(500).json({ error: "Failed to generate payroll" });
  }
});

router.patch("/hr/payroll/:id/pay", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const [record] = await db
      .select()
      .from(payrollRecordsTable)
      .where(eq(payrollRecordsTable.id, id));
    if (!record) {
      res.status(404).json({ error: "Payroll record not found" });
      return;
    }
    if (record.status === "paid") {
      res.json(record);
      return;
    }

    const [updated] = await db
      .update(payrollRecordsTable)
      .set({ status: "paid", paidAt: new Date() })
      .where(eq(payrollRecordsTable.id, id))
      .returning();

    // Auto-record salary expense in Finance & Accounting
    await db.insert(financeTransactionsTable).values({
      branchId: record.branchId,
      type: "expense",
      category: "Salaries",
      account: (record.paymentMethod as "cash" | "bank" | "mobile_wallet") ?? "bank",
      amount: record.netPayable,
      description: `Monthly Salary Paid — ${record.employeeName} (${record.month})`,
      reference: `PAY-${record.month}-${record.id}`,
      transactionDate: new Date().toISOString().slice(0, 10),
    });

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to mark payroll paid");
    res.status(500).json({ error: "Failed to process salary payment" });
  }
});

router.delete("/hr/employees/:id", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    await db.delete(employeesTable).where(eq(employeesTable.id, id));
    res.json({ deleted: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete employee");
    res.status(500).json({ error: "Failed to delete employee" });
  }
});

export default router;
