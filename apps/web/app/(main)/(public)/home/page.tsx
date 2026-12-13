import { Container } from "@/components/layout/Container";
import { CategoryRail } from "@/features/catalog/components/CategoryCard";
import { HomeHero } from "@/features/catalog/components/HomeHero";
import { HomeBrowseFilters } from "@/features/listings/components/HomeBrowseFilters";
import { getListings } from "@/features/listings/api";

// Revalidate the feed periodically rather than on every request (SRS §6: SSR + ISR).
export const revalidate = 60;

const HOME_SUBCITY = "Bole";
const HOME_CITY = "Addis Ababa";

/** The functional marketplace home (SRS §6 `/`) — feed, categories, search. Reached via the splash's Get Started button and every in-app "Home" link. */
export default async function MarketplaceHomePage() {
  const { listings } = await getListings().catch(() => ({
    listings: [],
    meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
  }));

  return (
    <div className="pb-6 md:pb-10">
      <nav id="categories-nav" aria-label="Marketplace categories" className="fixed inset-x-0 top-[94px] z-20 scroll-mt-16 border-b border-border/70 bg-surface md:static">
        <Container className="px-0 sm:px-4">
          <CategoryRail />
        </Container>
      </nav>
      <div className="h-[45px] md:hidden" aria-hidden />

      <HomeHero />

      <Container className="mt-3 space-y-10 px-2 md:mt-8 md:px-6">
        <HomeBrowseFilters
          listings={listings}
          defaultCity={HOME_CITY}
          defaultSubcity={HOME_SUBCITY}
        />
      </Container>
    </div>
  );
}
