import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListTables, getListTablesQueryKey, useCreateTable, useUpdateTable,
  useListReservations, getListReservationsQueryKey, useCreateReservation, useUpdateReservation,
  type RestaurantTableStatus, type ReservationUpdateStatus, type TableInputShape,
} from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Users } from "lucide-react";
import { AdminLayout, Panel } from "@/components/admin-layout";
import { Pill } from "@/components/pill";
import { useAdminScope } from "@/lib/store";
import { STATUS_TONE, label, errMsg } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const TSTAT: RestaurantTableStatus[] = ["available", "reserved", "occupied", "cleaning", "unavailable"];

export default function AdminReservations() {
  const { scope } = useAdminScope();
  const branchId = scope ?? 0;
  const qc = useQueryClient();
  const { toast } = useToast();
  const tp = { branchId };
  const { data: tables, isLoading: tl } = useListTables(tp, { query: { enabled: !!scope, queryKey: getListTablesQueryKey(tp) } });
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState("");
  const rp = { branchId, ...(date ? { date } : {}), ...(status ? { status } : {}) };
  const { data: res, isLoading: rl } = useListReservations(rp, { query: { enabled: !!scope, queryKey: getListReservationsQueryKey(rp), refetchInterval: 30000 } });
  const createT = useCreateTable(), updT = useUpdateTable(), createR = useCreateReservation(), updR = useUpdateReservation();
  const [newT, setNewT] = useState<{ name: string; section: string; capacity: number; shape: TableInputShape; waiterName: string } | null>(null);
  const [newR, setNewR] = useState<{ customerName: string; customerPhone: string; reservationDate: string; timeSlot: string; guestCount: number; specialRequest: string } | null>(null);

  const invT = () => qc.invalidateQueries({ queryKey: getListTablesQueryKey() });
  const invR = () => qc.invalidateQueries({ queryKey: getListReservationsQueryKey() });
  const err = (e: unknown) => toast({ title: "Failed", description: errMsg(e), variant: "destructive" });
  const setRes = (id: number, data: { status?: ReservationUpdateStatus; tableId?: number | null }) => updR.mutate({ id, data }, { onSuccess: () => { invR(); invT(); toast({ title: "Reservation updated" }); }, onError: err });

  const sections = Array.from(new Set((tables ?? []).map((t) => t.section)));

  return (
    <AdminLayout title="Floor & Bookings" requireBranch actions={<><Button size="sm" variant="outline" onClick={() => setNewT({ name: "", section: "Main hall", capacity: 4, shape: "square", waiterName: "" })} data-testid="button-new-table"><Plus className="h-4 w-4 mr-1" />Table</Button><Button size="sm" onClick={() => setNewR({ customerName: "", customerPhone: "", reservationDate: date, timeSlot: "19:30", guestCount: 2, specialRequest: "" })} data-testid="button-new-booking"><Plus className="h-4 w-4 mr-1" />Booking</Button></>}>
      <div className="grid 2xl:grid-cols-[1.2fr_1fr] gap-4">
        <Panel title="Floor plan" action={<div className="hidden sm:flex gap-2">{TSTAT.map((s) => <span key={s} className={cn("text-[10px] rounded-full border px-2", STATUS_TONE[s])}>{label(s)}</span>)}</div>}>
          <div className="p-4 space-y-5">
            {tl && <Skeleton className="h-48" />}
            {tables?.length === 0 && <p className="text-center text-muted-foreground py-10">No tables yet. Add one to start.</p>}
            {sections.map((sec) => (
              <div key={sec}>
                <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">{sec}</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {tables!.filter((t) => t.section === sec).map((t) => (
                    <div key={t.id} className={cn("border-2 p-3 transition-colors", t.shape === "round" ? "rounded-3xl" : "rounded-lg", STATUS_TONE[t.status])} data-testid={`table-${t.id}`}>
                      <div className="flex justify-between items-start"><p className="font-bold">{t.name}</p><span className="text-xs flex items-center gap-0.5"><Users className="h-3 w-3" />{t.capacity}</span></div>
                      {t.waiterName && <p className="text-[11px] opacity-75">{t.waiterName}</p>}
                      <select value={t.status} onChange={(e) => updT.mutate({ id: t.id, data: { status: e.target.value as RestaurantTableStatus } }, { onSuccess: invT, onError: err })} className="mt-2 w-full h-7 rounded border bg-card/80 text-xs px-1" data-testid={`select-table-status-${t.id}`}>
                        {TSTAT.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Reservations" action={<div className="flex gap-2"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-8 w-36 text-xs" data-testid="filter-res-date" /><select value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 rounded-md border bg-card px-2 text-xs"><option value="">All</option>{["pending", "confirmed", "seated", "completed", "cancelled", "no_show"].map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></div>}>
          <div className="divide-y">
            {rl && <Skeleton className="h-40 m-4" />}
            {res?.length === 0 && <p className="p-10 text-center text-muted-foreground">No bookings for this day.</p>}
            {res?.map((r) => (
              <div key={r.id} className="p-4 space-y-2" data-testid={`row-res-${r.id}`}>
                <div className="flex justify-between gap-2">
                  <div><p className="font-semibold">{r.timeSlot} · {r.customerName} <span className="font-normal text-muted-foreground">({r.guestCount})</span></p><p className="text-xs text-muted-foreground">{r.customerPhone} · <span className="font-mono">{r.reservationCode}</span>{r.seatingPreference ? ` · ${r.seatingPreference}` : ""}</p>{r.specialRequest && <p className="text-xs italic">{r.specialRequest}</p>}</div>
                  <Pill value={r.status} />
                </div>
                <div className="flex flex-wrap gap-1.5 items-center">
                  <select value={r.tableId ?? ""} onChange={(e) => setRes(r.id, { tableId: e.target.value ? Number(e.target.value) : null })} className="h-7 rounded border bg-card text-xs px-1" data-testid={`select-assign-table-${r.id}`}>
                    <option value="">Assign table</option>{tables?.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.capacity})</option>)}
                  </select>
                  {r.status === "pending" && <Button size="sm" className="h-7 text-xs" onClick={() => setRes(r.id, { status: "confirmed" })}>Confirm</Button>}
                  {["pending", "confirmed"].includes(r.status) && <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setRes(r.id, { status: "seated" })}>Seat</Button>}
                  {r.status === "seated" && <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setRes(r.id, { status: "completed" })}>Complete</Button>}
                  {["pending", "confirmed"].includes(r.status) && <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setRes(r.id, { status: "no_show" })}>No-show</Button>}
                  {!["cancelled", "completed"].includes(r.status) && <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" onClick={() => setRes(r.id, { status: "cancelled" })}>Cancel</Button>}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <Dialog open={!!newT} onOpenChange={(v) => !v && setNewT(null)}>
        <DialogContent className="bg-card"><DialogTitle>Add table</DialogTitle>{newT && <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3"><div><Label>Name</Label><Input value={newT.name} onChange={(e) => setNewT({ ...newT, name: e.target.value })} placeholder="T-12" data-testid="input-table-name" /></div><div><Label>Section</Label><Input value={newT.section} onChange={(e) => setNewT({ ...newT, section: e.target.value })} /></div>
            <div><Label>Capacity</Label><Input type="number" value={newT.capacity} onChange={(e) => setNewT({ ...newT, capacity: Number(e.target.value) })} /></div>
            <div><Label>Shape</Label><select value={newT.shape} onChange={(e) => setNewT({ ...newT, shape: e.target.value as TableInputShape })} className="h-10 w-full rounded-md border bg-card px-2 text-sm"><option value="round">Round</option><option value="square">Square</option><option value="rectangle">Rectangle</option></select></div>
            <div className="col-span-2"><Label>Waiter</Label><Input value={newT.waiterName} onChange={(e) => setNewT({ ...newT, waiterName: e.target.value })} /></div></div>
          <Button className="w-full" disabled={!newT.name || createT.isPending} onClick={() => createT.mutate({ data: { branchId, ...newT, waiterName: newT.waiterName || null } }, { onSuccess: () => { invT(); setNewT(null); toast({ title: "Table added" }); }, onError: err })} data-testid="button-save-table">Add table</Button>
        </div>}</DialogContent>
      </Dialog>
      <Dialog open={!!newR} onOpenChange={(v) => !v && setNewR(null)}>
        <DialogContent className="bg-card"><DialogTitle>Manual booking</DialogTitle>{newR && <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3"><div><Label>Name</Label><Input value={newR.customerName} onChange={(e) => setNewR({ ...newR, customerName: e.target.value })} data-testid="input-booking-name" /></div><div><Label>Phone</Label><Input value={newR.customerPhone} onChange={(e) => setNewR({ ...newR, customerPhone: e.target.value })} /></div>
            <div><Label>Date</Label><Input type="date" value={newR.reservationDate} onChange={(e) => setNewR({ ...newR, reservationDate: e.target.value })} /></div><div><Label>Time</Label><Input type="time" value={newR.timeSlot} onChange={(e) => setNewR({ ...newR, timeSlot: e.target.value })} /></div>
            <div><Label>Guests</Label><Input type="number" value={newR.guestCount} onChange={(e) => setNewR({ ...newR, guestCount: Number(e.target.value) })} /></div><div><Label>Request</Label><Input value={newR.specialRequest} onChange={(e) => setNewR({ ...newR, specialRequest: e.target.value })} /></div></div>
          <Button className="w-full" disabled={!newR.customerName || newR.customerPhone.length < 5 || createR.isPending} onClick={() => createR.mutate({ data: { branchId, ...newR, specialRequest: newR.specialRequest || null } }, { onSuccess: () => { invR(); setNewR(null); toast({ title: "Booking created" }); }, onError: err })} data-testid="button-save-booking">Create booking</Button>
        </div>}</DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
