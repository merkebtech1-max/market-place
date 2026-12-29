import Link from "next/link";
import { Container } from "@/components/layout/Container";
import { ButtonLink } from "@/components/ui/Button";

const buyerSteps = [
  ["1", "Find something you need", "Browse categories or search by item, location, price, and condition."],
  ["2", "Review the details", "Check the photos, description, seller profile, condition, and location before you decide."],
  ["3", "Reserve when you are ready", "Pay the reservation fee to hold the item. The remaining fee is paid to the seller when you meet."],
  ["4", "Meet safely", "Arrange a public meetup with the seller. Inspect the item before paying the remaining amount."],
  ["5", "Confirm the exchange", "Show your reservation QR code to the seller after the exchange is complete."],
] as const;

const sellerSteps = [
  ["1", "Create your listing", "Add clear photos, choose the right category, describe the item honestly, and set your price."],
  ["2", "Respond to interested buyers", "Answer questions in messages and agree on a safe public meetup place."],
  ["3", "Receive a reservation", "A buyer pays the reservation fee and your listing shows the buyer and reservation deadline."],
  ["4", "Meet and inspect", "Meet safely, let the buyer inspect the item, and collect the remaining fee directly from the buyer."],
  ["5", "Complete the exchange", "Scan the buyer’s QR code to confirm that the item was handed over."],
] as const;

function Steps({ steps }: { steps: readonly (readonly [string, string, string])[] }) {
  return (
    <ol className="mt-5 space-y-4">
      {steps.map(([number, title, body]) => (
        <li key={number} className="flex gap-4 rounded-card border border-border bg-surface p-4">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">{number}</span>
          <div><h3 className="font-semibold text-ink">{title}</h3><p className="mt-1 text-sm leading-6 text-ink-muted">{body}</p></div>
        </li>
      ))}
    </ol>
  );
}

export default function HowItWorksPage() {
  return (
    <Container className="max-w-5xl px-3 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-semibold text-primary">Merkeb Market</p>
        <h1 className="mt-2 font-serif text-4xl font-bold leading-tight text-ink sm:text-5xl">How buying and selling works</h1>
        <p className="mt-4 text-base leading-7 text-ink-muted">A simple, safe way to buy and sell locally—from finding an item to completing the exchange.</p>
      </div>
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <section className="rounded-sheet border border-border bg-primary-soft/30 p-5 sm:p-6" aria-labelledby="buyer-heading">
          <h2 id="buyer-heading" className="text-2xl font-bold text-ink">For buyers</h2>
          <Steps steps={buyerSteps} />
        </section>
        <section className="rounded-sheet border border-border bg-surface p-5 sm:p-6" aria-labelledby="seller-heading">
          <h2 id="seller-heading" className="text-2xl font-bold text-ink">For sellers</h2>
          <Steps steps={sellerSteps} />
        </section>
      </div>
      <div className="mt-8 rounded-card border border-border bg-surface p-5 text-sm leading-6 text-ink-muted sm:p-6">
        <h2 className="font-semibold text-ink">Meet safely</h2>
        <p className="mt-1">Use a public place, inspect the item carefully, and never send the remaining item payment in advance. Keep communication on the platform until you are ready to meet.</p>
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/sell">Start selling</ButtonLink>
        <Link href="/home" className="inline-flex h-11 items-center rounded-control border border-border px-4 text-sm font-medium text-ink hover:bg-primary-soft">Browse listings</Link>
      </div>
    </Container>
  );
}
