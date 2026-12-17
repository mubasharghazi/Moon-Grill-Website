const API_BASE = `${import.meta.env.BASE_URL.replace(/\/$/, "")}/api`;

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface RoleRecord {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
  createdAt: string;
}

export interface PermissionDef {
  key: string;
  label: string;
  group: string;
}

export interface RolesResponse {
  roles: RoleRecord[];
  allPermissions: PermissionDef[];
}

export interface InventoryItemRecord {
  id: number;
  branchId: number | null;
  sku: string;
  name: string;
  category: string;
  unit: string;
  currentStock: number;
  minStock: number;
  reorderQty: number;
  unitCost: number;
  supplierId: number | null;
  supplierName: string | null;
  expiryDate: string | null;
  stockValue: number;
  isLowStock: boolean;
  expiryStatus: "ok" | "expiring_soon" | "expired";
}

export interface StockMovementRecord {
  id: number;
  inventoryItemId: number;
  inventoryItemName: string;
  branchId: number | null;
  movementType: string;
  quantity: number;
  unit: string;
  unitCost: number;
  totalCost: number;
  reference: string | null;
  reason: string | null;
  actor: string | null;
  createdAt: string;
}

export interface InventoryResponse {
  items: InventoryItemRecord[];
  movements: StockMovementRecord[];
  alerts: {
    lowStockCount: number;
    expiringSoonCount: number;
    expiredCount: number;
    totalValuation: number;
    totalWastageCost: number;
  };
}

export interface RecipeRecord {
  id: number;
  menuItemId: number;
  menuItemName: string;
  name: string;
  yieldServings: number;
  prepTimeMinutes: number;
  instructions: string | null;
  isActive: boolean;
  sellingPrice: number;
  totalRecipeCost: number;
  costPerServing: number;
  grossProfit: number;
  profitMarginPercent: number;
  foodCostPercent: number;
  kitchenStation: string;
  ingredients: Array<{
    id: number;
    inventoryItemId: number;
    inventoryItemName: string;
    quantity: number;
    unit: string;
    unitCost: number;
    lineCost: number;
    availableStock: number;
  }>;
}

export interface PurchasingResponse {
  suppliers: Array<{
    id: number;
    name: string;
    contactPerson: string | null;
    phone: string;
    email: string | null;
    address: string | null;
    paymentTerms: string | null;
    notes: string | null;
    totalPurchased: number;
    totalPaid: number;
    outstandingBalance: number;
    poCount: number;
  }>;
  purchaseOrders: Array<{
    id: number;
    poNumber: string;
    supplierId: number;
    supplierName: string;
    branchId: number | null;
    status: string;
    expectedDate: string | null;
    invoiceNumber: string | null;
    totalAmount: number;
    paidAmount: number;
    outstandingAmount: number;
    notes: string | null;
    items: Array<{
      inventoryItemId: number;
      inventoryItemName: string;
      quantity: number;
      unit: string;
      unitCost: number;
      lineTotal: number;
      expiryDate?: string | null;
    }>;
    createdAt: string;
    receivedAt: string | null;
  }>;
  payments: Array<{
    id: number;
    supplierId: number;
    purchaseOrderId: number | null;
    amount: number;
    paymentMethod: string;
    reference: string | null;
    notes: string | null;
    paidAt: string;
  }>;
  summary: {
    totalSuppliers: number;
    totalPurchased: number;
    totalPaid: number;
    totalOutstanding: number;
  };
}

export interface HrResponse {
  employees: Array<{
    id: number;
    employeeCode: string;
    branchId: number | null;
    name: string;
    phone: string;
    email: string | null;
    department: string;
    designation: string;
    joiningDate: string;
    status: string;
    baseSalary: number;
    roleId: number | null;
    roleName: string | null;
  }>;
  attendance: Array<{
    id: number;
    employeeId: number;
    employeeName: string;
    date: string;
    checkIn: string | null;
    checkOut: string | null;
    status: string;
    workingHours: number;
    overtimeHours: number;
    notes: string | null;
  }>;
  leaves: Array<{
    id: number;
    employeeId: number;
    employeeName: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    days: number;
    reason: string | null;
    status: string;
    createdAt: string;
  }>;
  payroll: Array<{
    id: number;
    employeeId: number;
    employeeName: string;
    department: string;
    month: string;
    baseSalary: number;
    allowances: number;
    overtimeHours: number;
    overtimePay: number;
    bonuses: number;
    advances: number;
    deductions: number;
    unpaidLeaveDeduction: number;
    netPayable: number;
    status: string;
    paymentMethod: string | null;
    paidAt: string | null;
  }>;
  summary: {
    totalEmployees: number;
    activeEmployees: number;
    monthlyPayrollBudget: number;
    pendingLeaves: number;
    totalPaidPayroll: number;
  };
}

export interface FinanceResponse {
  transactions: Array<{
    id: number;
    branchId: number | null;
    type: "income" | "expense";
    category: string;
    account: string;
    amount: number;
    description: string;
    reference: string | null;
    transactionDate: string;
    createdAt: string;
  }>;
  pnl: {
    orderRevenue: number;
    ledgerIncome: number;
    totalIncome: number;
    purchaseExpenses: number;
    salaryExpenses: number;
    operatingExpenses: number;
    totalExpenses: number;
    grossProfit: number;
    netProfit: number;
    profitMarginPercent: number;
    supplierPayables: number;
    unpaidPayroll: number;
  };
  accounts: {
    cash: number;
    bank: number;
    mobile_wallet: number;
  };
  expensesByCategory: Array<{ category: string; amount: number }>;
}

export const erpApi = {
  // Roles
  getRoles: () => req<RolesResponse>("/roles"),
  createRole: (body: { name: string; description?: string | null; permissions: string[] }) =>
    req<RoleRecord>("/roles", { method: "POST", body: JSON.stringify(body) }),
  updateRole: (id: number, body: { name?: string; description?: string | null; permissions?: string[] }) =>
    req<RoleRecord>(`/roles/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteRole: (id: number) => req<{ deleted: boolean }>(`/roles/${id}`, { method: "DELETE" }),

  // Inventory
  getInventory: (branchId?: number | null) =>
    req<InventoryResponse>(`/inventory${branchId ? `?branchId=${branchId}` : ""}`),
  createInventoryItem: (body: Record<string, unknown>) =>
    req<InventoryItemRecord>("/inventory/items", { method: "POST", body: JSON.stringify(body) }),
  recordStockMovement: (body: Record<string, unknown>) =>
    req<{ movement: StockMovementRecord; currentStock: number }>("/inventory/movements", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  // Recipes
  getRecipes: () => req<RecipeRecord[]>("/recipes"),
  createRecipe: (body: Record<string, unknown>) =>
    req<RecipeRecord>("/recipes", { method: "POST", body: JSON.stringify(body) }),
  deleteRecipe: (id: number) => req<{ deleted: boolean }>(`/recipes/${id}`, { method: "DELETE" }),

  // Purchasing
  getPurchasing: (branchId?: number | null) =>
    req<PurchasingResponse>(`/purchasing${branchId ? `?branchId=${branchId}` : ""}`),
  createSupplier: (body: Record<string, unknown>) =>
    req("/purchasing/suppliers", { method: "POST", body: JSON.stringify(body) }),
  createPurchaseOrder: (body: Record<string, unknown>) =>
    req("/purchasing/orders", { method: "POST", body: JSON.stringify(body) }),
  receivePurchaseOrder: (id: number, invoiceNumber?: string) =>
    req(`/purchasing/orders/${id}/receive`, {
      method: "POST",
      body: JSON.stringify({ invoiceNumber }),
    }),
  recordSupplierPayment: (body: Record<string, unknown>) =>
    req("/purchasing/payments", { method: "POST", body: JSON.stringify(body) }),

  // HR & Payroll
  getHr: (branchId?: number | null) =>
    req<HrResponse>(`/hr${branchId ? `?branchId=${branchId}` : ""}`),
  createEmployee: (body: Record<string, unknown>) =>
    req("/hr/employees", { method: "POST", body: JSON.stringify(body) }),
  updateEmployee: (id: number, body: Record<string, unknown>) =>
    req(`/hr/employees/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  recordAttendance: (body: Record<string, unknown>) =>
    req("/hr/attendance", { method: "POST", body: JSON.stringify(body) }),
  createLeave: (body: Record<string, unknown>) =>
    req("/hr/leaves", { method: "POST", body: JSON.stringify(body) }),
  updateLeaveStatus: (id: number, status: "approved" | "rejected") =>
    req(`/hr/leaves/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  generatePayroll: (body: Record<string, unknown>) =>
    req("/hr/payroll", { method: "POST", body: JSON.stringify(body) }),
  payPayroll: (id: number) => req(`/hr/payroll/${id}/pay`, { method: "PATCH" }),

  // Finance
  getFinance: (branchId?: number | null) =>
    req<FinanceResponse>(`/finance${branchId ? `?branchId=${branchId}` : ""}`),
  createFinanceTransaction: (body: Record<string, unknown>) =>
    req("/finance/transactions", { method: "POST", body: JSON.stringify(body) }),
};
