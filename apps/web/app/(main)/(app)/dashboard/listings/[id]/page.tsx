import { SellerReservationDetail } from "@/features/seller/components/SellerReservationDetail";

export default async function SellerListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SellerReservationDetail listingId={id} />;
}
