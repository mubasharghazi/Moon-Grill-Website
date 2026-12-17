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
      <div className="sticky top-16 z-30 bg-background/95 backdrop-blur border-b">
        <div className="mx-auto max-w-7xl px-4 py-3 flex flex-col md:flex-row gap-3 md:items-center">
          <div className="relative md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search karahi, steak, kunafa..." className="pl-9 rounded-full bg-card" data-testid="input-menu-search" />
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {SERVICES.map((s) => (
              <button key={s.l} onClick={() => setSvc(s.v)} data-testid={`filter-service-${s.v || "all"}`} className={cn("shrink-0 rounded-full px-3 py-1.5 text-xs border transition-colors", svc === s.v ? "bg-foreground text-background border-foreground" : "hover:border-primary")}>{s.l}</button>
            ))}
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-3 flex gap-2 overflow-x-auto no-scrollbar">
          <button onClick={() => setCat(null)} data-testid="tab-category-all" className={cn("shrink-0 rounded-full px-4 py-1.5 text-sm transition-all", cat == null ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/70")}>All</button>
          {cats.map((c) => (
            <button key={c.id} onClick={() => setCat(c.id)} data-testid={`tab-category-${c.id}`} className={cn("shrink-0 rounded-full px-4 py-1.5 text-sm transition-all", cat === c.id ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/70")}>{c.name}</button>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-10">
        {!branchId && (
          <div className="text-center py-20"><p className="font-display text-3xl">Pick a branch to see its menu</p><Button className="mt-4 rounded-full" onClick={() => setBranchPickerOpen(true)}>Choose branch</Button></div>
        )}
        {branch && !branch.acceptingOrders && (
          <div className="mb-8 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"><AlertCircle className="h-4 w-4" />{branch.statusMessage || "This branch is not accepting online orders right now. You can still browse the menu."}</div>
        )}
        {isLoading && <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">{Array.from({ length: 6 }).map((_, k) => <Skeleton key={k} className="h-80 rounded-2xl" />)}</div>}
        {isError && <div className="text-center py-16"><p className="font-display text-2xl">The menu did not load</p><Button variant="outline" className="mt-4 rounded-full" onClick={() => refetch()}>Retry</Button></div>}
        {data && grouped.length === 0 && <div className="text-center py-20"><p className="font-display text-3xl">Nothing matches that</p><p className="text-muted-foreground mt-2">Try another search or service type.</p></div>}
        {grouped.map(({ c, items }) => (
          <section key={c.id} id={`cat-${c.id}`} className="scroll-mt-48 mb-16">
            <div className="flex items-end gap-4 mb-6"><h2 className="font-display text-4xl">{c.name}</h2><span className="flex-1 gold-rule mb-3" /><span className="text-sm text-muted-foreground mb-1">{items.length}</span></div>
            {c.description && <p className="text-muted-foreground -mt-3 mb-6 max-w-2xl">{c.description}</p>}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((it, k) => {
                const from = it.variants.length ? Math.min(...it.variants.map((v) => v.price)) : it.price;
                return (
                  <article key={it.id} style={{ animationDelay: `${k * 40}ms` }} data-testid={`card-item-${it.id}`}
                    className={cn("rise group rounded-2xl border bg-card overflow-hidden flex flex-col transition-all hover:shadow-xl hover:shadow-[hsl(16_70%_45%/0.08)] hover:-translate-y-1", !it.isAvailable && "opacity-60")}>
                    <button className="relative h-52 overflow-hidden text-left" onClick={() => it.isAvailable && setOpen(it)} disabled={!it.isAvailable}>
                      <img src={img(it.imageUrl)} alt={it.name} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                      <div className="absolute top-3 left-3 flex gap-1.5">
                        {it.isFeatured && <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">Signature</span>}
                        {it.isPopular && <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">Popular</span>}
                        {it.isNew && <span className="rounded-full bg-primary text-primary-foreground px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">New</span>}
                      </div>
                      {!it.isAvailable && <span className="absolute inset-0 grid place-items-center bg-background/60 font-display text-2xl">Sold out today</span>}
                    </button>
                    <div className="p-5 flex-1 flex flex-col">
                      <h3 className="font-display text-2xl leading-tight">{it.name}</h3>
                      <p className="text-sm text-muted-foreground mt-1.5 line-clamp-2 flex-1">{it.description}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {it.dietaryTags.map((t) => <span key={t} className="rounded-full border border-accent/50 px-2 py-0.5 text-[11px] text-[hsl(30_60%_30%)]">{t}</span>)}
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Clock className="h-3 w-3" />{it.prepTimeMinutes}m</span>
                      </div>
                      <div className="mt-4 flex items-center justify-between">
                        <div>
                          <span className="text-xs text-muted-foreground">{it.variants.length > 1 ? "from " : ""}</span>
                          <span className="font-semibold text-lg text-primary" data-testid={`text-price-${it.id}`}>{pkr(from)}</span>
                          {it.compareAtPrice ? <span className="ml-2 text-xs line-through text-muted-foreground">{pkr(it.compareAtPrice)}</span> : null}
                        </div>
                        <button disabled={!it.isAvailable} onClick={() => setOpen(it)} data-testid={`button-add-${it.id}`} className="h-10 w-10 rounded-full bg-foreground text-background grid place-items-center hover:bg-primary hover:rotate-90 transition-all disabled:opacity-40"><Plus className="h-4 w-4" /></button>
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
