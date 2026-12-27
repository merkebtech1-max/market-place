import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

/** App chrome: responsive header and footer everywhere. */
export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="group/main flex min-h-screen flex-1 flex-col has-[[data-chat-thread]]:h-dvh has-[[data-chat-thread]]:min-h-0 has-[[data-chat-thread]]:overflow-hidden">
      <Header />
      <main className="min-w-0 flex-1 has-[[data-chat-thread]]:flex has-[[data-chat-thread]]:min-h-0">{children}</main>
      <div className="group-has-[[data-chat-thread]]/main:hidden">
        <Footer />
      </div>
    </div>
  );
}
