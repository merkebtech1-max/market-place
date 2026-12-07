import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | undefined;

export function getSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error("Google sign-in is not configured.");
  }

  browserClient ??= createClient(url, publishableKey, {
    auth: {
      flowType: "pkce",
      persistSession: true,
      detectSessionInUrl: false,
    },
  });

  return browserClient;
}
