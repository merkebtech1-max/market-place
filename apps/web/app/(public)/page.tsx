import { redirect } from "next/navigation";

/** Send visitors at the bare domain directly to the marketplace feed. */
export default function RootPage() {
  redirect("/home");
}
