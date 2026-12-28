"use client";

import { getReservationPaymentStatus, type ReservationPaymentCheckout } from "./api";

/** Opens hosted checkout and resolves only after Merkeb verifies the payment. */
export async function completeReservationCheckout(
  checkout: ReservationPaymentCheckout,
  paymentWindow: Window,
  { alreadyOpened = false } = {},
) {
  let checkoutOpened = alreadyOpened;

  try {
    if (!alreadyOpened) {
      paymentWindow.opener = null;
      paymentWindow.location.href = checkout.checkoutUrl;
      checkoutOpened = true;
    }

    const pollingDeadline = Date.now() + 2 * 60 * 1000;
    while (Date.now() < pollingDeadline) {
      await new Promise((resolve) => window.setTimeout(resolve, 2_000));
      const payment = await getReservationPaymentStatus(checkout.paymentId);

      if (payment.status === "VERIFIED") {
        if (!paymentWindow.closed) paymentWindow.close();
        window.focus();
        return payment;
      }
      if (payment.status === "FAILED" || payment.status === "REFUNDED" || payment.status === "PARTIALLY_REFUNDED") {
        throw new Error("The reservation payment was not completed.");
      }
    }

    throw new Error("Payment confirmation is taking longer than expected. Check Reservations shortly.");
  } catch (error) {
    if (!checkoutOpened) paymentWindow.close();
    throw error;
  }
}
