import { useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useListBranches } from "@workspace/api-client-react";
import { LayoutDashboard, ClipboardList, Calculator, ChefHat, BookOpen, Building2, CalendarDays, Megaphone, ArrowUpRight, Menu as MenuIcon, X } from "lucide-react";
import { useAdminScope } from "@/lib/store";
import { Moon } from "@/components/pill";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", l: "Dashboard", i: LayoutDashboard },
  { href: "/admin/orders", l: "Orders", i: ClipboardList },
  { href: "/admin/pos", l: "POS Terminal", i: Calculator },
  { href: "/admin/kitchen", l: "Kitchen Display", i: ChefHat },
  { href: "/admin/menu", l: "Menu CMS", i: BookOpen },
  { href: "/admin/reservations", l: "Floor & Bookings", i: CalendarDays },
  { href: "/admin/branches", l: "Branches", i: Building2 },
  { href: "/admin/cms", l: "Website & Promos", i: Megaphone },
];

export function AdminLayout({ title, actions, children, requireBranch }: { title: string; actions?: ReactNode; children: ReactNode; requireBranch?: boolean }) {
  const [loc] = useLocation();
  const { scope, setScope } = useAdminScope();
  const { data: branches } = useListBranches();
  const [open, setOpen] = useState(false);

  const side = (
    <aside className="w-60 shrink-0 bg-sidebar border-r h-full flex flex-col">
      <div className="h-16 px-5 flex items-center gap-2 border-b">
        <Moon className="h-7 w-7 text-primary" />
        <div className="leading-tight"><p className="font-display text-xl">Moon Grill</p><p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Operations</p></div>
      </div>
      <div className="p-3 border-b">
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground px-1 mb-1.5">Scope</p>
        <select value={scope ?? "all"} onChange={(e) => setScope(e.target.value === "all" ? null : Number(e.target.value))} data-testid="select-admin-scope"
          className="w-full h-9 rounded-md border bg-card px-2 text-sm font-medium">
          <option value="all">All branches (Super Admin)</option>
          {branches?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>
      <nav className="p-2 flex-1 space-y-0.5 overflow-y-auto">
        {NAV.map((n) => {
          const active = n.href === "/admin" ? loc === "/admin" : loc.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} data-testid={`link-admin-${n.l.toLowerCase().replace(/\s|&/g, "-")}`}
              className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors", active ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-sidebar-accent")}>
              <n.i className="h-4 w-4" />{n.l}
            </Link>
          );
        })}
      </nav>
      <Link href="/" className="m-3 flex items-center justify-between rounded-lg border px-3 py-2 text-xs text-muted-foreground hover:text-primary hover:border-primary">View website <ArrowUpRight className="h-3.5 w-3.5" /></Link>
    </aside>
  );

  const scoped = branches?.find((b) => b.id === scope);
  return (
    <div className="min-h-[100dvh] flex bg-[hsl(40_38%_95%)] text-[14px]">
      <div className="hidden lg:block sticky top-0 h-[100dvh] no-print">{side}</div>
      {open && <div className="fixed inset-0 z-50 lg:hidden flex no-print"><div className="h-full">{side}</div><button className="flex-1 bg-foreground/30" onClick={() => setOpen(false)} aria-label="Close" /></div>}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 sticky top-0 z-30 bg-card/90 backdrop-blur border-b px-4 sm:px-6 flex items-center gap-3 no-print">
          <button className="lg:hidden" onClick={() => setOpen(true)}>{open ? <X /> : <MenuIcon />}</button>
          <div className="min-w-0">
            <h1 className="font-display text-2xl leading-none truncate">{title}</h1>
            <p className="text-xs text-muted-foreground">{scoped ? scoped.name : "All branches"}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">{actions}</div>
        </header>
        <main className="flex-1 p-4 sm:p-6">
          {requireBranch && !scope ? (
            <div className="max-w-lg mx-auto mt-16 text-center rounded-2xl border bg-card p-10">
              <Building2 className="h-10 w-10 mx-auto text-primary" />
              <p className="font-display text-3xl mt-4">Pick a branch to continue</p>
              <p className="text-muted-foreground mt-2">This screen operates on a single branch.</p>
              <div className="mt-6 flex flex-col gap-2">
                {branches?.map((b) => <button key={b.id} onClick={() => setScope(b.id)} className="rounded-lg border px-4 py-3 hover:border-primary hover:bg-primary/5 text-left" data-testid={`button-scope-${b.id}`}>{b.name}</button>)}
              </div>
            </div>
          ) : children}
        </main>
      </div>
    </div>
  );
}

export function Panel({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border bg-card", className)}>
      {title && <div className="flex items-center justify-between px-5 py-3.5 border-b"><h3 className="font-semibold text-sm">{title}</h3>{action}</div>}
      {children}
    </section>
  );
}
