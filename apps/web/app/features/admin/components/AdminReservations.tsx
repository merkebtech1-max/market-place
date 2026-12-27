"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { authenticatedApiRequest } from "@/lib/auth";
import type { PageResponse } from "../types";

const statuses = ["RESERVED", "COMPLETED", "CANCELLED", "DISPUTED", "REFUNDED"] as const;
type ReservationStatus = (typeof statuses)[number];

interface ReservationRow {
  id: string;
  status: ReservationStatus;
  createdAt: string;
  listing: { id: string; title: string };
  buyer: { id: string; displayName: string };
  seller: { id: string; displayName: string };
  payment: { status: string } | null;
}

interface ReservationDetail extends ReservationRow {
  expiresAt: string;
  completedAt: string | null;
  completionMethod: string | null;
  commissionCents: number | null;
  listing: ReservationRow["listing"] & { priceCents: number };
  payment: (NonNullable<ReservationRow["payment"]> & {
    provider: string;
    amountCents: number;
    providerFeeCents: number;
    paidAt: string | null;
  }) | null;
}

const currency = new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 2 });
const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

function label(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
}

function PaymentStatus({ payment }: { payment: ReservationRow["payment"] }) {
  return <span className={`rounded-pill px-2.5 py-1 text-xs font-medium ${payment?.status === "VERIFIED" ? "bg-success-soft text-green-800" : "bg-paper text-ink-muted"}`}>
    {payment ? label(payment.status) : "No payment recorded"}
  </span>;
}

function DetailDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [detail, setDetail] = useState<ReservationDetail>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    authenticatedApiRequest<{ data: ReservationDetail }>(`/admin/reservations/${encodeURIComponent(id)}`, { cache: "no-store", signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setDetail(data); })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load this reservation.");
      });
    return () => controller.abort();
  }, [id, retry]);

  return (
    <Dialog open title="Reservation details" className="sm:max-w-xl" onOpenChange={(open) => { if (!open) onClose(); }}>
      {error ? (
        <div className="space-y-3"><p role="alert" className="text-sm text-danger">{error}</p><Button variant="outline" onClick={() => { setError(""); setRetry((value) => value + 1); }}>Try again</Button></div>
      ) : !detail ? <Spinner /> : (
        <div className="space-y-5 text-sm">
          <div>
            <h3 className="break-words text-lg font-semibold">{detail.listing.title}</h3>
            <p className="text-ink-muted">{label(detail.status)} · {date.format(new Date(detail.createdAt))}</p>
            <p className="mt-1 break-all text-xs text-ink-muted">{detail.id}</p>
          </div>
          <dl className="grid grid-cols-2 gap-3 rounded-control bg-paper p-3">
            <div><dt className="text-ink-muted">Buyer</dt><dd className="break-words">{detail.buyer.displayName || "Unnamed buyer"}</dd></div>
            <div><dt className="text-ink-muted">Seller</dt><dd className="break-words">{detail.seller.displayName || "Unnamed seller"}</dd></div>
            <div><dt className="text-ink-muted">Current listing price</dt><dd>{currency.format(detail.listing.priceCents / 100)}</dd></div>
            <div><dt className="text-ink-muted">Expires</dt><dd>{date.format(new Date(detail.expiresAt))}</dd></div>
            {detail.completedAt && <div><dt className="text-ink-muted">Completed</dt><dd>{date.format(new Date(detail.completedAt))}{detail.completionMethod && ` · ${label(detail.completionMethod)}`}</dd></div>}
          </dl>
          <section className="space-y-3 rounded-control border border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Reservation fee payment</h3>
              <PaymentStatus payment={detail.payment} />
            </div>
            {detail.payment ? (
              <dl className="grid grid-cols-2 gap-3">
                <div><dt className="text-ink-muted">Reservation fee</dt><dd>{currency.format(detail.payment.amountCents / 100)}</dd></div>
                <div><dt className="text-ink-muted">Provider fee</dt><dd>{currency.format(detail.payment.providerFeeCents / 100)}</dd></div>
                <div><dt className="text-ink-muted">Provider</dt><dd>{detail.payment.provider === "MELAPAYS" ? "MelaPays" : label(detail.payment.provider)}</dd></div>
                {detail.payment.paidAt && <div><dt className="text-ink-muted">Paid at</dt><dd>{date.format(new Date(detail.payment.paidAt))}</dd></div>}
              </dl>
            ) : detail.commissionCents != null && <p>Recorded reservation fee {currency.format(detail.commissionCents / 100)}</p>}
          </section>
        </div>
      )}
    </Dialog>
  );
}

export function AdminReservations() {
  const [status, setStatus] = useState<ReservationStatus | "">("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<PageResponse<ReservationRow>>();
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page) });
    if (status) params.set("status", status);
    authenticatedApiRequest<PageResponse<ReservationRow>>(`/admin/reservations?${params}`, { cache: "no-store", signal: controller.signal })
      .then((next) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, next.pagination.totalPages);
        if (page > lastPage) setPage(lastPage);
        else setResult(next);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load reservations.");
      });
    return () => controller.abort();
  }, [status, page, revision]);

  function reload(nextPage: number) {
    setResult(undefined);
    setError("");
    setPage(nextPage);
    setRevision((value) => value + 1);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-card border border-border bg-surface p-4">
        <label className="text-sm font-medium">
          Reservation status
          <select value={status} onChange={(event) => { setStatus(event.target.value as typeof status); reload(1); }}
            className="mt-1 block h-10 rounded-control border border-border bg-surface px-3">
            <option value="">All statuses</option>
            {statuses.map((value) => <option key={value} value={value}>{label(value)}</option>)}
          </select>
        </label>
        <Button variant="outline" size="sm" onClick={() => reload(1)}>Refresh</Button>
      </div>
      {error ? <EmptyState title="Couldn’t load reservations" body={error} action={<Button onClick={() => reload(page)}>Try again</Button>} /> : !result ? (
        <div className="grid min-h-40 place-items-center"><Spinner /></div>
      ) : result.data.length === 0 ? <EmptyState title="No reservations found" /> : (
        <>
          <ul className="divide-y divide-border rounded-card border border-border bg-surface">
            {result.data.map((row) => (
              <li key={row.id}>
                <button type="button" onClick={() => setSelectedId(row.id)} aria-label={`View reservation for ${row.listing.title}`}
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left hover:bg-paper">
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-semibold">{row.listing.title}</span>
                    <span className="block break-words text-xs text-ink-muted">{row.buyer.displayName || "Unnamed buyer"} · {date.format(new Date(row.createdAt))}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">{label(row.status)} <PaymentStatus payment={row.payment} /></span>
                </button>
              </li>
            ))}
          </ul>
          <nav aria-label="Reservation pages" className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-muted">Page {page} of {result.pagination.totalPages} · {result.pagination.total} reservations</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => reload(page - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={page >= result.pagination.totalPages} onClick={() => reload(page + 1)}>Next</Button>
            </div>
          </nav>
        </>
      )}
      {selectedId && <DetailDialog key={selectedId} id={selectedId} onClose={() => setSelectedId(undefined)} />}
    </div>
  );
}
