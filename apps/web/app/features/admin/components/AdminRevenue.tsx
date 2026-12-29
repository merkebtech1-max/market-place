"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { authenticatedApiRequest } from "@/lib/auth";

type Preset = "day" | "week" | "month";
type DateRange = { from: string; to: string };
type Totals = {
  reservations: number;
  verifiedPayments: number;
  reservationFeeCents: number;
  providerFeeCents: number;
};
type Revenue = { totals: Totals; days: (Totals & { day: string })[] };

const presets = { day: "Today", week: "This week", month: "This month" } as const;
const money = new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB" });
const dateLabel = new Intl.DateTimeFormat("en-ET", { dateStyle: "medium", timeZone: "UTC" });
const inputClass = "mt-1 block rounded-control border border-border bg-surface px-3 py-2 text-sm";

function presetRange(preset: Preset): DateRange {
  const start = new Date(Date.now() + 3 * 60 * 60 * 1000);
  const to = start.toISOString().slice(0, 10);
  if (preset === "week") start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  if (preset === "month") start.setUTCDate(1);
  return { from: start.toISOString().slice(0, 10), to };
}

function formatDate(day: string) {
  return dateLabel.format(new Date(`${day}T00:00:00Z`));
}

export function AdminRevenue() {
  const [preset, setPreset] = useState<Preset | "custom">("day");
  const [custom, setCustom] = useState<DateRange>({ from: "", to: "" });
  const [applied, setApplied] = useState<DateRange>();
  const [data, setData] = useState<Revenue>();
  const [range, setRange] = useState<DateRange>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const requested = preset === "custom" ? applied : presetRange(preset);
    if (!requested) return;
    const controller = new AbortController();
    const params = new URLSearchParams(requested);
    authenticatedApiRequest<{ data: Revenue }>(`/admin/revenue?${params}`, { cache: "no-store", signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        setRange(requested);
        setData(response.data);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Couldn’t load revenue.");
      });
    return () => controller.abort();
  }, [preset, applied, revision]);

  function reload() {
    setError("");
    setData(undefined);
    setRevision((value) => value + 1);
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-card border border-border bg-surface p-4">
        <div role="group" aria-label="Reporting period" className="flex flex-wrap gap-2">
          {([...Object.keys(presets), "custom"] as (Preset | "custom")[]).map((option) => (
            <Button key={option} type="button" size="sm" aria-pressed={preset === option} variant={preset === option ? "secondary" : "outline"} onClick={() => {
              if (option === preset) return;
              if (option === "custom") {
                setCustom(range ?? presetRange("day"));
                setApplied(undefined);
              }
              setPreset(option);
              reload();
            }}>{option === "custom" ? "Custom dates" : presets[option]}</Button>
          ))}
        </div>
        {preset === "custom" && (
          <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
            event.preventDefault();
            setApplied(custom);
            reload();
          }}>
            <label className="text-sm font-medium">From
              <input className={inputClass} type="date" required value={custom.from} max={custom.to || undefined} onChange={(event) => setCustom({ ...custom, from: event.target.value })} />
            </label>
            <label className="text-sm font-medium">Through
              <input className={inputClass} type="date" required value={custom.to} min={custom.from || undefined} onChange={(event) => setCustom({ ...custom, to: event.target.value })} />
            </label>
            <Button type="submit" size="sm">Apply dates</Button>
          </form>
        )}
        <p className="text-xs text-ink-muted">Addis Ababa time · Weeks start Monday</p>
      </div>
      {error ? (
        <div className="space-y-2 rounded-card border border-border bg-surface p-4">
          <p role="alert" className="text-sm text-danger">{error}</p>
          <Button size="sm" variant="outline" onClick={reload}>Try again</Button>
        </div>
      ) : data && range ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{formatDate(range.from)}{range.from !== range.to && ` – ${formatDate(range.to)}`}</h2>
            <Button size="sm" variant="outline" onClick={reload}>Refresh</Button>
          </div>
          <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {[
              ["Reservations created", data.totals.reservations.toLocaleString()],
              ["Verified payments", data.totals.verifiedPayments.toLocaleString()],
              ["Gross reservation fees", money.format(data.totals.reservationFeeCents / 100)],
              ["Provider fees", money.format(data.totals.providerFeeCents / 100)],
            ].map(([title, value]) => (
              <div key={title} className="min-w-0 rounded-card border border-border bg-surface p-3 sm:p-4">
                <dt className="text-sm text-ink-muted">{title}</dt>
                <dd className="mt-2 break-words text-lg font-semibold tabular-nums sm:text-2xl">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-ink-muted">Reservations are counted by creation date. Fee totals use the payment date and include currently verified payments. Gross reservation fees exclude item prices and provider fees.</p>
          <div className="overflow-x-auto rounded-card border border-border bg-surface">
            <table className="w-full min-w-[620px] text-sm tabular-nums">
              <caption className="px-4 py-3 text-left font-semibold">Daily breakdown</caption>
              <thead className="bg-paper text-ink-muted">
                <tr>
                  <th scope="col" className="p-3 text-left">Date</th>
                  {["Reservations", "Verified payments", "Reservation fees", "Provider fees"].map((title) => <th key={title} scope="col" className="p-3 text-right">{title}</th>)}
                </tr>
              </thead>
              <tbody>
                {data.days.map((row) => (
                  <tr key={row.day} className="border-t border-border">
                    <th scope="row" className="p-3 text-left font-medium">{formatDate(row.day)}</th>
                    <td className="p-3 text-right">{row.reservations.toLocaleString()}</td>
                    <td className="p-3 text-right">{row.verifiedPayments.toLocaleString()}</td>
                    <td className="p-3 text-right">{money.format(row.reservationFeeCents / 100)}</td>
                    <td className="p-3 text-right">{money.format(row.providerFeeCents / 100)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (preset !== "custom" || applied) ? <div className="grid min-h-40 place-items-center" role="status" aria-label="Loading revenue"><Spinner /></div> : null}
    </div>
  );
}
