import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

/** App chrome: responsive header and footer everywhere. */
export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="min-w-0 flex-1">{children}</main>
      <Footer />
    </>
  );
}
