import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;
let visibilityBound = false;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseKey);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseKey) return null;
  if (!client) {
    client = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "myauto-supabase-auth",
      },
    });
  }

  // On mobile/PWA, background timers pause when the app is minimized.
  // Restarting auto-refresh on visibility return keeps the JWT session alive.
  if (typeof document !== "undefined" && !visibilityBound) {
    visibilityBound = true;
    const supabaseClient = client;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        supabaseClient.auth.startAutoRefresh();
      } else {
        supabaseClient.auth.stopAutoRefresh();
      }
    });
  }

  return client;
}
