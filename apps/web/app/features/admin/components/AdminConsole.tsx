"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { InboxIcon, PackageIcon, ShieldIcon, TagIcon, UserIcon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { ApiError } from "@/lib/api";
import { storageImageUrl } from "@/lib/storage";
import { formatETB } from "@/lib/utils";
import { AdminReservations } from "./AdminReservations";
import { AdminRevenue } from "./AdminRevenue";
import { AdminAnnouncements } from "./AdminAnnouncements";
import {
  getAdminAuditLogs,
  getAdminListingDetail,
  getAdminListings,
  getAdminOverview,
  getAdminReportDetail,
  getAdminReports,
  getAdminUserDetail,
  getAdminUsers,
  getReservationFeeTiers,
  moderateAdminListing,
  moderateAdminUser,
  resolveAdminReport,
} from "../queries";
import type {
  AdminListing,
  AdminListingDetail,
  AdminOverview,
  AdminReport,
  AdminReportDetail,
  AdminUser,
  AdminUserDetail,
  AuditLogEntry,
  PageResponse,
  ReportAction,
  ReportStatus,
  ReportTargetType,
  ReservationFeeTier,
} from "../types";

export type AdminSection = "overview" | "moderation" | "users" | "audit" | "pricing" | "reservations" | "announcements" | "revenue";

function errorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 401) return "Sign in with a moderator or administrator account to continue.";
  if (error instanceof ApiError && error.status === 403) return "This account does not have moderator access.";
  return error instanceof Error ? error.message : "Unable to load the admin dashboard.";
}

function StatusBadge({ value }: { value: string }) {
  const status = value.toUpperCase();
  const color = ["ACTIVE", "RESOLVED"].includes(status)
    ? "bg-success-soft text-green-800"
    : ["PENDING", "PENDING_REVIEW", "REVIEWING", "SUSPENDED"].includes(status)
      ? "bg-warning-soft text-amber-900"
      : ["REMOVED", "DELETED"].includes(status)
        ? "bg-danger-soft text-red-800"
        : "bg-paper text-slate-700";
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${color}`}>
    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
    {value.replaceAll("_", " ").toLowerCase().replace(/^./, (letter) => letter.toUpperCase())}
  </span>;
}

function Loading() {
  return <div className="flex min-h-48 items-center justify-center"><Spinner /></div>;
}

function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <EmptyState
      title="Admin data unavailable"
      body={message}
      action={
        <div className="flex gap-2">
          <Button onClick={retry}>Try again</Button>
          {message.startsWith("Sign in") && <Link href="/sign-in?next=/admin" className="tap-target inline-flex items-center text-sm font-semibold text-primary">Sign in</Link>}
        </div>
      }
    />
  );
}

function auditActionLabel(action: string) {
  return action.replaceAll("_", " ").toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
}

function RecentActivity() {
  const [entries, setEntries] = useState<AuditLogEntry[]>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getAdminAuditLogs({}, 1, 5)
      .then((next) => { if (!cancelled) setEntries(next.data); })
      .catch((cause: unknown) => { if (!cancelled) setError(errorMessage(cause)); });
    return () => { cancelled = true; };
  }, [revision]);

  return (
    <section aria-labelledby="recent-activity" className="rounded-card border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <h2 id="recent-activity" className="text-lg font-semibold text-ink">Recent activity</h2>
        <ButtonLink href="/admin/audit-log" size="sm" variant="outline">Open audit log</ButtonLink>
      </div>
      {error ? (
        <div className="space-y-2 p-5">
          <p role="alert" className="text-sm text-ink-muted">{error}</p>
          <Button size="sm" variant="outline" onClick={() => { setError(""); setRevision((value) => value + 1); }}>Try again</Button>
        </div>
      ) : !entries ? <Loading /> : entries.length === 0 ? (
        <p className="p-5 text-sm text-ink-muted">No moderation activity recorded yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {entries.map((entry) => (
            <li key={entry.id} className="flex flex-wrap justify-between gap-2 px-5 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{auditActionLabel(entry.action)}</p>
                <p className="break-words text-sm text-ink-muted">{entry.actor ? entry.actor.displayName || entry.actor.id : "System"}</p>
              </div>
              <time className="text-xs text-ink-muted" dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function OverviewPanel() {
  const [data, setData] = useState<AdminOverview>();
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try { const next = await getAdminOverview(); setError(""); setData(next); } catch (cause) { setError(errorMessage(cause)); }
  }, []);
  useEffect(() => {
    let cancelled = false;
    getAdminOverview()
      .then((next) => { if (!cancelled) { setError(""); setData(next); } })
      .catch((cause: unknown) => { if (!cancelled) setError(errorMessage(cause)); });
    return () => { cancelled = true; };
  }, []);
  if (error) return <LoadError message={error} retry={load} />;
  if (!data) return <Loading />;

  const cards = [
    ["Users", data.users.total, `${data.users.active} active · ${data.users.suspended} suspended`, UserIcon],
    ["Listings", data.listings.total, `${data.listings.active} active · ${data.listings.removed} removed`, PackageIcon],
    ["Reports", data.reports.total, `${data.reports.pending} awaiting review`, InboxIcon],
    ["Reservations", data.reservations.total, `${data.reservations.completed} completed · ${data.reservations.disputed} disputed`, TagIcon],
  ] as const;
  return (
    <div className="space-y-6">
      <section aria-labelledby="pending-reports" className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-primary/15 bg-primary/5 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface text-primary">
            <ShieldIcon className="size-5" />
          </span>
          <div>
            <h2 id="pending-reports" className="font-semibold text-ink">Pending reports</h2>
            <p className="mt-0.5 text-sm text-slate-600">
              {data.reports.pending === 0 ? "No reports awaiting review." : `${data.reports.pending} ${data.reports.pending === 1 ? "report" : "reports"} awaiting review.`}
            </p>
          </div>
        </div>
        <ButtonLink href="/admin/moderation">Open report queue</ButtonLink>
      </section>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {cards.map(([title, value, detail, Icon]) => (
          <article key={title} className="min-w-0 rounded-card border border-border bg-surface p-3 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-4" />
              </span>
              <h2 className="text-sm font-medium text-ink-muted">{title}</h2>
            </div>
            <p className="mt-3 break-all text-2xl font-semibold tracking-tight text-ink tabular-nums sm:text-3xl">{value.toLocaleString()}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">{detail}</p>
            {title === "Reservations" && <Link href="/admin/reservations" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">View reservations</Link>}
          </article>
        ))}
      </div>
      <RecentActivity />
    </div>
  );
}

const reportActions: Record<AdminReport["targetType"], ReportAction[]> = {
  LISTING: ["REMOVE_LISTING", "DISMISS"],
  USER: ["SUSPEND_USER", "DELETE_USER", "DISMISS"],
  MESSAGE: ["REMOVE_MESSAGE", "DISMISS"],
};

const reportActionLabels: Record<ReportAction, string> = {
  REMOVE_LISTING: "Remove listing",
  SUSPEND_USER: "Suspend user",
  DELETE_USER: "Delete user",
  REMOVE_MESSAGE: "Remove message",
  DISMISS: "Dismiss report",
};

function ReportContext({ target }: { target: AdminReportDetail["target"] }) {
  if (!target) return <p className="text-ink-muted">The reported item is no longer available.</p>;
  if ("listing" in target) {
    return <div className="space-y-2">
      <p className="font-semibold">{target.listing.title}</p>
      <p className="text-ink-muted">{formatETB(target.listing.priceCents, "en")} · {target.listing.condition.replaceAll("_", " ")} · {target.listing.status.replaceAll("_", " ")}</p>
      <p>Seller: {target.seller?.displayName || "Unavailable"}</p>
      <p className="whitespace-pre-wrap break-words">{target.listing.description}</p>
      <p className="text-ink-muted">{target.reportSummary.total} reports · {target.reportSummary.pending} pending</p>
    </div>;
  }
  if ("user" in target) {
    return <div className="space-y-2">
      <p className="font-semibold">{target.user.displayName || "Unnamed user"}</p>
      <p className="text-ink-muted">{target.user.role} · {target.user.status}</p>
      {target.user.bio && <p className="whitespace-pre-wrap break-words">{target.user.bio}</p>}
      <p>{target.activity.totalListings} listings · {target.reportSummary.total} reports · {target.reportSummary.pending} pending</p>
    </div>;
  }
  return <div className="space-y-2">
    <h3 className="font-semibold">{target.thread?.listingTitle || "Conversation"}</h3>
    <ol className="space-y-2">
      {target.conversation.map((message) => (
        <li key={message.id} className={message.id === target.message.id ? "rounded-control bg-primary-soft p-3" : "rounded-control bg-surface p-3"}>
          <p className="font-medium">{message.sender.displayName}{message.id === target.message.id && " · Reported message"}</p>
          <time className="text-xs text-ink-muted" dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time>
          <p className="whitespace-pre-wrap break-words">{message.body}</p>
        </li>
      ))}
    </ol>
  </div>;
}

function ReportReview({ reportId, close, onResolved }: { reportId: string; close: () => void; onResolved: () => void }) {
  const [report, setReport] = useState<AdminReportDetail>();
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [action, setAction] = useState<ReportAction>();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getAdminReportDetail(reportId)
      .then((detail) => { if (!cancelled) setReport(detail); })
      .catch((cause: unknown) => { if (!cancelled) setLoadError(errorMessage(cause)); });
    return () => { cancelled = true; };
  }, [reportId, retry]);

  async function confirm() {
    if (busy || report?.status !== "PENDING" || !action || !reason.trim()) return;
    setBusy(true);
    setError("");
    try {
      await resolveAdminReport(reportId, action, reason.trim());
      onResolved();
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) close(); }} title="Review report" className="sm:max-w-2xl">
      {loadError ? <LoadError message={loadError} retry={() => { setLoadError(""); setRetry(retry + 1); }} /> : !report ? <Loading /> : (
        <div className="space-y-5 text-sm text-ink">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold">{report.targetType.toLowerCase()} report · {report.reason.replaceAll("_", " ")}</h3>
              <p className="text-ink-muted">Reported by {report.reporter.displayName} · {new Date(report.createdAt).toLocaleString()}</p>
            </div>
            <StatusBadge value={report.status} />
          </div>
          {report.note && <p className="whitespace-pre-wrap break-words">{report.note}</p>}
          <section className="rounded-control border border-border bg-paper p-4"><ReportContext target={report.target} /></section>
          {report.resolution && <p className="whitespace-pre-wrap break-words"><strong>Resolution:</strong> {report.resolution}</p>}
          {report.status === "PENDING" && (action ? (
            <div className="space-y-3 border-t border-border pt-4">
              <h3 className="font-semibold">Confirm: {reportActionLabels[action]}</h3>
              <label className="block font-medium">
                Moderation reason
                <textarea className="mt-1 block w-full rounded-control border border-border bg-surface p-2" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} rows={3} disabled={busy} />
              </label>
              {error && <p role="alert" className="text-danger">{error}</p>}
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" disabled={busy} onClick={() => { setAction(undefined); setError(""); }}>Back</Button>
                <Button type="button" variant={action === "DISMISS" ? "primary" : "danger"} loading={busy} disabled={!reason.trim()} onClick={confirm}>Confirm {reportActionLabels[action].toLowerCase()}</Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {reportActions[report.targetType].filter((value) => report.target || value === "DISMISS").map((value) => (
                <Button key={value} type="button" variant="outline" size="sm" onClick={() => setAction(value)}>{reportActionLabels[value]}</Button>
              ))}
            </div>
          ))}
        </div>
      )}
    </Dialog>
  );
}

function ReportsPanel() {
  const [status, setStatus] = useState<ReportStatus>("PENDING");
  const [targetType, setTargetType] = useState<ReportTargetType | "">("");
  const [revision, setRevision] = useState(0);
  const [reports, setReports] = useState<AdminReport[]>();
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<string>();
  function load() {
    setReports(undefined);
    setError("");
    setRevision((value) => value + 1);
  }
  useEffect(() => {
    let cancelled = false;
    getAdminReports(status, targetType || undefined)
      .then((next) => { if (!cancelled) { setError(""); setReports(next); } })
      .catch((cause: unknown) => { if (!cancelled) setError(errorMessage(cause)); });
    return () => { cancelled = true; };
  }, [status, targetType, revision]);

  if (error && !reports) return <LoadError message={error} retry={load} />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm font-medium text-ink">Status
          <select value={status} onChange={(event) => { setStatus(event.target.value as ReportStatus); load(); }} className="ml-2 h-10 rounded-control border border-border bg-surface px-3">
            {(["PENDING", "REVIEWING", "RESOLVED", "DISMISSED"] as const).map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-ink">Report type
          <select value={targetType} onChange={(event) => { setTargetType(event.target.value as typeof targetType); load(); }} className="ml-2 h-10 rounded-control border border-border bg-surface px-3">
            <option value="">All types</option>
            <option value="USER">Users</option>
            <option value="MESSAGE">Messages</option>
            <option value="LISTING">Listings</option>
          </select>
        </label>
        <Button variant="outline" size="sm" onClick={load}>Refresh</Button>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {!reports ? <Loading /> : reports.length === 0 ? <EmptyState title="No reports in this queue" /> : (
        <div className="space-y-3">
          {reports.map((report) => (
            <article key={report.id} className="rounded-card border border-border bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">{report.targetType} report · {report.reason}</p>
                  <p className="text-sm text-ink-muted">Reported by {report.reporter.displayName} · {new Date(report.createdAt).toLocaleString()}</p>
                </div>
                <StatusBadge value={report.status} />
              </div>
              {report.note && <p className="mt-3 rounded-control bg-paper p-3 text-sm text-ink">{report.note}</p>}
              <Button className="mt-3" size="sm" variant="outline" onClick={() => setSelectedId(report.id)}>Review report</Button>
            </article>
          ))}
        </div>
      )}
      {selectedId && <ReportReview key={selectedId} reportId={selectedId} close={() => setSelectedId(undefined)} onResolved={() => { setSelectedId(undefined); void load(); }} />}
    </div>
  );
}

const userActions = {
  suspend: { label: "Suspend account", status: "SUSPENDED", description: "This account will be suspended until a moderator lifts the suspension." },
  unsuspend: { label: "Lift suspension", status: "ACTIVE", description: "This account will become active again." },
  delete: { label: "Delete account", status: "DELETED", description: "This marks the account as deleted. A moderator can restore it later." },
  restore: { label: "Restore account", status: "ACTIVE", description: "This account will become active again." },
} as const;

type UserAction = keyof typeof userActions;

function UserDetails({ userId, close }: { userId: string; close: () => void }) {
  const [user, setUser] = useState<AdminUserDetail>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getAdminUserDetail(userId, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setUser(data); })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(errorMessage(cause)); });
    return () => controller.abort();
  }, [userId, revision]);

  return (
    <Dialog open title="User details" className="sm:max-w-xl" onOpenChange={(open) => { if (!open) close(); }}>
      {error ? <LoadError message={error} retry={() => { setError(""); setRevision((value) => value + 1); }} /> : !user ? <Loading /> : (
        <div className="space-y-5 text-sm text-ink">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="break-words text-lg font-semibold">{user.displayName || "Unnamed user"}</h3>
              <p className="break-all text-xs text-ink-muted">{user.id}</p>
            </div>
            <StatusBadge value={user.status} />
          </div>
          <dl className="grid grid-cols-2 gap-3 rounded-control bg-paper p-3">
            <div><dt className="text-ink-muted">Role</dt><dd>{user.role}</dd></div>
            <div><dt className="text-ink-muted">Joined</dt><dd>{new Date(user.createdAt).toLocaleDateString()}</dd></div>
            <div><dt className="text-ink-muted">Rating</dt><dd>{user.ratingCount > 0 ? `${user.ratingAvg} / 5 · ${user.ratingCount} ratings` : "No ratings yet"}</dd></div>
          </dl>
          {user.bio && <section><h3 className="font-semibold">Bio</h3><p className="mt-1 whitespace-pre-wrap break-words text-ink-muted">{user.bio}</p></section>}
          <section>
            <h3 className="font-semibold">Listing activity</h3>
            <p className="mt-1 text-ink-muted">{user.activity.totalListings} total · {user.activity.activeListings} active · {user.activity.soldListings} sold · {user.activity.removedListings} removed</p>
          </section>
          <section>
            <h3 className="font-semibold">Reports against this account</h3>
            <p className="mt-1 text-ink-muted">{user.reportSummary.total} total · {user.reportSummary.pending} pending · {user.reportSummary.resolved} resolved · {user.reportSummary.dismissed} dismissed</p>
          </section>
        </div>
      )}
    </Dialog>
  );
}

function UsersPanel() {
  const [result, setResult] = useState<PageResponse<AdminUser>>();
  const [draftSearch, setDraftSearch] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<AdminUser["status"] | "ALL">("ALL");
  const [role, setRole] = useState<AdminUser["role"] | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [viewedUserId, setViewedUserId] = useState<string>();
  const [confirmation, setConfirmation] = useState<{ user: AdminUser; action: UserAction }>();
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getAdminUsers(search, status, role, page)
      .then((next) => {
        if (cancelled) return;
        const lastPage = Math.max(1, next.pagination.totalPages);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setResult(next);
      })
      .catch((cause: unknown) => { if (!cancelled) setError(errorMessage(cause)); });
    return () => { cancelled = true; };
  }, [search, status, role, page, revision]);

  function reload(nextPage: number) {
    setPage(nextPage);
    setResult(undefined);
    setError("");
    setRevision((value) => value + 1);
  }

  function chooseAction(user: AdminUser, action: UserAction) {
    setActionError("");
    setConfirmation({ user, action });
  }

  async function confirm() {
    if (!confirmation || busy) return;
    const { user, action } = confirmation;
    setBusy(true);
    setActionError("");
    try {
      await moderateAdminUser(user.id, action);
      setConfirmation(undefined);
      setNotice(`${user.displayName || user.id} is now ${userActions[action].status.toLowerCase()}.`);
      reload(page);
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  const pagination = result?.pagination;
  const selectedAction = confirmation && userActions[confirmation.action];
  return (
    <div className="space-y-4">
      <form className="flex flex-wrap items-end gap-3 rounded-card border border-border bg-surface p-4" onSubmit={(event) => {
        event.preventDefault();
        setSearch(draftSearch.trim());
        reload(1);
      }}>
        <label className="min-w-48 flex-1 text-sm font-medium text-ink">
          Display name
          <input value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} maxLength={100} placeholder="Search users" className="mt-1 block h-10 w-full rounded-control border border-border bg-surface px-3 text-sm" />
        </label>
        <Button type="submit" variant="outline">Search</Button>
        <label className="text-sm font-medium text-ink">
          Status
          <select value={status} onChange={(event) => { setStatus(event.target.value as typeof status); reload(1); }} className="mt-1 block h-10 rounded-control border border-border bg-surface px-3 text-sm">
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="DELETED">Deleted</option>
          </select>
        </label>
        <label className="text-sm font-medium text-ink">
          Role
          <select value={role} onChange={(event) => { setRole(event.target.value as typeof role); reload(1); }} className="mt-1 block h-10 rounded-control border border-border bg-surface px-3 text-sm">
            <option value="ALL">All roles</option>
            <option value="USER">User</option>
            <option value="MODERATOR">Moderator</option>
            <option value="ADMIN">Admin</option>
          </select>
        </label>
      </form>
      {notice && <p role="status" className="rounded-control bg-primary-soft p-3 text-sm text-ink">{notice}</p>}
      {error ? <LoadError message={error} retry={() => reload(page)} /> : !result ? <Loading /> : result.data.length === 0 ? <EmptyState title="No users found" /> : (
        <div className="overflow-x-auto rounded-card border border-border bg-surface">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-paper text-ink-muted"><tr><th className="p-3">User</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3">Listings</th><th className="p-3">Actions</th></tr></thead>
            <tbody>{result.data.map((user) => (
              <tr key={user.id} className="border-t border-border">
                <td className="p-3">
                  <p className="font-medium text-ink">{user.displayName || "Unnamed user"}</p>
                  <p className="text-xs text-ink-muted">{user.id}</p>
                  <Button type="button" variant="link" size="sm" className="mt-1" aria-label={`View user ${user.displayName || user.id}`} onClick={() => setViewedUserId(user.id)}>View user</Button>
                </td>
                <td className="p-3">{user.role}</td><td className="p-3"><StatusBadge value={user.status} /></td><td className="p-3">{user.activity.totalListings}</td>
                <td className="p-3"><div className="flex gap-2">
                  {user.role === "USER" && user.status === "ACTIVE" && <Button size="sm" variant="outline" onClick={() => chooseAction(user, "suspend")}>Suspend</Button>}
                  {user.role === "USER" && user.status === "SUSPENDED" && <Button size="sm" variant="outline" onClick={() => chooseAction(user, "unsuspend")}>Lift suspension</Button>}
                  {user.role === "USER" && user.status === "DELETED" && <Button size="sm" variant="outline" onClick={() => chooseAction(user, "restore")}>Restore</Button>}
                  {user.role === "USER" && user.status !== "DELETED" && <Button size="sm" variant="outline" onClick={() => chooseAction(user, "delete")}>Delete</Button>}
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {pagination && pagination.total > 0 && (
        <nav aria-label="User pages" className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-muted">Page {pagination.page} of {pagination.totalPages} · {pagination.total} users</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => reload(page - 1)}>Previous</Button>
            <Button size="sm" variant="outline" disabled={page >= pagination.totalPages} onClick={() => reload(page + 1)}>Next</Button>
          </div>
        </nav>
      )}
      {confirmation && selectedAction && (
        <Dialog open title={selectedAction.label}
          onOpenChange={(open) => { if (!open && !busy) setConfirmation(undefined); }}
          footer={<>
            <Button variant="outline" disabled={busy} onClick={() => setConfirmation(undefined)}>Cancel</Button>
            <Button variant={confirmation.action === "delete" || confirmation.action === "suspend" ? "danger" : "primary"} loading={busy} onClick={confirm}>
              {selectedAction.label}
            </Button>
          </>}
        >
          <p className="font-medium text-ink">{confirmation.user.displayName || "Unnamed user"}</p>
          <p className="break-all text-xs text-ink-muted">{confirmation.user.id}</p>
          <p className="mt-3 text-sm text-ink">{selectedAction.description}</p>
          {actionError && <p role="alert" className="mt-3 text-sm text-danger">{actionError}</p>}
        </Dialog>
      )}
      {viewedUserId && <UserDetails key={viewedUserId} userId={viewedUserId} close={() => setViewedUserId(undefined)} />}
    </div>
  );
}

function ListingReview({ listingId, close, onUpdated }: { listingId: string; close: () => void; onUpdated: (notice: string) => void }) {
  const [listing, setListing] = useState<AdminListingDetail>();
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    getAdminListingDetail(listingId)
      .then((next) => { if (!cancelled) setListing(next); })
      .catch((cause: unknown) => { if (!cancelled) setLoadError(errorMessage(cause)); });
    return () => { cancelled = true; };
  }, [listingId, revision]);

  const action = listing?.status === "REMOVED" ? "restore" : "remove";
  const actionLabel = action === "restore" ? "Restore listing" : "Remove listing";

  async function confirm() {
    if (!listing || listing.status === "SOLD" || !confirming || busy) return;
    setBusy(true);
    setActionError("");
    try {
      await moderateAdminListing(listing.id, action);
      onUpdated(`${listing.title} was ${action === "restore" ? "restored" : "removed"}.`);
    } catch (cause) {
      setActionError(errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <Dialog open title={confirming ? `${actionLabel}?` : "Review listing"} className="sm:max-w-2xl"
      onOpenChange={(open) => { if (!open && !busy) close(); }}
      footer={listing && listing.status !== "SOLD" && (
        confirming ? <>
          <Button variant="outline" disabled={busy} onClick={() => { setConfirming(false); setActionError(""); }}>Back to listing</Button>
          <Button variant={action === "remove" ? "danger" : "primary"} loading={busy} onClick={confirm}>{actionLabel}</Button>
        </> : <Button variant="outline" onClick={() => setConfirming(true)}>{actionLabel}</Button>
      )}
    >
      {loadError ? <LoadError message={loadError} retry={() => { setLoadError(""); setRevision((value) => value + 1); }} /> : !listing ? <Loading /> : (
        <div className="space-y-4 text-sm text-ink">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="break-words text-lg font-semibold">{listing.title}</h3>
              <p className="text-ink-muted">{formatETB(listing.priceCents, "en")} · {listing.condition.replaceAll("_", " ")}</p>
            </div>
            <StatusBadge value={listing.status} />
          </div>
          <p>Seller <strong>{listing.seller.displayName || "Unnamed seller"}</strong> · {listing.seller.status.toLowerCase()}</p>
          {confirming ? (
            <p>{action === "restore" ? "This will make the listing active again." : "This will mark the listing as removed and hide it from buyers."}</p>
          ) : <>
            <p className="text-ink-muted">{[listing.category?.nameEn, listing.subcity?.nameEn, listing.city?.nameEn].filter(Boolean).join(" · ")}</p>
            <p className="whitespace-pre-wrap break-words">{listing.description}</p>
            <p className="text-ink-muted">{listing.reportSummary.total} reports · {listing.reportSummary.pending} pending</p>
            {listing.images.length === 0 ? <p className="text-ink-muted">No photos attached.</p> : (
              <ul aria-label="Listing photos" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {listing.images.map((photo, index) => (
                  <li key={photo.position} className="relative grid aspect-square place-items-center overflow-hidden rounded-control bg-paper">
                    {failedPhotos.includes(photo.storageKey) ? <span className="text-ink-muted">Photo unavailable</span> : (
                      <Image unoptimized fill sizes="(max-width: 640px) 50vw, 220px" className="object-contain"
                        src={storageImageUrl(photo.storageKey)} alt={`${listing.title} · photo ${index + 1}`}
                        onError={() => setFailedPhotos((current) => [...current, photo.storageKey])} />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>}
          {actionError && <p role="alert" className="text-danger">{actionError}</p>}
        </div>
      )}
    </Dialog>
  );
}

function ListingsPanel() {
  const [result, setResult] = useState<PageResponse<AdminListing>>();
  const [draftSearch, setDraftSearch] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<AdminListing["status"] | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedId, setSelectedId] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    getAdminListings(search, status, page)
      .then((next) => {
        if (cancelled) return;
        const lastPage = Math.max(1, next.pagination.totalPages);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setResult(next);
      })
      .catch((cause: unknown) => { if (!cancelled) setError(errorMessage(cause)); });
    return () => { cancelled = true; };
  }, [search, status, page, revision]);

  function reload(nextPage: number) {
    setPage(nextPage);
    setResult(undefined);
    setError("");
    setRevision((value) => value + 1);
  }

  const pagination = result?.pagination;
  return (
    <div className="space-y-4">
      <form className="flex flex-wrap items-end gap-3 rounded-card border border-border bg-surface p-4" onSubmit={(event) => {
        event.preventDefault();
        setSearch(draftSearch.trim());
        reload(1);
      }}>
        <label className="min-w-48 flex-1 text-sm font-medium text-ink">
          Listing title
          <input value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} maxLength={100} placeholder="Search listings" className="mt-1 block h-10 w-full rounded-control border border-border bg-surface px-3" />
        </label>
        <Button type="submit" variant="outline">Search</Button>
        <label className="text-sm font-medium text-ink">
          Status
          <select value={status} onChange={(event) => { setStatus(event.target.value as typeof status); reload(1); }} className="mt-1 block h-10 rounded-control border border-border bg-surface px-3">
            <option value="ALL">All statuses</option>
            {["DRAFT", "PENDING_REVIEW", "ACTIVE", "RESERVED", "SOLD", "EXPIRED", "REMOVED"].map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
          </select>
        </label>
      </form>
      {notice && <p role="status" className="rounded-control bg-primary-soft p-3 text-sm text-ink">{notice}</p>}
      {error ? <LoadError message={error} retry={() => reload(page)} /> : !result ? <Loading /> : result.data.length === 0 ? <EmptyState title="No listings found" /> : (
        <div className="grid gap-3 lg:grid-cols-2">
          {result.data.map((listing) => <article key={listing.id} className="rounded-card border border-border bg-surface p-4">
            <div className="flex items-start justify-between gap-2"><div><p className="font-semibold text-ink">{listing.title}</p><p className="text-sm text-ink-muted">{listing.seller.displayName || "Unnamed seller"} · {formatETB(listing.priceCents, "en")}</p></div><StatusBadge value={listing.status} /></div>
            <p className="mt-2 text-xs text-ink-muted">{listing.category?.nameEn || "Uncategorized"} · {listing.city?.nameEn || "Unknown location"}</p>
            <Button className="mt-3" size="sm" variant="outline" onClick={() => setSelectedId(listing.id)}>Review listing</Button>
          </article>)}
        </div>
      )}
      {pagination && pagination.total > 0 && (
        <nav aria-label="Listing pages" className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-muted">Page {pagination.page} of {pagination.totalPages} · {pagination.total} listings</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => reload(page - 1)}>Previous</Button>
            <Button size="sm" variant="outline" disabled={page >= pagination.totalPages} onClick={() => reload(page + 1)}>Next</Button>
          </div>
        </nav>
      )}
      {selectedId && <ListingReview key={selectedId} listingId={selectedId} close={() => setSelectedId(undefined)} onUpdated={(message) => {
        setSelectedId(undefined);
        setNotice(message);
        reload(page);
      }} />}
    </div>
  );
}

function ModerationPanel() {
  const [view, setView] = useState<"Reports" | "Listings">("Reports");
  return (
    <div className="space-y-5">
      <div role="group" aria-label="Moderation view" className="flex w-fit gap-1 rounded-control border border-border bg-surface p-1">
        {(["Reports", "Listings"] as const).map((item) => (
          <Button key={item} size="sm" aria-pressed={view === item} variant={view === item ? "secondary" : "ghost"} onClick={() => setView(item)}>
            {item}
          </Button>
        ))}
      </div>
      {view === "Reports" ? <ReportsPanel /> : <ListingsPanel />}
    </div>
  );
}

function AuditPanel() {
  const [result, setResult] = useState<PageResponse<AuditLogEntry>>();
  const [draft, setDraft] = useState({ action: "", actorId: "", from: "", to: "" });
  const [filters, setFilters] = useState<Parameters<typeof getAdminAuditLogs>[0]>({});
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [dateError, setDateError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getAdminAuditLogs(filters, page)
      .then((next) => {
        if (cancelled) return;
        const lastPage = Math.max(1, next.pagination.totalPages);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setResult(next);
      })
      .catch((cause: unknown) => { if (!cancelled) setError(errorMessage(cause)); });
    return () => { cancelled = true; };
  }, [filters, page, revision]);

  function reload(nextPage: number) {
    setPage(nextPage);
    setResult(undefined);
    setError("");
    setRevision((value) => value + 1);
  }

  function applyFilters(next: typeof draft) {
    if (next.from && next.to && next.from > next.to) {
      setDateError("The end date must be on or after the start date.");
      return;
    }
    setDateError("");
    setFilters({
      action: next.action.trim().toUpperCase().replaceAll(/\s+/g, "_"),
      actorId: next.actorId.trim(),
      from: next.from ? new Date(`${next.from}T00:00:00.000`).toISOString() : undefined,
      to: next.to ? new Date(`${next.to}T23:59:59.999`).toISOString() : undefined,
    });
    reload(1);
  }

  const inputClass = "mt-1 block h-10 w-full rounded-control border border-border bg-surface px-3 text-sm";
  const pagination = result?.pagination;
  return (
    <div className="space-y-4">
      <form className="rounded-card border border-border bg-surface p-4" onSubmit={(event) => {
        event.preventDefault();
        applyFilters(draft);
      }}>
        <div className="grid gap-3 text-sm font-medium text-ink sm:grid-cols-2 lg:grid-cols-4">
          <label>Action
            <input className={inputClass} value={draft.action} maxLength={100} placeholder="e.g. Listing removed"
              onChange={(event) => setDraft({ ...draft, action: event.target.value })} />
          </label>
          <label>Moderator or admin ID
            <input className={inputClass} value={draft.actorId} placeholder="Paste a user ID"
              onChange={(event) => setDraft({ ...draft, actorId: event.target.value })} />
          </label>
          <label>From date
            <input className={inputClass} type="date" value={draft.from} max={draft.to || "9999-12-31"}
              onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
          </label>
          <label>Through date
            <input className={inputClass} type="date" value={draft.to} min={draft.from || undefined} max="9999-12-31"
              onChange={(event) => setDraft({ ...draft, to: event.target.value })} />
          </label>
        </div>
        {dateError && <p role="alert" className="mt-2 text-sm text-danger">{dateError}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="submit" size="sm">Apply filters</Button>
          <Button type="button" size="sm" variant="outline" onClick={() => {
            const cleared = { action: "", actorId: "", from: "", to: "" };
            setDraft(cleared);
            applyFilters(cleared);
          }}>Clear filters</Button>
        </div>
      </form>
      {error ? <LoadError message={error} retry={() => reload(page)} /> : !result ? <Loading /> : result.data.length === 0 ? <EmptyState title="No audit entries found" /> : (
        <div className="space-y-2">
          {result.data.map((log) => (
            <article key={log.id} className="rounded-control border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-ink">{auditActionLabel(log.action)}</h2>
                <time dateTime={log.createdAt} className="text-xs text-ink-muted">{new Date(log.createdAt).toLocaleString()}</time>
              </div>
              <p className="mt-1 break-all text-sm text-ink-muted">Target {log.target}</p>
              <p className="mt-2 text-sm text-ink-muted">
                By {log.actor ? (
                  <Button type="button" variant="link" className="whitespace-normal break-all text-left" onClick={() => {
                    const actorId = log.actor?.id;
                    if (!actorId) return;
                    const next = { ...draft, actorId };
                    setDraft(next);
                    applyFilters(next);
                  }}>{log.actor.displayName || log.actor.id}</Button>
                ) : "System"}
              </p>
              {log.diff != null && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer text-primary">View recorded changes</summary>
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-control bg-paper p-3 text-xs text-ink">{JSON.stringify(log.diff, null, 2)}</pre>
                </details>
              )}
            </article>
          ))}
        </div>
      )}
      {pagination && pagination.total > 0 && (
        <nav aria-label="Audit log pages" className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-muted">Page {pagination.page} of {pagination.totalPages} · {pagination.total} entries</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => reload(page - 1)}>Previous</Button>
            <Button size="sm" variant="outline" disabled={page >= pagination.totalPages} onClick={() => reload(page + 1)}>Next</Button>
          </div>
        </nav>
      )}
    </div>
  );
}

const tierAmount = new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", minimumFractionDigits: 0 });

function PricingPanel() {
  const [tiers, setTiers] = useState<ReservationFeeTier[]>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getReservationFeeTiers()
      .then((next) => { if (!cancelled) setTiers(next); })
      .catch((cause: unknown) => { if (!cancelled) setError(errorMessage(cause)); });
    return () => { cancelled = true; };
  }, [revision]);

  function refresh() {
    setTiers(undefined);
    setError("");
    setRevision((value) => value + 1);
  }

  return (
    <section aria-labelledby="reservation-fee-tiers" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="reservation-fee-tiers" className="text-lg font-semibold text-ink">Reservation fee tiers</h2>
          <p className="mt-1 text-sm text-ink-muted">A fixed reservation fee is charged according to the listing price range.</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={refresh}>Refresh</Button>
      </div>
      {error ? <LoadError message={error} retry={refresh} /> : !tiers ? <Loading /> : tiers.length === 0 ? (
        <EmptyState title="No reservation fee tiers configured" />
      ) : (
        <div className="overflow-x-auto rounded-card border border-border bg-surface">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead className="bg-paper text-ink-muted">
              <tr>{["Listing price", "Reservation fee", "Status"].map((heading) => <th key={heading} scope="col" className="p-3">{heading}</th>)}</tr>
            </thead>
            <tbody>
              {tiers.map((tier) => (
                <tr key={tier.id} className="border-t border-border text-ink">
                  <th scope="row" className="p-3 font-medium">
                    {tierAmount.format(tier.minPriceCents / 100)}{tier.maxPriceCents == null ? " and up" : ` to ${tierAmount.format(tier.maxPriceCents / 100)}`}
                  </th>
                  <td className="p-3">{tier.minFeeCents != null && tier.minFeeCents === tier.maxFeeCents ? tierAmount.format(tier.minFeeCents / 100) : `${tier.percentageBps / 100}%`}</td>
                  <td className="p-3"><StatusBadge value={tier.isActive ? "Active" : "Inactive"} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function AdminConsole({ section }: { section: AdminSection }) {
  const [title, description] = {
    overview: ["Overview", "Track marketplace activity and reports awaiting review."],
    moderation: ["Moderation", "Review reports and manage listings."],
    users: ["Users", "Find accounts and manage their status."],
    audit: ["Audit log", "See who made changes and when."],
    pricing: ["Pricing", "View the reservation fee tiers configured for the marketplace."],
    reservations: ["Reservations", "Review recent reservations and their payment status."],
    announcements: ["Announcements", "Send an in-app notification to one user or all active users."],
    revenue: ["Revenue", "Track reservations and verified fees collected."],
  }[section];
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-6 sm:px-7 sm:pt-8 lg:px-10">
      <div className="mb-6 border-b border-border pb-5 sm:mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{title}</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{description}</p>
      </div>
      {section === "overview" && <OverviewPanel />}
      {section === "moderation" && <ModerationPanel />}
      {section === "users" && <UsersPanel />}
      {section === "audit" && <AuditPanel />}
      {section === "pricing" && <PricingPanel />}
      {section === "reservations" && <AdminReservations />}
      {section === "announcements" && <AdminAnnouncements />}
      {section === "revenue" && <AdminRevenue />}
    </main>
  );
}
