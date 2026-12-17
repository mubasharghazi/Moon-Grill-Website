import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useListBranches } from "@workspace/api-client-react";
import { AdminLayout, Panel } from "@/components/admin-layout";
import { useAdminScope } from "@/lib/store";
import { erpApi, type HrResponse } from "@/lib/erp-api";
import { rs } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { Plus, Printer, CheckCircle2, XCircle, X } from "lucide-react";

const DEPARTMENTS = ["Management", "Front of House", "Kitchen", "Inventory", "Delivery", "Finance", "HR"];

export default function EmployeesPage() {
  const { scope } = useAdminScope();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"employees" | "attendance" | "leaves" | "payroll">("employees");
  const [showAddEmp, setShowAddEmp] = useState(false);
  const [showAtt, setShowAtt] = useState(false);
  const [showLeave, setShowLeave] = useState(false);
  const [showPayroll, setShowPayroll] = useState(false);
  const [slip, setSlip] = useState<HrResponse["payroll"][number] | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["erp", "hr", scope],
    queryFn: () => erpApi.getHr(scope),
  });
  const { data: rolesData } = useQuery({ queryKey: ["erp", "roles"], queryFn: erpApi.getRoles });
  const { data: branches = [] } = useListBranches();

  const [empForm, setEmpForm] = useState({
    name: "",
    phone: "",
    email: "",
    branchId: scope ? String(scope) : "",
    department: "Kitchen",
    designation: "",
    joiningDate: new Date().toISOString().slice(0, 10),
    baseSalary: "45000",
    roleId: "",
  });

  const [attForm, setAttForm] = useState({
    employeeId: "",
    date: new Date().toISOString().slice(0, 10),
    checkIn: "12:00",
    checkOut: "21:00",
    status: "present",
    workingHours: "8",
    overtimeHours: "0",
    notes: "",
  });

  const [leaveForm, setLeaveForm] = useState({
    employeeId: "",
    leaveType: "casual",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    days: "1",
    reason: "",
  });

  const [payForm, setPayForm] = useState({
    employeeId: "",
    month: new Date().toISOString().slice(0, 7),
    allowances: "0",
    overtimeHours: "0",
    overtimeRate: "500",
    bonuses: "0",
    advances: "0",
    deductions: "0",
    unpaidLeaveDeduction: "0",
    paymentMethod: "bank",
  });

  const createEmp = useMutation({
    mutationFn: () =>
      erpApi.createEmployee({
        name: empForm.name,
        phone: empForm.phone,
        email: empForm.email || null,
        branchId: empForm.branchId ? Number(empForm.branchId) : null,
        department: empForm.department,
        designation: empForm.designation,
        joiningDate: empForm.joiningDate,
        baseSalary: Number(empForm.baseSalary) || 0,
        roleId: empForm.roleId ? Number(empForm.roleId) : null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["erp", "hr"] });
      setShowAddEmp(false);
      toast({ title: "Employee profile created" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const updateEmpRole = useMutation({
    mutationFn: ({ id, roleId }: { id: number; roleId: number | null }) =>
      erpApi.updateEmployee(id, { roleId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["erp", "hr"] });
      toast({ title: "Employee role updated" });
    },
  });

  const logAtt = useMutation({
    mutationFn: () =>
      erpApi.recordAttendance({
        employeeId: Number(attForm.employeeId),
        date: attForm.date,
        checkIn: attForm.checkIn || null,
        checkOut: attForm.checkOut || null,
        status: attForm.status,
        workingHours: Number(attForm.workingHours) || 0,
        overtimeHours: Number(attForm.overtimeHours) || 0,
        notes: attForm.notes || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["erp", "hr"] });
      setShowAtt(false);
      toast({ title: "Attendance logged" });
    },
  });

  const createLeave = useMutation({
    mutationFn: () =>
      erpApi.createLeave({
        employeeId: Number(leaveForm.employeeId),
        leaveType: leaveForm.leaveType,
        startDate: leaveForm.startDate,
        endDate: leaveForm.endDate,
        days: Number(leaveForm.days) || 1,
        reason: leaveForm.reason || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["erp", "hr"] });
      setShowLeave(false);
      toast({ title: "Leave request submitted" });
    },
  });

  const decideLeave = useMutation({
    mutationFn: ({ id, status }: { id: number; status: "approved" | "rejected" }) =>
      erpApi.updateLeaveStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["erp", "hr"] });
      toast({ title: "Leave status updated" });
    },
  });

  const genPayroll = useMutation({
    mutationFn: () =>
      erpApi.generatePayroll({
        employeeId: Number(payForm.employeeId),
        month: payForm.month,
        allowances: Number(payForm.allowances) || 0,
        overtimeHours: Number(payForm.overtimeHours) || 0,
        overtimeRate: Number(payForm.overtimeRate) || 500,
        bonuses: Number(payForm.bonuses) || 0,
        advances: Number(payForm.advances) || 0,
        deductions: Number(payForm.deductions) || 0,
        unpaidLeaveDeduction: Number(payForm.unpaidLeaveDeduction) || 0,
        paymentMethod: payForm.paymentMethod,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["erp", "hr"] });
      setShowPayroll(false);
      toast({ title: "Payroll slip generated" });
    },
  });

  const markPaid = useMutation({
    mutationFn: (id: number) => erpApi.payPayroll(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["erp", "hr"] });
      qc.invalidateQueries({ queryKey: ["erp", "finance"] });
      toast({ title: "Salary marked Paid & recorded in Finance expenses" });
    },
  });

  const summary = data?.summary;
  const employees = data?.employees ?? [];
  const roles = rolesData?.roles ?? [];

  return (
    <AdminLayout
      title="Employees, Attendance & Payroll"
      requiredPermission="employees.manage"
      actions={
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setShowAtt(true)} className="rounded-lg border bg-card px-3 py-2 text-xs font-medium hover:border-primary">
            Log Attendance
          </button>
          <button onClick={() => setShowPayroll(true)} className="rounded-lg border bg-card px-3 py-2 text-xs font-medium hover:border-primary">
            Generate Payroll
          </button>
          <button onClick={() => setShowAddEmp(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-3.5 py-2 text-xs font-medium">
            <Plus className="h-3.5 w-3.5" /> Add Employee
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Active Staff</p>
          <p className="mt-2 font-mono text-2xl font-semibold">{summary?.activeEmployees ?? 0} / {summary?.totalEmployees ?? 0}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Monthly Base Budget</p>
          <p className="mt-2 font-mono text-2xl font-semibold">{rs(summary?.monthlyPayrollBudget ?? 0)}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Salaries Paid</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700">{rs(summary?.totalPaidPayroll ?? 0)}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Pending Leave Requests</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-amber-700">{summary?.pendingLeaves ?? 0}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {[
          { id: "employees", label: `Employees & Roles (${employees.length})` },
          { id: "attendance", label: `Attendance & Hours (${data?.attendance.length ?? 0})` },
          { id: "leaves", label: `Leaves & Holidays (${data?.leaves.length ?? 0})` },
          { id: "payroll", label: `Payroll & Salary Slips (${data?.payroll.length ?? 0})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium border ${tab === t.id ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-muted"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="p-10 text-center text-muted-foreground">Loading HR & Payroll...</div>
      ) : tab === "employees" ? (
        <Panel title="Employee Directory & Role Assignment">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 text-muted-foreground border-b">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3">Base Salary</th>
                  <th className="px-4 py-3">Assigned System Role</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {employees.map((e) => (
                  <tr key={e.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <p className="font-medium">{e.name}</p>
                      <p className="text-[11px] font-mono text-muted-foreground">{e.employeeCode} · {e.designation}</p>
                    </td>
                    <td className="px-4 py-3">{e.department}</td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">{e.phone}</td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">{e.joiningDate}</td>
                    <td className="px-4 py-3 font-mono font-semibold">{rs(e.baseSalary)}</td>
                    <td className="px-4 py-3">
                      <select
                        value={e.roleId ?? ""}
                        onChange={(ev) => updateEmpRole.mutate({ id: e.id, roleId: ev.target.value ? Number(ev.target.value) : null })}
                        className="rounded-md border bg-background px-2 py-1 text-xs"
                      >
                        <option value="">No Dashboard Role</option>
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : tab === "attendance" ? (
        <Panel title="Daily Attendance & Working Hours">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 text-muted-foreground border-b">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Check In / Out</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Hours / Overtime</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data?.attendance.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-mono">{a.date}</td>
                    <td className="px-4 py-3 font-medium">{a.employeeName}</td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">{a.checkIn ?? "—"} – {a.checkOut ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${a.status === "present" ? "bg-emerald-100 text-emerald-800" : a.status === "late" ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-800"}`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono">{a.workingHours}h {a.overtimeHours > 0 ? <span className="text-primary">(+{a.overtimeHours}h OT)</span> : ""}</td>
                    <td className="px-4 py-3 text-muted-foreground">{a.notes ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : tab === "leaves" ? (
        <Panel
          title="Leave Requests"
          action={<button onClick={() => setShowLeave(true)} className="rounded-md bg-primary text-primary-foreground px-3 py-1 text-xs font-medium">+ New Request</button>}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 text-muted-foreground border-b">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data?.leaves.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 font-medium">{l.employeeName}</td>
                    <td className="px-4 py-3 capitalize">{l.leaveType} ({l.days}d)</td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">{l.startDate} to {l.endDate}</td>
                    <td className="px-4 py-3 text-muted-foreground">{l.reason ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${l.status === "approved" ? "bg-emerald-100 text-emerald-800" : l.status === "rejected" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}>
                        {l.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {l.status === "pending" && (
                        <div className="inline-flex gap-1.5">
                          <button onClick={() => decideLeave.mutate({ id: l.id, status: "approved" })} className="text-emerald-700 hover:underline inline-flex items-center gap-0.5"><CheckCircle2 className="h-3.5 w-3.5" /> Approve</button>
                          <button onClick={() => decideLeave.mutate({ id: l.id, status: "rejected" })} className="text-rose-700 hover:underline inline-flex items-center gap-0.5"><XCircle className="h-3.5 w-3.5" /> Reject</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : (
        <Panel title="Monthly Payroll & Salary Slips">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 text-muted-foreground border-b">
                <tr>
                  <th className="px-4 py-3">Month / Employee</th>
                  <th className="px-4 py-3">Base</th>
                  <th className="px-4 py-3">Allowances + OT + Bonus</th>
                  <th className="px-4 py-3">Advances & Deductions</th>
                  <th className="px-4 py-3">Net Payable</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data?.payroll.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{p.employeeName}</p>
                      <p className="text-[11px] font-mono text-muted-foreground">{p.month} · {p.department}</p>
                    </td>
                    <td className="px-4 py-3 font-mono">{rs(p.baseSalary)}</td>
                    <td className="px-4 py-3 font-mono text-emerald-700">+{rs(p.allowances + p.overtimePay + p.bonuses)}</td>
                    <td className="px-4 py-3 font-mono text-rose-700">-{rs(p.advances + p.deductions + p.unpaidLeaveDeduction)}</td>
                    <td className="px-4 py-3 font-mono font-semibold text-foreground">{rs(p.netPayable)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${p.status === "paid" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button onClick={() => setSlip(p)} className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] hover:border-primary">
                          <Printer className="h-3 w-3" /> Salary Slip
                        </button>
                        {p.status !== "paid" && (
                          <button onClick={() => markPaid.mutate(p.id)} className="rounded-md bg-emerald-600 text-white px-2.5 py-1 text-[11px] font-medium hover:bg-emerald-700">
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Printable Salary Slip Modal */}
      {slip && (
        <div className="fixed inset-0 z-50 bg-foreground/40 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl border max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4 no-print">
              <h3 className="font-display text-2xl">Salary Slip</h3>
              <button onClick={() => setSlip(null)}><X className="h-5 w-5" /></button>
            </div>
            <div className="border rounded-xl p-5 space-y-3 text-xs bg-background">
              <div className="text-center border-b pb-3">
                <p className="font-display text-xl">Moon Grill Restaurant</p>
                <p className="text-muted-foreground">Official Monthly Salary Slip — {slip.month}</p>
              </div>
              <div className="flex justify-between">
                <span>Employee: <strong>{slip.employeeName}</strong></span>
                <span>Dept: <strong>{slip.department}</strong></span>
              </div>
              <div className="border-t pt-2 space-y-1 font-mono">
                <div className="flex justify-between"><span>Basic Salary</span><span>{rs(slip.baseSalary)}</span></div>
                <div className="flex justify-between"><span>Allowances</span><span>{rs(slip.allowances)}</span></div>
                <div className="flex justify-between"><span>Overtime ({slip.overtimeHours}h)</span><span>{rs(slip.overtimePay)}</span></div>
                <div className="flex justify-between"><span>Bonuses</span><span>{rs(slip.bonuses)}</span></div>
                <div className="flex justify-between text-rose-700"><span>Advances</span><span>-{rs(slip.advances)}</span></div>
                <div className="flex justify-between text-rose-700"><span>Deductions & Unpaid Leave</span><span>-{rs(slip.deductions + slip.unpaidLeaveDeduction)}</span></div>
              </div>
              <div className="border-t pt-3 flex justify-between font-mono text-base font-bold">
                <span>Net Payable</span>
                <span className="text-primary">{rs(slip.netPayable)}</span>
              </div>
              <p className="text-[11px] text-muted-foreground text-center pt-2">Status: {slip.status.toUpperCase()} · Method: {slip.paymentMethod}</p>
            </div>
            <div className="mt-4 flex justify-end gap-2 no-print">
              <button onClick={() => setSlip(null)} className="rounded-lg border px-4 py-2 text-xs">Close</button>
              <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-4 py-2 text-xs font-medium">
                <Printer className="h-3.5 w-3.5" /> Print Slip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Employee Modal */}
      {showAddEmp && (
        <div className="fixed inset-0 z-50 bg-foreground/40 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl border max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-2xl">Add Employee</h3>
              <button onClick={() => setShowAddEmp(false)}><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <input placeholder="Full Name *" value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} className="col-span-2 rounded-lg border px-3 py-2 bg-background" />
              <input placeholder="Phone *" value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} className="rounded-lg border px-3 py-2 bg-background" />
              <input placeholder="Email" value={empForm.email} onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })} className="rounded-lg border px-3 py-2 bg-background" />
              <select value={empForm.department} onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })} className="rounded-lg border px-3 py-2 bg-background">
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <input placeholder="Designation *" value={empForm.designation} onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })} className="rounded-lg border px-3 py-2 bg-background" />
              <select value={empForm.branchId} onChange={(e) => setEmpForm({ ...empForm, branchId: e.target.value })} className="rounded-lg border px-3 py-2 bg-background">
                <option value="">All Branches</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <input type="number" placeholder="Monthly Salary (Rs.)" value={empForm.baseSalary} onChange={(e) => setEmpForm({ ...empForm, baseSalary: e.target.value })} className="rounded-lg border px-3 py-2 bg-background" />
              <select value={empForm.roleId} onChange={(e) => setEmpForm({ ...empForm, roleId: e.target.value })} className="col-span-2 rounded-lg border px-3 py-2 bg-background">
                <option value="">Assign System Role (Optional)</option>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setShowAddEmp(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button disabled={!empForm.name.trim() || !empForm.designation.trim()} onClick={() => createEmp.mutate()} className="rounded-lg bg-primary text-primary-foreground px-4 py-2 text-xs font-medium disabled:opacity-50">
                Save Employee
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attendance Modal */}
      {showAtt && (
        <div className="fixed inset-0 z-50 bg-foreground/40 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl border max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4"><h3 className="font-display text-2xl">Log Attendance</h3><button onClick={() => setShowAtt(false)}><X className="h-5 w-5" /></button></div>
            <div className="space-y-3 text-xs">
              <select value={attForm.employeeId} onChange={(e) => setAttForm({ ...attForm, employeeId: e.target.value })} className="w-full rounded-lg border px-3 py-2 bg-background">
                <option value="">Select employee...</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.name} ({e.department})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={attForm.date} onChange={(e) => setAttForm({ ...attForm, date: e.target.value })} className="rounded-lg border px-3 py-2 bg-background" />
                <select value={attForm.status} onChange={(e) => setAttForm({ ...attForm, status: e.target.value })} className="rounded-lg border px-3 py-2 bg-background">
                  <option value="present">Present</option><option value="late">Late</option><option value="half_day">Half Day</option><option value="absent">Absent</option>
                </select>
                <input type="time" value={attForm.checkIn} onChange={(e) => setAttForm({ ...attForm, checkIn: e.target.value })} className="rounded-lg border px-3 py-2 bg-background" />
                <input type="time" value={attForm.checkOut} onChange={(e) => setAttForm({ ...attForm, checkOut: e.target.value })} className="rounded-lg border px-3 py-2 bg-background" />
                <input type="number" placeholder="Working Hours" value={attForm.workingHours} onChange={(e) => setAttForm({ ...attForm, workingHours: e.target.value })} className="rounded-lg border px-3 py-2 bg-background" />
                <input type="number" placeholder="Overtime Hours" value={attForm.overtimeHours} onChange={(e) => setAttForm({ ...attForm, overtimeHours: e.target.value })} className="rounded-lg border px-3 py-2 bg-background" />
              </div>
              <input placeholder="Notes" value={attForm.notes} onChange={(e) => setAttForm({ ...attForm, notes: e.target.value })} className="w-full rounded-lg border px-3 py-2 bg-background" />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setShowAtt(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button disabled={!attForm.employeeId} onClick={() => logAtt.mutate()} className="rounded-lg bg-primary text-primary-foreground px-4 py-2 text-xs font-medium disabled:opacity-50">Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Leave Modal */}
      {showLeave && (
        <div className="fixed inset-0 z-50 bg-foreground/40 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl border max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4"><h3 className="font-display text-2xl">New Leave Request</h3><button onClick={() => setShowLeave(false)}><X className="h-5 w-5" /></button></div>
            <div className="space-y-3 text-xs">
              <select value={leaveForm.employeeId} onChange={(e) => setLeaveForm({ ...leaveForm, employeeId: e.target.value })} className="w-full rounded-lg border px-3 py-2 bg-background">
                <option value="">Select employee...</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
              <select value={leaveForm.leaveType} onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })} className="w-full rounded-lg border px-3 py-2 bg-background">
                <option value="casual">Casual Leave</option><option value="sick">Sick Leave</option><option value="annual">Annual Leave</option><option value="unpaid">Unpaid Leave</option>
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} className="rounded-lg border px-2 py-2 bg-background" />
                <input type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} className="rounded-lg border px-2 py-2 bg-background" />
                <input type="number" min={1} placeholder="Days" value={leaveForm.days} onChange={(e) => setLeaveForm({ ...leaveForm, days: e.target.value })} className="rounded-lg border px-2 py-2 bg-background" />
              </div>
              <input placeholder="Reason" value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} className="w-full rounded-lg border px-3 py-2 bg-background" />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setShowLeave(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button disabled={!leaveForm.employeeId} onClick={() => createLeave.mutate()} className="rounded-lg bg-primary text-primary-foreground px-4 py-2 text-xs font-medium disabled:opacity-50">Submit</button>
            </div>
          </div>
        </div>
      )}

      {/* Generate Payroll Modal */}
      {showPayroll && (
        <div className="fixed inset-0 z-50 bg-foreground/40 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl border max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4"><h3 className="font-display text-2xl">Generate Monthly Payroll</h3><button onClick={() => setShowPayroll(false)}><X className="h-5 w-5" /></button></div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <select value={payForm.employeeId} onChange={(e) => setPayForm({ ...payForm, employeeId: e.target.value })} className="col-span-2 rounded-lg border px-3 py-2 bg-background">
                <option value="">Select employee...</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.name} — Base {rs(e.baseSalary)}</option>)}
              </select>
              <div><label className="block mb-1">Month</label><input type="month" value={payForm.month} onChange={(e) => setPayForm({ ...payForm, month: e.target.value })} className="w-full rounded-lg border px-3 py-2 bg-background" /></div>
              <div><label className="block mb-1">Allowances (Rs.)</label><input type="number" value={payForm.allowances} onChange={(e) => setPayForm({ ...payForm, allowances: e.target.value })} className="w-full rounded-lg border px-3 py-2 bg-background" /></div>
              <div><label className="block mb-1">Overtime Hours</label><input type="number" value={payForm.overtimeHours} onChange={(e) => setPayForm({ ...payForm, overtimeHours: e.target.value })} className="w-full rounded-lg border px-3 py-2 bg-background" /></div>
              <div><label className="block mb-1">Overtime Rate / hr (Rs.)</label><input type="number" value={payForm.overtimeRate} onChange={(e) => setPayForm({ ...payForm, overtimeRate: e.target.value })} className="w-full rounded-lg border px-3 py-2 bg-background" /></div>
              <div><label className="block mb-1">Bonuses (Rs.)</label><input type="number" value={payForm.bonuses} onChange={(e) => setPayForm({ ...payForm, bonuses: e.target.value })} className="w-full rounded-lg border px-3 py-2 bg-background" /></div>
              <div><label className="block mb-1">Advances (Rs.)</label><input type="number" value={payForm.advances} onChange={(e) => setPayForm({ ...payForm, advances: e.target.value })} className="w-full rounded-lg border px-3 py-2 bg-background" /></div>
              <div><label className="block mb-1">Other Deductions (Rs.)</label><input type="number" value={payForm.deductions} onChange={(e) => setPayForm({ ...payForm, deductions: e.target.value })} className="w-full rounded-lg border px-3 py-2 bg-background" /></div>
              <div><label className="block mb-1">Unpaid Leave Deduction</label><input type="number" value={payForm.unpaidLeaveDeduction} onChange={(e) => setPayForm({ ...payForm, unpaidLeaveDeduction: e.target.value })} className="w-full rounded-lg border px-3 py-2 bg-background" /></div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setShowPayroll(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <button disabled={!payForm.employeeId} onClick={() => genPayroll.mutate()} className="rounded-lg bg-primary text-primary-foreground px-4 py-2 text-xs font-medium disabled:opacity-50">Generate Slip</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
