import { useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useListBranches } from "@workspace/api-client-react";
import {
  LayoutDashboard,
  ClipboardList,
  Calculator,
  ChefHat,
  BookOpen,
  Building2,
  CalendarDays,
  Megaphone,
  ArrowUpRight,
  Menu as MenuIcon,
  X,
  Package,
  UtensilsCrossed,
  Truck,
  Users,
  Wallet,
  ShieldCheck,
  Lock,
} from "lucide-react";
import { useAdminScope } from "@/lib/store";
import { erpApi } from "@/lib/erp-api";
import { Moon } from "@/components/pill";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  l: string;
  i: typeof LayoutDashboard;
  perm: string;
  group: string;
}

const NAV: NavItem[] = [
  { href: "/admin", l: "Dashboard", i: LayoutDashboard, perm: "dashboard.view", group: "Operations" },
  { href: "/admin/orders", l: "Orders", i: ClipboardList, perm: "orders.view", group: "Operations" },
  { href: "/admin/pos", l: "POS Terminal", i: Calculator, perm: "pos.use", group: "Operations" },
  { href: "/admin/kitchen", l: "Kitchen Display", i: ChefHat, perm: "kitchen.view", group: "Operations" },
  { href: "/admin/reservations", l: "Floor & Bookings", i: CalendarDays, perm: "reservations.manage", group: "Operations" },

  { href: "/admin/inventory", l: "Inventory & Stock", i: Package, perm: "inventory.view", group: "ERP & Supply" },
  { href: "/admin/recipes", l: "Recipes & Costing", i: UtensilsCrossed, perm: "recipes.manage", group: "ERP & Supply" },
  { href: "/admin/purchasing", l: "Suppliers & POs", i: Truck, perm: "purchasing.manage", group: "ERP & Supply" },

  { href: "/admin/employees", l: "HR & Payroll", i: Users, perm: "employees.manage", group: "Team & Finance" },
  { href: "/admin/finance", l: "Finance & P&L", i: Wallet, perm: "finance.view", group: "Team & Finance" },

  { href: "/admin/menu", l: "Menu CMS", i: BookOpen, perm: "menu.manage", group: "Brand & Control" },
  { href: "/admin/branches", l: "Branches", i: Building2, perm: "branches.manage", group: "Brand & Control" },
  { href: "/admin/cms", l: "Website & Promos", i: Megaphone, perm: "cms.manage", group: "Brand & Control" },
  { href: "/admin/roles", l: "Roles & Access", i: ShieldCheck, perm: "roles.manage", group: "Brand & Control" },
];

const GROUPS = ["Operations", "ERP & Supply", "Team & Finance", "Brand & Control"];

export function AdminLayout({
  title,
  actions,
  children,
  requireBranch,
  requiredPermission,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  requireBranch?: boolean;
  requiredPermission?: string;
}) {
  const [loc] = useLocation();
  const { scope, setScope, activeRoleSlug, setActiveRoleSlug } = useAdminScope();
  const { data: branches } = useListBranches();
  const { data: rolesData } = useQuery({
    queryKey: ["erp", "roles"],
    queryFn: erpApi.getRoles,
  });
  const [open, setOpen] = useState(false);

  const roles = rolesData?.roles ?? [];
  const activeRole = roles.find((r) => r.slug === activeRoleSlug) ?? roles[0] ?? null;
  const activePermissions = new Set(activeRole?.permissions ?? []);

  const hasPerm = (perm?: string) => {
    if (!perm || !activeRole) return true;
    if (activeRole.slug === "super-admin" || activeRole.slug === "owner") return true;
    return activePermissions.has(perm);
  };

  const allowedOnCurrentPage = hasPerm(requiredPermission);

  const side = (
    <aside className="w-64 shrink-0 bg-sidebar border-r h-full flex flex-col">
      <div className="h-16 px-5 flex items-center gap-2 border-b">
        <Moon className="h-7 w-7 text-primary" />
        <div className="leading-tight">
          <p className="font-display text-xl">Moon Grill</p>
          <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Operations RMS</p>
        </div>
      </div>

      {/* Branch Scope + Active Role Switcher */}
      <div className="p-3 border-b space-y-2.5 bg-card/40">
        <div>
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground px-1 mb-1">Branch Scope</p>
          <select
            value={scope ?? "all"}
            onChange={(e) => setScope(e.target.value === "all" ? null : Number(e.target.value))}
            data-testid="select-admin-scope"
            className="w-full h-8 rounded-md border bg-card px-2 text-xs font-medium"
          >
            <option value="all">All branches</option>
            {branches?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between px-1 mb-1">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Active Role</p>
            <Link href="/admin/roles" className="text-[10px] text-primary hover:underline">
              Manage
            </Link>
          </div>
          <select
            value={activeRole?.slug ?? activeRoleSlug}
            onChange={(e) => setActiveRoleSlug(e.target.value)}
            data-testid="select-admin-role"
            className="w-full h-8 rounded-md border border-primary/30 bg-card px-2 text-xs font-medium text-foreground"
          >
            {roles.length === 0 ? (
              <option value="super-admin">Super Admin</option>
            ) : (
              roles.map((r) => (
                <option key={r.id} value={r.slug}>
                  {r.name} ({r.permissions.length} perms)
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      <nav className="p-2 flex-1 overflow-y-auto space-y-3">
        {GROUPS.map((group) => {
          const groupItems = NAV.filter((n) => n.group === group && hasPerm(n.perm));
          if (groupItems.length === 0) return null;
          return (
            <div key={group}>
              <p className="px-3 mb-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground font-medium">
                {group}
              </p>
              <div className="space-y-0.5">
                {groupItems.map((n) => {
                  const active = n.href === "/admin" ? loc === "/admin" : loc.startsWith(n.href);
                  return (
                    <Link
                      key={n.href}
                      href={n.href}
                      onClick={() => setOpen(false)}
                      data-testid={`link-admin-${n.l.toLowerCase().replace(/\s|&/g, "-")}`}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition-colors",
                        active ? "bg-primary text-primary-foreground shadow-sm font-medium" : "hover:bg-sidebar-accent",
                      )}
                    >
                      <n.i className="h-4 w-4 shrink-0" />
                      <span className="truncate">{n.l}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <Link
        href="/"
        className="m-3 flex items-center justify-between rounded-lg border px-3 py-2 text-xs text-muted-foreground hover:text-primary hover:border-primary"
      >
        View website <ArrowUpRight className="h-3.5 w-3.5" />
      </Link>
    </aside>
  );

  const scoped = branches?.find((b) => b.id === scope);
  return (
    <div className="min-h-[100dvh] flex bg-[hsl(40_38%_95%)] text-[14px]">
      <div className="hidden lg:block sticky top-0 h-[100dvh] no-print">{side}</div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="h-full">{side}</div>
          <button className="flex-1 bg-foreground/30" onClick={() => setOpen(false)} aria-label="Close" />
        </div>
      )}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 sticky top-0 z-30 bg-card/90 backdrop-blur border-b px-4 sm:px-6 flex items-center gap-3 no-print">
          <button className="lg:hidden" onClick={() => setOpen(true)}>
            {open ? <X /> : <MenuIcon />}
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-2xl leading-none truncate">{title}</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              {scoped ? scoped.name : "All branches"} · Role: <span className="font-medium text-foreground">{activeRole?.name ?? "Super Admin"}</span>
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">{actions}</div>
        </header>
        <main className="flex-1 p-4 sm:p-6">
          {!allowedOnCurrentPage ? (
            <div className="max-w-lg mx-auto mt-16 text-center rounded-2xl border bg-card p-10">
              <Lock className="h-10 w-10 mx-auto text-primary" />
              <p className="font-display text-3xl mt-4">Restricted for {activeRole?.name}</p>
              <p className="text-muted-foreground mt-2 text-sm">
                This role does not include permission for {title}. You can edit this role's permissions or switch back to Super Admin.
              </p>
              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  onClick={() => setActiveRoleSlug("super-admin")}
                  className="rounded-lg bg-primary text-primary-foreground px-4 py-2.5 text-sm font-medium"
                >
                  Switch to Super Admin
                </button>
              </div>
            </div>
          ) : requireBranch && !scope ? (
            <div className="max-w-lg mx-auto mt-16 text-center rounded-2xl border bg-card p-10">
              <Building2 className="h-10 w-10 mx-auto text-primary" />
              <p className="font-display text-3xl mt-4">Pick a branch to continue</p>
              <p className="text-muted-foreground mt-2">This screen operates on a single branch.</p>
              <div className="mt-6 flex flex-col gap-2">
                {branches?.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setScope(b.id)}
                    className="rounded-lg border px-4 py-3 hover:border-primary hover:bg-primary/5 text-left"
                    data-testid={`button-scope-${b.id}`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border bg-card", className)}>
      {title && (
        <div className="flex items-center justify-between px-5 py-3.5 border-b">
          <h3 className="font-semibold text-sm">{title}</h3>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
