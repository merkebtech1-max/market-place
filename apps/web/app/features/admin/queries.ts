import { authenticatedApiRequest } from "@/lib/auth";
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
} from "./types";

function queryString(values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const value = params.toString();
  return value ? `?${value}` : "";
}

export async function getAdminOverview() {
  const response = await authenticatedApiRequest<{ success: true; data: AdminOverview }>("/admin/overview", { cache: "no-store" });
  return response.data;
}

export async function getReservationFeeTiers() {
  const response = await authenticatedApiRequest<{ success: true; data: ReservationFeeTier[] }>(
    "/admin/pricing/reservation-fee-tiers",
    { cache: "no-store" }
  );
  return response.data;
}

export async function getAdminReports(status: ReportStatus = "PENDING", targetType?: ReportTargetType) {
  const response = await authenticatedApiRequest<{ success: true; data: AdminReport[] }>(
    `/admin/reports${queryString({ status, targetType })}`,
    { cache: "no-store" }
  );
  return response.data;
}

export async function getAdminReportDetail(reportId: string) {
  const response = await authenticatedApiRequest<{ success: true; data: AdminReportDetail }>(
    `/admin/reports/${encodeURIComponent(reportId)}`,
    { cache: "no-store" }
  );
  return response.data;
}

export async function getAdminUsers(search: string, status: AdminUser["status"] | "ALL", role: AdminUser["role"] | "ALL", page: number) {
  return authenticatedApiRequest<PageResponse<AdminUser>>(
    `/admin/users${queryString({ search: search.trim(), status, role, page, limit: 20 })}`,
    { cache: "no-store" }
  );
}

export async function getAdminUserDetail(userId: string, signal?: AbortSignal) {
  const response = await authenticatedApiRequest<{ success: true; data: AdminUserDetail }>(
    `/admin/users/${encodeURIComponent(userId)}`,
    { cache: "no-store", signal }
  );
  return response.data;
}

export function sendAdminAnnouncement(input: {
  titleEn: string;
  titleAm: string;
  bodyEn: string;
  bodyAm: string;
} & ({ audience: "ALL" } | { audience: "USER"; userId: string })) {
  return authenticatedApiRequest<{ message: string; count?: number; notificationId?: string }>(
    "/notifications/system",
    { method: "POST", body: JSON.stringify(input) }
  );
}

export async function getAdminListings(search: string, status: AdminListing["status"] | "ALL", page: number) {
  return authenticatedApiRequest<PageResponse<AdminListing>>(
    `/admin/listings${queryString({ search: search.trim(), status, page, limit: 20 })}`,
    { cache: "no-store" }
  );
}

export async function getAdminListingDetail(listingId: string) {
  const response = await authenticatedApiRequest<{ success: true; data: AdminListingDetail }>(
    `/admin/listings/${encodeURIComponent(listingId)}`,
    { cache: "no-store" }
  );
  return response.data;
}

export async function getAdminAuditLogs(filters: { action?: string; actorId?: string; from?: string; to?: string }, page: number, limit = 20) {
  return authenticatedApiRequest<PageResponse<AuditLogEntry>>(
    `/admin/audit-logs${queryString({ ...filters, page, limit })}`,
    { cache: "no-store" }
  );
}

export function resolveAdminReport(reportId: string, action: ReportAction, resolution: string) {
  return authenticatedApiRequest<{ success: true }>(`/admin/reports/${reportId}`, {
    method: "PATCH",
    body: JSON.stringify({ action, resolution }),
  });
}

export function moderateAdminUser(userId: string, action: "suspend" | "unsuspend" | "delete" | "restore") {
  return authenticatedApiRequest<{ success: true }>(`/admin/users/${userId}/${action}`, { method: "PATCH" });
}

export function moderateAdminListing(listingId: string, action: "remove" | "restore") {
  return authenticatedApiRequest<{ success: true }>(`/admin/listings/${listingId}/${action}`, { method: "PATCH" });
}
