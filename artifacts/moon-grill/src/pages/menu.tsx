import { useEffect, useMemo, useState } from "react";
import { useGetBranchMenu, getGetBranchMenuQueryKey, type CustomerMenuItem, type GetBranchMenuServiceType } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Search, Plus, Clock, AlertCircle } from "lucide-react";
import { SiteLayout, PageHead, useCurrentBranch, BranchStatus } from "@/components/site-layout";
import { ItemCustomizer } from "@/components/item-customizer";
import { useStore } from "@/lib/store";
import { img, pkr } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const SERVICES: { v: GetBranchMenuServiceType | ""; l: string }[] = [
  { v: "", l: "All services" },
  { v: "delivery", l: "Delivery" },
  { v: "pickup", l: "Takeaway" },
  { v: "dine_in", l: "Dine-in" },
];

export default function MenuPage() {
  const { branchId, addLine, setBranchPickerOpen } = useStore();
  const { branch } = useCurrentBranch();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [svc, setSvc] = useState<GetBranchMenuServiceType | "">("");
  const [cat, setCat] = useState<number | null>(() => {
    const c = new URLSearchParams(window.location.search).get("cat");
    return c ? Number(c) : null;
  });
  const [open, setOpen] = useState<CustomerMenuItem | null>(null);

  const params = { branchId: branchId ?? 0, ...(svc ? { serviceType: svc } : {}) };
  const { data, isLoading, isError, refetch } = useGetBranchMenu(params, { query: { enabled: !!branchId, queryKey: getGetBranchMenuQueryKey(params) } });

  const cats = useMemo(() => (data?.categories ?? []).filter((c) => c.isPublished).sort((a, b) => a.sortOrder - b.sortOrder), [data]);
  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.items ?? []).filter((i) => !q || i.name.toLowerCase().includes(q) || (i.description ?? "").toLowerCase().includes(q) || i.dietaryTags.some((t) => t.toLowerCase().includes(q)));
  }, [data, search]);
  const grouped = useMemo(() => cats.map((c) => ({ c, items: items.filter((i) => i.categoryId === c.id) })).filter((g) => g.items.length && (cat == null || g.c.id === cat)), [cats, items, cat]);

  useEffect(() => {
    if (cat != null) document.getElementById(`cat-${cat}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [cat]);

  return (
    <SiteLayout>
      <PageHead eyebrow={branch?.name ?? "Moon Grill"} title="The Menu" sub="Charcoal karahi, sizzling grills, burgers and pizza, and desserts worth saving room for." />
      {branch && <div className="flex justify-center -mt-4 mb-2"><BranchStatus b={branch} /></div>}
      <div className="sticky top-14 sm:top-16 z-30 bg-background/95 backdrop-blur border-b">
        <div className="mx-auto max-w-7xl px-3 sm:px-4 py-2 sm:py-3 flex flex-col md:flex-row gap-2 sm:gap-3 md:items-center">
          <div className="relative md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search karahi, steak, kunafa..." className="h-9 sm:h-10 pl-9 rounded-full bg-card text-sm" data-testid="input-menu-search" />
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {SERVICES.map((s) => (
              <button key={s.l} onClick={() => setSvc(s.v)} data-testid={`filter-service-${s.v || "all"}`} className={cn("shrink-0 rounded-full px-3 py-1 text-xs border transition-colors", svc === s.v ? "bg-foreground text-background border-foreground" : "hover:border-primary")}>{s.l}</button>
            ))}
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-3 sm:px-4 pb-2.5 flex gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
          <button onClick={() => setCat(null)} data-testid="tab-category-all" className={cn("shrink-0 rounded-full px-3.5 py-1 text-xs sm:text-sm font-medium transition-all", cat == null ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/70")}>All</button>
          {cats.map((c) => (
            <button key={c.id} onClick={() => setCat(c.id)} data-testid={`tab-category-${c.id}`} className={cn("shrink-0 rounded-full px-3.5 py-1 text-xs sm:text-sm font-medium transition-all", cat === c.id ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/70")}>{c.name}</button>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-3 sm:px-4 py-5 sm:py-10">
        {!branchId && (
          <div className="text-center py-14"><p className="font-display text-2xl sm:text-3xl">Pick a branch to see its menu</p><Button className="mt-4 rounded-full" onClick={() => setBranchPickerOpen(true)}>Choose branch</Button></div>
        )}
        {branch && !branch.acceptingOrders && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900"><AlertCircle className="h-4 w-4 shrink-0" />{branch.statusMessage || "This branch is not accepting online orders right now. You can still browse the menu."}</div>
        )}
        {isLoading && <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">{Array.from({ length: 6 }).map((_, k) => <Skeleton key={k} className="h-28 sm:h-80 rounded-2xl" />)}</div>}
        {isError && <div className="text-center py-16"><p className="font-display text-2xl">The menu did not load</p><Button variant="outline" className="mt-4 rounded-full" onClick={() => refetch()}>Retry</Button></div>}
        {data && grouped.length === 0 && <div className="text-center py-16"><p className="font-display text-2xl sm:text-3xl">Nothing matches that</p><p className="text-muted-foreground mt-2 text-sm">Try another search or service type.</p></div>}
        {grouped.map(({ c, items }) => (
          <section key={c.id} id={`cat-${c.id}`} className="scroll-mt-44 mb-10 sm:mb-16">
            <div className="flex items-end gap-3 mb-3 sm:mb-6"><h2 className="font-display text-2xl sm:text-4xl">{c.name}</h2><span className="flex-1 gold-rule mb-2 sm:mb-3" /><span className="text-xs sm:text-sm text-muted-foreground mb-0.5">{items.length}</span></div>
            {c.description && <p className="text-xs sm:text-base text-muted-foreground -mt-1.5 mb-4 sm:mb-6 max-w-2xl">{c.description}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
              {items.map((it, k) => {
                const from = it.variants.length ? Math.min(...it.variants.map((v) => v.price)) : it.price;
                return (
                  <article key={it.id} style={{ animationDelay: `${k * 30}ms` }} data-testid={`card-item-${it.id}`}
                    className={cn("rise group rounded-2xl border bg-card overflow-hidden flex flex-row sm:flex-col transition-all hover:shadow-xl hover:shadow-[hsl(16_70%_45%/0.08)] sm:hover:-translate-y-1", !it.isAvailable && "opacity-60")}>
                    <button className="relative w-28 sm:w-full h-auto sm:h-52 shrink-0 overflow-hidden text-left" onClick={() => it.isAvailable && setOpen(it)} disabled={!it.isAvailable}>
                      <img src={img(it.imageUrl)} alt={it.name} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                      <div className="absolute top-2 left-2 sm:top-3 sm:left-3 flex flex-wrap gap-1">
                        {it.isFeatured && <span className="rounded-full bg-accent px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider">Signature</span>}
                        {it.isPopular && <span className="hidden sm:inline rounded-full bg-card px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">Popular</span>}
                        {it.isNew && <span className="rounded-full bg-primary text-primary-foreground px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider">New</span>}
                      </div>
                      {!it.isAvailable && <span className="absolute inset-0 grid place-items-center bg-background/60 font-display text-sm sm:text-2xl text-center px-1">Sold out</span>}
                    </button>
                    <div className="p-3 sm:p-5 flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <h3 className="font-display text-lg sm:text-2xl leading-tight line-clamp-1 sm:line-clamp-none">{it.name}</h3>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1 line-clamp-2">{it.description}</p>
                        <div className="mt-1.5 sm:mt-3 flex flex-wrap gap-1">
                          {it.dietaryTags.slice(0, 2).map((t) => <span key={t} className="rounded-full border border-accent/50 px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] text-[hsl(30_60%_30%)]">{t}</span>)}
                          <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] text-muted-foreground"><Clock className="h-3 w-3" />{it.prepTimeMinutes}m</span>
                        </div>
                      </div>
                      <div className="mt-2.5 sm:mt-4 flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[11px] sm:text-xs text-muted-foreground">{it.variants.length > 1 ? "from " : ""}</span>
                          <span className="font-semibold text-base sm:text-lg text-primary" data-testid={`text-price-${it.id}`}>{pkr(from)}</span>
                          {it.compareAtPrice ? <span className="ml-1.5 text-[11px] sm:text-xs line-through text-muted-foreground">{pkr(it.compareAtPrice)}</span> : null}
                        </div>
                        <button disabled={!it.isAvailable} onClick={() => setOpen(it)} data-testid={`button-add-${it.id}`} className="h-8 sm:h-10 px-3 sm:px-0 sm:w-10 rounded-full bg-primary sm:bg-foreground text-primary-foreground sm:text-background inline-flex items-center justify-center gap-1 text-xs font-semibold hover:bg-primary transition-all disabled:opacity-40">
                          <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" /><span className="sm:hidden">Add</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      <ItemCustomizer item={open} open={!!open} onOpenChange={(v) => !v && setOpen(null)} onAdd={(l) => {
        if (!branchId) return;
        addLine({ ...l, branchId });
        toast({ title: "Added to your order", description: `${l.quantity} x ${l.name}${l.variantName ? ` (${l.variantName})` : ""}` });
      }} />
    </SiteLayout>
  );
}
