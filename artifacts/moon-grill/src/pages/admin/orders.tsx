import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListOrders, getListOrdersQueryKey, useGetOrder, getGetOrderQueryKey, useUpdateOrderStatus, useVerifyOrderPayment,
  getGetAdminDashboardQueryKey, type Order, type OrderStatusUpdateStatus, type OrderPaymentUpdatePaymentStatus,
} from "@workspace/api-client-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Printer, ExternalLink, Check, X, RotateCcw, ArrowRight } from "lucide-react";
import { AdminLayout } from "@/components/admin-layout";
import { Pill } from "@/components/pill";
import { useAdminScope } from "@/lib/store";
import { pkr, METHOD_LABEL, TYPE_LABEL, errMsg, label } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

const NEXT: Record<string, OrderStatusUpdateStatus | null> = { pending: "accepted", accepted: "preparing", preparing: "ready", ready: "completed", dispatched: "completed", completed: null, cancelled: null };
const sel = "h-9 rounded-md border bg-card px-2 text-sm";

function OrderDetail({ id, onClose }: { id: number; onClose: () => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: o, isLoading } = useGetOrder(id, { query: { enabled: !!id, queryKey: getGetOrderQueryKey(id), refetchInterval: 15000 } });
  const upd = useUpdateOrderStatus();
  const pay = useVerifyOrderPayment();
  const [notes, setNotes] = useState("");
  const [staff, setStaff] = useState("");
  const [payNote, setPayNote] = useState("");
  const [init, setInit] = useState<number | null>(null);
  useEffect(() => {
    if (o && init !== o.id) { setInit(o.id); setNotes(o.internalNotes ?? ""); setStaff(o.assignedStaff ?? ""); setPayNote(o.paymentVerificationNote ?? ""); }
  }, [o, init]);

  const refresh = (fresh: Order) => {
    qc.setQueryData(getGetOrderQueryKey(id), fresh);
    qc.invalidateQueries({ queryKey: getListOrdersQueryKey() });
    qc.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey() });
  };
  const setStatus = (status?: OrderStatusUpdateStatus) => upd.mutate({ id, data: { ...(status ? { status } : {}), internalNotes: notes || null, assignedStaff: staff || null } }, {
    onSuccess: (r) => { refresh(r); toast({ title: status ? `Order ${label(status)}` : "Order saved" }); },
    onError: (e) => toast({ title: "Update failed", description: errMsg(e), variant: "destructive" }),
  });
  const setPay = (paymentStatus: OrderPaymentUpdatePaymentStatus) => pay.mutate({ id, data: { paymentStatus, paymentVerificationNote: payNote || null } }, {
    onSuccess: (r) => { refresh(r); toast({ title: `Payment ${label(paymentStatus)}` }); },
    onError: (e) => toast({ title: "Update failed", description: errMsg(e), variant: "destructive" }),
  });

  return (
    <Sheet open onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto bg-background p-0 print:max-w-none print:static">
        {isLoading || !o ? <div className="p-6 space-y-3"><Skeleton className="h-10" /><Skeleton className="h-60" /></div> : (
          <div>
            <div className="p-6 border-b bg-card">
              <div className="flex items-start justify-between gap-3">
                <div><SheetTitle className="font-mono text-xl">{o.orderNumber}</SheetTitle><p className="text-xs text-muted-foreground">{o.branchName} · {TYPE_LABEL[o.orderType]} · {o.channel.toUpperCase()} · {new Date(o.createdAt).toLocaleString()}</p></div>
                <div className="flex flex-col items-end gap-1"><Pill value={o.status} /><Pill value={o.paymentStatus} /></div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 no-print">
                {o.status === "pending" && <Button size="sm" onClick={() => setStatus("accepted")} data-testid="button-accept"><Check className="h-4 w-4 mr-1" />Accept</Button>}
                {o.status === "pending" && <Button size="sm" variant="destructive" onClick={() => setStatus("cancelled")} data-testid="button-reject"><X className="h-4 w-4 mr-1" />Reject</Button>}
                {o.status !== "pending" && NEXT[o.status] && <Button size="sm" onClick={() => setStatus(NEXT[o.status]!)} data-testid="button-advance">Mark {label(NEXT[o.status]!)} <ArrowRight className="h-4 w-4 ml-1" /></Button>}
                {o.orderType === "delivery" && o.status === "ready" && <Button size="sm" variant="outline" onClick={() => setStatus("dispatched")} data-testid="button-dispatch">Dispatch</Button>}
                {!["completed", "cancelled", "pending"].includes(o.status) && <Button size="sm" variant="outline" className="text-destructive" onClick={() => setStatus("cancelled")}>Cancel</Button>}
                <Button size="sm" variant="outline" onClick={() => window.print()} data-testid="button-print"><Printer className="h-4 w-4 mr-1" />Print</Button>
              </div>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><p className="text-xs text-muted-foreground">Customer</p><p className="font-medium">{o.customerName}</p><p>{o.customerPhone}</p>{o.customerEmail && <p className="text-xs">{o.customerEmail}</p>}</div>
                <div>{o.deliveryAddress && <><p className="text-xs text-muted-foreground">Delivery</p><p>{o.deliveryAddress}</p><p className="text-xs">{o.deliveryZone}</p></>}
                  {o.tableNumber && <><p className="text-xs text-muted-foreground">Table</p><p>{o.tableNumber}</p></>}
                  {o.pickupTime && <><p className="text-xs text-muted-foreground">Pickup</p><p>{o.pickupTime}</p></>}</div>
              </div>
              {o.customerNotes && <p className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm">Customer note: {o.customerNotes}</p>}
              <div className="rounded-xl border bg-card divide-y">
                {o.items.map((it) => (
                  <div key={it.id} className="p-3 flex justify-between gap-3 text-sm">
                    <div><p className="font-medium">{it.quantity} x {it.itemName}{it.variantName ? ` · ${it.variantName}` : ""}</p>
                      {it.addons.map((a) => <p key={a.addonOptionId} className="text-xs text-muted-foreground">+ {a.groupName}: {a.optionName} {a.price ? `(${pkr(a.price)})` : ""}</p>)}
                      {it.specialInstructions && <p className="text-xs italic text-primary">"{it.specialInstructions}"</p>}
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">{it.kitchenStation}</p></div>
                    <span className="tabular-nums">{pkr(it.lineTotal)}</span>
                  </div>
                ))}
                <div className="p-3 text-sm space-y-1">
                  <div className="flex justify-between"><span>Subtotal</span><span>{pkr(o.subtotal)}</span></div>
                  {o.discountAmount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount {o.couponCode}</span><span>- {pkr(o.discountAmount)}</span></div>}
                  <div className="flex justify-between"><span>Tax</span><span>{pkr(o.taxAmount)}</span></div>
                  {o.serviceChargeAmount > 0 && <div className="flex justify-between"><span>Service</span><span>{pkr(o.serviceChargeAmount)}</span></div>}
                  {o.deliveryFee > 0 && <div className="flex justify-between"><span>Delivery</span><span>{pkr(o.deliveryFee)}</span></div>}
                  <div className="flex justify-between font-semibold text-base pt-1 border-t"><span>Total</span><span>{pkr(o.grandTotal)}</span></div>
                </div>
              </div>
              <div className="rounded-xl border bg-card p-4 space-y-3 no-print">
                <div className="flex justify-between"><p className="font-semibold text-sm">Payment · {METHOD_LABEL[o.paymentMethod]}</p>{o.transactionRef && <span className="font-mono text-xs">Ref {o.transactionRef}</span>}</div>
                {o.receiptUrl ? (
                  <a href={"/api/storage" + o.receiptUrl} target="_blank" rel="noreferrer" className="block group relative">
                    <img src={"/api/storage" + o.receiptUrl} alt="Receipt" className="max-h-72 w-full object-contain rounded-lg border bg-muted" data-testid="img-receipt" />
                    <span className="absolute top-2 right-2 rounded bg-card/90 px-2 py-1 text-xs flex items-center gap-1"><ExternalLink className="h-3 w-3" />Open</span>
                  </a>
                ) : <p className="text-xs text-muted-foreground">No receipt uploaded.</p>}
                <Textarea placeholder="Verification note" value={payNote} onChange={(e) => setPayNote(e.target.value)} rows={2} data-testid="input-pay-note" />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" className="bg-emerald-700 hover:bg-emerald-800" onClick={() => setPay("verified")} disabled={pay.isPending} data-testid="button-verify-pay"><Check className="h-4 w-4 mr-1" />Verify</Button>
                  <Button size="sm" variant="outline" onClick={() => setPay("pending_verification")} disabled={pay.isPending}>Mark pending</Button>
                  <Button size="sm" variant="outline" className="text-destructive" onClick={() => setPay("rejected")} disabled={pay.isPending} data-testid="button-reject-pay"><X className="h-4 w-4 mr-1" />Reject</Button>
                  <Button size="sm" variant="outline" onClick={() => setPay("refunded")} disabled={pay.isPending} data-testid="button-refund"><RotateCcw className="h-4 w-4 mr-1" />Refund</Button>
                </div>
              </div>
              <div className="rounded-xl border bg-card p-4 space-y-3 no-print">
                <p className="font-semibold text-sm">Internal</p>
                <Input placeholder="Assigned staff / rider" value={staff} onChange={(e) => setStaff(e.target.value)} data-testid="input-staff" />
                <Textarea placeholder="Internal notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} data-testid="input-internal-notes" />
                <Button size="sm" variant="outline" onClick={() => setStatus()} disabled={upd.isPending} data-testid="button-save-internal">Save notes</Button>
              </div>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

export default function AdminOrders() {
  const { scope } = useAdminScope();
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [orderType, setOrderType] = useState("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<number | null>(() => {
    const v = new URLSearchParams(window.location.search).get("id");
    return v ? Number(v) : null;
  });
  const params = { ...(scope ? { branchId: scope } : {}), ...(status ? { status } : {}), ...(paymentStatus ? { paymentStatus } : {}), ...(orderType ? { orderType } : {}), ...(search ? { search } : {}) };
  const { data, isLoading, isError, refetch } = useListOrders(params, { query: { queryKey: getListOrdersQueryKey(params), refetchInterval: 15000 } });

  return (
    <AdminLayout title="Orders" actions={<span className="text-xs text-muted-foreground flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />Live</span>}>
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Order #, name, phone" className="pl-8 h-9 w-56 bg-card" data-testid="input-order-search" /></div>
        <select className={sel} value={status} onChange={(e) => setStatus(e.target.value)} data-testid="filter-status"><option value="">All statuses</option>{["pending", "accepted", "preparing", "ready", "dispatched", "completed", "cancelled"].map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
        <select className={sel} value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} data-testid="filter-payment"><option value="">All payments</option>{["unpaid", "receipt_submitted", "pending_verification", "verified", "rejected", "refunded"].map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
        <select className={sel} value={orderType} onChange={(e) => setOrderType(e.target.value)} data-testid="filter-type"><option value="">All types</option>{["delivery", "pickup", "dine_in"].map((s) => <option key={s} value={s}>{TYPE_LABEL[s]}</option>)}</select>
      </div>
      <div className="rounded-xl border bg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-secondary/50 text-xs text-muted-foreground"><tr className="text-left"><th className="px-4 py-2.5 font-medium">Order</th><th className="font-medium">Customer</th><th className="font-medium">Branch</th><th className="font-medium">Type</th><th className="font-medium">Status</th><th className="font-medium">Payment</th><th className="font-medium text-right pr-4">Total</th></tr></thead>
          <tbody className="divide-y">
            {isLoading && Array.from({ length: 6 }).map((_, k) => <tr key={k}><td colSpan={7} className="p-2"><Skeleton className="h-8" /></td></tr>)}
            {isError && <tr><td colSpan={7} className="p-8 text-center">Failed to load. <Button size="sm" variant="outline" onClick={() => refetch()}>Retry</Button></td></tr>}
            {data?.length === 0 && <tr><td colSpan={7} className="p-12 text-center text-muted-foreground">No orders match these filters.</td></tr>}
            {data?.map((o) => (
              <tr key={o.id} onClick={() => setOpenId(o.id)} className="cursor-pointer hover:bg-secondary/40 transition-colors" data-testid={`row-order-${o.id}`}>
                <td className="px-4 py-2.5"><p className="font-mono text-xs font-semibold">{o.orderNumber}</p><p className="text-[11px] text-muted-foreground">{new Date(o.createdAt).toLocaleString([], { dateStyle: "short", timeStyle: "short" })} · {o.channel}</p></td>
                <td><p>{o.customerName}</p><p className="text-[11px] text-muted-foreground">{o.customerPhone}</p></td>
                <td className="text-xs">{o.branchName}</td>
                <td className="text-xs">{TYPE_LABEL[o.orderType]}</td>
                <td><Pill value={o.status} /></td>
                <td><Pill value={o.paymentStatus} /><p className="text-[10px] text-muted-foreground mt-0.5">{METHOD_LABEL[o.paymentMethod]}</p></td>
                <td className="text-right pr-4 tabular-nums font-medium">{pkr(o.grandTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {openId && <OrderDetail id={openId} onClose={() => setOpenId(null)} />}
    </AdminLayout>
  );
}
