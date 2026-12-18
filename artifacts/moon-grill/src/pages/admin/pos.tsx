import { useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  useGetBranchMenu, getGetBranchMenuQueryKey, useListTables, getListTablesQueryKey, useCreateOrder, getListOrdersQueryKey, useListOrders,
  type CustomerMenuItem, type OrderCreateInputOrderType, type OrderCreateInputPaymentMethod,
} from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Minus, Plus, Trash2, Search } from "lucide-react";
import { AdminLayout } from "@/components/admin-layout";
import { ItemCustomizer, type CustomizedLine } from "@/components/item-customizer";
import { useAdminScope } from "@/lib/store";
import { erpApi } from "@/lib/erp-api";
import { img, pkr, uid, errMsg, METHOD_LABEL } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type Line = CustomizedLine & { key: string };

export default function POS() {
  const { scope } = useAdminScope();
  const branchId = scope ?? 0;
  const qc = useQueryClient();
  const { toast } = useToast();
  const p = { branchId };
  const { data, isLoading } = useGetBranchMenu(p, { query: { enabled: !!scope, queryKey: getGetBranchMenuQueryKey(p) } });
  const tp = { branchId };
  const { data: tables } = useListTables(tp, { query: { enabled: !!scope, queryKey: getListTablesQueryKey(tp) } });
  const op = { branchId };
  const { data: openOrders = [] } = useListOrders(op, { query: { enabled: !!scope, queryKey: getListOrdersQueryKey(op) } });
  const activeOrders = useMemo(() => openOrders.filter((o) => !["completed", "cancelled"].includes(o.status)), [openOrders]);

  const create = useCreateOrder();
  const idem = useRef(uid());

  const [cat, setCat] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<CustomerMenuItem | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [type, setType] = useState<OrderCreateInputOrderType>("dine_in");
  const [table, setTable] = useState("");
  const [appendOrderId, setAppendOrderId] = useState<string>("");
  const [packAsTakeAway, setPackAsTakeAway] = useState(false);
  const [name, setName] = useState("Walk-in Guest");
  const [phone, setPhone] = useState("00000");
  const [addr, setAddr] = useState("");
  const [zone, setZone] = useState("");
  const [pay, setPay] = useState<OrderCreateInputPaymentMethod>("cash_at_restaurant");

  const appendMut = useMutation({
    mutationFn: (orderId: number) =>
      erpApi.addOrderItems(orderId, {
        asTakeAway: packAsTakeAway || type === "pickup",
        items: lines.map((l) => ({
          menuItemId: l.menuItemId,
          variantId: l.variantId,
          addonOptionIds: l.addonOptionIds,
          quantity: l.quantity,
          specialInstructions: l.specialInstructions || null,
          isTakeAway: packAsTakeAway || type === "pickup",
        })),
      }),
    onSuccess: () => {
      toast({
        title: packAsTakeAway || type === "pickup" ? "Take Away parcel added to existing order" : "New items added to existing order",
      });
      setLines([]);
      setAppendOrderId("");
      setPackAsTakeAway(false);
      qc.invalidateQueries({ queryKey: getListOrdersQueryKey() });
    },
    onError: (e: Error) => toast({ title: "Could not add items", description: e.message, variant: "destructive" }),
  });

  const items = useMemo(() => (data?.items ?? []).filter((i) => (cat == null || i.categoryId === cat) && (!q || i.name.toLowerCase().includes(q.toLowerCase()))), [data, cat, q]);
  const sub = lines.reduce((a, l) => a + l.unitPrice * l.quantity, 0);

  function quickAdd(it: CustomerMenuItem) {
    if (it.variants.length > 1 || it.addonGroups.length) return setOpen(it);
    const v = it.variants[0];
    addLine({ menuItemId: it.id, name: it.name, imageUrl: it.imageUrl, variantId: v?.id ?? null, variantName: v?.name ?? null, addonOptionIds: [], addonLabels: [], unitPrice: v?.price ?? it.price, quantity: 1, specialInstructions: "" });
  }
  function addLine(l: CustomizedLine) {
    setLines((ls) => {
      const f = ls.find((x) => x.menuItemId === l.menuItemId && x.variantId === l.variantId && x.addonOptionIds.join() === l.addonOptionIds.join() && x.specialInstructions === l.specialInstructions);
      if (f) return ls.map((x) => (x === f ? { ...x, quantity: x.quantity + l.quantity } : x));
      return [...ls, { ...l, key: uid() }];
    });
  }
  function submit() {
    if (!lines.length) return;
    if (appendOrderId) {
      appendMut.mutate(Number(appendOrderId));
      return;
    }
    const tableTag =
      type === "dine_in"
        ? table || "Walk-in"
        : type === "pickup" && table
          ? `${table} (Take Away)`
          : null;
    create.mutate({ data: {
      idempotencyKey: idem.current, branchId, channel: "pos", orderType: type, paymentMethod: pay,
      customerName: name || "Walk-in Guest", customerPhone: phone.length >= 5 ? phone : "00000",
      tableNumber: tableTag,
      deliveryAddress: type === "delivery" ? addr : null, deliveryZone: type === "delivery" ? zone || null : null,
      items: lines.map((l) => ({ menuItemId: l.menuItemId, variantId: l.variantId, addonOptionIds: l.addonOptionIds, quantity: l.quantity, specialInstructions: l.specialInstructions || null })),
    } }, {
      onSuccess: (o) => {
        toast({ title: `Order ${o.orderNumber} sent to kitchen`, description: pkr(o.grandTotal) });
        setLines([]); setTable(""); idem.current = uid();
        qc.invalidateQueries({ queryKey: getListOrdersQueryKey() });
      },
      onError: (e) => toast({ title: "Could not create order", description: errMsg(e), variant: "destructive" }),
    });
  }

  const pays: OrderCreateInputPaymentMethod[] = ["cash_at_restaurant", "cod", "bank_transfer", "qr_payment"];

  return (
    <AdminLayout title="POS Terminal" requireBranch>
      <div className="grid xl:grid-cols-[1fr_380px] gap-4 h-full">
        <div className="min-w-0">
          <div className="flex gap-2 mb-3">
            <div className="relative flex-1 max-w-xs"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find dish" className="pl-8 bg-card" data-testid="input-pos-search" /></div>
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-4">
            <button onClick={() => setCat(null)} className={cn("shrink-0 rounded-lg px-4 py-2 text-sm font-medium border", cat == null ? "bg-foreground text-background" : "bg-card")}>All</button>
            {data?.categories.map((c) => <button key={c.id} onClick={() => setCat(c.id)} data-testid={`pos-cat-${c.id}`} className={cn("shrink-0 rounded-lg px-4 py-2 text-sm font-medium border", cat === c.id ? "bg-foreground text-background" : "bg-card")}>{c.name}</button>)}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-2.5">
            {isLoading && Array.from({ length: 10 }).map((_, k) => <Skeleton key={k} className="h-36 rounded-xl" />)}
            {items.map((it) => (
              <button key={it.id} disabled={!it.isAvailable} onClick={() => quickAdd(it)} data-testid={`pos-item-${it.id}`}
                className="rounded-xl border bg-card overflow-hidden text-left active:scale-[0.97] transition-transform hover:border-primary disabled:opacity-40">
                <img src={img(it.imageUrl)} alt="" className="h-20 w-full object-cover" />
                <div className="p-2.5"><p className="text-sm font-medium leading-tight line-clamp-2">{it.name}</p><p className="text-xs text-primary font-semibold mt-1">{pkr(it.variants[0]?.price ?? it.price)}{it.variants.length > 1 ? "+" : ""}</p></div>
              </button>
            ))}
          </div>
        </div>
        <aside className="rounded-xl border bg-card flex flex-col xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)]">
          <div className="p-3 border-b grid grid-cols-3 gap-1">
            {(["dine_in", "pickup", "delivery"] as const).map((t) => <button key={t} onClick={() => setType(t)} data-testid={`pos-type-${t}`} className={cn("rounded-md py-2 text-xs font-semibold", type === t ? "bg-primary text-primary-foreground" : "bg-secondary")}>{t === "dine_in" ? "Dine-in" : t === "pickup" ? "Takeaway" : "Delivery"}</button>)}
          </div>
          <div className="p-3 border-b space-y-2">
            {activeOrders.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-muted-foreground block">
                  New Ticket or Add to Existing Order:
                </label>
                <select
                  value={appendOrderId}
                  onChange={(e) => setAppendOrderId(e.target.value)}
                  className="h-8 w-full rounded-md border bg-background px-2 text-xs font-medium"
                  data-testid="select-pos-append-order"
                >
                  <option value="">+ Create New Order</option>
                  {activeOrders.map((ao) => (
                    <option key={ao.id} value={ao.id}>
                      Add to {ao.orderNumber} ({ao.tableNumber ? `Table ${ao.tableNumber}` : ao.customerName})
                    </option>
                  ))}
                </select>
                {appendOrderId && (
                  <label className="flex items-center gap-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={packAsTakeAway}
                      onChange={(e) => setPackAsTakeAway(e.target.checked)}
                    />
                    Pack these added items as Take Away Parcel
                  </label>
                )}
              </div>
            )}
            {!appendOrderId && (type === "dine_in" || type === "pickup") && (
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground block">
                  {type === "pickup" ? "Attach Take Away to Table (Optional):" : "Select Table:"}
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  <button onClick={() => setTable("")} className={cn("rounded-md border px-2 py-1 text-xs", !table && "bg-foreground text-background")}>
                    {type === "pickup" ? "No Table" : "Walk-in"}
                  </button>
                  {tables?.map((t) => <button key={t.id} onClick={() => setTable(t.name)} data-testid={`pos-table-${t.id}`} className={cn("rounded-md border px-2 py-1 text-xs", table === t.name ? "bg-foreground text-background" : t.status === "available" ? "border-emerald-400" : "opacity-60")}>{t.name}</button>)}
                </div>
              </div>
            )}
            {!appendOrderId && (
              <div className="grid grid-cols-2 gap-2"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="h-8 text-xs" data-testid="pos-name" /><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional)" className="h-8 text-xs" data-testid="pos-phone" /></div>
            )}
            {type === "delivery" && (<><Input value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="Address" className="h-8 text-xs" />
              <select value={zone} onChange={(e) => setZone(e.target.value)} className="h-8 w-full rounded-md border bg-card px-2 text-xs"><option value="">Zone</option>{data?.branch.deliveryZones.map((z) => <option key={z.name} value={z.name}>{z.name} ({pkr(z.fee)})</option>)}</select></>)}
          </div>
          <div className="flex-1 overflow-y-auto divide-y min-h-[120px]">
            {!lines.length && <p className="p-8 text-center text-sm text-muted-foreground">Tap dishes to build the ticket.</p>}
            {lines.map((l) => (
              <div key={l.key} className="p-3 text-sm">
                <div className="flex justify-between gap-2"><span className="font-medium">{l.name}{l.variantName ? ` · ${l.variantName}` : ""}</span><span className="tabular-nums">{pkr(l.unitPrice * l.quantity)}</span></div>
                {(l.addonLabels.length > 0 || l.specialInstructions) && <p className="text-xs text-muted-foreground">{[...l.addonLabels, l.specialInstructions].filter(Boolean).join(" · ")}</p>}
                <div className="flex items-center gap-2 mt-1.5">
                  <button onClick={() => setLines((ls) => ls.map((x) => x.key === l.key ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x))} className="h-6 w-6 rounded border grid place-items-center"><Minus className="h-3 w-3" /></button>
                  <span className="tabular-nums w-5 text-center">{l.quantity}</span>
                  <button onClick={() => setLines((ls) => ls.map((x) => x.key === l.key ? { ...x, quantity: x.quantity + 1 } : x))} className="h-6 w-6 rounded border grid place-items-center"><Plus className="h-3 w-3" /></button>
                  <button onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="ml-auto text-muted-foreground hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
          <div className="p-3 border-t space-y-2">
            <div className="grid grid-cols-2 gap-1">{pays.map((m) => <button key={m} onClick={() => setPay(m)} data-testid={`pos-pay-${m}`} className={cn("rounded-md border py-1.5 text-[11px] font-medium", pay === m && "bg-foreground text-background")}>{METHOD_LABEL[m]}</button>)}</div>
            <div className="flex justify-between text-lg font-semibold pt-1"><span>Subtotal</span><span className="tabular-nums">{pkr(sub)}</span></div>
            <p className="text-[11px] text-muted-foreground -mt-1">Tax and service applied by server.</p>
            <Button className="w-full h-12 text-base" disabled={!lines.length || create.isPending || appendMut.isPending} onClick={submit} data-testid="button-pos-submit">
              {create.isPending || appendMut.isPending
                ? "Sending..."
                : appendOrderId
                  ? packAsTakeAway
                    ? "Add Take Away Parcel to Order"
                    : "Add Items to Existing Order"
                  : "Charge & send to kitchen"}
            </Button>
          </div>
        </aside>
      </div>
      <ItemCustomizer compact item={open} open={!!open} onOpenChange={(v) => !v && setOpen(null)} onAdd={addLine} />
    </AdminLayout>
  );
}
