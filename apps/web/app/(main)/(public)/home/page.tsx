import Image from "next/image";
import { Container } from "@/components/layout/Container";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { CategoryRail } from "@/features/catalog/components/CategoryCard";
import { HomeBrowseFilters } from "@/features/listings/components/HomeBrowseFilters";
import { PromotedRail } from "@/features/listings/components/PromotedRail";
import { SearchIcon } from "@/components/ui/Icon";
import { T } from "@/il8n/T";
import { getCategories, getListings } from "@/features/listings/api";

// Revalidate the feed periodically rather than on every request (SRS §6: SSR + ISR).
export const revalidate = 60;

const HOME_SUBCITY = "Bole";
const HOME_CITY = "Addis Ababa";

/** The functional marketplace home (SRS §6 `/`) — feed, categories, search. Reached via the splash's Get Started button and every in-app "Home" link. */
export default async function MarketplaceHomePage() {
  const [{ listings }, categories] = await Promise.all([
    getListings().catch(() => ({ listings: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } })),
    getCategories().catch(() => []),
  ]);
  const promoted = listings.slice(0, 8);

  return (
    <div className="pb-6 md:pb-10">
      {categories.length > 0 && (
        <nav id="categories-nav" aria-label="Marketplace categories" className="scroll-mt-16 border-b border-border bg-surface">
          <Container className="flex items-center gap-5">
            <h2 className="hidden shrink-0 text-sm font-semibold text-ink lg:block">
              <T k="home.categoriesTitle" />
            </h2>
            <div className="min-w-0 flex-1">
              <CategoryRail categories={categories} />
            </div>
          </Container>
        </nav>
      )}

      {/* Hero */}
      <section className="relative isolate overflow-hidden border-b border-border bg-ink">
        <Image
          src="/hero.png"
          alt=""
          fill
          priority
          quality={90}
          sizes="100vw"
          className="object-cover object-[62%_15%]"
        />
        <div className="absolute inset-0 bg-linear-to-r from-ink/30 via-transparent to-transparent" aria-hidden />
        <Container className="relative flex min-h-[24rem] items-end px-3 py-5 xs:min-h-[27rem] xs:px-4 sm:min-h-[32rem] sm:items-center sm:px-6 sm:py-10 md:min-h-[34rem]">
          <div className="w-full rounded-sheet bg-surface p-6 shadow-elevation-2 xs:max-w-sm sm:p-8 md:max-w-md md:p-10">
            <h1 className="text-3xl font-bold leading-tight text-ink sm:text-4xl md:text-5xl">
              <T k="home.heroTitle" />
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-6 text-ink-muted sm:text-base">
              <T k="home.heroSubtitle" />
            </p>
            <ButtonLink href="/search" size="lg" className="mt-7 w-full sm:max-w-xs">
              <SearchIcon className="h-5 w-5" />
              <T k="nav.search" />
            </ButtonLink>
          </div>
        </Container>
      </section>

      <Container className="mt-8 space-y-10">
        {promoted.length > 0 && (
          <section aria-labelledby="promoted-heading">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="promoted-heading" className="flex items-center gap-2 text-lg font-semibold text-ink">
                <T k="home.promotedTitle" />
                <Badge variant="featured">
                  <T k="badges.featured" />
                </Badge>
              </h2>
            </div>
            <PromotedRail listings={promoted} />
          </section>
        )}

        <HomeBrowseFilters
          listings={listings}
          defaultCity={HOME_CITY}
          defaultSubcity={HOME_SUBCITY}
        />
      </Container>
    </div>
  );
}
