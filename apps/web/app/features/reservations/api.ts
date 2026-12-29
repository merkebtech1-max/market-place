import { authenticatedApiRequest } from "@/lib/auth";

export type ReservationStatus = "RESERVED" | "COMPLETED" | "CANCELLED" | "EXPIRED" | "DISPUTED";

export type Reservation = {
  id: string;
  threadId: string;
  status: ReservationStatus;
  expiresAt: string;
  createdAt: string;
  agreedPriceCents: number | null;
  hasRated: boolean;
  payment: { status: string; amountCents: number } | null;
  listing: {
    id: string;
    title: string;
    priceCents: number;
    condition: string;
    city: { nameEn: string; nameAm: string };
    subcity: { nameEn: string; nameAm: string } | null;
    firstImage: { storageKey: string } | null;
    seller: { id: string; displayName: string };
  };
};

export type SellerReservation = {
  id: string;
  listingId: string;
  status: ReservationStatus;
  expiresAt: string;
  createdAt: string;
  commissionCents: number | null;
  agreedPriceCents: number | null;
  payment: {
    status: string;
    amountCents: number;
    providerFeeCents: number;
    paidAt: string | null;
  } | null;
  buyer: { id: string; displayName: string; phone: string | null; pickupPhone: string | null; email: string | null; avatarKey: string | null };
  listing: { id: string; title: string; priceCents: number; condition: string; firstImage: { storageKey: string; width: number | null; height: number | null } | null };
};

export type ReservationPaymentCheckout = {
  paymentId: string;
  checkoutUrl: string;
  txRef: string;
  expiresAt: string;
  baseAmount: number;
  totalAmount: number;
  currency: string;
  agreedPriceCents: number;
  minimumApplied?: true;
};

export type ReservationPaymentStatus = {
  status: "PENDING" | "VERIFIED" | "FAILED" | "REFUNDED" | "PARTIALLY_REFUNDED";
  reservationId: string | null;
};

export async function initializeReservationPayment(listingId: string, threadId: string) {
  const response = await authenticatedApiRequest<{ success: true; data: ReservationPaymentCheckout }>(
    "/transactions/reservations/payment/initialize",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId, threadId }),
    }
  );
  return response.data;
}

export async function getReservationPaymentStatus(paymentId: string) {
  const response = await authenticatedApiRequest<{ success: true; data: ReservationPaymentStatus }>(
    `/transactions/reservations/payment/${paymentId}/status`,
    { cache: "no-store", signal: AbortSignal.timeout(20_000) }
  );
  return response.data;
}

export async function getMyReservations() {
  const response = await authenticatedApiRequest<{ success: true; data: Reservation[] }>(
    "/transactions/reservations/my",
    { cache: "no-store" }
  );
  return response.data;
}

export async function getSellerReservations(listingId?: string) {
  const query = listingId ? `?listingId=${encodeURIComponent(listingId)}` : "";
  const response = await authenticatedApiRequest<{ success: true; data: SellerReservation[] }>(
    `/transactions/reservations/seller${query}`,
    { cache: "no-store" },
  );
  return response.data;
}

export async function getPickupPhone(threadId: string) {
  const response = await authenticatedApiRequest<{ success: true; data: { phone: string | null } }>(
    `/transactions/reservations/pickup-phone/${encodeURIComponent(threadId)}`,
    { cache: "no-store" },
  );
  return response.data.phone;
}

export async function cancelReservation(id: string) {
  await authenticatedApiRequest(`/transactions/reservations/${id}/cancel`, { method: "POST" });
}

export async function getReservationQr(id: string) {
  const response = await authenticatedApiRequest<{
    success: true;
    data: { reservationId: string; token: string; expiresAt: string };
  }>(`/transactions/reservations/${id}/qr`, { cache: "no-store" });
  return response.data;
}

export async function completeReservation(token: string) {
  const response = await authenticatedApiRequest<{
    success: true;
    data: { reservationId: string; listingId: string; status: string; completedAt: string };
  }>("/transactions/reservations/scan-qr", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  return response.data;
}
