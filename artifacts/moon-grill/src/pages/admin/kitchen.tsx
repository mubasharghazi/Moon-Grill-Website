import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useListKitchenTickets, getListKitchenTicketsQueryKey, useUpdateOrderStatus, type OrderStatusUpdateStatus } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ChefHat, Timer } from "lucide-react";
import { AdminLayout } from "@/components/admin-layout";
import { Pill } from "@/components/pill";
import { useAdminScope } from "@/lib/store";
import { TYPE_LABEL, errMsg } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const STATIONS = ["All", "Grill", "Karahi & Desi", "Fast Food", "Drinks & Desserts"];
const NEXT: Record<string, { s: OrderStatusUpdateStatus; l: string } | undefined> = {
  pending: { s: "accepted", l: "Accept" },
  accepted: { s: "preparing", l: "Start cooking" },
  preparing: { s: "ready", l: "Mark ready" },
};

export default function Kitchen() {
  const { scope } = useAdminScope();
  const [station, setStation] = useState("All");
  const qc = useQueryClient();
  const { toast } = useToast();
  const params = { ...(scope ? { branchId: scope } : {}), ...(station !== "All" ? { station } : {}) };
  const { data, isLoading, dataUpdatedAt } = useListKitchenTickets(params, { query: { queryKey: getListKitchenTicketsQueryKey(params), refetchInterval: 10000 } });
  const upd = useUpdateOrderStatus();
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t); }, []);

  const elapsed = (created: string, fallback: number) => {
    const m = Math.floor((Date.now() - new Date(created).getTime()) / 60000);
    return Number.isFinite(m) && m >= 0 ? m : fallback;
  };

  return (
    <AdminLayout title="Kitchen Display" actions={<span className="text-xs text-muted-foreground">Updated {new Date(dataUpdatedAt || Date.now()).toLocaleTimeString()}</span>}>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-4">
        {STATIONS.map((s) => <button key={s} onClick={() => setStation(s)} data-testid={`station-${s}`} className={cn("shrink-0 rounded-lg px-4 py-2 text-sm font-medium border", station === s ? "bg-foreground text-background" : "bg-card")}>{s}</button>)}
      </div>
      {isLoading && <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">{Array.from({ length: 4 }).map((_, k) => <Skeleton key={k} className="h-64 rounded-xl" />)}</div>}
      {data?.length === 0 && <div className="text-center py-24 rounded-xl border bg-card"><ChefHat className="h-12 w-12 mx-auto text-accent" /><p className="font-display text-3xl mt-3">The pass is clear</p><p className="text-muted-foreground">New tickets appear automatically.</p></div>}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3 items-start">
        {data?.map((t) => {
          const m = elapsed(t.createdAt, t.elapsedMinutes);
          const late = m >= 25, warn = m >= 15;
          const next = NEXT[t.status];
          return (
            <div key={t.orderId} className={cn("rise rounded-xl border-2 bg-card overflow-hidden", late ? "border-rose-400" : warn ? "border-amber-400" : "border-border")} data-testid={`ticket-${t.orderId}`}>
              <div className={cn("px-4 py-2.5 flex items-center justify-between", late ? "bg-rose-50" : warn ? "bg-amber-50" : "bg-secondary/50")}>
                <div><p className="font-mono font-bold">{t.orderNumber}</p><p className="text-xs text-muted-foreground">{TYPE_LABEL[t.orderType] ?? t.orderType}{t.tableNumber ? ` · Table ${t.tableNumber}` : ""}{scope ? "" : ` · ${t.branchName}`}</p></div>
                <div className="text-right"><p className={cn("flex items-center gap-1 font-mono font-bold", late ? "text-rose-700" : warn ? "text-amber-700" : "")}><Timer className="h-4 w-4" />{m}m</p><Pill value={t.status} /></div>
              </div>
              <div className="divide-y">
                {t.items.map((it) => (
                  <div key={it.id} className="px-4 py-2.5">
                    <p className="font-semibold"><span className="text-primary text-lg mr-1">{it.quantity}x</span>{it.itemName}{it.variantName ? <span className="text-muted-foreground font-normal"> · {it.variantName}</span> : null}</p>
                    {it.addons.map((a) => <p key={a.addonOptionId} className="text-sm text-muted-foreground">+ {a.optionName}</p>)}
                    {it.specialInstructions && <p className="text-sm font-medium text-primary bg-primary/5 rounded px-2 py-0.5 mt-1">{it.specialInstructions}</p>}
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">{it.kitchenStation}</p>
                  </div>
                ))}
              </div>
              {t.customerNotes && <p className="mx-4 mb-2 text-xs rounded bg-amber-50 border border-amber-200 p-2">{t.customerNotes}</p>}
              {next && (
                <div className="p-3 border-t">
                  <Button className="w-full h-11" disabled={upd.isPending} data-testid={`button-advance-${t.orderId}`} onClick={() => upd.mutate({ id: t.orderId, data: { status: next.s } }, {
                    onSuccess: () => { qc.invalidateQueries({ queryKey: getListKitchenTicketsQueryKey() }); toast({ title: `${t.orderNumber}: ${next.l}` }); },
                    onError: (e) => toast({ title: "Failed", description: errMsg(e), variant: "destructive" }),
                  })}>{next.l}</Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </AdminLayout>
  );
}
